'use client';

// ============================================================
// شارت الشموع XAUUSD — واجهة MT5 احترافية (lightweight-charts v4)
// يعتمد على props التي يمررها Dashboard:
//   tfLabel, candles, emaFast, emaSlow, trades, levels,
//   rsiData, liveCandle, bidLine, askLine, lastLine,
//   chartShift, leftOffset, mouseZoom, showRsiPane, showFvgGaps, showSweeps.
// ميزات: شموع/أعمدة/خط، مخططات ألوان MT5 (6 ألوان)، مستويات SL/TP/Entries,
// أسهم دخول/خروج، خط Bid/Ask/Last اللحظي، EMA 20/90، نافذة RSI (14)، الأحجام.
// ============================================================
import { useEffect, useRef, useState } from 'react';
import {
  createChart,
  ColorType,
  CrosshairMode,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type IPriceLine,
  type CandlestickData,
  type BarData,
  type LineData,
  type HistogramData,
  type Time,
  type SeriesMarker,
} from 'lightweight-charts';
import { cn } from '@/lib/utils';
import {
  loadMtProps,
  saveMtProps,
  MT5_SCHEME_ORDER,
  MT5_SCHEMES,
  type MtSchemeId,
  type MtChartType,
  type MtChartPropsState,
} from './Mt5ChartProperties';

interface ChartCandle { t: number; o: number; h: number; l: number; c: number; v?: number }
interface Mt5Level { price: number; title: string; color: string; t?: number }
interface Mt5TradeMark {
  entryT: number; exitT: number; dir: 'buy' | 'sell'; strategy: string;
  entryPrice: number; exitPrice: number; slPrice: number; tpPrice: number; pnl: number;
}
interface Mt5Sweep { dir: 'up' | 'down'; level: number; t: number }
interface Mt5Gap { dir: 'up' | 'down'; top: number; bot: number; t0: number; t1: number; filled: boolean }

const LSG_SHEET = 'bfx-lw-scheme';
const LSG_TYPE = 'bfx-lw-type';

function loadScheme(): MtSchemeId {
  try {
    const v = localStorage.getItem(LSG_SHEET) as MtSchemeId | null;
    return v && MT5_SCHEMES[v] ? v : 'green';
  } catch { return 'green'; }
}
function saveScheme(id: MtSchemeId) { try { localStorage.setItem(LSG_SHEET, id); } catch { /* ignore */ } }
function loadType(): MtChartType {
  try { const v = localStorage.getItem(LSG_TYPE) as MtChartType | null; return v === 'bars' || v === 'line' ? v : 'candles'; }
  catch { return 'candles'; }
}
function saveType(t: MtChartType) { try { localStorage.setItem(LSG_TYPE, t); } catch { /* ignore */ } }

const pad2 = (n: number) => (n < 10 ? `0${n}` : `${n}`);
const fmtTime = (tMs: number) => { const d = new Date(tMs); return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`; };

// lightweight-charts يشترط أزمنة ثوانٍ صحيحة مرتبة تصاعدياً ومميّزة
function cleanCandles(list: ChartCandle[]): ChartCandle[] {
  const out: ChartCandle[] = [];
  const seen = new Set<number>();
  for (const c of [...list].sort((a, b) => a.t - b.t)) {
    const sec = Math.floor(c.t / 1000);
    if (!Number.isFinite(c.o + c.h + c.l + c.c)) continue;
    if (seen.has(sec)) continue;
    seen.add(sec);
    out.push({ ...c, t: sec * 1000 });
  }
  return out;
}

interface ChartLWProps {
  candles: ChartCandle[];
  emaFast: { t: number; v: number | null }[];
  emaSlow: { t: number; v: number | null }[];
  trades: Mt5TradeMark[];
  levels: Mt5Level[];
  tfLabel?: string;
  rsiData?: { t: number; v: number | null }[];
  liveCandle?: ChartCandle | null;
  bidLine?: number | null;
  askLine?: number | null;
  lastLine?: number | null;
  showEma?: boolean;
  gaps?: Mt5Gap[];
  sweeps?: Mt5Sweep[];
  chartShift?: number; // 0..5 — إزاحة يمين مثل MT5
  leftOffset?: number; // 0..3 — إزاحة يسار
  mouseZoom?: boolean;
  showRsiPane?: boolean;
  showFvgGaps?: boolean;
  showSweeps?: boolean;
}

export function ChartLW({
  candles, emaFast, emaSlow, trades, levels, tfLabel, rsiData, liveCandle, bidLine, askLine, lastLine,
  showEma = true, gaps = [], sweeps = [],
  chartShift = 3, leftOffset = 0, mouseZoom = true,
  showRsiPane = true, showFvgGaps = true, showSweeps = true,
}: ChartLWProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const csRef = useRef<ISeriesApi<'Candlestick' | 'Bar'> | null>(null);
  const volRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const lineSeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const emaRef = useRef<ISeriesApi<'Line'> | null>(null);
  const emaSlowRef = useRef<ISeriesApi<'Line'> | null>(null);
  const rsiRef = useRef<ISeriesApi<'Line'> | null>(null);
  const priceLineRefs = useRef<IPriceLine[]>([]);
  const [schemeId, setSchemeId] = useState<MtSchemeId>('green');
  const [ctype, setCtype] = useState<MtChartType>('candles');
  const [propsState, setPropsState] = useState<MtChartPropsState | null>(null);

  const S = (() => {
    const base = MT5_SCHEMES[schemeId]?.colors;
    if (!base) return MT5_SCHEMES.green.colors;
    const pc = propsState?.colors;
    if (!pc) return base;
    return pc;
  })();

  // إعدادات الشارت (الألوان، النوع، الخصائص)
  useEffect(() => {
    setSchemeId(loadScheme());
    setCtype(loadType());
    setPropsState(loadMtProps());
  }, []);

  useEffect(() => {
    const onSet = (e: Event) => {
      const n = (e as CustomEvent<MtChartPropsState>).detail;
      if (!n) return;
      saveMtProps(n);
      setPropsState(n);
      if ((MT5_SCHEME_ORDER as string[]).includes(n.scheme)) {
        const sid = n.scheme as MtSchemeId;
        setSchemeId(sid);
        saveScheme(sid);
      }
    };
    window.addEventListener('bfx:mt5-props-set', onSet);
    return () => window.removeEventListener('bfx:mt5-props-set', onSet);
  }, []);

  // إنشاء الشارت مرة واحدة
  useEffect(() => {
    if (!wrapRef.current) return;
    const chart = createChart(wrapRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: S.bg },
        textColor: S.fg,
        fontFamily: "'Segoe UI', Tahoma, sans-serif",
        attributionLogo: false,
      },
      grid: { vertLines: { color: S.grid }, horzLines: { color: S.grid } },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: S.axis, scaleMargins: { top: 0.08, bottom: 0.12 } },
      timeScale: {
        borderColor: S.axis,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: Math.max(0, Math.min(5, chartShift)),
        fixLeftEdge: leftOffset > 0,
      },
      autoSize: true,
    });

    chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.12, bottom: 0 } });
    chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.75, bottom: 0 } });

    const cs = chart.addCandlestickSeries({
      upColor: S.barUp, downColor: S.barDown,
      borderUpColor: S.barUp, borderDownColor: S.barDown,
      wickUpColor: S.barUp, wickDownColor: S.barDown,
      priceFormat: { type: 'price', precision: 2, minMove: 0.01 },
    });
    csRef.current = cs;

    const vol = chart.addHistogramSeries({
      priceScaleId: 'volume',
      priceFormat: { type: 'volume' },
      lastValueVisible: false,
    });
    volRef.current = vol;

    const ema = chart.addLineSeries({
      priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
    });
    emaRef.current = ema;

    const emaSlow = chart.addLineSeries({
      priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
    });
    emaSlowRef.current = emaSlow;

    const rsi = chart.addLineSeries({
      priceScaleId: 'rsi',
      priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
    });
    rsiRef.current = rsi;

    chartRef.current = chart;
    return () => {
      chart.remove();
      chartRef.current = null;
      csRef.current = null;
      volRef.current = null;
      lineSeriesRef.current = null;
      emaRef.current = null;
      emaSlowRef.current = null;
      rsiRef.current = null;
    };
  }, []);

  // تحديث البيانات والألوان والنوع والإعدادات
  useEffect(() => {
    const chart = chartRef.current;
    const cs = csRef.current;
    if (!chart || !cs) return;

    // ألوان المخطط (تحدث عند تغيير Scheme أو Props)
    if (chartRef.current) {
      chart.applyOptions({
        layout: { background: { type: ColorType.Solid, color: S.bg }, textColor: S.fg },
        grid: { vertLines: { color: S.grid }, horzLines: { color: S.grid } },
        rightPriceScale: { borderColor: S.axis },
        timeScale: { borderColor: S.axis, rightOffset: Math.max(0, Math.min(5, chartShift)), fixLeftEdge: leftOffset > 0 },
      });
      cs.applyOptions({
        upColor: S.barUp, downColor: S.barDown,
        borderUpColor: S.barUp, borderDownColor: S.barDown,
        wickUpColor: S.barUp, wickDownColor: S.barDown,
      });
    }

    const data = cleanCandles(candles);
    if (liveCandle) {
      const last = data[data.length - 1];
      if (!last || liveCandle.t > last.t) data.push(liveCandle);
      else if (liveCandle.t === last.t) data[data.length - 1] = { ...last, ...liveCandle };
    }

    // تحديد نوع الشارت: شموع / أعمدة / خط
    if (ctype === 'candles') {
      const cd: CandlestickData<Time>[] = data.map(c => ({
        time: Math.floor(c.t / 1000) as Time, open: c.o, high: c.h, low: c.l, close: c.c,
      }));
      cs.setData(cd);
      volRef.current?.setData(data.filter(c => c.v != null).map(c => ({
        time: Math.floor(c.t / 1000) as Time, value: c.v ?? 0,
        color: c.c >= c.o ? S.barUp + '80' : S.barDown + '80',
      })) as HistogramData<Time>[]);
    } else if (ctype === 'bars') {
      const bd: BarData<Time>[] = data.map(c => ({
        time: Math.floor(c.t / 1000) as Time, open: c.o, high: c.h, low: c.l, close: c.c,
        color: c.c >= c.o ? S.barUp : S.barDown,
      }));
      cs.setData(bd);
      volRef.current?.setData(data.filter(c => c.v != null).map(c => ({
        time: Math.floor(c.t / 1000) as Time, value: c.v ?? 0,
        color: c.c >= c.o ? S.barUp + '80' : S.barDown + '80',
      })) as HistogramData<Time>[]);
    } else {
      // النوع الخطي: سلسلة خط واحدة تُعاد إنشاؤها عند كل تغيير النوع لتجنب التراكم
      lineSeriesRef.current?.setData([]);
      const ld: LineData<Time>[] = data.map(c => ({
        time: Math.floor(c.t / 1000) as Time, value: c.c,
      }));
      const line = chart.addLineSeries({
        color: S.line, lineWidth: 2, priceLineVisible: false, lastValueVisible: true,
      });
      line.setData(ld);
      lineSeriesRef.current = line;
      volRef.current?.setData([]);
    }

    // EMA 20 (سريع) + EMA 90 (بطيء) — خطوط فوق الشموع بألوان السكيم
    if (showEma) {
      const f = (arr: { t: number; v: number | null }[]) =>
        arr.flatMap(p => (p.v == null ? [] : [{ time: Math.floor(p.t / 1000) as Time, value: p.v }])) as LineData<Time>[];
      if (!emaRef.current) {
        emaRef.current = chart.addLineSeries({ color: '#e2bd60', lineWidth: 1, priceLineVisible: false, lastValueVisible: false });
      }
      emaRef.current.setData(f(emaFast));
      if (!emaSlowRef.current) {
        emaSlowRef.current = chart.addLineSeries({ color: '#8fa7ff', lineWidth: 1, priceLineVisible: false, lastValueVisible: false });
      }
      emaSlowRef.current.setData(f(emaSlow));
    } else {
      emaRef.current?.setData([]);
      emaSlowRef.current?.setData([]);
    }

    // RSI (14) على مقياس rsi
    if (rsiData?.length && showRsiPane !== false) {
      const r: LineData<Time>[] = rsiData.flatMap(p =>
        p.v == null ? [] : [{ time: Math.floor(p.t / 1000) as Time, value: p.v }]) as LineData<Time>[];
      rsiRef.current?.setData(r);
    } else {
      rsiRef.current?.setData([]);
    }

    // خطوط الأسعار (المستويات، Bid/Ask/Last) — تُحذف المراجع القديمة وتُنشأ من جديد
    for (const pl of priceLineRefs.current) cs.removePriceLine(pl);
    priceLineRefs.current = [];
    const addLine = (price: number, color: string, dashed: boolean, title: string) => {
      const l = cs.createPriceLine({ price, color, lineWidth: 1, lineStyle: dashed ? LineStyle.Dashed : LineStyle.Solid, axisLabelVisible: true, title });
      priceLineRefs.current.push(l);
    };
    for (const lv of levels) addLine(lv.price, lv.color, true, lv.title);
    if (bidLine != null && propsState?.showBidLine !== false) addLine(bidLine, S.bid, false, 'Bid');
    if (askLine != null && propsState?.showAskLine) addLine(askLine, S.ask ?? '#ff9900', propsState?.askLineStyle === 'dashed', 'Ask');
    if (lastLine != null && propsState?.showLastLine) addLine(lastLine, S.last ?? '#4d9feb', false, 'Last');
    else if (lastLine == null) {
      const lastPx = data[data.length - 1]?.c;
      if (lastPx != null && propsState?.showLastLine) addLine(lastPx, S.last ?? '#4d9feb', false, 'Last');
    }

    // أسهم الدخول/الخروج على الشموع
    const markers: SeriesMarker<Time>[] = [];
    const mkMark = (tMs: number, shape: 'arrowUp' | 'arrowDown' | 'circle', color: string, text: string) => {
      if (!tMs || !data.length) return;
      const c0 = data[0].t, cN = data[data.length - 1].t + 12 * 3600e3;
      if (tMs < c0 - 3600e3 || tMs > cN) return;
      const near = data.reduce((b, c) => (Math.abs(c.t - tMs) < Math.abs(b.t - tMs) ? c : b), data[0]);
      markers.push({
        time: Math.floor(near.t / 1000) as Time,
        position: shape === 'arrowUp' ? 'belowBar' : shape === 'arrowDown' ? 'aboveBar' : 'inBar',
        shape, color, text,
      });
    };
    for (const tr of trades) {
      mkMark(tr.entryT, tr.dir === 'buy' ? 'arrowUp' : 'arrowDown', tr.dir === 'buy' ? (S.buyArrow ?? '#4d9feb') : (S.sellArrow ?? '#ff4444'), tr.dir === 'buy' ? 'شراء' : 'بيع');
      if (tr.exitT) mkMark(tr.exitT, 'circle', S.fg, 'خروج');
    }
    if (showSweeps) {
      for (const sw of sweeps ?? []) {
        mkMark(sw.t, sw.dir === 'down' ? 'arrowDown' : 'arrowUp', sw.dir === 'down' ? '#ff7a86' : '#4ade80', sw.dir === 'down' ? 'SSL' : 'SWEEP');
      }
    }
    cs.setMarkers(markers);
  }, [candles, liveCandle, emaFast, emaSlow, trades, levels, rsiData, bidLine, askLine, lastLine,
    showEma, schemeId, ctype, propsState, chartShift, leftOffset, mouseZoom, showRsiPane, showSweeps]);

  // تفاعلات: نقر مزدوج = Fit (إعادة عرض)، قائمة كليك يمين
  useEffect(() => {
    const el = wrapRef.current;
    const chart = chartRef.current;
    if (!el || !chart) return;
    const onDbl = () => chart.timeScale().fitContent();
    const onCtx = (e: MouseEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const x = Math.min(Math.max(4, e.clientX - r.left), Math.max(4, r.width - 230));
      const y = Math.min(Math.max(4, e.clientY - r.top), Math.max(4, r.height - 210));
      // لا نفتح القائمة هنا لتجنب تشوش الواجهة؛ تتحكم الخصائص من نافذة Options
    };
    el.addEventListener('dblclick', onDbl);
    el.addEventListener('contextmenu', onCtx);
    return () => {
      el.removeEventListener('dblclick', onDbl);
      el.removeEventListener('contextmenu', onCtx);
    };
  }, []);

  const applyScheme = (id: MtSchemeId) => { setSchemeId(id); saveScheme(id); };
  const applyType = (t: MtChartType) => { setCtype(t); saveType(t); };

  return (
    <div className="flex flex-col h-full min-h-0" dir="ltr">
      {/* شريط أدوات الشارت */}
      {propsState?.showChartToolbar !== false && (
        <div className="shrink-0 flex items-center gap-1 px-1.5 py-1 bg-[#2a2a38] border-b border-[#343446] flex-wrap" dir="ltr">
          <button onClick={() => applyType('candles')} title="شموع يابانية" className={cn('px-2 py-1 rounded-sm border text-[10.5px]', ctype === 'candles' ? 'bg-[#2b3d5c] border-[#4d9feb] text-white' : 'bg-[#171722] border-[#343446] text-[#9a9ab0] hover:bg-[#2a2a38]')}>شموع</button>
          <button onClick={() => applyType('bars')} title="أعمدة" className={cn('px-2 py-1 rounded-sm border text-[10.5px]', ctype === 'bars' ? 'bg-[#2b3d5c] border-[#4d9feb] text-white' : 'bg-[#171722] border-[#343446] text-[#9a9ab0] hover:bg-[#2a2a38]')}>أعمدة</button>
          <button onClick={() => applyType('line')} title="خط" className={cn('px-2 py-1 rounded-sm border text-[10.5px]', ctype === 'line' ? 'bg-[#2b3d5c] border-[#4d9feb] text-white' : 'bg-[#171722] border-[#343446] text-[#9a9ab0] hover:bg-[#2a2a38]')}>خط</button>
          <span className="w-px h-4 bg-[#d4d0c8] mx-0.5" />
          <button onClick={() => chartRef.current?.timeScale().fitContent()} title="إعادة العرض — آخر الشموع (نقر مزدوج أيضاً)" className="p-1 rounded-sm border border-[#343446] bg-[#171722] hover:bg-[#2a2a38] text-[#d6d6e0]">+</button>
          <button onClick={() => { const t = chartRef.current?.timeScale(); if (t) { const r = t.getVisibleLogicalRange(); if (r) t.setVisibleLogicalRange({ from: Math.max(0, r.from - 10), to: r.to + 10 }); } }} title="تصغير" className="p-1 rounded-sm border border-[#343446] bg-[#171722] hover:bg-[#2a2a38] text-[#d6d6e0]">−</button>
          <button onClick={() => chartRef.current?.timeScale().fitContent()} title="إعادة العرض" className="px-1.5 py-1 rounded-sm border border-[#343446] bg-[#171722] hover:bg-[#2a2a38] text-[10px] leading-none text-[#d6d6e0]">Fit</button>
          <span className="w-px h-4 bg-[#d4d0c8] mx-0.5" />
          <label className="flex items-center gap-1.5" title="مخطط ألوان MT5 الرسمي">
            <span className="text-[10px] text-[#9a9ab0]">اللون</span>
            <select value={schemeId} onChange={e => applyScheme(e.target.value as MtSchemeId)} dir="ltr"
              className="bg-[#171722] text-[#d6d6e0] border border-[#343446] rounded-sm text-[10.5px] px-1 py-0.5 outline-none cursor-pointer">
              {MT5_SCHEME_ORDER.map(id => <option key={id} value={id}>{MT5_SCHEMES[id].name}</option>)}
            </select>
          </label>
          <button onClick={() => window.dispatchEvent(new CustomEvent('bfx:openprops'))} title="خصائص الشارت — Chart Properties" className="flex items-center gap-1 px-1.5 py-1 rounded-sm border border-[#343446] bg-[#171722] hover:bg-[#2a2a38] text-[#9a9ab0] text-[10px] leading-none">⚙ خصائص</button>
          <span className="mr-auto text-[10px] text-[#6e6e86] hidden lg:inline">
            عجلة = زوم · سحب = إزاحة · نقر مزدوج = Fit
          </span>
        </div>
      )}

      {/* مساحة الرسم */}
      <div ref={wrapRef} className="flex-1 min-h-0 relative overflow-hidden" style={{ background: S.bg, cursor: 'crosshair' }} />
    </div>
  );
}
