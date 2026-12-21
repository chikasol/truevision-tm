// Nguồn Vest Markets: lệnh khớp và sổ lệnh công khai của chính trang Vest, không cần key. Trả về cùng dạng gói với cầu ATAS X.
// Mỗi mã trên Vest có cỡ hợp đồng khác nhau, nên khối lượng quy về đơn vị 10 nghìn đô.
const trVestPack = {
  size: v => v >= 10 ? Math.round(v) : Math.max(.1, Math.round(v * 10) / 10),
  // Một lệnh thị trường khớp qua nhiều mức thành nhiều dòng cùng số thứ tự: gom lại thành một lệnh. Trả [ms, giá bình quân, cỡ, 1 nếu bán], cũ trước.
  orders(rows, tick) {
    const m = new Map();
    for (const r of rows) { const u = r.quoteQty / 1e4, k = r.id.split(':').slice(-2)[0] + r.side, a = m.get(k); if (a) { a[1] += r.price * u; a[2] += u; } else m.set(k, [r.time, r.price * u, u, r.side === 'sell' ? 1 : 0]); }
    return [...m.values()].map(a => [a[0], +(Math.round(a[1] / a[2] / tick) * tick).toFixed(6), a[2], a[3]]).sort((a, b) => a[0] - b[0]);
  },
  // cộng các dòng khớp vào bảng phút; M: phút → { o, h, l, c, t0, t1, p: giá → [mua, bán] }. Trả các phút vừa đổi.
  add(M, rows) {
    const hit = new Set(), n = r => { const [a, b] = r.id.split(':').slice(-2); return a * 1000 + +b; }; // cùng mili giây thì xếp theo số thứ tự, vì lịch sử trả mới trước
    for (const r of rows.slice().sort((a, b) => a.time - b.time || n(a) - n(b))) {
      const q = Math.floor(r.time / 6e4), p = +r.price, u = r.quoteQty / 1e4; let b = M.get(q); hit.add(q);
      if (!b) M.set(q, b = { o: p, h: p, l: p, c: p, t0: r.time, t1: r.time, p: new Map() });
      if (r.time < b.t0) { b.t0 = r.time; b.o = p; } if (r.time >= b.t1) { b.t1 = r.time; b.c = p; }
      b.h = Math.max(b.h, p); b.l = Math.min(b.l, p);
      const a = b.p.get(p) || [0, 0]; a[r.side === 'sell' ? 1 : 0] += u; b.p.set(p, a);
    }
    return hit;
  },
  // nến 30 phút [ms, o, h, l, c] (mới trước) → bảng ngày cho trPack.levels: đỉnh, đáy, đóng cửa từ 9:30 đến 16:00 New York
  rth(rows) {
    const m = new Map();
    for (const [ms, , h, l, c] of rows.slice().reverse()) { const s = trTime.ny(ms / 1000), hm = s.slice(11); if (hm < '09:30' || hm >= '16:00') continue; const d = s.slice(0, 10), a = m.get(d); if (a) { a.h = Math.max(a.h, h); a.l = Math.min(a.l, l); a.c = c; } else m.set(d, { h, l, c }); }
    return [...m].map(([trade_date, rth]) => ({ trade_date, rth }));
  },
  // chênh giá giữa hai sàn: trung vị hiệu giá đóng cửa của các phút chung gần nhất
  basis(a, b) { const m = new Map(a), d = b.filter(x => m.has(x[0])).slice(-30).map(x => m.get(x[0]) - x[1]).sort((x, y) => x - y); return d.length ? d[d.length >> 1] : null; }
};
if (typeof chrome === 'undefined' || !chrome.runtime) { if (typeof module !== 'undefined') module.exports = { trVestPack }; }

const trVest = (() => {
  const API = 'https://api-gateway.hz.vestmarkets.com/', memo = new Map(); let L = null, k = 0, err = '';
  const get = p => fetch(API + p).then(r => r.ok ? r.json() : null).catch(() => null);
  function cached(p, ttl) { const c = memo.get(p); if (c && Date.now() < c.until) return c.v; const e = { until: Infinity }; memo.set(p, e); return e.v = get(p).then(j => { e.until = Date.now() + (j ? ttl : 10000); return j; }); }
  const kl = (sym, iv, ttl) => cached(`v2/klines?symbol=${sym}&interval=${iv}`, ttl).then(j => ((j && j.data) || []).map(r => r.slice(0, 6).map(Number)));
  const closes = async sym => (await kl(sym, '1m', 30000)).map(r => [r[0] / 6e4, r[4]]).sort((a, b) => a[0] - b[0]);

  function eat(S, rows, live) { // mọi lệnh khớp đi qua đây đúng một lần
    for (const q of trVestPack.add(S.M, rows)) S.dirty.add(q);
    for (const o of trVestPack.orders(rows, S.tick)) {
      if (o[2] >= 50) S.big.push([o[0], o[1], Math.round(o[2]), o[3]]);
      if (live) { S.tape.push([++S.seq, o[0], o[1], trVestPack.size(o[2]), o[3]]); if (S.tape.length > 3000) S.tape.splice(0, 1000); }
    }
  }
  function open(S) {
    if (S !== L) return;
    const w = S.ws = new WebSocket('wss://ws.hz.vestmarkets.com/ws?version=1.0&xwebsocketserver=restserver0'), say = (method, params) => w.readyState === 1 && w.send(JSON.stringify({ method, params, id: Date.now() }));
    let t0 = 0; const ping = setInterval(() => say('PING', []), 20000);
    // mốc nối: dòng trước mốc lấy từ lịch sử, dòng sau mốc lấy từ luồng trực tiếp, nên không đếm trùng và không hụt
    const join = t => { t0 = t; S.todo.unshift([S.last || S.start, t]); S.last = t; fill(S); };
    w.onopen = () => { say('SUBSCRIBE', [`${S.sym}@depth_${S.step}`, `${S.sym}@trades_batch`]); setTimeout(() => { if (!t0 && w.readyState === 1) join(Date.now() - 2000); }, 8000); };
    w.onmessage = e => {
      let j; try { j = JSON.parse(e.data); } catch (_) { return; }
      if (S !== L) return w.close();
      const ch = String(j.channel);
      if (ch.startsWith(S.sym + '@depth')) { const f = l => l.map(([p, q]) => [+p, Math.max(1, Math.round(p * q / 1e4))]); S.bids = f(j.data.bids); S.asks = f(j.data.asks); S.at = Date.now(); }
      if (ch === S.sym + '@trades_batch') {
        const rows = [].concat(j.data); if (!rows.length) return; S.at = Date.now();
        if (!t0) join(Math.max(...rows.map(r => r.time)));
        const fresh = rows.filter(r => r.time > t0); eat(S, fresh, true); for (const r of fresh) S.last = Math.max(S.last, r.time);
      }
    };
    w.onclose = () => { clearInterval(ping); setTimeout(() => open(S), 3000); };
  }
  // Nạp lịch sử từ mới về cũ. Vest cho 200 lệnh gọi mỗi phút dùng chung với chính trang web, nên ở đây chỉ dùng khoảng một nửa.
  async function fill(S) {
    if (S.busy) return; S.busy = true;
    while (S === L && S.todo.length) {
      const job = S.todo[0], [from, to] = job, j = await get(`v3/trades?symbol=${S.sym}&limit=1000&endTime=${to}`);
      if (S !== L) break;
      if (!Array.isArray(j)) { await new Promise(r => setTimeout(r, 5000)); continue; }
      const old = j.length ? j[j.length - 1].time : 0, end = j.length < 1000 || old <= from || old === to;
      // trang có thể cắt ngang một mili giây: bỏ mili giây cuối, trang sau lấy lại trọn vẹn
      eat(S, j.filter(r => r.time > from && r.time <= to && (end || r.time > old)), false); S.big.sort((a, b) => a[0] - b[0]);
      if (end) S.todo.splice(S.todo.indexOf(job), 1); else job[1] = old;
      S.reach = end ? from : old; if (!S.todo.length) keep(S);
      await new Promise(r => setTimeout(r, document.hidden ? 1500 : 600));
    }
    S.busy = false;
  }
  // Giữ lại phần đã nạp, F5 không phải tải lại cả phiên. Chỉ một mã, chỉ phiên hiện tại.
  function keep(S) { if (S !== L || S.todo.length || !S.last) return; chrome.storage.local.set({ vestday: { sym: S.sym, date: S.date, last: S.last, big: S.big, M: [...S.M].map(([q, b]) => [q, b.o, b.h, b.l, b.c, b.t0, b.t1, [...b.p].flatMap(([p, a]) => [p, +a[0].toFixed(3), +a[1].toFixed(3)])]) } }).catch(() => {}); S.kept = Date.now(); }

  async function start(sym) {
    const info = await cached('v3/exchangeInfo', 36e5), m = info && (Array.isArray(info) ? info : info.symbols || []).find(s => s.symbol === sym); if (!m) return null;
    const date = trTime.tradeDate(Date.now() / 1000), S = { sym, step: m.defaultTickSize, tick: +m.defaultTickSize, dec: m.priceDecimals, name: m.displaySymbol || sym, date, start: trTime.epoch(date, '18:00') * 1000, rev: 'v' + ++k, M: new Map(), dirty: new Set(), big: [], tape: [], seq: 0, sent: 0, bids: [], asks: [], todo: [], last: 0, at: Date.now(), heavy: 0, bars: 0, kept: Date.now(), reach: 0 };
    const c = (await chrome.storage.local.get('vestday').catch(() => ({}))).vestday;
    if (c && c.sym === sym && c.date === date) { S.last = c.last; S.big = c.big; for (const [q, o, h, l, cl, t0, t1, p] of c.M) { const b = { o, h, l, c: cl, t0, t1, p: new Map() }; for (let i = 0; i < p.length; i += 3) b.p.set(p[i], [p[i + 1], p[i + 2]]); S.M.set(q, b); S.dirty.add(q); } }
    return S;
  }
  let wait = null;
  async function live(sym, refresh, fresh) {
    if (!L || L.sym !== sym || trTime.tradeDate(Date.now() / 1000) !== L.date) { // đổi mã hoặc sang phiên mới
      if (wait === sym) return 'same'; wait = sym;
      const S = await start(sym); wait = null; if (!S) { err = T('Vest không trả dữ liệu cho mã này.'); return null; }
      if (L && L.ws) L.ws.close(); L = S; open(S); fresh = true;
    }
    const S = L, now = Date.now();
    if (now - S.at > 30000 && S.ws.readyState !== 1) { err = T('Mất kết nối tới Vest. Đang nối lại…'); return null; }
    if (now - S.kept > 60000) keep(S);
    const o = { sym, name: S.name, unit: '$10K', tick: S.tick, dec: S.dec, bids: S.bids, asks: S.asks, px: 0, tape: S.tape.filter(t => t[0] > (fresh ? 0 : S.sent)), seq: S.seq }; S.sent = S.seq;
    o.load = S.todo.length && S.reach ? trTime.ny(S.reach / 1000).slice(11) : '';
    if (fresh) { S.rev = 'v' + ++k; S.bars = 0; S.heavy = 0; for (const q of S.M.keys()) S.dirty.add(q); }
    if (now - S.heavy < refresh && !fresh) return o;
    S.heavy = now; const R = Math.round, qs = [...S.M.keys()].sort((a, b) => a - b), prof = new Map(), low = S.start / 6e4;
    o.minutes = qs.map(q => { const b = S.M.get(q); let bv = 0, sv = 0; for (const [p, a] of b.p) { bv += a[0]; sv += a[1]; const e = prof.get(p) || [0, 0]; e[0] += a[0]; e[1] += a[1]; prof.set(p, e); } return [q, R(bv), R(sv), b.o, b.h, b.l, b.c]; });
    o.profile = [...prof].map(([p, a]) => [p, R(a[0]), R(a[1])]);
    o.foot = [...S.dirty].sort((a, b) => a - b).map(q => [q, [...S.M.get(q).p].flatMap(([p, a]) => [p, R(a[0]), R(a[1])])]); S.dirty.clear();
    o.rev = S.rev; o.big = S.big.slice(-6000);
    if (now - S.bars > 3e5) {
      S.bars = now; const [m30, m5] = await Promise.all([kl(sym, '30m', 18e5), kl(sym, '5m', 3e5)]);
      S.days = trVestPack.rth(m30); S.on = m30.filter(r => r[0] >= S.start).map(r => [r[0] / 6e4, 0, 0, r[1], r[2], r[3], r[4]]);
      o.bars = m5.reverse().map(r => [r[0] / 6e4, r[2], r[3], Math.floor((Date.parse(trTime.ny(r[0] / 1000).replace(' ', 'T') + ':00Z') / 36e5 + 6) / 24)]);
    }
    // đỉnh đáy phiên đêm: nến 30 phút cho phần chưa nạp tới, bảng phút cho phần mới nhất
    o.levels = trPack.levels(S.days, S.date, S.on.concat(o.minutes.filter(m => m[0] >= low)));
    return o;
  }
  const info = async sym => { const j = await cached('v3/exchangeInfo', 36e5), m = j && (Array.isArray(j) ? j : j.symbols || []).find(s => s.symbol === sym); return m ? { name: m.displaySymbol || sym, tick: +m.minTickSize || +m.defaultTickSize, dec: m.priceDecimals, size: m.sizeDecimals, fee: +m.takerFee || 0 } : null; };
  const bars = (sym, iv) => kl(sym, iv, 20000).then(r => r.slice().reverse().slice(0, -1).map(x => [x[2], x[3], x[4]]));
  return { live, closes, info, bars, stop() { const w = L && L.ws; if (L) keep(L); L = null; if (w) w.close(); }, get err() { return err; } };
})();

// E8 Markets: chart là perp HIP-3 trên Hyperliquid (HL_HIP3_XYZ_XYZ100 = xyz:XYZ100). Dữ liệu công khai, không cần key.
const trHL = (() => {
  const coin = sym => String(sym).replace(/^HL_HIP3_([A-Z0-9]+)_/, (_, d) => d.toLowerCase() + ':'), MS = { '1m': 6e4, '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5, '4h': 144e5, '1d': 864e5 };
  const ask = body => fetch('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'omit', body: JSON.stringify(body) }).then(r => r.ok ? r.json() : null).catch(() => null);
  const candles = (sym, iv, n) => ask({ type: 'candleSnapshot', req: { coin: coin(sym), interval: iv, startTime: Date.now() - n * MS[iv] } }).then(a => Array.isArray(a) ? a : []);
  const mid = async sym => { const c = coin(sym), j = await ask({ type: 'allMids', dex: c.split(':')[0] }); return j && +j[c] || 0; };
  // Hyperliquid: giá tối đa 5 chữ số có nghĩa và tối đa 6 − szDecimals chữ số lẻ
  const tickOf = (px, szDec) => Math.max(10 ** (Math.floor(Math.log10(px)) - 4), 10 ** -(6 - szDec));
  let meta = null;
  async function info(sym) {
    const c = coin(sym); meta = meta || ask({ type: 'meta', dex: c.split(':')[0] }); const [m, px] = await Promise.all([meta, mid(sym)]), u = m && m.universe.find(x => x.name === c); if (!m) meta = null; if (!u || !px) return null;
    const tick = tickOf(px, u.szDecimals); return { name: c.split(':')[1], tick, dec: Math.max(0, -Math.floor(Math.log10(tick) + 1e-9)), size: u.szDecimals, fee: 0 }; // phí của tài khoản E8 không công bố
  }
  return { coin, tickOf, mid, info, closes: sym => candles(sym, '1m', 60).then(a => a.map(c => [c.t / 6e4, +c.c])), bars: (sym, iv) => candles(sym, iv, 150).then(a => a.slice(0, -1).map(c => [+c.h, +c.l, +c.c])) };
})();
if (typeof chrome === 'undefined' || !chrome.runtime) { if (typeof module !== 'undefined') module.exports.trHL = trHL; }
