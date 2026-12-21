// Danh sách study và thông số của từng cái. Trường: [khoá, nhãn, mặc định, ...]
// số: min, max, đơn vị, nút nhanh · '#màu' · true/false · chuỗi: danh sách lựa chọn
const TR_VEST = typeof location !== 'undefined' && /(^|\.)vestmarkets\.com$/.test(location.hostname); // bản The Range · Perp: cùng mã nguồn, chạy trên sàn Vest (gói bằng pack.py)
const TR_E8 = typeof location !== 'undefined' && /(^|\.)e8markets\.com$/.test(location.hostname), TR_PERP = TR_VEST || TR_E8; // E8 Markets: chart XYZ100 của Hyperliquid, số NQ từ ATAS X hoặc API dời theo chênh giá
const TR_STUDIES = [
  { id: 'profile', group: 'Profile và cấu trúc', name: 'Volume by Price', desc: 'Khối lượng tại từng giá, tách mua và bán, kèm value area.', on: 1,
    calc: [['profVa', 'Value area', 70, 10, 95, '%'], ['profRow', 'Độ mịn mỗi dòng', 3, 2, 20, 'px']],
    view: [['profOut', 'Viền khối lượng (outline)', true], ['profOutW', 'Độ dày viền', 2, 2, 4, 'px'], ['profFill', 'Tô khối lượng', 'no', [['no', 'Không'], ['one', 'Một màu']]], ['profVaL', 'Đường VAH / VAL', true], ['profPoc', 'Đường POC', true], ['profW', 'Bề rộng profile', 190, 60, 600, 'px']] },
  { id: 'dprof', group: 'Profile và cấu trúc', name: 'Delta by Price', desc: 'Mua trừ bán tại từng giá, cột riêng cạnh Volume by Price.', on: 1,
    calc: [['dpRow', 'Độ mịn mỗi dòng', 3, 2, 20, 'px'], ['dpMode', 'Kiểu cột', 'one', [['one', 'Một phía'], ['two', 'Hai phía']]]],
    view: [['dpW', 'Bề rộng delta', 80, 20, 300, 'px'], ['dpGap', 'Khoảng cách', 14, 0, 400, 'px'], ['dpOut', 'Viền cột (outline)', false], ['dpNum', 'Hiện số khi đủ rộng', true]] },
  { id: 'tpo', group: 'Profile và cấu trúc', name: 'TPO Profile', desc: 'Giá được ghé qua bao nhiêu phiên con mỗi ngày, kèm value area.', on: 0,
    calc: [['tpoMin', 'Mỗi phiên con', '30', [['15', '15 phút'], ['30', '30 phút'], ['60', '60 phút']]], ['tpoVa', 'Value area', 70, 10, 95, '%']],
    view: [['tpoC', 'Màu', '#8e96a6'], ['tpoOp', 'Độ đậm', 45, 10, 100, '%'], ['tpoOut', 'Viền ngoài (outline)', true], ['tpoPoc', 'Đường POC', true]] },
  { id: 'dbars', group: 'Order flow', name: 'Delta Bars', desc: 'Tô nến theo lực mua so với lực bán.', on: 1,
    calc: [['dbFull', 'Đậm nhất khi delta đạt', 15, 2, 100, '% KL']],
    view: [['dbOut', 'Viền thân nến', false], ['dbWeak', 'Màu nến yếu', '#4b515d']] },
  { id: 'big', group: 'Order flow', name: 'Big Trades', desc: 'Đánh dấu lệnh chủ động lớn, cỡ chấm theo số lot.', on: 1,
    calc: [['bigMin', 'Lọc từ', 30, 10, 5000, 'lot', [10, 20, 30, 50, 100, 200]], ...(TR_VEST ? [['bigV', 'Lọc từ, số của Vest', 200, 50, 5000, '$10K', [50, 100, 200, 300, 500, 1000]]] : []), ['bigSide', 'Phía', 'all', [['all', 'Cả hai'], ['buy', 'Mua'], ['sell', 'Bán']]]],
    view: [['bigSize', 'Cỡ chấm', 100, 40, 250, '%'], ['bigOp', 'Độ đậm', 90, 20, 100, '%'], ['bigNum', 'Hiện số lot', true], ['bigOut', 'Viền chấm', true]] },
  { id: 'effort', group: 'Order flow', name: 'Effort Zones', desc: 'Nến có lực đánh lớn mà biên độ không lớn hơn thường. Vùng giữ lại tới khi giá xuyên qua.', on: 1,
    calc: [['efBy', 'Đo lực bằng', 'd', [['d', 'Delta'], ['v', 'Volume']]], ['efX', 'Lực gấp mức thường', 200, 110, 1000, '%'], ['efRes', 'Biên độ nến tối đa so với mức thường', 100, 10, 300, '%'], ['efN', 'So với', 50, 10, 300, 'nến']],
    view: [['efMax', 'Số vùng tối đa', 12, 1, 60], ['efOp', 'Độ đậm', 18, 4, 80, '%'], ['efOut', 'Viền vùng (outline)', true], ['efNum', 'Hiện số', true], ['efOld', 'Giữ vùng đã bị xuyên', false]] },
  { id: 'dom', group: 'Order flow', name: 'DOM Ladder', desc: 'Khối lượng đã khớp, lệnh chờ bid/ask và delta theo giá. Chỉ xem, không đặt lệnh.', on: 1,
    calc: [['step', 'Số tick mỗi dòng', 4, 1, 80, 'tick', [1, 2, 4, 8, 20]]],
    view: [['domVol', 'Cột Volume', true], ['domDelta', 'Cột Delta', true]] },
  { id: 'tape', group: 'Order flow', name: 'Time and Sales', desc: 'Từng lệnh khớp, mới nhất ở trên.', on: 1,
    calc: [['tapeMin', 'Chỉ hiện từ', 1, 1, 1000, 'lot', [1, 2, 5, 10, 20]], ['tapeBig', 'Tô đậm từ', 10, 2, 1000, 'lot'], ...(TR_VEST ? [['tapeV', 'Tô đậm từ, số của Vest', 50, 2, 5000, '$10K']] : [])],
    view: [['tapeTime', 'Cột giờ', true]] },
  { id: 'delta', group: 'Order flow', name: 'Tape', desc: 'Áp lực mua và bán theo từng nến, ở đáy chart.', on: 1,
    calc: [['deltaAvg', 'Làm mượt (trung bình)', 1, 1, 30, 'nến']],
    view: [['deltaH', 'Chiều cao', 64, 30, 300, 'px'], ['deltaOut', 'Viền cột (outline)', false], ['deltaOp', 'Độ đậm', 90, 10, 100, '%'], ['deltaNum', 'Hiện số khi đủ rộng', true]] },
  { id: 'cvd', group: 'Order flow', name: 'CVD', desc: 'Delta cộng dồn từ đầu phiên (18:00 New York), ở đáy chart.', on: 1, calc: [],
    view: [['cvdMode', 'Kiểu vẽ', 'line', [['line', 'Đường'], ['hist', 'Cột']]], ['cvdH', 'Chiều cao', 70, 30, 300, 'px']] },
  { id: 'foot', group: 'Order flow', name: 'Footprint', desc: 'Bid và ask khớp tại từng giá trong mỗi nến. Phóng to chart để đọc số.', on: 0,
    calc: [['footN', 'Số nến có footprint', 500, 10, 1500], ['footRow', 'Cỡ dòng', 'auto', [['auto', 'Tự động'], ['fixed', 'Cố định']]], ['footTick', 'Tick mỗi dòng', 4, 1, 200, 'tick'], ['footCmp', 'So imbalance', 'diag', [['diag', 'Chéo'], ['hor', 'Ngang']]], ['footRatio', 'Tỉ lệ imbalance', 300, 110, 2000, '%'], ['footVol', 'Khối lượng tối thiểu', 10, 0, 5000, 'lot'], ['footDiff', 'Chênh lệch tối thiểu', 0, 0, 5000, 'lot'], ['footSkip', 'Bỏ qua khi phía kia bằng 0', false], ['footStack', 'Số dòng xếp chồng', 3, 2, 10], ['footVa', 'Value area', 70, 10, 95, '%']],
    view: [['footText', 'Số trong ô', 'ba', [['ba', 'Bid × Ask'], ['d', 'Delta'], ['v', 'Volume']]], ['footPoc', 'Khung POC', true], ['footSum', 'Tổng dưới nến', true]] },
  { id: 'walls', group: 'Order flow', name: 'Tường Level 2', desc: 'Mức có lệnh chờ lớn bất thường trong sổ lệnh.', on: TR_VEST ? 0 : 1,
    calc: [['wallX', 'Gấp mức thường', 3, 2, 20, 'lần'], ['wallMin', 'Tối thiểu', 15, 1, 2000, 'lot']], view: [['wallBid', 'Màu bid', '#3ddc97'], ['wallAsk', 'Màu ask', '#ff6b78']] },
  { id: 'levels', group: 'Thông tin thị trường', name: 'Daily Market Info', desc: 'Đỉnh, đáy, đóng cửa phiên trước và đỉnh đáy phiên đêm.', on: 1,
    calc: [['lvPDH', 'PDH · đỉnh phiên trước', true], ['lvPDL', 'PDL · đáy phiên trước', true], ['lvPDC', 'PDC · đóng cửa phiên trước', true], ['lvONH', 'ONH · đỉnh phiên đêm', true], ['lvONL', 'ONL · đáy phiên đêm', true]],
    view: [['lvC', 'Màu', '#8fa0bb'], ['lvW', 'Độ dày', 1, 1, 4, 'px'], ['lvPx', 'Hiện giá cạnh tên', true]] }
];
const TR_PAGES = {
  general: { name: 'Chung', desc: 'Áp dụng cho mọi chart.', calc: [['side', 'Vị trí bảng', 'left', [['left', 'Bên trái'], ['right', 'Bên phải'], ['float', 'Thả nổi']]], ['lang', 'Ngôn ngữ', 'vi', [['vi', 'Tiếng Việt'], ['en', 'English']]], ['src', 'Nguồn dữ liệu', 'atas', [...(TR_VEST ? [['vest', 'Vest']] : []), ['atas', 'ATAS X'], ...(TR_PERP ? [['tt', 'TradingThings']] : [])]], ['draw', 'Vẽ lên chart', true], ...(TR_VEST ? [['ticket', 'Hiện cột đặt lệnh của Vest', true]] : []), ['refresh', 'Làm mới profile, footprint', 3000, 1000, 30000, 'ms']], view: [] },
  style: { name: 'Màu và kính', desc: 'Màu mua bán dùng chung cho mọi study, và độ trong của bảng.', calc: [['buy', 'Mua chủ động', '#2f9bea'], ['sell', 'Bán chủ động', '#c3c7cf'], ['glass', 'Độ trong của kính', 50, 0, 100, '%']], view: [] }
};
// [tên, mua, bán, nến yếu, tường bid, tường ask, TPO, mốc phiên, ghi chú]
const TR_COMBOS = [
  ['Xanh và bạc', '#2f9bea', '#c3c7cf', '#4b515d', '#3ddc97', '#ff6b78', '#8e96a6', '#8fa0bb'],
  ['Lục và đỏ', '#26a69a', '#ef5350', '#50565f', '#5fd0c5', '#ff8a80', '#8e96a6', '#9aa7bd'],
  ['Ngọc và hồng', '#34d399', '#fb7185', '#4d5560', '#7be8bf', '#fda4af', '#8b9a9b', '#a3b1ad'],
  ['Lam và cam', '#4c9be8', '#f39c3d', '#50545e', '#86bdf2', '#f8bd7d', '#8f97a5', '#a7adb9', 'Dễ phân biệt khi mù màu đỏ lục'],
  ['Vàng và tím', '#f2c14e', '#a287f0', '#544f5c', '#f7d88d', '#c4b3f7', '#9a93a3', '#b8ad95'],
  ['Băng và san hô', '#67d4f0', '#ff7f6e', '#4c5660', '#a2e6f6', '#ffaea3', '#8b9aa3', '#9db3bd'],
  ['Chanh và mận', '#b5e853', '#d871b8', '#50564b', '#cff08e', '#e8a4d2', '#959c8b', '#aeb79f'],
  ['Đơn sắc', '#f1f3f6', '#8a919e', '#4a4e57', '#ffffff', '#a6acb7', '#8f949e', '#a4a9b3'],
  ...[
    ['Than chì', '#d5d9df', '#6a707a'], ['Ngà và mực', '#e2ded3', '#4b525b'], ['Thép và cát', '#8ea6bd', '#c3b197'], ['Mòng két và đất nung', '#5f9a92', '#b2776c'],
    ['Xô thơm và hoa cà', '#8fa88f', '#a68496'], ['Biển sâu và hoàng hôn', '#4f8ca0', '#8777a5'], ['Thép và hổ phách', '#7c95af', '#be9a5c'], ['Ô liu và gỉ sắt', '#99a276', '#a56a52'],
    ['Lam điện và hổ phách', '#3b82f6', '#f59e0b'], ['Lam ngọc và san hô', '#22d3ee', '#ff6b5e'], ['Lục bảo và hồng ngọc', '#10b981', '#ef4444'], ['Tím và vàng kim', '#8b5cf6', '#fbbf24'],
    ['Thiên thanh và cam', '#2f9bff', '#ff7a2f'], ['Mòng két và quýt', '#14b8a6', '#fb923c'], ['Chàm và băng', '#6366f1', '#e2e8f0'], ['Vàng kim và đỏ thẫm', '#f5b83d', '#e5484d']
  ].map(([n, b, s]) => { const m = trMix(b, s, .5); return [n, b, s, trMix(m, '#1c1f25', .78), trMix(b, '#ffffff', .4), trMix(s, '#ffffff', .4), trMix(m, '#8e96a6', .7), trMix(m, '#a4abb8', .7)]; }) // chỉ cần màu mua và bán, màu phụ pha từ hai màu đó
];
const TR_COMBO_GROUPS = [['Cơ bản', 0, 8], ['Trầm', 8, 16], ['Rực', 16, 24]];
const TR_COMBO_KEYS = ['buy', 'sell', 'dbWeak', 'wallBid', 'wallAsk', 'tpoC', 'lvC'];
const TR_FIELDS = Object.fromEntries([...TR_STUDIES, ...Object.values(TR_PAGES)].flatMap(s => [...s.calc, ...s.view]).map(f => [f[0], f]));
const TR_DEFAULTS = () => Object.assign(Object.fromEntries(TR_STUDIES.map(s => [s.id, s.on])), Object.fromEntries(Object.values(TR_FIELDS).map(f => [f[0], f[2]])));
// giá trị gõ vào hoặc đọc từ bộ nhớ luôn đi qua đây
function trClean(k, v) {
  const f = TR_FIELDS[k]; if (!f) return v ? 1 : 0;
  const d = f[2];
  if (typeof d === 'boolean') return !!v;
  if (Array.isArray(f[3])) return f[3].some(o => o[0] === v) ? v : d;
  if (typeof d === 'string') return /^#[0-9a-f]{6}$/i.test(v) ? v : d;
  return String(v).trim() === '' || !isFinite(v) ? d : Math.max(f[3], Math.min(f[4], Math.round(+v)));
}
// cài đặt lưu từ bản trước 2.1: delta còn nằm trong Volume by Price, tô khối lượng chỉ có bật tắt
const trLoad = o => {
  const r = TR_DEFAULTS(); if (o && 'profDelta' in o && !('dprof' in o)) o = { ...o, dprof: o.profile && o.profDelta, dpW: o.profDW, profFill: o.profFill ? 'one' : r.profFill };
  for (const k in r) if (o && k in o) r[k] = trClean(k, o[k]); return r;
};
