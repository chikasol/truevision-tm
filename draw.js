// Chạy trong trang TradingView: vẽ các study đè lên chart, bám theo trục giá và trục thời gian của TradingView.
(() => {
  // rows: [[dòng, khối lượng]] xếp tăng dần. Trả [dòng thấp, dòng cao, dòng POC] của value area: từ POC nới sang phía nặng hơn.
  function valueArea(rows, pct) {
    let i = 0, tot = 0; rows.forEach((r, n) => { tot += r[1]; if (r[1] > rows[i][1]) i = n; });
    let lo = i, hi = i, acc = rows[i][1];
    while (acc < tot * pct / 100 && (lo > 0 || hi < rows.length - 1)) {
      const a = lo > 0 ? rows[lo - 1][1] : -1, b = hi < rows.length - 1 ? rows[hi + 1][1] : -1;
      acc += b >= a ? rows[++hi][1] : rows[--lo][1];
    }
    return [rows[lo][0], rows[hi][0], rows[i][0]];
  }
  // cells: Map dòng → [mua, bán]. Trả Map dòng → 1 (imbalance mua), -1 (bán), ±2 khi nằm trong chuỗi xếp chồng.
  // Chéo: mua tại một dòng so với bán ở dòng ngay dưới; bán so với mua ở dòng ngay trên.
  function imbalances(cells, o) {
    const out = new Map(), g = (k, i) => (cells.get(k) || [0, 0])[i], s = o.footCmp === 'diag' ? 1 : 0, sg = k => Math.sign(out.get(k) || 0);
    const hit = (a, b) => a >= Math.max(1, o.footVol) && a - b >= o.footDiff && (b > 0 ? a * 100 >= b * o.footRatio : !o.footSkip);
    for (const k of cells.keys()) { if (hit(g(k, 0), g(k - s, 1))) out.set(k, 1); else if (hit(g(k, 1), g(k + s, 0))) out.set(k, -1); }
    for (const [k, v] of [...out]) { const d = Math.sign(v); if (sg(k - 1) === d) continue; let n = 1; while (sg(k + n) === d) n++; if (n >= o.footStack) for (let i = 0; i < n; i++) out.set(k + i, d * 2); }
    return out;
  }
  // Effort (nỗ lực và kết quả): nến có lực gấp X% mức thường mà biên độ (cao trừ thấp) không quá Y% mức thường. rows: [{m,o,h,l,c,v,d}], cũ trước.
  // Vùng là cả nến, từ đỉnh tới đáy. Giá rời vùng về một phía rồi đóng cửa qua phía kia thì vùng hết hạn ở nến đó.
  function effortZones(rows, o) {
    const out = [], med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1] || 0; }, pow = r => o.efBy === 'v' ? r.v : Math.abs(r.d), span = r => r.h - r.l;
    for (let i = Math.min(o.efN, 20); i < rows.length; i++) {
      const r = rows[i], prev = rows.slice(Math.max(0, i - o.efN), i), e = pow(r), b = med(prev.map(span));
      if (!e || e * 100 < med(prev.map(pow)) * o.efX || span(r) * 100 > b * o.efRes) continue;
      let side = 0, end = null;
      for (let j = i + 1; j < rows.length; j++) { const s = rows[j].c > r.h ? 1 : rows[j].c < r.l ? -1 : 0; if (s && side && s !== side) { end = rows[j].m; break; } side = side || s; }
      out.push({ m: r.m, end, h: r.h, l: r.l, n: o.efBy === 'v' ? r.v : r.d, up: r.d >= 0 });
    }
    return out.filter(z => o.efOld || z.end == null).slice(-o.efMax);
  }
  const symRoot = s => String(s).split(':').pop().replace(/^([A-Z0-9]{1,4}?)(\d+!|[FGHJKMNQUVXZ]\d{1,4})$/, '$1'); // NQ1!, MNQZ2026 → gốc; mã perp như HL_HIP3_XYZ_XYZ100 giữ nguyên
  if (typeof window === 'undefined') { module.exports = { valueArea, imbalances, effortZones, symRoot }; return; } // cho test.cjs

  let S = null, B = [], cv = null, top = null; const F = new Map(); // F: phút → [giá, mua, bán, giá, mua, bán…]
  window.addEventListener('message', e => {
    if (e.source !== window || !e.data) return;
    const m = e.data;
    if (m.tr === 'foot') { if (m.reset) F.clear(); for (const [k, c] of m.cells) F.set(k, c); }
    if (m.tr === 'rpdo') replayDo(m);
    if (m.tr === 'geo?') { const was = geoOn; geoOn = m.on; if (m.on && !was) { geoWas = ''; requestAnimationFrame(geo); } }
    if (m.tr === 'bars') B = m.bars;
    if (m.tr === 'l2') { S = m; draw(); }
  });
  setInterval(() => { draw(); replayState(); }, 250); // chart bị kéo/zoom giữa hai lần dữ liệu về

  // Replay dùng Bar Replay của chính TradingView: nến, trục giá và indicator của người dùng cùng lùi về mốc đó.
  // TradingView: chart nằm ngay trong trang. Vest: chart là thư viện TradingView trong một iframe cùng nguồn, tên biến viết thường.
  function chartWin() {
    if (window.TradingViewApi) return window;
    for (const f of document.querySelectorAll('iframe')) try { const w = f.contentWindow; if (w.tradingViewApi && w.document.querySelector('.chart-markup-table.pane')) return w; } catch (_) {}
    return null;
  }
  const chartOf = w => (w.TradingViewApi && w.TradingViewApi.activeChart ? w.TradingViewApi : w.tradingViewApi).activeChart();
  // giá → toạ độ: trang TradingView có sẵn hàm; thư viện trên Vest chỉ cho khoảng giá đang hiện, trục log (mode 1) thì nội suy theo log
  function rangeOf(p) { const m = p.getMainSourcePriceScale(), r = m.getVisiblePriceRange(), log = m.getMode() === 1, f = log ? Math.log : v => v; return { f, log, a: f(r.from), b: f(r.to), H: p.getHeight(), inv: !!(m.isInverted && m.isInverted()) }; }
  function scaleOf(c) {
    const p = c.getPanes()[0], s = p.getRightPriceScales()[0]; if (s && s.priceToCoordinate) return v => s.priceToCoordinate(v);
    const { f, a, b, H, inv } = rangeOf(p);
    return v => { const t = (f(v) - a) / (b - a); return H * (inv ? t : 1 - t); };
  }

  // Vị trí và khoảng giá của chart, gửi theo từng khung hình khi có trang nhờ ('geo?'), chỉ khi có đổi.
  let geoOn = 0, geoWas = '';
  function geo() {
    if (!geoOn) return; let m = { tr: 'geo', h: 0 };
    try { const w = chartWin(), c = chartOf(w), r = w.document.querySelector('.chart-markup-table.pane').getBoundingClientRect(), o = w.frameElement ? w.frameElement.getBoundingClientRect() : { left: 0, top: 0 }, { f, H, ...s } = rangeOf(c.getPanes()[0]), ts = c.getTimeScale(); m = { tr: 'geo', l: o.left + r.left, t: o.top + r.top, w: r.width, h: H, x: r.width - (ts.rightOffset() + .5) * ts.barSpacing(), res: c.resolution(), ...s }; } catch (_) {}
    const k = JSON.stringify(m); if (k !== geoWas) { geoWas = k; window.postMessage(m, location.origin); } requestAnimationFrame(geo);
  }

  let RP = null; const val = x => x && typeof x.value === 'function' ? x.value() : x;
  async function replayState() {
    const s = { tr: 'rp', sym: '', on: false };
    try {
      const w = chartWin(); if (w) { s.sym = symRoot(chartOf(w).symbol()); s.dark = w.document.documentElement.classList.contains('theme-dark'); } if (w !== window) throw 0; // Bar Replay chỉ dùng trên TradingView
      RP = RP || await window.TradingViewApi.replayApi();
      s.can = val(RP.isReplayAvailable()) !== false; s.on = !!val(RP.isReplayStarted());
      if (s.on) Object.assign(s, { t: val(RP.currentDate()) || 0, play: !!val(RP.isAutoplayStarted()), delay: val(RP.autoplayDelay()) });
    } catch (_) {}
    window.postMessage(s, location.origin);
  }
  async function replayDo(m) {
    if (!RP) return;
    try {
      if (m.go) { if (val(RP.isAutoplayStarted())) RP.toggleAutoplay(); await RP.selectDate(m.go * 1000); }
      if (m.delay) RP.changeAutoplayDelay(m.delay);
      if (m.step) RP.doStep();
      if (m.play) RP.toggleAutoplay();
      if (m.stop) { if (val(RP.isAutoplayStarted())) RP.toggleAutoplay(); RP.stopReplay(); }
    } catch (_) {}
    replayState();
  }

  const FONT = '"TR Num","Segoe UI",system-ui,sans-serif';
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = (h, a) => `rgba(${rgb(h)},${a})`, mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t))})`; };
  const ink = h => { const [r, g, b] = rgb(h); return r * .3 + g * .59 + b * .11 > 150 || g > 180 ? '#0b0d11' : '#fff'; };
  const nice = n => [1, 2, 4, 5, 8, 10, 20, 40, 50, 80, 100, 200, 400, 800, 1000].find(v => v >= n) || Math.ceil(n);
  const kilo = n => Math.abs(n) >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(n);

  function draw() {
    const win = chartWin(), doc = win && win.document; if (!win) { if (cv) cv.style.display = 'none'; return; }
    // canvas nằm trong trang chứa chart để menu của chart vẫn nổi lên trên; trong iframe thì vẽ ở ngoài (nơi có font) rồi chép vào
    if (!cv || cv.ownerDocument !== doc || !cv.isConnected) { if (cv) cv.remove(); cv = doc.createElement('canvas'); cv.style.cssText = 'position:fixed;pointer-events:none;z-index:40'; doc.body.appendChild(cv); }
    const pane = doc.querySelector('.chart-markup-table.pane');
    let c, sc, ts;
    try { c = chartOf(win); sc = scaleOf(c); ts = c.getTimeScale(); } catch (_) {}
    const d = S && S.d, o = S && S.opt, sym = c && symRoot(c.symbol());
    // chỉ vẽ khi chart cùng hợp đồng với ATAS (NQ ↔ NQ1!, MNQ1!), nếu không giá không khớp
    if (!pane || !sc || !d || !o.draw || !(sym === d.sym || sym === 'M' + d.sym || sym === d.for)) { cv.style.display = 'none'; return; }
    const r = pane.getBoundingClientRect(), k = devicePixelRatio || 1, W = r.width, H = r.height;
    Object.assign(cv.style, { display: '', left: r.left + 'px', top: r.top + 'px', width: W + 'px', height: H + 'px' });
    if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
    top = doc === document ? cv : top && top !== cv && top.ownerDocument === document ? top : document.createElement('canvas'); if (top !== cv && (top.width !== cv.width || top.height !== cv.height)) { top.width = cv.width; top.height = cv.height; }
    const x = top.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H);
    const dark = doc.documentElement.classList.contains('theme-dark'), deep = h => { const c = rgb(h), l = c[0] * .3 + c[1] * .59 + c[2] * .11; return dark || l < 115 ? h : '#' + c.map(v => Math.round(v * 115 / l).toString(16).padStart(2, '0')).join(''); }, buy = deep(o.buy), sell = deep(o.sell); // màu nhạt chìm trên nền trắng nên làm đậm lại
    const bg = dark ? '#0f1218' : '#ffffff', fg = dark ? '#e6e9ef' : '#1c212b', dimC = dark ? '#8b92a0' : '#5c6474';
    const off = d.off || 0, Y = p => sc(p + off), pt = Math.abs(Y(d.tick) - Y(0)); // px mỗi tick
    if (!(pt > 0)) return;
    const font = (s, w = 500) => { x.font = `${w} ${s}px ${FONT}`; };
    const line = (x0, y0, x1, y1, col, w = 1, dash = []) => { x.strokeStyle = col; x.lineWidth = w; x.setLineDash(dash); x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); x.setLineDash([]); };

    // nến đang hiện: tâm nến tính từ rightOffset và barSpacing, thời gian hỏi TradingView (đúng cả khi có khoảng nghỉ phiên)
    const res = c.resolution(), sec = /^\d+$/.test(res) ? +res * 60 : 0, bs = ts.barSpacing(), bars = [], at = new Map();
    if (sec && bs >= 1) {
      const ro = ts.rightOffset();
      for (let i = Math.floor(-(ro + .5)), px; (px = W - (ro + .5) * bs - i * bs) > -bs; i++) {
        if (px > W + bs) continue;
        const t = ts.coordinateToTime(px); if (t == null) continue;
        const b = { t, x: px }; bars.push(b); for (let q = Math.floor(t / 60); q < (t + sec) / 60; q++) at.set(q, b);
      }
      bars.reverse();
      for (const [q, bv, sv, op, hi, lo, cl] of d.minutes || []) { const b = at.get(q); if (!b) continue;
        if (b.v == null) Object.assign(b, { v: 0, d: 0, o: op, h: hi, l: lo }); b.v += bv + sv; b.d += bv - sv; b.h = Math.max(b.h, hi); b.l = Math.min(b.l, lo); b.c = cl; }
    }
    const has = bars.filter(b => b.v != null);

    if (o.tpo && bars.length && B.length) tpo();
    // Số NQ/ES vẽ lên chart perp (d.for): delta lấy từ NQ, còn thân nến lấy nến perp của chính chart (dữ liệu trong TradingView), không tô nến NQ lệch giá
    let pb = null;
    if (o.dbars && d.for) try { const s = c._chartWidget.model().mainSeries().bars(); pb = new Map(); for (let i = s.firstIndex(); i <= s.lastIndex(); i++) { const v = s.valueAt(i); if (v) pb.set(v[0], v); } } catch (_) { pb = null; }
    if (o.dbars && (!d.for || pb) && !o.foot && bs >= 2) for (const b of has) { // nến tô theo |delta| / khối lượng
      const v = d.for ? pb.get(b.t) : [0, b.o, b.h, b.l, b.c], Yb = d.for ? sc : Y; if (!v || v[1] == null) continue; // cầu ATAS bản cũ không có giá mở/đóng
      const [, bo, bh, bl, bc] = v, t = Math.min(1, Math.abs(b.d) / Math.max(1, b.v) * 100 / o.dbFull), w = Math.max(1, Math.round(bs * .8)), yo = Yb(bo), yc = Yb(bc), cx = Math.round(b.x), y = Math.min(yo, yc), h = Math.max(1, Math.abs(yo - yc));
      x.fillStyle = mix(o.dbWeak, b.d >= 0 ? buy : sell, t); x.fillRect(cx - .5, Yb(bh), 1, Math.max(1, Yb(bl) - Yb(bh))); x.fillRect(cx - w / 2, y, w, h);
      if (o.dbOut && w > 3) { x.strokeStyle = fg; x.lineWidth = 1; x.strokeRect(cx - w / 2 + .5, y + .5, w - 1, Math.max(1, h - 1)); }
    }
    if (o.foot) footprint();
    if (o.effort && sec) effort();
    const R0 = d.profile && d.profile.length ? d.profile : null, PV = o.profile && R0 ? profile() : 0, PX = o.dprof && R0 ? dprofile(PV) : PV; // bề rộng profile đã chiếm ở mép phải

    if (o.levels && d.levels) { // mốc phiên trước và phiên đêm
      font(11); x.textBaseline = 'bottom'; let ly = -99, lx = 0; // hai mốc sát nhau: nhãn sau lùi sang trái
      for (const [name, p] of d.levels.slice().sort((a, b) => b[1] - a[1])) { const y = Math.round(Y(p)) + .5; if (!o['lv' + name] || y < 0 || y > H) continue;
        line(0, y, W - PX - 12, y, hex(o.lvC, .75), o.lvW, name[0] === 'O' ? [4, 4] : []);
        const t = o.lvPx ? name + '  ' + p.toFixed(d.dec || 2) : name; x.fillStyle = dark ? o.lvC : fg; lx = (y - ly < 14 ? lx - 12 : W - PX - 16) - x.measureText(t).width; ly = y; x.fillText(t, lx, y - 2); }
    }
    if (o.walls && d.bids) { // các mức lệnh chờ lớn bất thường trong sổ lệnh
      const all = d.bids.concat(d.asks).map(l => l[1]).sort((a, b) => a - b), med = all[all.length >> 1] || 1;
      font(11); x.textBaseline = 'middle';
      for (const [side, col] of [[d.asks, deep(o.wallAsk)], [d.bids, deep(o.wallBid)]])
        for (const [p, v] of side) { if (v < med * o.wallX || v < o.wallMin) continue; const y = Y(p); if (y < 0 || y > H) continue;
          line(W - PX - 110, y, W - PX - 12, y, col, Math.min(4, 1 + v / (med * 6)), [5, 3]); x.fillStyle = col; x.fillText(v, W - PX - 114 - x.measureText(v).width, y); }
    }
    if (o.delta && has.length) { // áp lực mua/bán ở đáy chart
      const DH = o.deltaH, base = Math.round(H - DH / 2 - 4) + .5, n = o.deltaAvg, v = has.map((b, i) => { const s = has.slice(Math.max(0, i - n + 1), i + 1); return s.reduce((a, q) => a + q.d, 0) / s.length; });
      // một nến đột biến không được ép dẹt các cột còn lại: thang theo phân vị 95, cột vượt thì chạm trần
      const abs = v.map(Math.abs).sort((a, b) => a - b), mx = Math.max(1, abs[Math.floor(abs.length * .95)] || 0), w = Math.max(1, bs > 4 ? Math.round(bs) - 1 : bs);
      x.fillStyle = hex(bg, .7); x.fillRect(0, H - DH - 8, W - PX, DH + 8); line(0, base, W - PX, base, hex(dimC, .35));
      font(10); x.textAlign = 'center';
      has.forEach((b, i) => { const h = DH / 2 * Math.min(1, Math.abs(v[i]) / mx), up = v[i] >= 0, y = up ? base - h : base; if (b.x > W - PX) return;
        x.fillStyle = hex(up ? buy : sell, o.deltaOp / 100); x.fillRect(b.x - w / 2, y, w, h); if (o.deltaOut && w > 2) { x.strokeStyle = fg; x.lineWidth = 1; x.strokeRect(b.x - w / 2 + .5, y, w - 1, h); }
        if (o.deltaNum && bs >= 34) { x.fillStyle = fg; x.textBaseline = up ? 'top' : 'bottom'; x.fillText(kilo(Math.round(v[i])), b.x, up ? base + 2 : base - 2); } });
      x.textAlign = 'left'; x.fillStyle = dimC; x.textBaseline = 'top'; font(11); x.fillText('Tape', 8, H - DH - 6);
    }
    if (o.cvd && d.minutes && d.minutes.length && has.length && sec) { // CVD: delta cộng dồn theo phút, về 0 lúc 18:00 New York; mỗi nến lấy giá trị phút cuối của nó
      const now = new Date(), nyOff = Math.round((new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' })) - new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }))) / 6e4); // ponytail: lệch giờ NY lấy theo hôm nay, sai một phiên quanh ngày đổi giờ
      const cum = new Map(); let cv = 0, sk = null;
      for (const [q, bv, sv] of [...d.minutes].sort((a, b) => a[0] - b[0])) { const k = Math.floor((q + nyOff + 360) / 1440); if (k !== sk) { sk = k; cv = 0; } cv += bv - sv; cum.set(q, cv); }
      const vals = has.map(b => { for (let q = Math.floor((b.t + sec) / 60) - 1; q >= Math.floor(b.t / 60); q--) if (cum.has(q)) return cum.get(q); return null; }), ok = vals.filter(v => v != null);
      if (ok.length) {
        const CH = o.cvdH, bot = H - 6 - (o.delta ? o.deltaH + 8 : 0), topY = bot - CH; let lo = 0, hi = 0; for (const v of ok) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
        const Yc = v => bot - (v - lo) / ((hi - lo) || 1) * CH, z = Math.round(Yc(0)) + .5, cUp = '#4da3ff', cDn = dimC;
        x.fillStyle = hex(bg, .7); x.fillRect(0, topY - 4, W - PX, CH + 8); line(0, z, W - PX, z, hex(dimC, .35));
        if (o.cvdMode === 'hist') { const w = Math.max(1, bs > 4 ? Math.round(bs) - 1 : bs); has.forEach((b, i) => { const v = vals[i]; if (v == null || b.x > W - PX) return; const y = Yc(v); x.fillStyle = hex(v >= 0 ? cUp : cDn, .85); x.fillRect(b.x - w / 2, Math.min(y, z), w, Math.max(1, Math.abs(y - z))); }); }
        else { x.strokeStyle = cUp; x.lineWidth = 1.5; x.lineJoin = 'round'; x.beginPath(); let st = false; has.forEach((b, i) => { const v = vals[i]; if (v == null || b.x > W - PX) return; if (st) x.lineTo(b.x, Yc(v)); else x.moveTo(b.x, Yc(v)); st = true; }); x.stroke(); }
        x.textAlign = 'left'; x.fillStyle = dimC; x.textBaseline = 'top'; font(11); x.fillText('CVD ' + kilo(Math.round(ok[ok.length - 1])), 8, topY - 2);
      }
    }
    if (o.big && d.big) { font(10, 600); x.textAlign = 'center'; x.textBaseline = 'middle';
      for (const [ms, p, v, side] of d.big) {
        if (v < o.bigMin || o.bigSide === 'buy' && side || o.bigSide === 'sell' && !side) continue;
        const b = at.get(Math.floor(ms / 60000)); if (!b) continue;
        const y = Y(p), rad = o.bigSize / 100 * Math.min(18, 3.5 + Math.sqrt(v) / 1.5), col = side ? sell : buy;
        x.beginPath(); x.arc(b.x, y, rad, 0, 7); x.fillStyle = hex(col, o.bigOp / 100); x.fill();
        if (o.bigOut) { x.strokeStyle = bg; x.lineWidth = 1; x.stroke(); }
        if (o.bigNum && rad >= 8) { x.fillStyle = ink(col); x.fillText(v, b.x, y + .5); }
      } x.textAlign = 'left'; }
    if (top !== cv) { const q = cv.getContext('2d'); q.clearRect(0, 0, cv.width, cv.height); q.drawImage(top, 0, 0); }

    // gom mức giá thành dòng cao ít nhất px điểm ảnh
    function binned(px) {
      const st = Math.max(1, Math.ceil(px / pt)), bins = new Map();
      for (const [p, b, s] of R0) { const q = Math.floor(p / d.tick / st + 1e-9), a = bins.get(q) || [0, 0]; a[0] += b; a[1] += s; bins.set(q, a); }
      return { st, rh: st * pt, bins };
    }
    // viền bậc thang của khối lượng (xanh trong value area) bám trục giá, bên trong tách phần mua và phần bán
    function profile() {
      const { st, rh, bins } = binned(o.profRow);
      const qs = [...bins.keys()].sort((a, b) => a - b), va = valueArea(qs.map(q => [q, bins.get(q)[0] + bins.get(q)[1]]), o.profVa);
      const yTop = q => Y((q + 1) * st * d.tick), vis = qs.filter(q => yTop(q) < H && yTop(q) + rh > 0); if (!vis.length) return 0;
      let mx = 1; for (const q of vis) mx = Math.max(mx, bins.get(q)[0] + bins.get(q)[1]);
      const PW = Math.min(o.profW, W * .3), R = W - 1, inV = q => q >= va[0] && q <= va[1], len = q => { const a = bins.get(q) || [0, 0]; return PW * (a[0] + a[1]) / mx; };
      if (o.profFill === 'split') for (const q of vis) { const [b, s] = bins.get(q), w = len(q), wb = w * b / ((b + s) || 1), al = inV(q) ? 1 : .5; x.fillStyle = hex(buy, .62 * al); x.fillRect(R - wb, yTop(q), wb, rh + .3); x.fillStyle = hex(sell, .42 * al); x.fillRect(R - w, yTop(q), w - wb, rh + .3); }
      if (o.profFill === 'one') for (const q of vis) { x.fillStyle = hex(inV(q) ? '#4da3ff' : fg, inV(q) ? .14 : .06); x.fillRect(R - len(q), yTop(q), len(q), rh + .3); }
      if (o.profDelta) {
        const ax = Math.round(R - gap) + .5;
        for (const q of vis) { const [b, s] = bins.get(q), w = DW * Math.min(1, Math.abs(b - s) / md); x.fillStyle = hex(b >= s ? buy : sell, .85); x.fillRect(ax - w, yTop(q) + .25, w, Math.max(1, rh - .5)); }
        line(ax, Math.max(0, yTop(vis[vis.length - 1])), ax, Math.min(H, yTop(vis[0]) + rh), hex(buy, .8));
      }
      if (o.profOut) { // từ trên xuống, mỗi dòng một bước ngang rồi một đoạn đứng; hết dữ liệu thì kéo về trục
        let px = R - len(vis[vis.length - 1] + 1); x.lineWidth = o.profOutW; x.lineJoin = 'round';
        for (let q = vis[vis.length - 1]; q >= vis[0] - 1; q--) { const end = q < vis[0], nx = R - len(q), y = yTop(q); x.strokeStyle = inV(q) || inV(q + 1) ? '#4da3ff' : hex(fg, .7);
          x.beginPath(); x.moveTo(px, y); x.lineTo(nx, y); if (!end) x.lineTo(nx, y + rh); x.stroke(); px = nx; }
      }
      if (o.profVaL) for (const [y, n] of [[yTop(va[1]), 'VAH'], [yTop(va[0]) + rh, 'VAL']]) { line(R - PW, y, R, y, hex('#4da3ff', .85), 1, [4, 3]); font(10); x.fillStyle = '#4da3ff'; x.textBaseline = n === 'VAH' ? 'bottom' : 'top'; x.fillText(n, R - PW, n === 'VAH' ? y - 2 : y + 2); }
      if (o.profPoc) { const y = yTop(va[2]) + rh / 2; line(R - PW, y, R, y, hex(fg, .55), 1, [2, 3]); font(10); x.fillStyle = fg; x.textBaseline = 'bottom'; x.fillText('POC', R - PW, y - 2); }
      return PW + 4;
    }
    // delta theo giá: cột riêng, đứng bên trái Volume by Price
    function dprofile(used) {
      const { st, rh, bins } = binned(o.dpRow), yT = q => Y((q + 1) * st * d.tick), vis = [...bins.keys()].filter(q => yT(q) < H && yT(q) + rh > 0).sort((a, b) => a - b); if (!vis.length) return used;
      const net = q => bins.get(q)[0] - bins.get(q)[1], abs = vis.map(q => Math.abs(net(q))).sort((a, b) => a - b), md = Math.max(1, abs[Math.floor(abs.length * .97)] || 0); // một mức đột biến không được ép dẹt phần còn lại
      const two = o.dpMode === 'two', DW = Math.min(o.dpW, W * .15), ax = Math.round(W - 1 - used - Math.min(o.dpGap, W * .4) - (two ? DW : 0)) + .5, num = o.dpNum && rh >= 11;
      for (const q of vis) {
        const v = net(q), w = DW * Math.min(1, Math.abs(v) / md), h = Math.max(1, rh - .5), X = two && v >= 0 ? ax : ax - w, y = yT(q) + .25; if (!v) continue;
        x.fillStyle = hex(v > 0 ? buy : sell, .85); x.fillRect(X, y, w, h); if (o.dpOut && h > 2) { x.strokeStyle = fg; x.lineWidth = 1; x.strokeRect(X + .5, y + .5, Math.max(0, w - 1), h - 1); }
        if (num) { font(Math.min(11, rh - 2)); x.textBaseline = 'middle'; x.textAlign = two && v >= 0 ? 'left' : 'right'; x.fillStyle = fg; x.fillText(kilo(Math.round(v)), two && v >= 0 ? X + w + 3 : X - 3, y + h / 2 + .5); x.textAlign = 'left'; }
      }
      line(ax, Math.max(0, yT(vis[vis.length - 1])), ax, Math.min(H, yT(vis[0]) + rh), hex(dimC, .8));
      return W - ax + DW + (num ? 26 : 0) + 4;
    }
    // nến của khung đang xem dựng lại từ bảng phút, kể cả phần đã kéo khỏi màn hình, để vùng không đổi khi cuộn chart
    function effort() {
      const tf = sec / 60, g = new Map(); for (const [q, bv, sv, op, hi, lo, cl] of d.minutes || []) { const m = Math.floor(q / tf) * tf, b = g.get(m); if (op == null) continue; if (!b) g.set(m, { m, o: op, h: hi, l: lo, c: cl, v: bv + sv, d: bv - sv }); else { b.h = Math.max(b.h, hi); b.l = Math.min(b.l, lo); b.c = cl; b.v += bv + sv; b.d += bv - sv; } }
      const rows = [...g.values()].slice(0, -1); if (!bars.length) return; // nến đang chạy chưa tính
      const X = m => { const b = at.get(m); return b ? b.x - bs / 2 : m * 60 < bars[0].t ? 0 : null; };
      for (const z of effortZones(rows, o)) {
        const a = X(z.m), e = z.end == null ? W : X(z.end), y = Y(z.h), h = Math.max(2, Y(z.l) - y), col = z.up ? buy : sell; if (a == null || !e || y > H || y + h < 0) continue;
        x.fillStyle = hex(col, o.efOp / 100); x.fillRect(a, y, e - a, h); if (o.efOut) { x.strokeStyle = hex(col, .8); x.lineWidth = 1; x.strokeRect(a + .5, y + .5, e - a, h - 1); }
        if (o.efNum) { font(10, 600); x.textBaseline = 'bottom'; x.fillStyle = dark ? col : fg; x.fillText('E ' + (o.efBy === 'd' && z.n > 0 ? '+' : '') + kilo(z.n), Math.max(a, 0) + 3, y - 1); }
      }
    }

    function tpo() {
      const st = nice(Math.ceil(3 / pt)), rh = st * pt, days = new Map(), vd = new Map(), row = p => Math.floor(p / d.tick / st + 1e-9), yT = q => Y((q + 1) * st * d.tick), al = o.tpoOp / 100;
      for (const [m, hi, lo, day] of B) { let g = days.get(day); if (!g) days.set(day, g = { a: m, b: m, br: new Map() }); g.b = m; const i = Math.floor(m / +o.tpoMin), e = g.br.get(i); if (e) { e[0] = Math.max(e[0], hi); e[1] = Math.min(e[1], lo); } else g.br.set(i, [hi, lo]); }
      for (const b of bars) for (const [day, g] of days) if (b.t / 60 > g.a - sec / 60 && b.t / 60 <= g.b) { const e = vd.get(day) || [b.x, b.x]; e[0] = Math.min(e[0], b.x); e[1] = Math.max(e[1], b.x); vd.set(day, e); break; }
      for (const [day, [x0, x1]] of vd) {
        const cnt = new Map(); for (const [hi, lo] of days.get(day).br.values()) for (let q = row(lo); q <= row(hi); q++) cnt.set(q, (cnt.get(q) || 0) + 1);
        const rows = [...cnt].sort((a, b) => a[0] - b[0]), va = valueArea(rows, o.tpoVa), mx = Math.max(...rows.map(q => q[1])), L = x0 - bs / 2, w = Math.max(4, x1 - x0 + bs - 2);
        x.fillStyle = hex(o.tpoC, al * .25); x.fillRect(L, yT(va[1]), w, yT(va[0]) + rh - yT(va[1]));
        for (const [q, n] of rows) { x.fillStyle = hex(o.tpoC, q >= va[0] && q <= va[1] ? al : al * .55); x.fillRect(L, yT(q), w * n / mx, rh + .3); }
        if (o.tpoOut) { x.beginPath(); x.moveTo(L, yT(rows[rows.length - 1][0])); for (const [q, n] of rows.slice().reverse()) { x.lineTo(L + w * n / mx, yT(q)); x.lineTo(L + w * n / mx, yT(q) + rh); } x.lineTo(L, yT(rows[0][0]) + rh); x.strokeStyle = o.tpoC; x.lineWidth = 1; x.stroke(); }
        if (o.tpoPoc) line(L, yT(va[2]) + rh / 2, L + w, yT(va[2]) + rh / 2, fg);
      }
    }

    function footprint() {
      if (bs < 8) { font(12); x.fillStyle = dimC; x.textBaseline = 'top'; (x.font = '500 12px "TR Sans","Segoe UI",sans-serif'), x.fillText(o.lang === 'en' ? 'Footprint: zoom in to show' : 'Footprint: phóng to chart để hiện', 8, 64); return; }
      const st = o.footRow === 'fixed' ? o.footTick : nice(Math.ceil(13 / pt)), rh = st * pt, w = bs * .9, text = w >= 34 && rh >= 10, fs = Math.min(11, rh - 2, w / 5.2), yT = q => Y((q + 1) * st * d.tick);
      for (const b of has.slice(-o.footN)) {
        const cells = new Map(); for (let q = Math.floor(b.t / 60); q < (b.t + sec) / 60; q++) { const f = F.get(q) || []; for (let i = 0; i < f.length; i += 3) { const key = Math.floor(f[i] / d.tick / st + 1e-9), a = cells.get(key) || [0, 0]; a[0] += f[i + 1]; a[1] += f[i + 2]; cells.set(key, a); } }
        if (!cells.size) continue;
        const ks = [...cells.keys()].sort((a, b) => a - b), tot = q => cells.get(q)[0] + cells.get(q)[1], va = valueArea(ks.map(q => [q, tot(q)]), o.footVa), imb = imbalances(cells, o), L = b.x - w / 2;
        const md = Math.max(1, ...ks.map(q => Math.abs(cells.get(q)[0] - cells.get(q)[1]))), top = yT(ks[ks.length - 1]), bot = yT(ks[0]) + rh;
        x.fillStyle = bg; x.fillRect(L - 3, top - 1, w + 6, bot - top + 2); // che nến gốc
        for (const q of ks) { const [bv, sv] = cells.get(q), dl = bv - sv, y = yT(q), t = .12 + .78 * Math.abs(dl) / md, im = imb.get(q) || 0;
          x.fillStyle = mix(bg, dl >= 0 ? buy : sell, t); x.fillRect(L, y + .5, w, rh - 1);
          if (Math.abs(im) === 2) { x.fillStyle = im > 0 ? buy : sell; x.fillRect(im > 0 ? L + w + 1 : L - 3, y, 2, rh); } // chuỗi imbalance xếp chồng
          if (o.footPoc && q === va[2]) { x.strokeStyle = fg; x.lineWidth = 1; x.strokeRect(L + .5, y + 1, w - 1, rh - 2); }
          if (!text) continue;
          const ty = y + rh / 2 + .5, put = (s, px, al, wt) => { font(fs, wt); x.textAlign = al; x.fillText(s, px, ty); };
          x.textBaseline = 'middle'; x.fillStyle = t > .5 ? ink(dl >= 0 ? buy : sell) : fg;
          if (o.footText === 'ba') { put(sv, b.x - 5, 'right', im < 0 ? 800 : 500); put(bv, b.x + 5, 'left', im > 0 ? 800 : 500); x.globalAlpha = .6; put('×', b.x, 'center', 400); x.globalAlpha = 1; }
          else put(o.footText === 'd' ? dl : bv + sv, b.x, 'center', im ? 800 : 500); }
        line(L - 1.5, yT(va[1]), L - 1.5, yT(va[0]) + rh, hex(dimC, .9)); // value area của nến
        if (o.footSum && text) { x.textAlign = 'center'; x.textBaseline = 'top'; font(10, 600); x.fillStyle = b.d >= 0 ? buy : sell; x.fillText(kilo(b.d), b.x, bot + 3); font(10, 400); x.fillStyle = dimC; x.fillText(kilo(b.v), b.x, bot + 15); }
        x.textAlign = 'left';
      }
    }
  }
})();
