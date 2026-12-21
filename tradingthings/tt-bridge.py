"""TradingThings -> extension The Range / TrueVision TM.

Không cần ATAS. Một file chạy một mình: nhận sổ lệnh và lệnh khớp mà script "Book to localhost" trên tradingthings.io
gửi tới ws://127.0.0.1:9001, rồi trả cho extension ở http://127.0.0.1:5312 (cùng dạng gói với cầu ATAS, nên extension vẽ được
DOM, T&S, footprint, profile, delta, CVD như thường). Extension chọn nguồn "TradingThings" trong Cài đặt › Chung. Chỉ đọc số, không gửi lệnh.

Chạy:  tt-bridge.bat  (hoặc python tt-bridge.py; ES thì python tt-bridge.py ES 0.25)
Nếu cổng 9001 đã có receiver.py chạy sẵn thì file này nối vào đó thay vì mở cổng mới.
"""
import asyncio, json, sys, threading, time
from datetime import datetime, timezone, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
from zoneinfo import ZoneInfo
import websockets

sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # console Windows mặc định cp1252

SYM = sys.argv[1] if len(sys.argv) > 1 else "NQ"
TICK = float(sys.argv[2]) if len(sys.argv) > 2 else 0.25
HUB, PORT, LEVELS, TAPE_MAX = "ws://127.0.0.1:9001", 5312, 20, 3000
KEEP_MIN = 3 * 24 * 60
# who may push data in on 9001: the tradingthings script, or local programs (no Origin header)
WS_ORIGINS = ["https://beta.tradingthings.io", "https://tradingthings.io", "https://www.tradingthings.io", None]
NY = ZoneInfo("America/New_York")
lock = threading.Lock()
S = {"bids": [], "asks": [], "seq": 0, "tape": [], "minutes": {}, "rev": 1, "day": None, "books": 0, "trades": 0}


def num(v):
    return int(v) if float(v).is_integer() else round(float(v), 6)


def level(x):  # {price, size} hoặc [price, size]
    return [float(x["price"]), float(x["size"])] if isinstance(x, dict) else [float(x[0]), float(x[1])]


def day_of(ms):  # phiên bắt đầu 18:00 New York
    return (datetime.fromtimestamp(ms / 1000, NY) + timedelta(hours=6)).date()


def on_book(m):
    bids = sorted((level(x) for x in m.get("bids") or []), key=lambda r: -r[0])[:LEVELS]
    asks = sorted((level(x) for x in m.get("asks") or []), key=lambda r: r[0])[:LEVELS]
    with lock:
        S["bids"], S["asks"] = bids, asks
        S["books"] += 1


def on_trade(m):
    p, v = float(m["price"]), float(m.get("size") or m.get("volume") or 0)
    if v <= 0:
        return
    side = 1 if str(m.get("aggressor", "")).lower().startswith("s") else 0  # 0 = mua chủ động, 1 = bán chủ động
    t = m.get("time")
    ms = int(t if t and t > 1e12 else (t * 1000 if t else time.time() * 1000))
    p = round(round(p / TICK) * TICK, 6)
    hist = bool(m.get("hist"))
    with lock:
        # replay sends past trades with old timestamps: keep every minute by its own time instead of
        # wiping on each day change (live <-> replay flip-flopped the day and erased the replayed data)
        d = day_of(ms)
        if S["day"] is None or d > S["day"]:
            S["day"] = d
        q = ms // 60000
        M = S["minutes"]
        if q not in M and M and q < max(M):  # an older minute arrived: make the extension reload footprint
            S["rev"] += 1
        mm = M.get(q)
        if S.get("flow"):  # footprint bars own the minutes now; trades only feed T&S
            mm = {"b": 0.0, "s": 0.0, "o": p, "h": p, "l": p, "c": p, "cells": {}}  # throwaway
        elif mm is None:
            for k in [k for k in M if k < q - KEEP_MIN]:  # ponytail: keep ~3 days in memory, pruned per new minute
                del M[k]
            mm = S["minutes"][q] = {"b": 0.0, "s": 0.0, "o": p, "h": p, "l": p, "c": p, "cells": {}}
        mm["h"], mm["l"], mm["c"] = max(mm["h"], p), min(mm["l"], p), p
        mm["s" if side else "b"] += v
        cell = mm["cells"].setdefault(p, [0.0, 0.0])
        cell[side] += v
        if not hist:  # T&S shows live prints only
            S["seq"] += 1
            S["tape"].append([S["seq"], ms, num(p), num(v), side])
            del S["tape"][:-TAPE_MAX]
        S["trades"] += 1


def packet(since, full, foot, rev):
    with lock:
        o = {"sym": SYM, "tick": num(TICK), "bids": [[num(p), num(s)] for p, s in S["bids"]], "asks": [[num(p), num(s)] for p, s in S["asks"]], "seq": S["seq"]}
        frm = 0 if since > S["seq"] else since
        o["tape"] = [r for r in S["tape"] if r[0] > frm]
        M = S["minutes"]
        if full:
            prof = {}
            for q, mm in M.items():
                if day_of(q * 60000) != S["day"]:  # profile = current session only
                    continue
                for p, (b, s) in mm["cells"].items():
                    a = prof.setdefault(p, [0.0, 0.0]); a[0] += b; a[1] += s
            o["profile"] = [[num(p), num(b), num(s)] for p, (b, s) in sorted(prof.items())]
            o["levels"], o["big"] = [], []
            o["minutes"] = [[q, num(m["b"]), num(m["s"]), num(m["o"]), num(m["h"]), num(m["l"]), num(m["c"])] for q, m in sorted(M.items())]
        if foot >= 0:
            start = foot if rev == S["rev"] else 0
            o["rev"] = S["rev"]
            o["foot"] = [[q, [x for p, (b, s) in sorted(m["cells"].items()) for x in (num(p), num(b), num(s))]] for q, m in sorted(M.items()) if q >= start]
        return o


class H(BaseHTTPRequestHandler):
    def do_GET(self):
        # Websites open in the browser must not read this: only the extension (background fetch, no web Origin)
        # and local programs may. No CORS header is sent, and any request from a web page is refused.
        if (self.headers.get("Origin") or "").startswith(("http://", "https://")):
            self.send_response(403)
            self.end_headers()
            return
        q = parse_qs(urlparse(self.path).query)
        g = lambda k, d: int(float(q.get(k, [d])[0]))
        body = json.dumps(packet(g("since", 0), q.get("full", ["0"])[0] == "1", g("foot", -1) if "foot" in q else -1, g("rev", 0)), separators=(",", ":")).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass


async def hub():
    while True:
        try:
            async with websockets.connect(HUB, max_size=None) as ws:
                print("đã nối hub", HUB)
                async for msg in ws:
                    take(msg)
        except OSError:
            print("chưa có hub ở", HUB, "- chạy receiver.py trước; thử lại sau 3 giây")
        await asyncio.sleep(3)


def on_flow(m):
    """Footprint bars from the platform (history included). They replace the minute outright, so replay or
    reconnects never double-count; once they arrive, live trades only feed T&S, not the minutes."""
    if m.get("tf") not in (None, "1", "1m", "1 minute", "60", "60s"):
        print("chart timeframe", m.get("tf"), "- use a 1m chart on tradingthings for correct minutes")
    with lock:
        S["flow"] = True
        M = S["minutes"]
        newest = max(M) if M else 0
        for t, o, h, l, c, lv in m.get("bars") or []:
            q = int(t) // 60000
            cells = {}
            for k in range(0, len(lv) - 2, 3):
                p = round(round(float(lv[k]) / TICK) * TICK, 6)
                a = cells.setdefault(p, [0.0, 0.0])
                a[0] += float(lv[k + 1])  # ask = buy aggressor
                a[1] += float(lv[k + 2])  # bid = sell aggressor
            if q not in M and q < newest:
                S["rev"] += 1
            M[q] = {"b": sum(x[0] for x in cells.values()), "s": sum(x[1] for x in cells.values()),
                    "o": float(o), "h": float(h), "l": float(l), "c": float(c), "cells": cells}
            d = day_of(int(t))
            if S["day"] is None or d > S["day"]:
                S["day"] = d
        if M:  # ponytail: keep ~3 days in memory
            cut = max(M) - KEEP_MIN
            for k in [k for k in M if k < cut]:
                del M[k]


def take(msg):
    try:
        m = json.loads(msg)
        if m.get("type") == "book":
            on_book(m)
        elif m.get("type") == "flow":
            on_flow(m)
        elif m.get("type") == "trade":
            on_trade(m)
    except (ValueError, KeyError, TypeError):
        pass


clients = set()


async def serve(ws):  # script tradingthings nối vào đây; tin nhắn cũng chuyển cho các client khác như receiver.py
    clients.add(ws)
    print("có kết nối từ tradingthings.io" if len(clients) == 1 else f"{len(clients)} kết nối")
    try:
        async for msg in ws:
            websockets.broadcast(clients - {ws}, msg)
            take(msg)
    finally:
        clients.discard(ws)


async def report():
    while True:
        await asyncio.sleep(30)
        with lock:
            print(f"{datetime.now():%H:%M:%S} book {S['books']}  trade {S['trades']}  bid {S['bids'][:1]} ask {S['asks'][:1]}")


if __name__ == "__main__":
    threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever, daemon=True).start()
    print(f"extension đọc ở http://127.0.0.1:{PORT}  (mã {SYM}, tick {TICK})")

    async def main():
        try:
            server = await websockets.serve(serve, "127.0.0.1", 9001, origins=WS_ORIGINS, max_size=None)
            print("chờ script tradingthings.io ở", HUB)
            await asyncio.gather(server.wait_closed(), report())
        except OSError:  # cổng 9001 đã có receiver.py: đọc từ đó
            await asyncio.gather(hub(), report())
    asyncio.run(main())
