using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.Drawing;
using System.Globalization;
using System.Linq;
using System.Net;
using System.Text;
using System.Threading.Tasks;
using ATAS.Indicators;
using OFT.Rendering.Context;
using OFT.Rendering.Tools;

namespace TheRange
{
    // Serves this chart's tape, order book (Level 2), volume profile and per-minute delta on http://localhost:<port>/
    // so The Range extension can draw them. Read-only: this indicator never reads or changes the account.
    [DisplayName("The Range · L2 Bridge (TradingView)")]
    [Category("The Range")]
    public class RangeL2Bridge : Indicator
    {
        private const int TapeMax = 600;
        private readonly object _sync = new object();
        private readonly List<string> _tape = new List<string>();           // "[seq,ms,price,vol,side]"
        private readonly Dictionary<decimal, decimal[]> _profile = new Dictionary<decimal, decimal[]>(); // price -> [buy, sell]
        private readonly SortedDictionary<long, Minute> _minutes = new SortedDictionary<long, Minute>(); // by unix minute
        private readonly SortedDictionary<(long, int), string> _big = new SortedDictionary<(long, int), string>(); // (time, side) -> "[ms,price,vol,side]"
        private long _seq;
        private long _rev = DateTime.UtcNow.Ticks / TimeSpan.TicksPerMillisecond; // changes when a client must drop its footprint and reload it
        private volatile string _bars = "";

        private sealed class Minute
        {
            public decimal Buy, Sell, Open, High, Low, Close;
            public bool Live, LateOpen;
            public readonly Dictionary<decimal, decimal[]> Cells = new Dictionary<decimal, decimal[]>(); // price -> [buy, sell]
        }
        private volatile string _levels = "";
        private int _levelsBar = -1;
        private static readonly TimeZoneInfo Et = TimeZoneInfo.FindSystemTimeZoneById("Eastern Standard Time");
        private HttpListener _http;
        private bool _asked;
        private DateTime _liveFrom = DateTime.MaxValue;
        private volatile string _status = "L2 Bridge: đang khởi động…";
        private volatile bool _ok;

        [Display(Name = "Cổng", GroupName = "The Range", Order = 10)]
        public int Port { get; set; } = 5311;

        [Display(Name = "Số giờ lịch sử cho profile/delta", GroupName = "The Range", Order = 20)]
        public int HistoryHours { get; set; } = 8;

        [Display(Name = "Số mức sổ lệnh mỗi bên", GroupName = "The Range", Order = 30)]
        public int Levels { get; set; } = 60;

        private const int BigMin = 10; // the extension filters above this

        public RangeL2Bridge() : base(true)
        {
            DataSeries[0].IsHidden = true;
            ((ValueDataSeries)DataSeries[0]).VisualType = VisualMode.Hide;
            DenyToChangePanel = true;
            EnableCustomDrawing = true;
            SubscribeToDrawingEvents(DrawingLayouts.Final);
        }

        protected override void OnInitialize() => Start();

        protected override void OnCalculate(int bar, decimal value)
        {
            Start();
            if (bar >= CurrentBar - 1 && _levelsBar != CurrentBar)
            {
                _levelsBar = CurrentBar;
                try { _levels = DayLevels(); _bars = ChartBars(); } catch { /* chart has too few bars */ }
            }
            if (_asked || bar < CurrentBar - 1)
                return;
            _asked = true;
            _liveFrom = DateTime.UtcNow;
            RequestForCumulativeTrades(new CumulativeTradesRequest(_liveFrom.AddHours(-HistoryHours), _liveFrom, 0, int.MaxValue));
        }

        protected override void OnCumulativeTradesResponse(CumulativeTradesRequest request, IEnumerable<CumulativeTrade> trades)
        {
            lock (_sync)
            {
                _rev++;
                foreach (var c in trades)
                {
                    Big(c);
                    if (c.Time >= _liveFrom) // live ticks after _liveFrom come through OnNewTrade
                        continue;
                    var ticks = c.Ticks?.ToList();
                    if (ticks == null || ticks.Count == 0)
                        Count(c.Time, c.Lastprice, c.Volume, c.Direction, false);
                    else
                        foreach (var t in ticks)
                            Count(c.Time, t.Price, t.Volume, c.Direction, false);
                }
            }
        }

        protected override void OnCumulativeTrade(CumulativeTrade trade) { lock (_sync) Big(trade); }
        protected override void OnUpdateCumulativeTrade(CumulativeTrade trade) { lock (_sync) Big(trade); }

        // one aggressive order = one cumulative trade; it grows through updates, so the key replaces the earlier size
        private void Big(CumulativeTrade c)
        {
            if (c.Volume < BigMin || (c.Direction != TradeDirection.Buy && c.Direction != TradeDirection.Sell))
                return;
            var side = c.Direction == TradeDirection.Buy ? 0 : 1;
            _big[(c.Time.Ticks, side)] = $"[{Ms(c.Time)},{N(c.Lastprice)},{N(c.Volume)},{side}]";
            while (_big.Count > 4000)
                _big.Remove(_big.Keys.First());
        }

        private static long Ms(DateTime time) => new DateTimeOffset(DateTime.SpecifyKind(time, DateTimeKind.Utc)).ToUnixTimeMilliseconds();

        protected override void OnNewTrade(MarketDataArg t)
        {
            lock (_sync)
                Count(t.Time, t.Price, t.Volume, t.Direction, true);
        }

        private void Count(DateTime time, decimal price, decimal vol, TradeDirection dir, bool tape)
        {
            if (vol <= 0 || (dir != TradeDirection.Buy && dir != TradeDirection.Sell))
                return;
            var side = dir == TradeDirection.Buy ? 0 : 1;
            if (!_profile.TryGetValue(price, out var p))
                _profile[price] = p = new decimal[2];
            p[side] += vol;
            var ms = Ms(time);
            var min = ms / 60000;
            if (!_minutes.TryGetValue(min, out var m))
            {
                _minutes[min] = m = new Minute { Open = price, High = price, Low = price };
                while (_minutes.Count > 1500)
                    _minutes.Remove(_minutes.Keys.First());
            }
            m.High = Math.Max(m.High, price);
            m.Low = Math.Min(m.Low, price);
            // history can arrive after the first live ticks of the same minute: it belongs before them
            if (tape)
            {
                m.Close = price;
                m.Live = true;
            }
            else if (!m.Live)
                m.Close = price;
            else if (!m.LateOpen)
            {
                m.Open = price;
                m.LateOpen = true;
            }
            if (side == 0) m.Buy += vol; else m.Sell += vol;
            if (!m.Cells.TryGetValue(price, out var cell))
                m.Cells[price] = cell = new decimal[2];
            cell[side] += vol;
            if (!tape)
                return;
            _tape.Add($"[{++_seq},{ms},{N(price)},{N(vol)},{side}]");
            if (_tape.Count > TapeMax)
                _tape.RemoveRange(0, _tape.Count - TapeMax);
        }

        // Prior RTH day (09:30-16:00 New York) high / low / close and the overnight high / low of the current session.
        // A trading day starts at 18:00 New York, so "today" is the New York date six hours ahead.
        private string DayLevels()
        {
            DateTime Ny(DateTime utc) => TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), Et);
            var open = new TimeSpan(9, 30, 0);
            var close = new TimeSpan(16, 0, 0);
            var today = Ny(GetCandle(CurrentBar - 1).Time).AddHours(6).Date;
            decimal onh = 0, onl = 0, pdh = 0, pdl = 0, pdc = 0;
            var prev = DateTime.MinValue;
            for (var i = CurrentBar - 1; i >= 0; i--)
            {
                var c = GetCandle(i);
                var ny = Ny(c.Time);
                var day = ny.AddHours(6).Date;
                var rth = ny.TimeOfDay >= open && ny.TimeOfDay < close;
                if (day == today)
                {
                    if (rth || ny.TimeOfDay >= close && ny.TimeOfDay < new TimeSpan(18, 0, 0))
                        continue;
                    onh = onh == 0 ? c.High : Math.Max(onh, c.High);
                    onl = onl == 0 ? c.Low : Math.Min(onl, c.Low);
                    continue;
                }
                if (!rth)
                {
                    if (prev != DateTime.MinValue && day < prev)
                        break;
                    continue;
                }
                if (prev == DateTime.MinValue)
                {
                    prev = day;
                    pdc = c.Close; // walking backwards: the first RTH bar met is the last of that day
                }
                if (day != prev)
                    break;
                pdh = pdh == 0 ? c.High : Math.Max(pdh, c.High);
                pdl = pdl == 0 ? c.Low : Math.Min(pdl, c.Low);
            }
            var list = new List<string>();
            void Add(string name, decimal v) { if (v > 0) list.Add($"[\"{name}\",{N(v)}]"); }
            Add("PDH", pdh); Add("PDL", pdl); Add("PDC", pdc); Add("ONH", onh); Add("ONL", onl);
            return string.Join(",", list);
        }

        // [minute, high, low, trading day, volume, delta] of this chart's own bars: TPO needs more days than the tick history covers
        private string ChartBars()
        {
            var sb = new StringBuilder();
            for (var i = Math.Max(0, CurrentBar - 3000); i < CurrentBar; i++)
            {
                var c = GetCandle(i);
                var ny = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(c.Time, DateTimeKind.Utc), Et).AddHours(6);
                if (sb.Length > 0)
                    sb.Append(',');
                sb.Append($"[{Ms(c.Time) / 60000},{N(c.High)},{N(c.Low)},{ny.Date.Ticks / TimeSpan.TicksPerDay},{N(c.Volume)},{N(c.Delta)}]");
            }
            return sb.ToString();
        }

        private static string N(decimal d) => d.ToString("0.########", CultureInfo.InvariantCulture);

        private void Start()
        {
            if (_http != null)
                return;
            try
            {
                var h = new HttpListener();
                h.Prefixes.Add($"http://localhost:{Port}/");
                h.Start();
                _http = h;
                _ok = true;
                _status = $"L2 Bridge: đang phát ở cổng {Port}";
                Task.Run(() => Serve(h));
            }
            catch (Exception e)
            {
                _ok = false;
                _status = $"L2 Bridge: không mở được cổng {Port} ({e.Message})";
            }
        }

        private async Task Serve(HttpListener h)
        {
            while (h.IsListening)
            {
                HttpListenerContext c;
                try { c = await h.GetContextAsync(); }
                catch { return; } // listener stopped
                try
                {
                    long.TryParse(c.Request.QueryString["since"], out var since);
                    var q = c.Request.QueryString;
                    var foot = long.TryParse(q["foot"], out var f) ? f : -1; // first minute wanted
                    long.TryParse(q["rev"], out var rev);
                    var body = Encoding.UTF8.GetBytes(Json(since, q["full"] == "1", foot, rev, q["bars"] == "1"));
                    c.Response.ContentType = "application/json";
                    c.Response.Headers["Cache-Control"] = "no-store";
                    c.Response.OutputStream.Write(body, 0, body.Length);
                    c.Response.Close();
                }
                catch
                {
                    // client went away
                }
            }
        }

        private string Json(long since, bool full, long foot, long rev, bool bars)
        {
            var sb = new StringBuilder(4096);
            var tick = InstrumentInfo?.TickSize ?? 0.25m;
            sb.Append("{\"sym\":\"").Append((InstrumentInfo?.Instrument ?? "").Replace("\"", "")).Append("\",\"tick\":").Append(N(tick));

            var bids = new List<MarketDataArg>();
            var asks = new List<MarketDataArg>();
            try
            {
                foreach (var d in MarketDepthInfo.GetMarketDepthSnapshot())
                    (d.DataType == MarketDataType.Ask ? asks : bids).Add(d);
            }
            catch
            {
                // no depth on this feed
            }
            sb.Append(",\"bids\":[").Append(string.Join(",", bids.OrderByDescending(d => d.Price).Take(Levels).Select(d => $"[{N(d.Price)},{N(d.Volume)}]"))).Append(']');
            sb.Append(",\"asks\":[").Append(string.Join(",", asks.OrderBy(d => d.Price).Take(Levels).Select(d => $"[{N(d.Price)},{N(d.Volume)}]"))).Append(']');

            lock (_sync)
            {
                sb.Append(",\"seq\":").Append(_seq);
                // a client ahead of us means ATAS restarted: send the whole tape again
                var from = since > _seq ? 0 : since;
                sb.Append(",\"tape\":[").Append(string.Join(",", _tape.Where(s => long.Parse(s.Substring(1, s.IndexOf(',') - 1)) > from))).Append(']');
                if (full)
                {
                    sb.Append(",\"profile\":[").Append(string.Join(",", _profile.Select(p => $"[{N(p.Key)},{N(p.Value[0])},{N(p.Value[1])}]"))).Append(']');
                    sb.Append(",\"levels\":[").Append(_levels).Append(']');
                    sb.Append(",\"big\":[").Append(string.Join(",", _big.Values)).Append(']');
                    sb.Append(",\"minutes\":[").Append(string.Join(",", _minutes.Select(m => $"[{m.Key},{N(m.Value.Buy)},{N(m.Value.Sell)},{N(m.Value.Open)},{N(m.Value.High)},{N(m.Value.Low)},{N(m.Value.Close)}]"))).Append(']');
                }
                if (foot >= 0)
                {
                    var start = rev == _rev ? foot : 0;
                    sb.Append(",\"rev\":").Append(_rev).Append(",\"foot\":[").Append(string.Join(",", _minutes.Where(m => m.Key >= start).Select(m =>
                        $"[{m.Key},[{string.Join(",", m.Value.Cells.Select(x => $"{N(x.Key)},{N(x.Value[0])},{N(x.Value[1])}"))}]]"))).Append(']');
                }
            }
            if (bars)
                sb.Append(",\"bars\":[").Append(_bars).Append(']');
            return sb.Append('}').ToString();
        }

        protected override void OnRender(RenderContext ctx, DrawingLayouts layout)
        {
            var region = Container.Region;
            ctx.DrawString(_status, new RenderFont("Segoe UI", 10, FontStyle.Bold), _ok ? Color.FromArgb(61, 220, 151) : Color.FromArgb(255, 120, 130), region.Left + 8, region.Bottom - 44);
        }

        protected override void OnDispose()
        {
            try { _http?.Stop(); _http?.Close(); }
            catch { /* chart is closing */ }
            _http = null; // the instance can be calculated again: Start() must reopen the port
        }
    }
}
