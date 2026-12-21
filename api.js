// Nguồn API orderflow (không bật trong bản này), trả về cùng dạng gói với cầu ATAS X. Key nằm ở bg.js, không bao giờ xuống trang.
const trTime = (() => {
  const TZ = { timeZone: 'America/New_York' };
  const ny = t => new Date(t * 1000).toLocaleString('sv-SE', TZ).slice(0, 16); // 'YYYY-MM-DD HH:MM' giờ New York
  return {
    ny,
    tradeDate: t => ny(t + 6 * 3600).slice(0, 10), // phiên futures mở 18:00 tối hôm trước
    // ngày giao dịch + giờ NY → giây epoch; từ 18:00 trở đi thuộc tối hôm trước
    epoch(date, hm) {
      let u = Date.parse(date + 'T' + hm + ':00Z'); if (hm >= '18:00') u -= 864e5;
      return (2 * u - Date.parse(ny(u / 1000).replace(' ', 'T') + ':00Z')) / 1000;
    }
  };
})();
const trPack = {
  big: r => [r[0] * 1000, r[4], r[3], r[2] === 'sell' ? 1 : 0],
  frame: f => [f[0] / 60, (f[6] + f[7]) / 2, (f[6] - f[7]) / 2, f[2], f[3], f[4], f[5]],
  cells: (t, lv) => [t / 60, lv.flatMap(l => [l[0], l[2], l[1]])], // API ghi [giá, bid, ask]; bên mình [giá, mua, bán]
  profile(foot) {
    const m = new Map();
    for (const [, c] of foot) for (let i = 0; i < c.length; i += 3) { const a = m.get(c[i]); if (a) { a[1] += c[i + 1]; a[2] += c[i + 2]; } else m.set(c[i], [c[i], c[i + 1], c[i + 2]]); }
    return [...m.values()];
  },
  // mốc phiên trước từ bảng ngày; đỉnh đáy phiên đêm chỉ tính từ các phút đã qua, để replay không lộ trước
  levels(days, date, minutes) {
    const p = days.filter(d => d.trade_date < date && d.rth).pop(), open = trTime.epoch(date, '09:30') / 60, on = minutes.filter(m => m[0] < open && m[0] >= open - 930);
    return [...(p ? [['PDH', p.rth.h], ['PDL', p.rth.l], ['PDC', p.rth.c]] : []), ...(on.length ? [['ONH', Math.max(...on.map(m => m[4]))], ['ONL', Math.min(...on.map(m => m[5]))]] : [])];
  },
  bars: rows => rows.map(r => [r[0] / 60, r[3], r[4], Math.floor((Date.parse(r[1].replace(' ', 'T') + ':00Z') / 36e5 + 6) / 24), r[6], r[7]]),
  // phần của một phiên đã diễn ra tới giây t (tính cả giây t)
  cut(day, t) { let n = 0; while (n < day.minutes.length && day.minutes[n][0] * 60 + 60 <= t + 1) n++; return { n, big: day.big.filter(b => b[0] < (t + 1) * 1000) }; }
};
if (typeof chrome === 'undefined' || !chrome.runtime) { if (typeof module !== 'undefined') module.exports = { trTime, trPack }; }

const trApi = (() => {
  let err = '', L = null, retry = 0, R = null, k = 0; const memo = new Map();
  async function get(p) {
    const j = await chrome.runtime.sendMessage({ of: p }).catch(() => null);
    if (j && j.ok) { err = ''; return j; }
    err = T((j && j.err) || 'Không gọi được API.'); return null;
  }
  // nhớ kết quả trong ttl mili giây; lỗi thì 10 giây sau mới hỏi lại
  function cached(p, ttl) { const c = memo.get(p); if (c && Date.now() < c.until) return c.v; const e = { until: Infinity }; memo.set(p, e); return e.v = get(p).then(j => { e.until = Date.now() + (j ? ttl : 10000); return j; }); }
  const days = sym => cached('replay?symbol=' + sym, 6e4).then(j => (j && j.days) || []);
  const levels = sym => cached('levels?symbol=' + sym, 18e5).then(j => (j && j.days) || []);
  const bars = sym => cached(`bars?symbol=${sym}&tf=5&limit=5000`, 3e5).then(j => j ? trPack.bars(j.rows) : []);
  async function day(sym, date, done) {
    const j = await cached(`replay?symbol=${sym}&date=${date}`, done ? 36e5 : 6e4); if (!j) return null;
    return j.pack = j.pack || { tick: j.tick, minutes: j.frames.map(trPack.frame), foot: j.frames.map(f => trPack.cells(f[0], f[9])), big: j.big.map(trPack.big) };
  }

  async function replay(sym, t, fresh) { // fresh: bảng chưa giữ gì, gửi lại từ đầu
    const date = trTime.tradeDate(t), list = await days(sym), meta = list.find(d => d.date === date);
    if (!meta) { if (list.length) err = T('Replay có các phiên {l}.', { l: list.map(d => d.date.slice(8) + '/' + d.date.slice(5, 7)).reverse().join(', ') }); return null; }
    const d = await day(sym, date, meta.complete); if (!d) return null;
    const { n, big } = trPack.cut(d, t), same = !fresh && R && R.key === sym + date && n >= R.n;
    if (same && n === R.n && t === R.t) return 'same';
    if (!same) R = { key: sym + date, rev: 'r' + ++k, n: 0, slot: 0 };
    const from = R.n, slot = Math.floor(t / 300), minutes = d.minutes.slice(0, n), end = minutes[n - 1], o = { sym, tick: d.tick, bids: [], asks: [], px: end ? end[6] : 0, tapeAll: big, minutes, big, rev: R.rev, foot: d.foot.slice(from, n), profile: trPack.profile(d.foot.slice(0, n)), levels: trPack.levels(await levels(sym), date, minutes) };
    if (slot !== R.slot) o.bars = (await bars(sym)).filter(b => b[0] * 60 + 300 <= t + 1);
    Object.assign(R, { n, t, slot }); return o;
  }

  async function live(sym, refresh, fresh) {
    const now = Date.now();
    if (!L || L.sym !== sym || now - L.heavy > 36e5) {
      if (now < retry) return null;
      retry = now + 10000;
      const list = await days(sym); if (!list.length) return null;
      const cur = await day(sym, list[0].date, false), prev = list[1] && await day(sym, list[1].date, true); if (!cur) return null;
      L = { sym, date: list[0].date, rev: 'l' + ++k, tick: cur.tick, minutes: [...(prev ? prev.minutes : []), ...cur.minutes], foot: [...(prev ? prev.foot : []), ...cur.foot], big: [...(prev ? prev.big : []), ...cur.big], first: cur.minutes.length ? cur.minutes[0][0] : 0, t: now / 1000 - 60, seq: 0, light: 0, heavy: 0, bids: [], asks: [], bars: 0 };
      return { ...base(), ...await heavy(L.foot) };
    }
    if (fresh) { L.rev = 'l' + ++k; L.bars = 0; return { ...base(), ...await heavy(L.foot) }; }
    if (now - L.heavy >= refresh) {
      const last = L.minutes.length ? L.minutes[L.minutes.length - 1][0] : Math.floor(now / 6e4) - 5, lb = L.big.length ? L.big[L.big.length - 1][0] : now - 36e5;
      const [f, b] = await Promise.all([get(`footprint?symbol=${sym}&limit=240&from=${last * 60}`), get(`big?symbol=${sym}&limit=1000&from=${(lb / 1000).toFixed(3)}`)]);
      L.heavy = now;
      if (b) L.big.push(...b.rows.map(trPack.big).filter(x => x[0] > lb));
      if (f && f.bars.length) {
        if (trTime.tradeDate(f.bars[f.bars.length - 1].t) !== L.date) { L = null; retry = 0; memo.clear(); return 'same'; } // sang phiên mới: nạp lại từ đầu
        const m0 = f.bars[0].t / 60, cells = f.bars.map(x => trPack.cells(x.t, x.levels));
        while (L.minutes.length && L.minutes[L.minutes.length - 1][0] >= m0) { L.minutes.pop(); L.foot.pop(); } // phút đang chạy được ghi lại
        L.minutes.push(...f.bars.map(x => trPack.frame([x.t, 0, x.open, x.high, x.low, x.close, x.volume, x.delta]))); L.foot.push(...cells);
        return { ...base(), ...await heavy(cells) };
      }
    }
    if (now - L.light >= 2000) { // 2 lệnh gọi mỗi 2 giây; giới hạn của API là 120 lệnh mỗi phút
      L.light = now;
      const [t, b] = await Promise.all([get(`tape?symbol=${sym}&limit=2000&from=${L.t.toFixed(3)}`), get(`book?symbol=${sym}&depth=60`)]);
      if (b) { L.bids = b.bids; L.asks = b.asks; }
      const rows = t ? t.rows.filter(r => r[0] > L.t) : [];
      if (rows.length) L.t = rows[rows.length - 1][0];
      return { ...base(), tape: rows.map(r => [++L.seq, r[0] * 1000, r[1], r[2], r[3] === 'sell' ? 1 : 0]), seq: L.seq };
    }
    return 'same';
  }
  const base = () => ({ sym: L.sym, tick: L.tick, bids: L.bids, asks: L.asks, px: 0, tape: [], seq: L.seq });
  async function heavy(cells) {
    L.heavy = Date.now(); const o = { minutes: L.minutes, big: L.big.slice(-4000), rev: L.rev, foot: cells, profile: trPack.profile(L.foot.filter(f => f[0] >= L.first)), levels: trPack.levels(await levels(L.sym), L.date, L.minutes) };
    if (Date.now() - L.bars > 3e5) { L.bars = Date.now(); o.bars = await bars(L.sym); }
    return o;
  }
  const book = sym => cached(`book?symbol=${sym}&depth=60`, 2000);
  return { days, replay, live, book, forget() { L = R = null; retry = 0; err = ''; memo.clear(); }, get err() { return err; } };
})();
