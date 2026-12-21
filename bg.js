// Nguồn dữ liệu: cầu ATAS X ở cổng nội bộ 5311, hoặc cầu TradingThings ở cổng 5312. Bản này không gọi API ngoài.
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (!m) return;
  if (m.l2) {
    fetch((m.port === 5312 ? 'http://127.0.0.1:5312' : 'http://localhost:5311') + '/?since=' + (+m.since || 0) + (m.full ? '&full=1&rev=' + (+m.rev || 0) + '&foot=' + (+m.foot || 0) : '') + (m.bars ? '&bars=1' : '')).then(r => r.json()).then(reply, () => reply(null));
    return true;
  }
  if (typeof m.of === 'string') { reply({ ok: false, err: 'Bản này không có nguồn API.' }); return; }
  if ('ofkey' in m) { reply(false); return; }
});
