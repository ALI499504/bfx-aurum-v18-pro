'use client';

// شارت XAUUSD — محرك lightweight-charts (TradingView style) — professional modern
// بدل محرك Canvas المخصص: يستخدم مكتبة lightweight-charts (4.2.3) لأداء وجمال احترافي
import { useEffect, useRef } from 'react';
import {
  createChart, ColorType, CrosshairMode, LineStyle,
  type IChartApi, type ISeriesApi, type CandlestickData, type Time, type SeriesMarker,
} from 'lightweight-charts';

interface ChartCandle { t: number; o: number; h: number; l: number; c: number; v?: number }
interface TradeMarker { entryT: number; dir: string; strategy: string; pnl: number }
interface ChartLevel { price: number; title: string; color: string; t?: number }

export type Mt5SchemeId = 'green' | 'yellow' | 'blackOnWhite' | 'colorOnWhite';
export interface Mt5Scheme { id: Mt5SchemeId; name: string; bg: string; fg: string; grid: string; axis: string; barUp: string; barDown: string; bull: string; bear: string; line: string; vol: string; bid: string; bidTagBg: string; bidTagText: string; bidUpBg: string; bidUpText: string; bidDownBg: string; bidDownText: string; sep: string; cross: string; crossTagBg: string; crossTagText: string; entry: string; sl: string; tp: string; struct: string; buyArrow: string; sellArrow: string; emaFast: string; emaSlow: string; plate: string; dark: boolean; }

export const MT5_SCHEMES: Record<Mt5SchemeId, Mt5Scheme> = {
  green: { id: 'green', name: 'Professional Dark', bg: '#0d1117', fg: '#c9d1d9', grid: '#1e2430', axis: '#2d333b', barUp: '#3fb950', barDown: '#f85149', bull: '#3fb950', bear: '#f85149', line: '#58a6ff', vol: '#3fb950', bid: '#6e7681', bidTagBg: '#f0f6fc', bidTagText: '#0d1117', bidUpBg: '#3fb950', bidUpText: '#ffffff', bidDownBg: '#f85149', bidDownText: '#ffffff', sep: '#2d333b', cross: '#6e7681', crossTagBg: '#1e2430', crossTagText: '#c9d1d9', entry: '#58a6ff', sl: '#f85149', tp: '#3fb950', struct: '#6e7681', buyArrow: '#3fb950', sellArrow: '#f85149', emaFast: '#d29922', emaSlow: '#58a6ff', plate: 'rgba(13,17,23,0.9)', dark: true },
  yellow: { id: 'yellow', name: 'Yellow on Black', bg: '#000000', fg: '#c8c8c8', grid: '#282828', axis: '#3a3a3a', barUp: '#ffff00', barDown: '#ffff00', bull: '#ffff00', bear: '#ffff00', line: '#ffff00', vol: '#008000', bid: '#c8c8c8', bidTagBg: '#b4b4b4', bidTagText: '#000000', bidUpBg: '#ffff00', bidUpText: '#000000', bidDownBg: '#ffff00', bidDownText: '#000000', sep: '#3a3a3a', cross: '#7f7f7f', crossTagBg: '#6f6f6f', crossTagText: '#ffffff', entry: '#4e86e0', sl: '#ff2d2d', tp: '#00e70b', struct: '#7a7a7a', buyArrow: '#4d9feb', sellArrow: '#ff4444', emaFast: '#e2bd60', emaSlow: '#8fa7ff', plate: 'rgba(0,0,0,0.78)', dark: true },
  blackOnWhite: { id: 'blackOnWhite', name: 'Black on White', bg: '#ffffff', fg: '#000000', grid: '#c0c0c0', axis: '#a0a0a0', barUp: '#000000', barDown: '#000000', bull: '#ffffff', bear: '#000000', line: '#000000', vol: '#008000', bid: '#909090', bidTagBg: '#b4b4b4', bidTagText: '#000000', bidUpBg: '#008000', bidUpText: '#ffffff', bidDownBg: '#cc0000', bidDownText: '#ffffff', sep: '#d8d8d8', cross: '#7f7f7f', crossTagBg: '#6f6f6f', crossTagText: '#ffffff', entry: '#0000cc', sl: '#cc0000', tp: '#008000', struct: '#909090', buyArrow: '#0000cc', sellArrow: '#cc0000', emaFast: '#b8860b', emaSlow: '#0000cd', plate: 'rgba(255,255,255,0.85)', dark: false },
  colorOnWhite: { id: 'colorOnWhite', name: 'Color on White', bg: '#ffffff', fg: '#000000', grid: '#c0c0c0', axis: '#a0a0a0', barUp: '#008000', barDown: '#ff0000', bull: '#ffffff', bear: '#ff0000', line: '#0000ff', vol: '#008000', bid: '#909090', bidTagBg: '#b4b4b4', bidTagText: '#000000', bidUpBg: '#008000', bidUpText: '#ffffff', bidDownBg: '#cc0000', bidDownText: '#ffffff', sep: '#d8d8d8', cross: '#7f7f7f', crossTagBg: '#6f6f6f', crossTagText: '#ffffff', entry: '#0000cc', sl: '#cc0000', tp: '#008000', struct: '#909090', buyArrow: '#0000cc', sellArrow: '#cc0000', emaFast: '#b8860b', emaSlow: '#0000cd', plate: 'rgba(255,255,255,0.85)', dark: false },
};

export const MT5_SCHEME_ORDER: Mt5SchemeId[] = ['green', 'yellow', 'blackOnWhite', 'colorOnWhite'];

export function loadScheme(): Mt5SchemeId {
  try {
    const v = localStorage.getItem('bfx-mt5-scheme') as Mt5SchemeId | null;
    return v && MT5_SCHEMES[v] ? v : 'green';
  } catch { return 'green'; }
}
export function saveScheme(id: Mt5SchemeId) {
  try { localStorage.setItem('bfx-mt5-scheme', id); } catch { /* ignore */ }
}

export function GoldChart({ candles, emaFast, emaSlow, trades, showEma, levels, tfLabel, liveCandle, scheme: schemeId }: {
  candles: ChartCandle[];
  emaFast: { t: number; v: number | null }[];
  emaSlow: { t: number; v: number | null }[];
  trades: TradeMarker[];
  showEma: boolean;
  levels: ChartLevel[];
  tfLabel?: string;
  liveCandle?: ChartCandle | null;
  scheme?: Mt5SchemeId;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const csRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const emaFastRef = useRef<ISeriesApi<'Line'> | null>(null);
  const emaSlowRef = useRef<ISeriesApi<'Line'> | null>(null);

  const scheme = MT5_SCHEMES[schemeId ?? 'green'];

  useEffect(() => {
    if (!ref.current) return;
    const chart = createChart(ref.current, {
      layout: {
        background: { type: ColorType.Solid, color: scheme.bg },
        textColor: scheme.fg,
        fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: scheme.grid, style: LineStyle.Dotted },
        horzLines: { color: scheme.grid, style: LineStyle.Dotted },
      },
      crosshair: { mode: CrosshairMode.Normal, vertLine: { color: scheme.cross, width: 1, style: LineStyle.Dashed, labelBackgroundColor: scheme.crossTagBg }, horzLine: { color: scheme.cross, width: 1, style: LineStyle.Dashed, labelBackgroundColor: scheme.crossTagBg } },
      rightPriceScale: { borderColor: scheme.axis, scaleMargins: { top: 0.08, bottom: 0.18 } },
      timeScale: { borderColor: scheme.axis, timeVisible: true, secondsVisible: false, rightOffset: 8, barSpacing: 10 },
      autoSize: true,
    });
    const cs = chart.addCandlestickSeries({
      upColor: scheme.bull, downColor: scheme.bear,
      borderUpColor: scheme.barUp, borderDownColor: scheme.barDown,
      wickUpColor: scheme.barUp, wickDownColor: scheme.barDown,
      priceFormat: { type: 'price', precision: 2, minMove: 0.01 },
    });
    const vol = chart.addHistogramSeries({
      color: scheme.vol, priceFormat: { type: 'volume' }, priceScaleId: 'volume',
    });
    chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } });
    const emaF = chart.addLineSeries({ color: scheme.emaFast, lineWidth: 2, priceLineVisible: false, lastValueVisible: false });
    const emaS = chart.addLineSeries({ color: scheme.emaSlow, lineWidth: 2, priceLineVisible: false, lastValueVisible: false });

    chartRef.current = chart;
    csRef.current = cs;
    volRef.current = vol;
    emaFastRef.current = emaF;
    emaSlowRef.current = emaS;

    return () => { chart.remove(); chartRef.current = null; csRef.current = null; volRef.current = null; emaFastRef.current = null; emaSlowRef.current = null; };
  }, [scheme]);

  useEffect(() => {
    const cs = csRef.current;
    const vol = volRef.current;
    if (!cs || !candles.length) return;
    cs.setData(candles.map(c => ({ time: (c.t / 1000) as Time, open: c.o, high: c.h, low: c.l, close: c.c })) as CandlestickData<Time>[]);
    if (vol) vol.setData(candles.map(c => ({ time: (c.t / 1000) as Time, value: c.v ?? 1, color: c.c >= c.o ? scheme.bull + '60' : scheme.bear + '60' })) as any);

    // EMA lines
    if (emaFastRef.current && emaFast.length) {
      emaFastRef.current.setData(emaFast.filter(e => e.v !== null).map(e => ({ time: (e.t / 1000) as Time, value: e.v as number })));
    }
    if (emaSlowRef.current && emaSlow.length) {
      emaSlowRef.current.setData(emaSlow.filter(e => e.v !== null).map(e => ({ time: (e.t / 1000) as Time, value: e.v as number })));
    }

    // Price lines for levels
    const cs2 = csRef.current;
    if (cs2) {
      for (const lv of levels) {
        cs2.createPriceLine({ price: lv.price, color: lv.color, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: lv.title });
      }
    }

    // Trade markers
    const markers: SeriesMarker<Time>[] = [];
    const t0 = candles[0].t, tN = candles[candles.length - 1].t;
    for (const tr of trades) {
      if (tr.entryT < t0 || tr.entryT > tN + 12 * 3600e3) continue;
      const near = candles.reduce((b, c) => (Math.abs(c.t - tr.entryT) < Math.abs(b.t - tr.entryT) ? c : b), candles[0]);
      const buy = tr.dir === 'buy';
      markers.push({ time: (near.t / 1000) as Time, position: buy ? 'belowBar' : 'aboveBar', color: buy ? scheme.buyArrow : scheme.sellArrow, shape: buy ? 'arrowUp' : 'arrowDown', text: tr.strategy });
    }
    cs.setMarkers(markers);

    // Live candle update
    if (liveCandle) {
      const last = candles[candles.length - 1];
      if (last && liveCandle.t === last.t) {
        cs.update({ time: (liveCandle.t / 1000) as Time, open: liveCandle.o, high: liveCandle.h, low: liveCandle.l, close: liveCandle.c });
      } else if (last && liveCandle.t > last.t) {
        cs.update({ time: (liveCandle.t / 1000) as Time, open: liveCandle.o, high: liveCandle.h, low: liveCandle.l, close: liveCandle.c });
      }
    }
  }, [candles, emaFast, emaSlow, trades, levels, liveCandle, showEma, scheme]);

  return (
    <div className="w-full h-full min-h-[300px] rounded-lg overflow-hidden" ref={ref} />
  );
}