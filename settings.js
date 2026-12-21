// Cửa sổ cài đặt: kéo thanh tiêu đề để đặt ở đâu cũng được; trái là tìm kiếm, trang và study đang bật; phải là thông số.
function trSettings({ get, set, key, moved }) {
  const host = document.createElement('div'); host.style.cssText = 'all:initial;position:fixed;z-index:2147482995;display:none';
  const root = host.attachShadow({ mode: 'open' }), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  root.innerHTML = `<style>${TR_GLASS}
*{box-sizing:border-box}
.win{display:grid;grid-template-rows:46px minmax(0,1fr);width:100%;height:100%;font:13px/1.45 "TR Sans","Segoe UI",system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#e3e7ee;transform-origin:var(--ox,0) 0;animation:in .22s cubic-bezier(.2,.9,.3,1)}
@keyframes in{from{opacity:0;transform:scale(.965)}}
.bar{display:flex;align-items:center;gap:10px;padding:0 10px 0 20px;cursor:grab;user-select:none;touch-action:none}.bar:active{cursor:grabbing}
.bar b{flex:1;font-size:14px;font-weight:600;color:#fff}.grip{width:36px;height:4px;border-radius:2px;background:rgba(255,255,255,.28);position:absolute;left:50%;top:7px;margin-left:-18px}
.x{width:30px;height:30px;display:grid;place-items:center;border-radius:50%;color:#dfe3ea;font-size:18px}.x:hover{background:rgba(255,255,255,.14);color:#fff}
.two{display:grid;grid-template-columns:212px minmax(0,1fr);min-height:0}
nav{display:flex;flex-direction:column;gap:2px;padding:2px 8px 16px 14px;overflow:auto;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.22) transparent}
input[type=search],.txt{all:unset;box-sizing:border-box;height:32px;padding:0 12px;border-radius:9px;background:rgba(255,255,255,.09);box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);color:#fff}
input[type=search]{width:100%;flex:none;margin-bottom:8px}.txt{flex:1;min-width:0;height:30px}::placeholder{color:#bcc3cf}
nav h3{margin:14px 10px 4px;font-size:12px;font-weight:500;color:#bcc3cf}
.it{display:flex;align-items:center;min-height:32px;border-radius:9px;padding-right:8px}.it:hover{background:rgba(255,255,255,.07)}.it.on{background:rgba(255,255,255,.15)}
.it button{flex:1;padding:6px 10px;border-radius:9px}.it.on button{color:#fff;font-weight:600}
main{overflow:auto;margin:0 14px 14px 6px;padding:16px 18px 22px;border-radius:13px;background:rgba(8,10,15,.42);scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.22) transparent}
h2{margin:0;font-size:18px;font-weight:600;letter-spacing:-.01em;color:#fff}main>p{margin:5px 0 0;color:#c2c8d3;max-width:56ch}
main h4{margin:20px 0 6px;font-size:12px;font-weight:500;color:#c2c8d3}
.box{border-radius:12px;background:rgba(255,255,255,.065)}
.row{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:42px;padding:5px 12px;border-top:1px solid rgba(255,255,255,.07)}.row:first-child{border-top:0}
.row.dim{opacity:.45}.row b{display:block;font-weight:600;color:#fff}.row small{display:block;font-size:12px;color:#c2c8d3}.row .nm{flex:1;padding:4px 0}
.ctl{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.num{display:flex;align-items:center;height:30px;border-radius:8px;background:rgba(0,0,0,.3);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}.num:focus-within{box-shadow:inset 0 0 0 1.5px var(--acc)}
.num input{all:unset;box-sizing:border-box;width:58px;padding:0 8px;text-align:right;color:#fff;font:500 12px "TR Num","TR Sans",sans-serif}.num input:focus-visible{outline:none!important}.num span{padding-right:9px;color:#bcc3cf;font-size:12px}
input[type=number]{appearance:textfield}input::-webkit-inner-spin-button{appearance:none}
input[type=range]{width:150px;accent-color:var(--acc)}
input[type=color]{width:42px;height:28px;padding:2px;border:0;border-radius:8px;background:rgba(255,255,255,.14);cursor:pointer}
.sw{appearance:none;flex:none;width:34px;height:20px;margin:0;border-radius:10px;background:rgba(255,255,255,.2);cursor:pointer;position:relative;transition:background-color .15s}
.sw::after{content:"";position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.4);transition:transform .15s}.sw:checked{background:var(--acc)}.sw:checked::after{transform:translateX(14px)}
.seg{display:flex;padding:2px;border-radius:9px;background:rgba(0,0,0,.3)}.seg button{padding:4px 10px;border-radius:7px;color:#c3c9d4}.seg button:hover{color:#fff}.seg button[aria-pressed=true]{background:var(--acc);color:var(--inkb);font-weight:600}
.btn{padding:6px 13px;border-radius:9px;background:rgba(255,255,255,.13);color:#fff}.btn:hover{background:rgba(255,255,255,.22)}.foot{margin-top:20px}
.cg{margin:12px 0 6px}.combos{display:grid;grid-template-columns:repeat(auto-fill,minmax(122px,1fr));gap:8px}
.combo{display:flex;flex-direction:column;padding:8px;border-radius:12px;background:rgba(255,255,255,.065)}.combo:hover{background:rgba(255,255,255,.12)}.combo[aria-pressed=true]{background:rgba(255,255,255,.17);box-shadow:inset 0 0 0 1.5px #fff}
.combo svg{flex:none;display:block;width:100%;height:46px;border-radius:7px;background:#0b0e14}.combo span{display:block;margin-top:6px;font-size:12px;color:#fff}
@media (max-width:640px){.two{grid-template-columns:1fr;grid-template-rows:38% 62%}}
</style><div class="win glass" role="dialog">${TR_LAYERS}<div class="bar"><i class="grip"></i>${trLogo(18)}<b></b><div class="seg" role="group" aria-label="Language"><button data-k="lang" data-v="vi" lang="vi" title="Tiếng Việt">VI</button><button data-k="lang" data-v="en" lang="en" title="English">EN</button></div><button class="x" data-a="close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="two"><nav><input type="search"><div class="nv"></div></nav><main></main></div></div>`;
  const nv = root.querySelector('.nv'), main = root.querySelector('main'), q = root.querySelector('input[type=search]'), bar = root.querySelector('.bar');
  let page = 'add', sets = {}, home = 12, spot = null, note = '';
  chrome.storage.local.get('l2sets').then(s => { sets = s.l2sets || {}; });

  const pressed = (k, v) => `data-k="${k}" data-v="${v}" aria-pressed="${v === get()[k]}"`;
  const sw = (k, v, label) => `<input class="sw" type="checkbox" role="switch" data-k="${k}" aria-label="${esc(T(label))}" ${v ? 'checked' : ''}>`;
  function field(f) {
    const [k, label, d, a, b, unit, chips] = f, v = get()[k], name = esc(T(label)); let c;
    if (typeof d === 'boolean') c = sw(k, v, label);
    else if (Array.isArray(a)) c = `<div class="seg" role="group" aria-label="${name}">${a.map(o => `<button ${pressed(k, o[0])}>${T(o[1])}</button>`).join('')}</div>`;
    else if (typeof d === 'string') c = `<input type="color" data-k="${k}" aria-label="${name}" value="${v}">`;
    else c = (chips ? `<div class="seg" role="group" aria-label="${esc(T('{n}, chọn nhanh', { n: T(label) }))}">${chips.map(n => `<button ${pressed(k, n)}>${n}</button>`).join('')}</div>` : '') + (k === 'glass' ? `<input type="range" data-k="${k}" aria-label="${name}" min="${a}" max="${b}" step="5" value="${v}">` : '') + `<div class="num"><input type="number" data-k="${k}" aria-label="${name}" min="${a}" max="${b}" value="${v}">${unit ? `<span>${T(unit)}</span>` : ''}</div>`;
    return `<div class="row" data-row="${k}"><span>${name}</span><div class="ctl">${c}</div></div>`;
  }
  const block = (t, fs) => fs.length ? `${t ? `<h4>${T(t)}</h4>` : ''}<div class="box">${fs.map(field).join('')}</div>` : '';
  const item = (id, name, extra = '') => `<div class="it ${page === id && !q.value ? 'on' : ''}"><button data-p="${id}">${T(name)}</button>${extra}</div>`;
  const keyBox = () => '';
  const useKey = async s => { note = T('Đang kiểm tra key…'); body(); note = await key.save(s); body(); };
  // hình mẫu nhỏ của bộ màu: vài nến và cột delta
  const comboOn = c => TR_COMBO_KEYS.every((k, i) => get()[k] === c[i + 1]);
  // ô xem trước: mua và bán nhạt dần về nền, rồi hai màu đứng cạnh nhau
  const ramp = c => [0, 1, 2, 3].map(i => `<rect x="${4 + i * 23.5}" y="7" width="21.5" height="8" rx="1.5" fill="${trMix(c[1], '#0b0e14', i * .24)}"/><rect x="${4 + i * 23.5}" y="19" width="21.5" height="8" rx="1.5" fill="${trMix(c[2], '#0b0e14', (3 - i) * .24)}"/>`).join('') + [1, 2].map(n => `<rect x="${n === 1 ? 4 : 51}" y="34" width="45" height="5" rx="1.5" fill="${c[n]}"/>`).join('');
  const combos = () => `<h4>${T('Bộ màu có sẵn')}</h4>` + TR_COMBO_GROUPS.map(([g, a, z]) => `<p class="cg">${T(g)}</p><div class="combos" role="group" aria-label="${T(g)}">${TR_COMBOS.slice(a, z).map((c, i) => `<button class="combo" data-c="${a + i}" aria-pressed="${comboOn(c)}" title="${c[8] ? T(c[8]) + ' · ' : ''}buy ${c[1].toUpperCase()} · sell ${c[2].toUpperCase()}"><svg viewBox="0 0 100 46" preserveAspectRatio="none" aria-hidden="true">${ramp(c)}</svg><span>${T(c[0])}</span></button>`).join('')}</div>`).join('');

  function side() {
    const o = get(), act = TR_STUDIES.filter(s => o[s.id]);
    nv.innerHTML = item('add', 'Thêm study') + item('sets', 'Setup đã lưu') + `<h3>${T('Cài đặt')}</h3>` + Object.entries(TR_PAGES).map(([k, p]) => item(k, p.name)).join('')
      + `<h3>${T('Study đang bật ({n})', { n: act.length })}</h3>` + act.map(s => item(s.id, s.name, sw(s.id, 1, s.name))).join('');
  }
  const dim = () => { const r = main.querySelector('[data-row=footTick]'); if (r) r.classList.toggle('dim', get().footRow !== 'fixed'); };
  const fieldsOf = s => [...s.calc, ...s.view];
  function body() {
    const find = q.value.trim().toLowerCase(); let h;
    if (find) {
      const hits = [...TR_STUDIES, ...Object.values(TR_PAGES)].map(s => [s, fieldsOf(s).filter(f => (T(s.name) + ' ' + T(f[1])).toLowerCase().includes(find))]).filter(x => x[1].length);
      h = `<h2>${T('{n} cài đặt khớp', { n: hits.reduce((n, x) => n + x[1].length, 0) })}</h2>` + (hits.length ? hits.map(([s, fs]) => block(s.name, fs)).join('') : `<p>${T('Không có cài đặt nào khớp. Thử tên study, ví dụ "footprint".')}</p>`);
    } else if (page === 'add') {
      h = `<h2>${T('Thêm study')}</h2><p>${T('Bật để hiện trên chart. Bấm tên để mở thông số, kể cả khi đang tắt.')}</p>` + [...new Set(TR_STUDIES.map(s => s.group))].map(g => `<h4>${T(g)}</h4><div class="box">${TR_STUDIES.filter(s => s.group === g).map(s => `<div class="row"><button class="nm" data-p="${s.id}"><b>${T(s.name)}</b><small>${T(s.desc)}</small></button>${sw(s.id, get()[s.id], s.name)}</div>`).join('')}</div>`).join('');
    } else if (page === 'sets') {
      h = `<h2>${T('Setup đã lưu')}</h2><p>${T('Lưu toàn bộ study và thông số đang dùng để gọi lại bằng một lần bấm.')}</p><h4>${T('Lưu setup hiện tại')}</h4><div class="box"><div class="row"><input class="txt" maxlength="40" placeholder="${T('Tên setup')}" aria-label="${T('Tên setup')}"><button class="btn" data-a="save">${T('Lưu')}</button></div></div>`
        + (Object.keys(sets).length ? `<h4>${T('Của bạn')}</h4><div class="box">` + Object.keys(sets).map(n => `<div class="row"><span>${esc(n)}</span><div class="ctl"><button class="btn" data-a="use" data-n="${esc(n)}">${T('Dùng')}</button><button class="btn" data-a="del" data-n="${esc(n)}">${T('Xoá')}</button></div></div>`).join('') + '</div>' : '');
    } else {
      const s = TR_STUDIES.find(s => s.id === page), p = s || TR_PAGES[page];
      h = `<h2>${T(p.name)}</h2><p>${T(p.desc)}</p>` + (s ? `<h4>${T('Trạng thái')}</h4><div class="box"><div class="row"><span>${T('Hiện study này')}</span>${sw(s.id, get()[s.id], s.name)}</div></div>` : '') + (page === 'style' ? combos() : '') + block(s ? 'Tính toán' : 'Cài đặt', p.calc) + (page === 'general' ? keyBox() : '') + block('Hiển thị', p.view) + `<button class="btn foot" data-a="reset">${T('Đặt lại mặc định')}</button>`;
    }
    main.innerHTML = h; dim();
  }
  function frame() { // phần cố định quanh trang: tiêu đề, nút ngôn ngữ, ô tìm
    root.querySelector('.bar b').textContent = 'TrueVision TM'; root.querySelector('.win').setAttribute('aria-label', T('Cài đặt')); bar.title = T('Kéo để đặt ở chỗ khác. Bấm đúp để về chỗ cũ.');
    root.querySelector('.x').setAttribute('aria-label', T('Đóng')); q.placeholder = T('Tìm cài đặt'); q.setAttribute('aria-label', T('Tìm cài đặt'));
    for (const b of bar.querySelectorAll('[data-k]')) b.setAttribute('aria-pressed', b.dataset.v === get().lang);
  }
  const all = () => { frame(); side(); body(); };
  // đổi một giá trị: cập nhật các ô cùng khoá tại chỗ, không dựng lại trang để khỏi mất con trỏ
  function change(k, v) {
    v = trClean(k, v); set({ [k]: v });
    if (k === 'lang') { note = ''; return all(); }
    for (const e of main.querySelectorAll(`[data-k="${k}"]`)) if (e.dataset.v != null) e.setAttribute('aria-pressed', e.dataset.v === String(v)); else if (e.type === 'checkbox') e.checked = !!v; else e.value = v;
    for (const e of main.querySelectorAll('.combo')) e.setAttribute('aria-pressed', comboOn(TR_COMBOS[e.dataset.c]));
    if (!TR_FIELDS[k]) side();
    dim();
  }
  const keep = () => chrome.storage.local.set({ l2sets: sets });
  root.addEventListener('change', e => { const k = e.target.dataset.k; if (k) change(k, e.target.type === 'checkbox' ? e.target.checked : e.target.value); });
  root.addEventListener('input', e => { if (e.target.type === 'range') change(e.target.dataset.k, e.target.value); });
  q.addEventListener('input', all);
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const { p, a, n, k, v, c } = b.dataset;
    if (p) { page = p; note = ''; q.value = ''; all(); main.scrollTop = 0; }
    if (k) change(k, typeof TR_FIELDS[k][2] === 'number' ? +v : v);
    if (c) { set(Object.fromEntries(TR_COMBO_KEYS.map((x, i) => [x, TR_COMBOS[c][i + 1]]))); body(); main.querySelector(`[data-c="${c}"]`).focus(); }
    if (a === 'close') api.close();
    if (a === 'reset') { const d = TR_DEFAULTS(), keepLang = get().lang; set({ ...Object.fromEntries(fieldsOf(TR_STUDIES.find(s => s.id === page) || TR_PAGES[page]).map(f => [f[0], d[f[0]]])), lang: keepLang }); body(); }
    if (a === 'save') { const t = main.querySelector('.txt').value.trim(); if (t) { sets = { ...sets, [t]: { ...get() } }; keep(); body(); } }
    if (a === 'key') { const i = main.querySelector('.key'), s = i.value.trim(); i.value = ''; if (s) useKey(s); }
    if (a === 'nokey') useKey('');
    if (a === 'use') { const { lang, src, side } = get(); set({ ...trLoad(sets[n]), lang, src, side }); all(); } // setup không đổi ngôn ngữ, nguồn dữ liệu và vị trí bảng
    if (a === 'del') { const { [n]: _, ...rest } = sets; sets = rest; keep(); body(); }
  });
  trDrag(bar, host, () => true, p => { spot = p; moved(p); });
  bar.addEventListener('dblclick', e => { if (e.target.closest('button')) return; spot = null; moved(null); api.place(home); });
  const api = {
    host,
    at(p) { spot = p; },
    place(x) { // chỗ người dùng đã kéo tới được giữ nguyên, chỉ co lại khi cửa sổ trình duyệt nhỏ đi
      home = x; const w = Math.min(820, innerWidth - 24), h = Math.min(640, innerHeight - 72), p = spot ? trClamp(spot[0], spot[1], w) : [Math.max(12, Math.min(x, innerWidth - w - 12)), 52];
      Object.assign(host.style, { width: w + 'px', height: h + 'px', left: p[0] + 'px', top: p[1] + 'px' }); trRim(root, w, h);
    },
    open(p) { if (p) page = p; note = ''; q.value = ''; all(); host.style.display = 'block'; q.focus(); },
    close() { host.style.display = 'none'; },
    get isOpen() { return host.style.display !== 'none'; },
    refresh() { if (api.isOpen) all(); }
  };
  return api;
}
