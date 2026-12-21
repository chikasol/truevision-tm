import { defineScript } from "@tradingthings/tt-create";

/** Where the data is sent. Run receiver.py first. */
const URL = "ws://127.0.0.1:9001";
/** Send at most one book snapshot per this many ms. Trades are never skipped. */
const BOOK_MS = 250;

// The socket lives outside `state`: state must stay plain data.
let ws: any = null;
let status = "starting";
let lastBook = 0;
let sent = 0;
/** Footprint bars per message, and how many of the newest bars are re-sent each batch (they are still filling). */
const FLOW_CHUNK = 300;
const FLOW_TAIL = 2;
let flowSent = 0; // order-flow bars already sent
let flowFirst = 0; // time of the oldest order-flow bar when they were sent
// trades that arrive before the socket is open (the history replay at start) wait here instead of being lost
const queue: string[] = [];
const QUEUE_MAX = 200000;

function connect(): void {
  const WS = (globalThis as any).WebSocket;
  if (!WS) {
    status = "blocked: no WebSocket in scripts";
    return;
  }
  try {
    ws = new WS(URL);
    status = "connecting";
    ws.onopen = () => {
      status = "open";
      flowSent = 0; // a fresh connection (e.g. the bridge restarted) gets the whole footprint history again
      while (queue.length) { ws.send(queue.shift()); sent += 1; }
    };
    ws.onerror = () => (status = "error: is receiver.py running?");
    ws.onclose = () => {
      ws = null;
      if (status === "open") status = "closed";
    };
  } catch (e) {
    status = "blocked: " + String(e);
  }
}

function send(type: string, data: object): void {
  if (!ws && !status.startsWith("blocked")) connect();
  const msg = JSON.stringify({ type, ...data });
  if (!ws || ws.readyState !== 1) {
    if (type === "trade" && queue.length < QUEUE_MAX) queue.push(msg); // books are snapshots: only the latest matters
    return;
  }
  ws.send(msg);
  sent += 1;
}

/** Index of the first of `length` times at or after `time`. */
function lowerBound(times: any, length: number, time: number): number {
  let lo = 0;
  let hi = length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (times[mid] < time) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Sends the chart's footprint bars (OHLC + bid/ask per price) so the bridge has the whole loaded history
 * without Replay: everything once, then only the newest bars. Older history loading in resends all.
 */
function sendFlow(ctx: any): void {
  const flow = ctx.streams.orderFlow?.bars;
  const bars = ctx.streams.bars;
  if (!flow || !bars || flow.length === 0 || !ws || ws.readyState !== 1) return;
  const first = flow[0].time;
  if (first !== flowFirst || flow.length < flowSent) {
    flowFirst = first;
    flowSent = 0;
  }
  const from = Math.max(0, Math.min(flowSent, flow.length - FLOW_TAIL));
  for (let start = from; start < flow.length; start += FLOW_CHUNK) {
    const out = [];
    for (let k = start; k < Math.min(flow.length, start + FLOW_CHUNK); k += 1) {
      const fb = flow[k];
      const i = lowerBound(bars.time, bars.length, fb.time);
      if (i >= bars.length || bars.time[i] !== fb.time || fb.levels.length === 0) continue;
      out.push([fb.time, bars.open[i], bars.high[i], bars.low[i], bars.close[i], fb.levels.flatMap((l: any) => [l.price, l.ask, l.bid])]);
    }
    if (out.length) send("flow", { tf: ctx.chart.timeframe, bars: out });
  }
  flowSent = flow.length;
}

/**
 * Forwards the chart symbol's live trades and order book to a local
 * WebSocket as JSON. The legend shows the connection state.
 */
export default defineScript({
  name: "Book to localhost",
  surface: { kind: "ChartOverlay" },
  // orderFlow: the platform's own footprint per bar, history included (as far back as the chart loads)
  subscribe: (ctx) => ({ book: ctx.market.book(), trades: ctx.market.trades(), bars: ctx.market.bars(), orderFlow: ctx.market.orderFlow() }),
  state: (): { books: number; trades: number } => ({ books: 0, trades: 0 }),
  view: (): { status: string; books: number; trades: number; sent: number } => ({
    status: "starting",
    books: 0,
    trades: 0,
    sent: 0,
  }),
  on: {
    book: (s, book) => {
      s.books += 1;
      if (book.time - lastBook < BOOK_MS) return;
      lastBook = book.time;
      send("book", book);
    },
    trades: (s, trade, ctx) => {
      // history trades are forwarded too (marked hist) so the bridge can rebuild delta bars, CVD and footprint
      s.trades += 1;
      send("trade", ctx.phase === "Live" ? trade : { ...trade, hist: true });
    },
  },
  afterBatch: (s, ctx) => {
    sendFlow(ctx);
    ctx.publish.set("status", status);
    ctx.publish.set("books", s.books);
    ctx.publish.set("trades", s.trades);
    ctx.publish.set("sent", sent);
  },
  draw: () => {},
  legend: (view) => [
    { label: "localhost", value: view.status, color: view.status === "open" ? "#26a69a" : "#ef5350" },
    { label: "books", value: String(view.books), color: "#9ca3af" },
    { label: "trades", value: String(view.trades), color: "#9ca3af" },
    { label: "sent", value: String(view.sent), color: "#9ca3af" },
  ],
});
