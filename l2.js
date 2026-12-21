// Cột Time & Sales + DOM ladder ghim mép trái (dữ liệu từ ATAS X), và chuyển dữ liệu cho draw.js vẽ lên chart.
(() => {
  const ROW = 16, host = document.createElement('div'), root = host.attachShadow({ mode: 'open' });
  const ico = d => `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${d}</svg>`;
  const PIN = ico('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>'), FLOAT = ico('<rect x="3" y="3" width="13" height="13" rx="2"/><path d="M20 8v12H8"/>');
  root.innerHTML = `<style>${TR_GLASS}
*{box-sizing:border-box}
:host{all:initial;position:fixed;z-index:2147482990;left:0;top:0;bottom:0;padding:8px!important;box-sizing:border-box!important}
:host(.right){left:auto;right:0}:host(.float){left:64px;top:90px;bottom:auto;height:600px;padding:0!important}:host(.off){display:none}
.amb{position:absolute;inset:0;overflow:hidden;background:var(--page)}:host(.float) .amb{display:none}
.amb::before,.amb::after{content:"";position:absolute;width:130%;height:46%;border-radius:50%;filter:blur(60px)}
.amb::before{left:-50%;top:-12%;background:var(--buy);opacity:.34}.amb::after{right:-60%;bottom:-8%;background:var(--sell);opacity:.2}
.w{height:100%;display:flex;flex-direction:column;padding:6px 6px 4px;font:500 11px/${ROW}px "TR Sans","Segoe UI",system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#c9cfda}
.h{display:flex;align-items:center;gap:2px;height:38px;flex:none;padding:0 4px 0 10px;user-select:none}
:host(.float) .h{cursor:grab;touch-action:none}:host(.float) .h:active{cursor:grabbing}.h b{font-size:14px;font-weight:600;letter-spacing:-.01em;color:#fff}.id{margin:0 6px 0 7px}.px{flex:1;font:700 14px "TR Num","TR Sans",sans-serif;letter-spacing:-.03em;color:#fff;white-space:nowrap;overflow:hidden}.px small{font-size:11px;font-weight:500;color:#b4bbc8}
.dot{width:6px;height:6px;flex:none;border-radius:50%;background:#ff6b78}.dot.on{background:#3ddc97;box-shadow:0 0 8px #3ddc97}
.id{line-height:15px}.id .sym{display:block}.st{display:flex;align-items:center;gap:4px;font-size:10px;line-height:12px;color:#c3c9d4}.st em{font-style:normal}.st.rpl em{color:#ffd08a}.mk{flex:none;padding:3px 8px;border-radius:9px;font-size:11px;font-weight:600;color:#fff;background:rgba(255,255,255,.16)}.mk:hover{background:rgba(255,255,255,.26)}
.ib{display:grid;place-items:center;flex:none;width:26px;height:26px;border-radius:50%;color:#dfe3ea}.ib:hover{background:rgba(255,255,255,.15);color:#fff}.ib[aria-pressed=true]{background:var(--acc);color:var(--inkb)}
.bar{display:flex;align-items:center;gap:8px;height:34px;flex:none;padding:0 6px 0 10px;color:#c3c9d4;white-space:nowrap}
.seg{display:flex;flex:1;gap:1px;padding:2px;border-radius:10px;background:rgba(0,0,0,.28)}.seg button{flex:1;text-align:center;padding:3px 0;border-radius:8px;color:#c9cfda}.seg button:hover{background:rgba(255,255,255,.12);color:#fff}.seg button[aria-pressed=true]{background:var(--acc);color:var(--inkb);font-weight:600;box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}
.rp{display:none;flex-wrap:wrap;align-items:center;gap:6px;flex:none;margin:2px 4px 4px;padding:7px 8px;border-radius:12px;background:rgba(255,255,255,.08);color:#c3c9d4}.rp.on{display:flex}.rc{display:contents}.brk{flex-basis:100%;height:0}.rp b{flex:1;font-weight:600;color:#fff;white-space:nowrap}
.rt{all:unset;width:64px;padding:0 7px;border-radius:8px;line-height:24px;color:#fff;background:rgba(0,0,0,.3);color-scheme:dark}.go{padding:4px 12px;border-radius:9px;background:var(--acc);color:var(--inkb);font-weight:600}.go.alt{background:rgba(255,255,255,.16);color:#fff}.go:hover{filter:brightness(1.12)}.go[disabled]{opacity:.4;cursor:default}.rp .seg{flex:none}.rp .seg button{padding:2px 8px}
.msg{padding:14px 12px;color:#ffd9dc;font-size:13px;line-height:1.5;font-weight:400}
.cols{flex:1;display:flex;gap:6px;min-height:0}
.tp,.ld{overflow:hidden;border-radius:12px;background:rgba(6,8,12,.44)}.tp{flex:none}.ld{flex:1;min-width:0}
.sh{display:flex;justify-content:space-between;align-items:center;height:28px;padding:0 5px 0 9px;color:#c3c9d4}
select{all:unset;cursor:pointer;padding:0 8px;border-radius:8px;line-height:22px;color:#fff;background:rgba(255,255,255,.12)}select:hover{background:rgba(255,255,255,.2)}select option{background:#171b23;color:#fff}.rd{line-height:24px;background:rgba(0,0,0,.3)}
.hd,.r{display:grid;padding:0 8px;white-space:nowrap}.hd{color:#bcc3cf;font-weight:400;height:20px;line-height:19px}.hd span{text-align:right}
.r{height:${ROW}px;font-family:"TR Num","TR Sans",sans-serif;letter-spacing:0}.r>span{position:relative;text-align:right;overflow:hidden}
.hd .t{text-align:left}.r>.t{text-align:left;color:#b0b7c4;font-weight:400}
.buy{color:var(--buyt)}.sell{color:var(--sellt)}.bigt{font-weight:600}.bigt.buy{background:var(--buy);color:var(--inkb)}.bigt.sell{background:var(--sell);color:var(--inks)}.bigt>.t{color:inherit}
.wait{padding:8px;white-space:normal;color:#b4bbc8;font-weight:400}
.r i{position:absolute;top:1px;bottom:1px}.r em{position:relative;font-style:normal}
.v em{color:#fff;padding-right:4px;text-shadow:0 0 3px rgba(0,0,0,.7)}.v .s{background:var(--sell);opacity:.4}.v .b{background:var(--buy);opacity:var(--bo)}
.p{color:#c3c9d4;padding-right:5px}.p.ten{color:#fff;font-weight:700}.cur{background:rgba(255,255,255,.1)}.cur .p{background:#fff;color:#0b0d11;font-weight:700;border-radius:3px}
.bd em{padding-right:4px;color:#fff}.bd i{right:0;background:var(--sell);opacity:.42}.r>.ak{text-align:left}.ak em{padding-left:4px;color:#fff}.ak i{left:0;background:var(--buy);opacity:var(--bo)}.bd em,.ak em{text-shadow:0 0 3px rgba(0,0,0,.7)}
.d{border-left:1px solid rgba(255,255,255,.14);margin-left:8px}.d i{left:0}.d .b{background:var(--buy);opacity:var(--bo)}.d .s{background:var(--sell);opacity:.42}.d em{color:#e3e7ee;text-shadow:0 0 3px rgba(0,0,0,.7)}
.ft span{flex:1;font:500 11px/22px "TR Num","TR Sans",sans-serif;letter-spacing:0}.ft .f2{text-align:right}.wm{font-weight:600;color:#fff}.ft{display:flex;justify-content:space-between;flex:none;height:22px;line-height:22px;padding:0 10px;color:#b4bbc8;font-weight:400}
</style><style id="g"></style><i class="amb"></i><div class="w glass">${TR_LAYERS}<div class="h">${trLogo(18)}<span class="id"><b class="sym">Orderflow</b><span class="st" role="status"><i class="dot"></i><em></em></span></span><span class="px"></span><button class="mk" data-a="mk" hidden></button><button class="ib" data-a="rp" data-tt="Replay" aria-pressed="false">${ico('<path d="M11 6l-7 6 7 6zM20 6l-7 6 7 6z"/>')}</button><button class="ib" data-a="set" data-tt="Cài đặt">${ico('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>')}</button><button class="ib" data-a="swap">${ico('<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>')}</button><button class="ib" data-a="ticket">${ico('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/>')}</button><button class="ib" data-a="pin"></button><button class="ib" data-a="hide" data-tt="Ẩn bảng">${ico('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>
<div class="bar"><span>Big Trades ≥</span><div class="seg bigs" role="group" data-al="Lọc nhanh Big Trades"></div></div>
<div class="rp" role="group" aria-label="Replay"><select class="rd" data-al="Phiên"></select><input class="rt" type="time" value="09:30" data-al="Giờ New York"><span>NY</span><button class="go" data-a="go" data-t="Tua đến"></button><span class="rn"></span>
<div class="rc"><span class="brk"></span><button class="ib" data-a="play"></button><button class="ib" data-a="step" data-tt="Tới một nến">${ico('<path d="M6 5l9 7-9 7zM18 5v14"/>')}</button><b class="rw"></b><div class="seg" role="group" data-al="Tốc độ">${[[1000, '1x'], [300, '3x'], [200, '5x'], [100, '10x']].map(([v, n]) => `<button data-dl="${v}">${n}</button>`).join('')}</div><button class="go alt" data-a="stop" data-t="Thoát"></button></div></div>
<div class="msg" role="status" hidden></div>
<div class="cols"><div class="tp"><div class="sh"><span>T&amp;S</span><select data-s="tapeMin" data-al="Time and Sales chỉ hiện từ bao nhiêu lot"></select></div><div class="hd"></div><div class="tb"></div></div>
<div class="ld"><div class="sh"><span class="imb"></span><select data-s="step" data-al="Số tick mỗi dòng của DOM"></select></div><div class="hd"></div><div class="lb"></div></div></div>
<div class="ft"><span class="f1"></span><b class="wm">The Range</b><span class="f2"></span></div></div>`;
  const tab = document.createElement('button'); // nút mở lại khi bảng bị ẩn
  tab.innerHTML = trLogo(18) + '<span style="display:block;margin-top:5px;text-align:center">DOM</span>';
  tab.style.cssText = 'all:initial;position:fixed;left:0;top:72%;z-index:2147482990;padding:10px 8px;font:600 11px "Segoe UI",system-ui,sans-serif;color:#fff;background:rgba(20,24,33,.72);backdrop-filter:blur(14px) saturate(170%);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 0 0 1px rgba(255,255,255,.12),0 4px 16px rgba(0,0,0,.35);border-radius:0 12px 12px 0;cursor:pointer;display:none';
  const css = document.createElement('style'), $ = q => root.querySelector(q);
  let opt = TR_DEFAULTS(), ui = { hide: 0, pos: null, win: null }, width = 0;
  let seq = 0, tape = [], last = null, fullAt = 0, barsAt = 0, rev = 0, foot = 0, fails = 0, shown = false, had = false, source = '', hasKey = false, why = '';
  let chart = { sym: '', on: false }, rpOpen = false, rpSig = ''; const ROOT = { NQ: 'NQ', MNQ: 'NQ', ES: 'ES', MES: 'ES', ...(TR_VEST && { 'NDX-USD-PERP': 'NQ', 'SPX-USD-PERP': 'ES' }), ...(TR_E8 && { HL_HIP3_XYZ_XYZ100: 'NQ', HL_HIP3_XYZ_SP500: 'ES' }) }; // API chỉ có NQ và ES, mã micro dùng chung giá
  const NYT = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit' }), num = n => n.toLocaleString(trLang === 'en' ? 'en-US' : 'vi-VN');
  const OPT = TR_E8 ? 'l2opt_e8' : 'l2opt'; // Vest và E8 chung extension: mỗi sàn một bộ cài đặt, nguồn số không lẫn nhau
  const save = () => chrome.storage.local.set({ [OPT]: opt, l2ui: ui });
  const px = v => (+v).toFixed(last && last.dec || 2), off = { v: null, at: 0 };
  const set = o => { Object.assign(opt, o); trLang = opt.lang; save(); layout(); render(); send(); };
  const askKey = async s => { hasKey = !!await chrome.runtime.sendMessage({ ofkey: s }).catch(() => false); };
  const win = trSettings({ get: () => opt, set, moved: p => { ui.win = p; save(); }, key: { has: () => hasKey, save: async s => {
    await askKey(s); trApi.forget(); if (source !== 'atas') use('');
    if (!hasKey) return T('Đã xoá key.');
    const me = await chrome.runtime.sendMessage({ of: 'me' }).catch(() => null);
    return me && me.ok ? T('Key chạy được, hết hạn {d} (giờ New York).', { d: me.expires_ny }) : T((me && me.err) || 'Không kiểm tra được key.');
  } } }), put = o => { set(o); win.refresh(); };

  const plan = null;
  const picks = k => { const v = opt[k], l = TR_FIELDS[k][6]; return l.includes(v) ? l : [...l, v].sort((a, b) => a - b); }; // số tự gõ thành thêm một nút
  function layout() { // ghim thì chừa hẳn một cột ở mép trái hoặc phải của TradingView
    const pinned = opt.side !== 'float', right = opt.side === 'right';
    const tw = opt.tapeTime ? 168 : 108, dw = 16 + (opt.domVol ? 72 : 0) + 64 + 84 + (opt.domDelta ? 66 : 0);
    width = opt.dom || opt.tape || rpOpen ? Math.max(346, (opt.tape ? tw : 0) + (opt.dom ? dw : 0) + (opt.tape && opt.dom ? 6 : 0) + 12) + (pinned ? 16 : 0) : 0;
    const on = shown && had && !ui.hide && width > 0, dock = on && pinned, dark = chart.dark ?? document.documentElement.classList.contains('theme-dark');
    host.classList.toggle('off', !on); tab.style.display = shown && !on ? '' : 'none'; tab.title = T('Mở bảng Orderflow (The Range)');
    host.classList.toggle('float', !pinned); host.classList.toggle('right', right); Object.assign(tab.style, right ? { left: 'auto', right: 0, borderRadius: '12px 0 0 12px' } : { left: 0, right: 'auto', borderRadius: '0 12px 12px 0' }); host.style.width = width + 'px';
    const lift = h => trInk(h) === '#fff' ? `color-mix(in srgb,${h} 72%,#fff)` : h; // màu đậm làm chữ thì pha sáng lên cho đọc được trên kính tối
    for (const e of [host, win.host, ...(plan ? [plan.host] : [])]) for (const [k, v] of Object.entries({ buy: opt.buy, sell: opt.sell, buyt: lift(opt.buy), sellt: lift(opt.sell), acc: opt.buy, bo: trInk(opt.buy) === '#fff' ? .72 : .45, inkb: trInk(opt.buy), inks: trInk(opt.sell), ga: (dark ? .94 - opt.glass * .0078 : .97 - opt.glass * .0058).toFixed(3), br: dark ? 1.3 : .5, page: dark ? '#0a0e15' : '#dfe4ec' })) e.style.setProperty('--' + k, v);
    if (!pinned && ui.pos) { const p = trClamp(ui.pos[0], ui.pos[1], width); host.style.left = p[0] + 'px'; host.style.top = p[1] + 'px'; } else host.style.left = host.style.top = '';
    $('.tp').hidden = !opt.tape; $('.ld').hidden = !opt.dom; $('.tp').style.width = opt.dom ? tw + 'px' : '100%';
    $('#g').textContent = `.tp .hd,.tp .r{grid-template-columns:${opt.tapeTime ? '56px ' : ''}1fr 32px}.ld .hd,.ld .r{grid-template-columns:${opt.domVol ? '72px ' : ''}64px 42px 42px${opt.domDelta ? ' 1fr' : ''}}`;
    $('.tp .hd').innerHTML = (opt.tapeTime ? `<span class="t">${T('Giờ')}</span>` : '') + `<span>${T('Giá')}</span><span class="un">Lot</span>`;
    $('.ld .hd').innerHTML = (opt.domVol ? '<span>Volume</span>' : '') + `<span style="padding-right:5px">${T('Giá')}</span><span style="padding-right:4px">Bid</span><span style="text-align:left;padding-left:4px">Ask</span>` + (opt.domDelta ? '<span>Delta</span>' : '');
    $('.bigs').innerHTML = picks(bigK()).map(n => `<button data-big="${n}" aria-pressed="${!!opt.big && n === opt[bigK()]}">${n}</button>`).join('');
    for (const [k, t] of [['tapeMin', '≥ {n} lot'], ['step', '{n} tick']]) $(`[data-s=${k}]`).innerHTML = picks(k).map(n => `<option value="${n}" ${n === opt[k] ? 'selected' : ''}>${T(t, { n })}</option>`).join('');
    for (const e of root.querySelectorAll('[data-t]')) e.textContent = T(e.dataset.t);
    for (const e of root.querySelectorAll('[data-al]')) e.setAttribute('aria-label', T(e.dataset.al));
    for (const e of root.querySelectorAll('[data-tt]')) { e.title = T(e.dataset.tt); e.setAttribute('aria-label', e.title); }
    const pin = $('[data-a=pin]'); pin.innerHTML = pinned ? FLOAT : PIN; pin.title = T(pinned ? 'Thả nổi' : 'Ghim vào mép'); pin.setAttribute('aria-label', pin.title);
    const sw = $('[data-a=swap]'); sw.hidden = !pinned; sw.title = T(right ? 'Chuyển bảng sang trái' : 'Chuyển bảng sang phải'); sw.setAttribute('aria-label', sw.title);
    const tk = $('[data-a=ticket]'); tk.hidden = !TR_VEST; tk.title = T(opt.ticket ? 'Ẩn cột đặt lệnh của Vest' : 'Hiện cột đặt lệnh của Vest'); tk.setAttribute('aria-label', tk.title); tk.setAttribute('aria-pressed', String(!opt.ticket));
    const mk = $('[data-a=mk]'), vs = opt.src === 'vest'; mk.hidden = true; $('[data-a=rp]').hidden = TR_PERP; mk.textContent = vs ? 'Vest' : 'CME'; mk.title = T('Đang xem {a}. Bấm để sang {b}.', vs ? { a: 'Vest', b: 'CME' } : { a: 'CME', b: 'Vest' });
    if (plan) plan.layout(chart.sym);
    if (on) { const b = $('.w').getBoundingClientRect(); trRim(root, Math.round(b.width), Math.round(b.height)); }
    replayBar();
    win.place(right ? innerWidth - (dock ? width : 30) - 832 : (dock ? width : on ? host.getBoundingClientRect().right : 30) + 12);
    const want = (dock ? `body{margin-${opt.side}:${width}px!important;width:calc(100vw - ${width}px)!important}` : '') + (TR_VEST && !opt.ticket ? ':has(>#account-health){display:none!important}' : ''); // cột chứa ô đặt lệnh và Account Health
    if (css.textContent !== want) { css.textContent = want; window.dispatchEvent(new Event('resize')); }
  }
  root.addEventListener('change', e => { const k = e.target.dataset.s; if (k) put({ [k]: trClean(k, e.target.value) }); });
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const { a, big } = b.dataset;
    if (big) { put(opt.big && +big === opt[bigK()] ? { big: 0 } : { big: 1, [bigK()]: +big }); $(`[data-big="${big}"]`)?.focus(); } // bấm lại nút đang chọn thì tắt
    if (a === 'rp') { rpOpen = !rpOpen; rpSig = ''; layout(); replayBar(); render(); if (rpOpen && !hasKey) win.open('general'); }
    if (a === 'go') { const d = $('.rd').value, hm = $('.rt').value; if (d && hm) post({ tr: 'rpdo', go: trTime.epoch(d, hm) }); }
    if (a === 'play' || a === 'step' || a === 'stop') post({ tr: 'rpdo', [a]: 1 });
    if (b.dataset.dl) post({ tr: 'rpdo', delay: +b.dataset.dl });
    if (a === 'set') win.isOpen ? win.close() : win.open();
    if (a === 'pin') { if (opt.side === 'float') put({ side: ui.last || 'left' }); else { ui.last = opt.side; put({ side: 'float' }); } }
    if (a === 'swap') put({ side: opt.side === 'right' ? 'left' : 'right' });
    if (a === 'ticket') put({ ticket: !opt.ticket });
    if (a === 'mk') put({ src: opt.src === 'vest' ? 'auto' : 'vest' });
    if (a === 'hide') { ui.hide = 1; win.close(); save(); layout(); }
  });
  tab.addEventListener('click', () => { ui.hide = 0; save(); layout(); render(); if (!had) { win.isOpen ? win.close() : win.open('general'); } else if (!width) win.isOpen ? win.close() : win.open('add'); });
  // TradingView bắt phím trên trang để đổi mã/khung giờ: chặn từ window để phím gõ trong bảng không lọt ra
  for (const t of ['keydown', 'keypress', 'keyup']) window.addEventListener(t, e => {
    if (e.target !== host && e.target !== win.host && !(plan && e.target === plan.host)) return;
    if (t === 'keydown' && e.key === 'Escape' && win.isOpen) win.close();
    e.stopPropagation();
  }, true);
  window.addEventListener('resize', () => { if (shown) { layout(); render(); } });
  trDrag($('.h'), host, () => opt.side === 'float', p => { ui.pos = p; save(); layout(); });

  const post = m => window.postMessage(m, location.origin);
  const bigK = () => source === 'vest' ? 'bigV' : 'bigMin'; // số Vest tính theo 10 nghìn đô nên có ngưỡng riêng
  function send() { post({ tr: 'l2', d: last, opt: { ...opt, bigMin: opt[bigK()] } }); }
  window.addEventListener('message', e => { if (e.source === window && e.data && e.data.tr === 'rp') { const was = chart.sym, dk = chart.dark; chart = e.data; if (shown && (was !== chart.sym || dk !== chart.dark)) layout(); replayBar(); } });
  function use(name) { if (name === source) return; source = name; setTimeout(layout); tape = []; last = null; seq = rev = foot = fullAt = barsAt = fails = 0; } // đổi nguồn thì bỏ hết số cũ, không trộn
  function take(d) { // gói dữ liệu từ nguồn nào cũng đi qua đây
    fails = 0; why = ''; if (!had) { had = true; layout(); }
    if (d.tapeAll) tape = d.tapeAll.slice(-600).map((b, i) => [i, ...b]);
    else { if (d.seq < seq) tape = []; seq = d.seq; tape = tape.concat(d.tape).slice(-600); }
    if (TR_PERP && source !== 'vest') { d.for = chart.sym; basis(chart.sym); } // số CME vẽ lên chart perp: dời theo chênh giá
    const { foot: cells, bars: list, tape: _t, tapeAll: _a, ...rest } = d;
    if (cells) { post({ tr: 'foot', reset: d.rev !== rev, cells }); rev = d.rev; if (cells.length) foot = cells[cells.length - 1][0]; }
    if (list) { barsAt = Date.now(); post({ tr: 'bars', bars: list }); }
    last = Object.assign({}, last, rest, TR_PERP && source !== 'vest' ? { off: off.sym === chart.sym ? off.v : null } : {}); // lần hỏi nhẹ không có profile, minutes, big, levels: giữ bản trước
    render(); send();
  }
  function none(text) { if (last || why !== text) { last = null; tape = []; rev = foot = fullAt = barsAt = 0; why = text; render(); send(); } return shown ? 2000 : 8000; }
  async function basis(sym) { // 30 giây tính lại một lần; chưa tính được thì chưa vẽ
    if (off.sym === sym && Date.now() - off.at < 30000) return; if (off.sym !== sym) off.v = null; off.sym = sym; off.at = Date.now();
    const a = await (TR_E8 ? trHL.closes(sym) : trVest.closes(sym)), v = last && last.minutes ? trVestPack.basis(a, last.minutes.map(m => [m[0], m[6]])) : null;
    if (off.sym !== sym) return; if (v == null) off.at = Date.now() - 28000; else off.v = v;
  }
  async function vestTick(sym) {
    use('vest'); const d = await trVest.live(sym, Math.max(2000, opt.refresh), !last);
    if (source !== 'vest' || chart.sym !== sym) return 0;
    if (!d) return none(trVest.err); if (d === 'same') return last ? 500 : none(T('Đang tải dữ liệu từ Vest…'));
    take(d); return 500;
  }
  async function replayTick() {
    use('replay');
    if (!hasKey) return none(T('Replay lấy số liệu từ API. Nhập API key trong Cài đặt › Chung.'));
    const sym = ROOT[chart.sym]; if (!sym) return none(T('Replay orderflow chỉ có NQ và ES.'));
    const d = await trApi.replay(sym, chart.t, !last);
    if (source !== 'replay' || !chart.on) return 0;
    if (!d) return none(trApi.err);
    if (d !== 'same') take(d);
    return 150;
  }
  async function liveTick() {
    const now = Date.now(), sym = ROOT[chart.sym]; let d = null;
    if (TR_VEST && (opt.src === 'vest' || !sym)) return vestTick(chart.sym); if (source === 'vest') trVest.stop();
    if (opt.src !== 'api') {
      const kind = opt.src === 'tt' ? 'tt' : 'atas', own = source === kind, full = own && now - fullAt >= opt.refresh, bars = kind === 'atas' && full && now - barsAt > 60000; // tape và sổ lệnh nửa giây một lần, phần nặng theo "Làm mới"
      // TradingThings: tt-bridge.py ở cổng 5312 trả cùng dạng gói với cầu ATAS
      d = await chrome.runtime.sendMessage({ l2: 1, port: kind === 'tt' ? 5312 : 5311, since: own ? seq : 0, full, rev, foot, bars }).catch(() => null);
      // Tự động: ATAS mất nguồn, hoặc đang mở mã khác với chart, thì sang API
      if (d && (TR_PERP ? d.sym !== sym : 0) || d && opt.src === 'auto' && hasKey && sym && (d.sym !== sym || !d.bids.length && !d.asks.length)) d = null;
      if (chart.on) return 0;
      if (d && opt.src === 'auto' && hasKey && sym && d.bids.length < 2 && d.asks.length < 2) { const b = await trApi.book(sym); if (b) { d.bids = b.bids; d.asks = b.asks; } } // feed của ATAS chỉ có giá tốt nhất: mượn sổ lệnh 20 mức của API
      if (d) { use(kind); if (full) fullAt = now; take(d); return own ? 500 : 0; }
    }
    if (opt.src !== 'atas' && opt.src !== 'tt' && hasKey && sym) {
      use('api'); d = await trApi.live(sym, Math.max(5000, opt.refresh), !last);
      if (chart.on || source !== 'api') return 0;
      if (d) { if (d !== 'same') take(d); return 500; }
      return ++fails > 3 || !last ? none(trApi.err || T('Đang tải dữ liệu từ API…')) : 1000;
    }
    if (++fails <= 3 && last) return 500;
    const A = 'Mất kết nối ATAS X. Mở ATAS X và gắn indicator "The Range · L2 Bridge" lên một chart';
    if (opt.src === 'tt') return none(T('Chưa có số TradingThings. Chạy receiver.py và tt-bridge.py, mở script "Book to localhost" trên tradingthings.io.'));
    return none(T(opt.src !== 'atas' && hasKey && chart.sym ? 'API chỉ có NQ và ES.' : opt.src === 'api' ? 'Chưa có API key. Nhập trong Cài đặt › Chung.' : A + (hasKey ? '.' : ', hoặc nhập API key trong Cài đặt › Chung.')));
  }
  async function tick() {
    let wait = 500;
    if (TR_PERP && !chart.sym) { setTimeout(tick, 500); return; } // các trang khác của sàn không có chart
    if (!shown) { shown = true; document.head.appendChild(css); document.body.append(host, tab, win.host); if (plan) document.body.append(plan.host); layout(); } // chưa có dữ liệu lần nào thì chỉ hiện nút OF ở mép
    if (!document.hidden) try { wait = await (chart.on ? replayTick() : liveTick()); } catch (_) { wait = 2000; }
    setTimeout(tick, wait);
  }

  async function replayBar() { // thanh Replay: chỉ dựng lại khi trạng thái đổi, để ô chọn không bị giật
    if (chart.on && !rpOpen) { rpOpen = true; had = true; layout(); } // người dùng tự bật Bar Replay trên TradingView thì bảng cũng theo
    const sig = JSON.stringify([rpOpen, hasKey, chart, trLang]); if (sig === rpSig) return; rpSig = sig;
    $('.rp').classList.toggle('on', rpOpen); $('[data-a=rp]').setAttribute('aria-pressed', rpOpen);
    if (!rpOpen) return;
    const sym = ROOT[chart.sym]; $('.rc').style.display = chart.on ? '' : 'none';
    $('.rn').textContent = T(!hasKey ? 'Cần API key' : !sym ? 'Chỉ có NQ, ES' : chart.can === false ? 'TradingView chưa cho Replay khung này' : '');
    $('[data-a=go]').toggleAttribute('disabled', !!$('.rn').textContent);
    if (chart.on) {
      const p = $('[data-a=play]'), n = trTime.ny(chart.t + 1), t = T(chart.play ? 'Dừng' : 'Phát');
      p.innerHTML = chart.play ? ico('<path d="M8 5v14M16 5v14"/>') : ico('<path d="M7 4l13 8-13 8z"/>'); p.title = t; p.setAttribute('aria-label', t);
      $('.rw').textContent = `${n.slice(8, 10)}/${n.slice(5, 7)} ${n.slice(11)} NY`;
      for (const b of root.querySelectorAll('[data-dl]')) b.setAttribute('aria-pressed', +b.dataset.dl === chart.delay);
    }
    if (hasKey && sym) { const s = $('.rd'), l = await trApi.days(sym), h = l.map(d => `<option value="${d.date}">${T(d.complete ? '{d}' : '{d} (đang chạy)', { d: d.date.slice(8) + '/' + d.date.slice(5, 7) })}</option>`).join(''); if (s.dataset.h !== h) { s.dataset.h = h; const had = s.value, done = l.find(d => d.complete); s.innerHTML = h; if (l.some(d => d.date === had)) s.value = had; else if (done) s.value = done.date; } }
  }

  function render() {
    if (!shown) return;
    $('.dot').classList.toggle('on', !!last);
    const msg = $('.msg'); msg.hidden = !!last; const st = $('.st'), rpOn = last && source === 'replay'; st.querySelector('em').textContent = rpOn ? 'Replay' : last ? 'Connected' : 'Disconnected'; st.classList.toggle('rpl', !!rpOn); st.title = last ? { atas: 'ATAS X', api: 'API', replay: 'API', vest: 'Vest' }[source] || '' : ''; host.dataset.src = last ? source : ''; $('.cols').style.visibility = last ? '' : 'hidden';
    if (!last) { $('.px').textContent = ''; msg.textContent = why; $('.f1').textContent = $('.f2').textContent = ''; return; }
    const rpl = source === 'replay';
    const sum = l => l.reduce((s, q) => s + q[1], 0), sa = sum(last.asks), sb = sum(last.bids), lt = tape[tape.length - 1];
    const mid = last.px || (lt && !rpl) ? last.px || lt[2] : last.bids[0] ? last.bids[0][0] : last.minutes && last.minutes.length ? last.minutes[last.minutes.length - 1][6] || 0 : 0;
    $('.sym').textContent = last.name || last.sym; $('.px').innerHTML = mid ? px(mid) + (lt && !rpl ? ` <small>×${+lt[3]}</small>` : '') : '';
    $('.imb').textContent = sa + sb ? `Bid ${Math.round(100 * sb / (sa + sb))}%` : T('Không có sổ lệnh');
    const un = $('.un'); if (un) { un.textContent = last.unit || 'Lot'; un.title = last.unit ? T('1 lot = 10 nghìn đô') : ''; }
    const big = rpl ? Math.max(opt.tapeBig, opt.bigMin) : source === 'vest' ? opt.tapeV : opt.tapeBig; // Replay chỉ có lệnh từ 20 lot, tô theo ngưỡng Big Trades cho khỏi tô hết
    if (opt.tape) $('.tb').innerHTML = tape.filter(t => t[3] >= opt.tapeMin).slice(-120).reverse().map(t => `<div class="r ${t[4] ? 'sell' : 'buy'} ${t[3] >= big ? 'bigt' : ''}">${opt.tapeTime ? `<span class="t">${rpl ? NYT.format(t[1]) : new Date(t[1]).toTimeString().slice(0, 8)}</span>` : ''}<span>${px(t[2])}</span><span>${+t[3]}</span></div>`).join('')
      || `<div class="wait">${T(tape.length ? 'Chưa có lệnh đủ lớn.' : rpl ? 'Replay chỉ có lệnh từ 20 lot.' : 'Đang chờ lệnh khớp mới.')}</div>`;
    if (!opt.dom) { $('.f1').textContent = $('.f2').textContent = ''; return; }
    if (!mid) { $('.lb').innerHTML = ''; return; }
    // ladder gom nhiều tick một dòng, giá hiện tại ở giữa
    const step = last.tick * opt.step, key = p => Math.floor(p / step + 1e-9), k0 = key(mid), ten = step >= 10 ? step * 5 : last.tick === .25 ? 10 : step * 10;
    const rows = Math.max(8, Math.floor(($('.ld').clientHeight - 48) / ROW)), half = rows >> 1;
    const vol = new Map(), bid = new Map(), ask = new Map(), add = (m, k, a, b) => { const v = m.get(k) || [0, 0]; v[0] += a; v[1] += b; m.set(k, v); };
    for (const [p, b, s] of last.profile || []) add(vol, key(p), b, s);
    for (const [p, v] of last.bids) add(bid, key(p), v, 0);
    for (const [p, v] of last.asks) add(ask, key(p), v, 0);
    let html = '', mV = 1, mQ = 1, mD = 1, tot = 0, dl = 0; const list = [];
    for (let i = 0; i < rows; i++) { const k = k0 + half - i, v = vol.get(k) || [0, 0], b = (bid.get(k) || [0])[0], a = (ask.get(k) || [0])[0], d = v[0] - v[1]; list.push([k, v, b, a, d]); mV = Math.max(mV, v[0] + v[1]); mQ = Math.max(mQ, a, b); mD = Math.max(mD, Math.abs(d)); tot += v[0] + v[1]; dl += d; }
    for (const [k, v, b, a, d] of list) { const p = k * step, ws = 100 * v[1] / mV, wb = 100 * v[0] / mV, t = v[0] + v[1], r = p / ten;
      html += `<div class="r ${k === k0 ? 'cur' : ''}">${opt.domVol ? `<span class="v"><i class="b" style="right:0;width:${wb}%"></i><i class="s" style="right:${wb}%;width:${ws}%"></i><em>${t || ''}</em></span>` : ''}<span class="p ${Math.abs(r - Math.round(r)) < 1e-6 ? 'ten' : ''}">${px(k === k0 ? mid : p)}</span><span class="bd">${b ? `<i style="width:${100 * b / mQ}%"></i><em>${b}</em>` : ''}</span><span class="ak">${a ? `<i style="width:${100 * a / mQ}%"></i><em>${a}</em>` : ''}</span>${opt.domDelta ? `<span class="d">${t ? `<i class="${d >= 0 ? 'b' : 's'}" style="width:${60 * Math.abs(d) / mD}%"></i><em>${d}</em>` : ''}</span>` : ''}</div>`; }
    $('.lb').innerHTML = html; $('.f1').textContent = last.load ? T('Đang nạp lịch sử, đã tới {t} NY', { t: last.load }) : T('KL {n}', { n: num(tot) }); $('.f2').textContent = 'Delta ' + num(dl);
  }
  chrome.storage.local.get([OPT, 'l2ui']).then(s => { opt = trLoad(s[OPT]); trLang = opt.lang; Object.assign(ui, s.l2ui); win.at(ui.win); if (ui.dock === 0) { opt.side = 'float'; delete ui.dock; } trFonts().then(() => { if (shown) { layout(); render(); } }); return askKey(null); }).then(tick);
})();
