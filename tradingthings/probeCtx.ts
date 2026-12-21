import { defineScript } from "@tradingthings/tt-create";

/**
 * Probe: sends the shape of the script context (what ctx exposes: market, account, copier...)
 * to the local bridge once, so we can see whether account fills / copier data are readable.
 * Read-only. Remove it from the chart after the legend shows "sent".
 */
const URL = "ws://127.0.0.1:9001";
let status = "starting";
let done = false;
let subCtx: any = null; // the ctx handed to subscribe() (has market.*, maybe account.*)

function shape(o: any, depth: number): any {
  if (o === null || o === undefined) return String(o);
  const t = typeof o;
  if (t === "function") return "fn(" + o.length + ")";
  if (t !== "object") return t;
  if (depth <= 0) return "object";
  const out: any = {};
  let keys: string[] = [];
  try {
    keys = Array.from(new Set([...Object.keys(o), ...Object.getOwnPropertyNames(Object.getPrototypeOf(o) || {})]));
  } catch (e) {
    return "unreadable";
  }
  for (const k of keys.slice(0, 80)) {
    if (k === "constructor") continue;
    try {
      out[k] = shape(o[k], depth - 1);
    } catch (e) {
      out[k] = "throws";
    }
  }
  return out;
}

function report(ctx: any): void {
  if (done) return;
  const WS = (globalThis as any).WebSocket;
  if (!WS) {
    status = "blocked: no WebSocket";
    done = true;
    return;
  }
  done = true;
  const g: any = globalThis as any;
  const msg = JSON.stringify({
    type: "probe",
    ctx: shape(ctx, 3),
    subscribeCtx: shape(subCtx, 4),
    ttCreateApi: shape(g.__ttCreateApi, 4),
    ttCreatePineApi: shape(g.__ttCreatePineApi, 3),
  });
  try {
    const ws = new WS(URL);
    status = "connecting";
    ws.onopen = () => {
      ws.send(msg);
      status = "sent";
    };
    ws.onerror = () => (status = "error: bridge not running?");
  } catch (e) {
    status = "blocked: " + String(e);
  }
}

export default defineScript({
  name: "Probe ctx 2",
  surface: { kind: "ChartOverlay" },
  subscribe: (ctx) => {
    subCtx = ctx;
    return { trades: ctx.market.trades() };
  },
  state: (): { n: number } => ({ n: 0 }),
  view: (): { status: string } => ({ status: "starting" }),
  on: {
    trades: (s) => {
      s.n += 1;
    },
  },
  afterBatch: (s, ctx) => {
    report(ctx);
    ctx.publish.set("status", status);
  },
  draw: () => {},
  legend: (view) => [{ label: "probe", value: view.status, color: view.status === "sent" ? "#26a69a" : "#ef5350" }],
});
