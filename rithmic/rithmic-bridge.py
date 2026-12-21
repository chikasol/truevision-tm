"""Rithmic R|Protocol API -> extension TrueVision TM (cổng 5312, cùng dạng gói với tt-bridge).

Mỗi người tự đăng nhập bằng tài khoản Rithmic của chính họ (gõ mật khẩu khi chạy, không lưu xuống đĩa).
Lấy: footprint theo phút 3 ngày gần nhất (History plant), sổ lệnh + lệnh khớp live (Ticker plant).
Chỉ đọc dữ liệu, không gửi lệnh.

Chạy:  rithmic-bridge.bat   (hoặc python rithmic-bridge.py)
Cấu hình (tuỳ chọn) trong rithmic.json cạnh file này: url, system, user, app_name, root, exchange, days.
"""
import asyncio, getpass, importlib.util, json, os, ssl, struct, sys, threading, time
from http.server import ThreadingHTTPServer
import websockets

HERE = os.path.dirname(os.path.abspath(__file__))
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

# Reuse tt-bridge's state, minute aggregation and HTTP API (same packet the extension already reads).
_spec = importlib.util.spec_from_file_location("ttb", os.path.join(HERE, "..", "tradingthings", "tt-bridge.py"))
tt = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(tt)

CFG = {"url": "wss://rituz00100.rithmic.com:443", "system": "Rithmic Test", "user": "", "app_name": "TrueVision",
       "app_version": "1.0", "root": "NQ", "exchange": "CME", "days": 3}
if os.path.exists(os.path.join(HERE, "rithmic.json")):
    CFG.update(json.load(open(os.path.join(HERE, "rithmic.json"), encoding="utf-8")))

# ---------------------------------------------------------------- protobuf wire codec (messages are flat)
TID = 154467  # template_id field in every message


def _varint(n):
    n &= (1 << 64) - 1
    out = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        out.append(b | (0x80 if n else 0))
        if not n:
            return bytes(out)


def encode(fields):
    """fields: {field_number: value or list}. int/bool -> varint, float -> double, str -> string."""
    out = bytearray()
    for num, val in fields.items():
        for v in val if isinstance(val, list) else [val]:
            if isinstance(v, float):
                out += _varint(num << 3 | 1) + struct.pack("<d", v)
            elif isinstance(v, (bool, int)):
                out += _varint(num << 3) + _varint(int(v))
            else:
                b = v.encode() if isinstance(v, str) else v
                out += _varint(num << 3 | 2) + _varint(len(b)) + b
    return bytes(out)


def _read_varint(buf, i):
    n = shift = 0
    while True:
        b = buf[i]
        i += 1
        n |= (b & 0x7F) << shift
        shift += 7
        if b < 0x80:
            return n, i


def decode(buf):
    """-> {field_number: [(wire_type, raw)]}"""
    out, i = {}, 0
    while i < len(buf):
        key, i = _read_varint(buf, i)
        num, wt = key >> 3, key & 7
        if wt == 0:
            v, i = _read_varint(buf, i)
        elif wt == 1:
            v, i = buf[i:i + 8], i + 8
        elif wt == 5:
            v, i = buf[i:i + 4], i + 4
        elif wt == 2:
            n, i = _read_varint(buf, i)
            v, i = buf[i:i + n], i + n
        else:
            raise ValueError("wire type %d" % wt)
        out.setdefault(num, []).append((wt, v))
    return out


class Msg:
    def __init__(self, buf):
        self.f = decode(buf)
        self.tid = self.int(TID)

    def ints(self, num):  # varints, packed or not
        out = []
        for wt, v in self.f.get(num, []):
            if wt == 0:
                out.append(v)
            else:
                i = 0
                while i < len(v):
                    n, i = _read_varint(v, i)
                    out.append(n)
        return out

    def doubles(self, num):
        out = []
        for wt, v in self.f.get(num, []):
            out += struct.unpack("<%dd" % (len(v) // 8), v) if wt == 2 else struct.unpack("<d", v)
        return list(out)

    def strs(self, num):
        return [v.decode("utf-8", "replace") for wt, v in self.f.get(num, [])]

    def int(self, num, d=0):
        x = self.ints(num)
        return x[0] if x else d

    def dbl(self, num, d=0.0):
        x = self.doubles(num)
        return x[0] if x else d

    def str(self, num, d=""):
        x = self.strs(num)
        return x[0] if x else d


# field numbers used below (from the .proto files)
USER_MSG, RP_CODE, SYMBOL, EXCHANGE = 132760, 132766, 110100, 110101
SSBOE, USECS = 150100, 150101

# ---------------------------------------------------------------- connection helpers
SSL = ssl.create_default_context(cafile=os.path.join(HERE, "sdk", "0.90.0.0", "etc", "rithmic_ssl_cert_auth_params"))


async def connect():
    return await websockets.connect(CFG["url"], ssl=SSL, max_size=None, ping_interval=None)


async def call(ws, fields):
    await ws.send(encode(fields))


async def login(ws, user, password, infra):
    await call(ws, {TID: 10, 153634: "3.9", USER_MSG: "hello", 131003: user, 130004: password, 130002: CFG["app_name"],
                    131803: CFG["app_version"], 153628: CFG["system"], 153621: infra})
    while True:
        m = Msg(await ws.recv())
        if m.tid == 11:
            rp = m.strs(RP_CODE)
            if rp[:1] != ["0"]:
                raise SystemExit("Đăng nhập Rithmic thất bại: " + " ".join(rp))
            return max(10.0, m.dbl(153633, 60.0))  # heartbeat interval


async def heartbeat(ws, every):
    while True:
        await asyncio.sleep(every * 0.8)
        await call(ws, {TID: 18})


# ---------------------------------------------------------------- history: footprint per minute (template 208/209)
def apply_minute_bar(m, out):
    t = m.int(119100)  # marker = bar time, seconds since epoch
    prices = m.doubles(119216)
    if not t or not prices:
        return
    bid = m.ints(159012) or m.ints(119218)  # traded at bid = sell aggressor
    ask = m.ints(159013) or m.ints(119219)  # traded at ask = buy aggressor
    lv = []
    for k, p in enumerate(prices):
        lv += [p, ask[k] if k < len(ask) else 0, bid[k] if k < len(bid) else 0]
    out.append([t * 1000, m.dbl(100019), m.dbl(100012), m.dbl(100013), m.dbl(100021), lv])


async def load_history(user, password, symbol, until):
    ws = await connect()
    await login(ws, user, password, 3)  # HISTORY_PLANT
    start = until - CFG["days"] * 86400
    total = 0
    while start < until:
        await call(ws, {TID: 208, USER_MSG: "vp", SYMBOL: symbol, EXCHANGE: CFG["exchange"], 119215: 1,
                        153002: int(start), 153003: int(until), 154020: 10000})
        bars = []
        while True:
            m = Msg(await ws.recv())
            if m.tid != 209:
                continue
            if m.f.get(RP_CODE):  # last message of this request
                rp = m.strs(RP_CODE)
                if rp[:1] != ["0"]:
                    print("lịch sử: Rithmic trả lỗi", " ".join(rp))
                break
            apply_minute_bar(m, bars)
        if bars:
            tt.on_flow({"tf": "1m", "bars": bars})
            total += len(bars)
        last = max((b[0] // 1000 for b in bars), default=0)
        if not bars or last + 60 <= start:
            break
        start = last + 60  # next page
    await ws.close()
    print(f"lịch sử: {total} phút footprint ({CFG['days']} ngày)")


# ---------------------------------------------------------------- live: order book + trades (template 156 / 150)
book = {"b": {}, "a": {}}


def apply_book(m):
    if m.int(157608) == 1:  # CLEAR_ORDER_BOOK
        book["b"].clear(), book["a"].clear()
    for side, pf, sf, sf_old in (("b", 154282, 159004, 154283), ("a", 154284, 159006, 154285)):
        prices, sizes = m.doubles(pf), m.ints(sf) or m.ints(sf_old)
        for k, p in enumerate(prices):
            s = sizes[k] if k < len(sizes) else 0
            if s > 0:
                book[side][p] = s
            else:
                book[side].pop(p, None)
    bids = sorted(book["b"].items(), reverse=True)[: tt.LEVELS]
    asks = sorted(book["a"].items())[: tt.LEVELS]
    tt.on_book({"bids": [{"price": p, "size": s} for p, s in bids], "asks": [{"price": p, "size": s} for p, s in asks]})


async def run_live(user, password):
    ws = await connect()
    every = await login(ws, user, password, 1)  # TICKER_PLANT
    await call(ws, {TID: 113, USER_MSG: "fm", SYMBOL: CFG["root"], EXCHANGE: CFG["exchange"], 154352: False})
    symbol = ""
    while not symbol:
        m = Msg(await ws.recv())
        if m.tid == 114:
            symbol = m.str(157095) or m.str(SYMBOL)
            if m.strs(RP_CODE)[:1] != ["0"] or not symbol:
                raise SystemExit("Không lấy được hợp đồng tháng gần cho " + CFG["root"])
    print("hợp đồng:", symbol, CFG["exchange"])
    tt.SYM = CFG["root"]

    live_from = (int(time.time()) // 60) * 60  # minutes before this come from history, after it from live trades
    await load_history(user, password, symbol, live_from)
    with tt.lock:
        tt.S["flow"] = False  # live trades build the minutes from here on

    await call(ws, {TID: 100, USER_MSG: "md", SYMBOL: symbol, EXCHANGE: CFG["exchange"], 100000: 1, 154211: 1 | 4})
    asyncio.create_task(heartbeat(ws, every))
    print("đang nhận sổ lệnh và lệnh khớp live")
    async for raw in ws:
        m = Msg(raw)
        if m.tid == 150:
            if m.int(110121):  # snapshot of the last trade, not a new print
                continue
            ms = m.int(SSBOE) * 1000 + m.int(USECS) // 1000
            if ms < live_from * 1000:
                continue  # ponytail: trades of the minute the bridge started in, before subscribing, are missed
            size = m.int(159008) or m.int(100178)
            side = "Sell" if m.int(112003) == 2 else "Buy"
            tt.on_trade({"price": m.dbl(100006), "size": size, "aggressor": side, "time": ms})
        elif m.tid == 156:
            apply_book(m)
        elif m.tid == 77:
            raise SystemExit("Rithmic đã đăng xuất phiên này (đăng nhập ở nơi khác?)")
        elif m.tid == 75:
            print("Rithmic từ chối:", m.strs(RP_CODE))


async def system_names():
    ws = await connect()
    await call(ws, {TID: 16, USER_MSG: "hello"})
    m = Msg(await ws.recv())
    await ws.close()
    return m.strs(153628)


def main():
    names = asyncio.run(system_names())
    print("hệ thống Rithmic:", ", ".join(names))
    if CFG["system"] not in names:
        raise SystemExit(f"'{CFG['system']}' không có trong danh sách trên, sửa 'system' trong rithmic.json")
    user = CFG["user"] or input("Rithmic user: ").strip()
    password = getpass.getpass("Rithmic password (không hiện khi gõ): ")
    threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", tt.PORT), tt.H).serve_forever, daemon=True).start()
    print(f"extension đọc ở http://127.0.0.1:{tt.PORT}")
    asyncio.run(run_live(user, password))


if __name__ == "__main__":
    main()
