'use client';

// ============================================================
// شارت MetaTrader 5 — نسخ طبق الأصل (Canvas):
// - أنواع المخطط: شموع يابانية Candlesticks / أعمدة Bars / خط Line
// - شبكة Grid + محور أسعار يمين + محور زمن أسفل (بتوقيت UTC للمتصفح)
// - خط Bid اللحظي + بطاقة سعره على المحور (متحرك مع التيك)
// - Crosshair ببطاقتي سعر/زمن + صندوق OHLC أعلى الشارت (مثل MT5 تماماً)
// - زوم بالعجلة/الأزرار + سحب/بان بالماوس + إزاحة يمين Chart Shift
// - مستويات الصفقات (دخول/وقف/هدف) + أسهم الدخول/الخروج
// - مخططات الألوان الرسمية الأربعة (نفس GoldChart) محفوظة محلياً
// البيانات: شموع حقيقية فقط من /api/chart وتيك حي من /api/mt5/tick.
// ============================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, CandlestickChart, LineChart, Minus, Plus, Settings2 } from 'lucide-react';
import { Mt5ChartProperties, loadMtProps, saveMtProps, MT5_SCHEMES as MT5_PROP_SCHEMES, MT5_SCHEME_ORDER as MT5_PROP_ORDER, type MtChartPropsState, type MtChartType as MtPropType } from './Mt5ChartProperties';
import { cn } from '@/lib/utils';

// عدد الخانات العشرية حسب حجم السعر (XAUUSD بخانتين دائماً — MT5 يعرضها هكذا)
function places(p: number): number {
  const a = Math.abs(p);
  if (a >= 100) return 2;
  if (a >= 1) return 2;
  if (a >= 0.1) return 4;
  return 5;
}

export interface Mt5Candle { t: number; o: number; h: number; l: number; c: number; v?: number }
export interface Mt5Level { price: number; title: string; color: string; t?: number }
export interface Mt5Gap { dir: 'up' | 'down'; top: number; bot: number; t0: number; t1: number; filled: boolean }
export interface Mt5Sweep { dir: 'up' | 'down'; level: number; t: number }
export interface Mt5TradeMark {
  entryT: number; exitT: number; dir: 'buy' | 'sell'; strategy: string;
  entryPrice: number; exitPrice: number; slPrice: number; tpPrice: number; pnl: number;
}

export type Mt5ChartType = 'candles' | 'bars' | 'line';
export type Mt5SchemeId = 'green' | 'yellow' | 'blackOnWhite' | 'colorOnWhite' | 'blueOnBlack' | 'redOnBlack';

export interface Mt5Scheme {
  id: Mt5SchemeId; name: string; bg: string; fg: string; grid: string; axis: string;
  barUp: string; barDown: string; bull: string; bear: string; line: string; vol: string;
  bid: string; bidTagBg: string; bidTagText: string; cross: string; crossTagBg: string; crossTagText: string;
  entry: string; sl: string; tp: string; struct: string; buyArrow: string; sellArrow: string;
  emaFast: string; emaSlow: string; plate: string; dark: boolean;
  // لون ذيل/حدود الشمعة — داكناً في المخططات الداكنة حتى تُقرأ الشموع الرفيعة بوضوح
  wick?: string;
}

export const MT5_SCHEMES: Record<Mt5SchemeId, Mt5Scheme> = {
  // Green on Black المحسّن — شموع أساسية أعمق (أخضر زمردي/أحمر وردي) بحدود داكنة
  // تُرسم بحقل wick في المحرك أدناه، وشبكة باهتة جداً حتى لا تزاحم الشموع.
  green: {
    id: 'green', name: 'Green on Black',
    bg: '#05070a', fg: '#e8ecef', grid: '#1a1f2e', axis: '#4a5568',
    barUp: '#00d084', barDown: '#ff6b6b',
    bull: '#16b364', bear: '#e11d48', line: '#00d084', vol: '#14532d',
    bid: '#e8ecef', bidTagBg: '#ffffff', bidTagText: '#000000',
    cross: '#a0aec0', crossTagBg: '#4a5568', crossTagText: '#ffffff',
    entry: '#3b82f6', sl: '#f43f5e', tp: '#22c55e', struct: '#94a3b8',
    buyArrow: '#3b82f6', sellArrow: '#f43f5e', emaFast: '#fbbf24', emaSlow: '#818cf8',
    plate: 'rgba(5,7,10,0.88)', dark: true,
    wick: '#080c13',
  },
  yellow: {
    id: 'yellow', name: 'Yellow on Black',
    bg: '#000000', fg: '#c8c8c8', grid: '#282828', axis: '#3a3a3a',
    barUp: '#ffff00', barDown: '#ffff00',
    bull: '#ffd94d', bear: '#ff9f43', line: '#ffd94d', vol: '#8a6d1f',
    bid: '#c8c8c8', bidTagBg: '#b4b4b4', bidTagText: '#000000',
    cross: '#7f7f7f', crossTagBg: '#6f6f6f', crossTagText: '#ffffff',
    entry: '#4e86e0', sl: '#ff2d2d', tp: '#00e70b', struct: '#7a7a7a',
    buyArrow: '#4d9feb', sellArrow: '#ff4444', emaFast: '#e2bd60', emaSlow: '#8fa7ff',
    plate: 'rgba(0,0,0,0.78)', dark: true,
  },
  blackOnWhite: {
    id: 'blackOnWhite', name: 'Black on White',
    bg: '#ffffff', fg: '#000000', grid: '#c0c0c0', axis: '#a0a0a0',
    barUp: '#000000', barDown: '#000000',
    bull: '#ffffff', bear: '#000000', line: '#000000', vol: '#008000',
    bid: '#909090', bidTagBg: '#b4b4b4', bidTagText: '#000000',
    cross: '#7f7f7f', crossTagBg: '#6f6f6f', crossTagText: '#ffffff',
    entry: '#0000cc', sl: '#cc0000', tp: '#008000', struct: '#808080',
    buyArrow: '#0000cc', sellArrow: '#cc0000', emaFast: '#b8860b', emaSlow: '#0000cd',
    plate: 'rgba(255,255,255,0.9)', dark: false,
  },
  colorOnWhite: {
    id: 'colorOnWhite', name: 'Color on White',
    bg: '#ffffff', fg: '#000000', grid: '#c0c0c0', axis: '#a0a0a0',
    barUp: '#008000', barDown: '#ff0000',
    bull: '#0a8a3c', bear: '#d92626', line: '#1a4fd6', vol: '#0a8a3c',
    bid: '#909090', bidTagBg: '#b4b4b4', bidTagText: '#000000',
    cross: '#7f7f7f', crossTagBg: '#6f6f6f', crossTagText: '#ffffff',
    entry: '#0000cc', sl: '#cc0000', tp: '#008000', struct: '#808080',
    buyArrow: '#0000cc', sellArrow: '#cc0000', emaFast: '#b8860b', emaSlow: '#0000cd',
    plate: 'rgba(255,255,255,0.9)', dark: false,
  },
  blueOnBlack: {
    id: 'blueOnBlack', name: 'Blue on Black',
    bg: '#000000', fg: '#c8c8c8', grid: '#282828', axis: '#3a3a3a',
    barUp: '#4d9feb', barDown: '#ff3b46',
    bull: '#4d9feb', bear: '#ff3b46', line: '#4d9feb', vol: '#2b3d5c',
    bid: '#c8c8c8', bidTagBg: '#b4b4b4', bidTagText: '#000000',
    cross: '#7f7f7f', crossTagBg: '#6f6f6f', crossTagText: '#ffffff',
    entry: '#4e86e0', sl: '#ff2d2d', tp: '#00e70b', struct: '#7a7a7a',
    buyArrow: '#4d9feb', sellArrow: '#ff4444', emaFast: '#e2bd60', emaSlow: '#8fa7ff',
    plate: 'rgba(0,0,0,0.78)', dark: true,
  },
  redOnBlack: {
    id: 'redOnBlack', name: 'Red on Black',
    bg: '#000000', fg: '#c8c8c8', grid: '#282828', axis: '#3a3a3a',
    barUp: '#ff3b46', barDown: '#ff9933',
    bull: '#ff3b46', bear: '#ff9933', line: '#ff3b46', vol: '#8e1f28',
    bid: '#c8c8c8', bidTagBg: '#b4b4b4', bidTagText: '#000000',
    cross: '#7f7f7f', crossTagBg: '#6f6f6f', crossTagText: '#ffffff',
    entry: '#4e86e0', sl: '#ff2d2d', tp: '#00e70b', struct: '#7a7a7a',
    buyArrow: '#4d9feb', sellArrow: '#ff4444', emaFast: '#e2bd60', emaSlow: '#8fa7ff',
    plate: 'rgba(0,0,0,0.78)', dark: true,
  },
};
export const MT5_SCHEME_ORDER: Mt5SchemeId[] = ['green', 'yellow', 'blackOnWhite', 'colorOnWhite', 'blueOnBlack', 'redOnBlack'];

const LS_SCHEME = 'bfx-mt5-scheme';
const LS_TYPE = 'bfx-mt5-charttype';
export function loadMt5Scheme(): Mt5SchemeId {
  try { const v = localStorage.getItem(LS_SCHEME) as Mt5SchemeId | null; return v && MT5_SCHEMES[v] ? v : 'green'; }
  catch { return 'green'; }
}
export function saveMt5Scheme(id: Mt5SchemeId) { try { localStorage.setItem(LS_SCHEME, id); } catch { /* ignore */ } }
export function loadMt5Type(): Mt5ChartType {
  try { const v = localStorage.getItem(LS_TYPE) as Mt5ChartType | null; return v === 'bars' || v === 'line' ? v : 'candles'; }
  catch { return 'candles'; }
}
export function saveMt5Type(t: Mt5ChartType) { try { localStorage.setItem(LS_TYPE, t); } catch { /* ignore */ } }

const AXIS_W = 92; // زيادة عرض محور الأسعار لقراءة أفضل
const TIME_H = 32; // زيادة ارتفاع محور الزمن
const FONT = '700 17px system-ui, Tahoma, "Segoe UI", Roboto, Arial, sans-serif'; // خط محاور أكبر وأكثر جرأة لوضوح فائق
const FONT_TAG = '600 16px system-ui, Tahoma, "Segoe UI", Roboto, Arial, sans-serif'; // خط بطاقات المحور أوضح
const FONT_LABEL = '600 15px system-ui, Tahoma, "Segoe UI", Roboto, Arial, sans-serif'; // خط التسميات أوضح
const FONT_CANDLE = '600 13px system-ui, Tahoma, "Segoe UI", Roboto, Arial, sans-serif'; // خط الأرقام فوق الشموع أكبر

const pad2 = (n: number) => (n < 10 ? `0${n}` : `${n}`);
function fmtTime(t: number) { const d = new Date(t); return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`; }
function fmtDay(t: number) {
  const d = new Date(t);
  const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${d.getUTCDate()} ${M[d.getUTCMonth()]}`;
}
function niceStep(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const r = raw / p;
  if (r <= 1) return p; if (r <= 2) return 2 * p; if (r <= 5) return 5 * p;
  return 10 * p;
}
const TIME_STEPS = [60e3, 5*60e3, 15*60e3, 30*60e3, 3600e3, 2*3600e3, 3*3600e3, 4*3600e3, 6*3600e3, 8*3600e3, 12*3600e3, 86400e3, 2*86400e3, 7*86400e3, 30*86400e3];

interface HoverInfo { idx: number; x: number; y: number }

// مدة الفريم بالمللي ثانية من تسميته — لعرض ما بعد آخر شمعة بلا فجوة وهمية
function TF_MS_GUESS(tf?: string): number {
  const m: Record<string, number> = { '5m': 300e3, 'M5': 300e3, '15m': 900e3, 'M15': 900e3, '30m': 1800e3, 'M30': 1800e3, '1h': 3600e3, 'H1': 3600e3, '4h': 14400e3, 'H4': 14400e3, '1d': 86400e3, 'D1': 86400e3, '1w': 604800e3, 'W1': 604800e3, '1M': 2592000e3, 'MN': 2592000e3, 'MN1': 2592000e3 };
  return m[tf ?? ''] ?? 900e3;
}

export type MtDrawTool = 'hline' | 'vline' | 'trend' | 'rect' | 'fib' | 'text';
export interface MtDrawObject {
  id: string; kind: MtDrawTool; color: string;
  p1?: { idx: number; price: number; t: number };
  p2?: { idx: number; price: number; t: number };
  price?: number; // hline
  idx?: number; // vline
  text?: string;
}
const LS_OBJECTS = 'bfx-mt5-objects-v1';
function loadObjects(): MtDrawObject[] {
  try { const v = JSON.parse(localStorage.getItem(LS_OBJECTS) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
function storeObjects(o: MtDrawObject[]) { try { localStorage.setItem(LS_OBJECTS, JSON.stringify(o)); } catch { /* ignore */ } }

export function Mt5Chart({
  candles, emaFast, emaSlow, trades, levels, tfLabel, liveCandle, showEma, bidLine, askLine, lastLine, rsiData, gaps, sweeps,
}: {
  candles: Mt5Candle[];
  emaFast: { t: number; v: number | null }[];
  emaSlow: { t: number; v: number | null }[];
  trades: Mt5TradeMark[];
  levels: Mt5Level[];
  tfLabel?: string;
  liveCandle?: Mt5Candle | null;
  showEma?: boolean;
  bidLine?: number | null;
  askLine?: number | null;
  lastLine?: number | null;
  rsiData?: { t: number; v: number | null }[];
  gaps?: Mt5Gap[];
  sweeps?: Mt5Sweep[];
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [schemeId, setSchemeId] = useState<Mt5SchemeId>('green');
  const [ctype, setCtype] = useState<Mt5ChartType>('candles');
  const [hovered, setHovered] = useState<Mt5Candle | null>(null);
  const [propsState, setPropsState] = useState<MtChartPropsState | null>(null);
  const [propsOpen, setPropsOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);
  const [drawTool, setDrawTool] = useState<MtDrawTool | null>(null);
  const [drawObjs, setDrawObjs] = useState<MtDrawObject[]>([]);
  const drawObjsRef = useRef<MtDrawObject[]>([]);
  const undoStackRef = useRef<MtDrawObject[][]>([]);
  const redoStackRef = useRef<MtDrawObject[][]>([]);
  const pendingRef = useRef<{ idx: number; price: number; t: number } | null>(null);
  const lastRangeRef = useRef<{ lo: number; hi: number; plotH: number } | null>(null);
  const drawToolRef = useRef<MtDrawTool | null>(null);
  const tfLabelRef = useRef(tfLabel);
  useEffect(() => { tfLabelRef.current = tfLabel; }, [tfLabel]);
  useEffect(() => { drawToolRef.current = drawTool; }, [drawTool]);

  const S: Mt5Scheme = (() => {
    const base = MT5_SCHEMES[schemeId];
    const pc = propsState?.colors;
    if (!pc) return base;
    return {
      ...base,
      bg: pc.bg, fg: pc.fg, grid: pc.grid, axis: pc.axis,
      barUp: pc.barUp, barDown: pc.barDown, bull: pc.barUp, bear: pc.barDown,
      line: pc.line, vol: pc.vol, bid: pc.bid,
      entry: pc.entry, sl: pc.sl, tp: pc.tp, struct: pc.struct,
      buyArrow: pc.buyArrow, sellArrow: pc.sellArrow,
    };
  })();

  // بيانات الرسم في refs كي لا تُعاد بناء المستمعات عند كل تيك
  // العرض فهرسي بحت (index-based) كشارت MT5 تماماً: كل شمعة تأخذ خطوة
  // واحدة ثابتة بغض النظر عن الفجوات الزمنية — فلا تضغط فجوات إغلاق
  // السوق (ليلة/نهاية أسبوع) الشموعَ الحية ولا تترك فراغات بيضاء.
  // الحد الأيمن = فهرس كسري (rightIdx) قد يتجاوز آخر شمعة بإزاحة الشارت.
  const dataRef = useRef<Mt5Candle[]>([]);
  const viewRef = useRef({ spacing: 22, rightIdx: 0 }); // مسافة شموع أوسع لجسم مقروء وواضح
  const hoverRef = useRef<HoverInfo | null>(null);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const rafRef = useRef(0);
  const initKeyRef = useRef<string | null>(null);
  const dragRef = useRef<{ x: number; rightIdx: number } | null>(null);

  // تثبيت العرض الفهرسي: لا تجاوز لبداية البيانات ولا إزاحة يمين أبعد من الاحتياطي + 600 شمعة
  function clampIdxView(v: { spacing: number; rightIdx: number }, n: number) {
    v.spacing = Math.max(1.2, Math.min(v.spacing, 56));
    if (n <= 0) return;
    const shiftBars = Math.max(6, Math.round(120 / v.spacing));
    v.rightIdx = Math.max(4, Math.min(v.rightIdx, n - 1 + shiftBars + 600));
  }

  useEffect(() => { setSchemeId(loadMt5Scheme()); setCtype(loadMt5Type()); setPropsState(loadMtProps()); const o = loadObjects(); setDrawObjs(o); drawObjsRef.current = o; }, []);
  // مزامنة الخصائص من أي نافذة (Options/Frame): حفظ مركزي + تطبيق
  useEffect(() => {
    const onSet = (e: Event) => {
      const n = (e as CustomEvent<MtChartPropsState>).detail;
      if (!n) return;
      saveMtProps(n); setPropsState(n);
      if ((MT5_PROP_ORDER as string[]).includes(n.scheme)) { const sid = n.scheme as Mt5SchemeId; setSchemeId(sid); saveMt5Scheme(sid); }
    };
    window.addEventListener('bfx:mt5-props-set', onSet);
    return () => window.removeEventListener('bfx:mt5-props-set', onSet);
  }, []);

  const applyObjects = (next: MtDrawObject[], pushUndo = true) => {
    if (pushUndo) { undoStackRef.current.push(drawObjsRef.current); if (undoStackRef.current.length > 50) undoStackRef.current.shift(); redoStackRef.current = []; }
    drawObjsRef.current = next; setDrawObjs(next); storeObjects(next); requestDraw();
  };

  // أدوات الرسم + الزوم + الإزاحة + حفظ الصورة (أحداث الإطار والقوائم)
  useEffect(() => {
    const onDraw = (e: Event) => {
      const a = (e as CustomEvent<string>).detail;
      const tools: MtDrawTool[] = ['hline', 'vline', 'trend', 'rect', 'fib', 'text'];
      if (tools.includes(a as MtDrawTool)) { setDrawTool(a as MtDrawTool); pendingRef.current = null; return; }
      setDrawTool(null); pendingRef.current = null;
      if (a === 'delall') applyObjects([]);
      else if (a === 'delone') applyObjects(drawObjsRef.current.slice(0, -1));
      else if (a === 'undo') { const prev = undoStackRef.current.pop(); if (prev) { redoStackRef.current.push(drawObjsRef.current); drawObjsRef.current = prev; setDrawObjs(prev); storeObjects(prev); requestDraw(); } }
      else if (a === 'redo') { const nxt = redoStackRef.current.pop(); if (nxt) { undoStackRef.current.push(drawObjsRef.current); drawObjsRef.current = nxt; setDrawObjs(nxt); storeObjects(nxt); requestDraw(); } }
    };
    const onZoom = (e: Event) => { const z = (e as CustomEvent<string>).detail; if (z === 'in') zoomIn(); else if (z === 'out') zoomOut(); else if (z === 'fit') resetView(); };
    const onShift = (e: Event) => { const d = (e as CustomEvent<number>).detail; const v = viewRef.current; v.rightIdx += (Number(d) || 0) * 5; requestDraw(); };
    const onSave = () => {
      const cv = canvasRef.current; if (!cv) return;
      cv.toBlob(b => {
        if (!b) return;
        const url = URL.createObjectURL(b);
        const aEl = document.createElement('a');
        aEl.href = url; aEl.download = `XAUUSD.m_${tfLabel ?? 'M15'}_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
        aEl.click(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      }, 'image/png');
    };
    window.addEventListener('bfx:draw', onDraw);
    window.addEventListener('bfx:zoom', onZoom);
    window.addEventListener('bfx:shift', onShift);
    window.addEventListener('bfx:savechart', onSave);
    return () => {
      window.removeEventListener('bfx:draw', onDraw);
      window.removeEventListener('bfx:zoom', onZoom);
      window.removeEventListener('bfx:shift', onShift);
      window.removeEventListener('bfx:savechart', onSave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // نوع الشارت من نافذة Options (حدث bfx:charttype) + فتح الخصائص (حدث bfx:openprops)
  useEffect(() => {
    const onTypeEv = (e: Event) => { const v = (e as CustomEvent<string>).detail; if (v === 'candles' || v === 'bars' || v === 'line') onType(v); };
    const onPropsEv = () => setPropsOpen(true);
    window.addEventListener('bfx:charttype', onTypeEv);
    window.addEventListener('bfx:openprops', onPropsEv);
    return () => { window.removeEventListener('bfx:charttype', onTypeEv); window.removeEventListener('bfx:openprops', onPropsEv); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onScheme = (id: Mt5SchemeId) => { setSchemeId(id); saveMt5Scheme(id); setPropsState(prev => { if (!prev) return prev; const n = { ...prev, scheme: id, colors: { ...MT5_PROP_SCHEMES[id].colors } }; saveMtProps(n); return n; }); };
  const onType = (t: Mt5ChartType) => { setCtype(t); saveMt5Type(t); };
  const onPropsChange = (np: MtChartPropsState) => { setPropsState(np); saveMtProps(np); if ((MT5_PROP_ORDER as string[]).includes(np.scheme)) { const sid = np.scheme as Mt5SchemeId; setSchemeId(sid); saveMt5Scheme(sid); } };

  // drawRef: آخر نسخة رسم دائماً — كل المستمعات المسجلة مرة واحدة تستدعيها.
  // (القيم القديمة المغلقة كانت تعيد الشموع لألوان/نوع أول تحميل عند التمرير!)
  const drawRef = useRef<() => void>(() => {});
  const requestDraw = () => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => { rafRef.current = 0; drawRef.current(); });
  };

  // دمج البيانات + الشمعة الحية + إعادة ضبط العرض عند تبديل الفريم/مجموعة جديدة
  useEffect(() => {
    const base = candles.length ? candles.slice() : [];
    if (liveCandle) {
      const last = base[base.length - 1];
      if (!last || liveCandle.t > last.t) base.push({ v: 1, ...liveCandle });
      else if (liveCandle.t === last.t) base[base.length - 1] = { v: last.v, ...liveCandle };
    }
    dataRef.current = base;
    const key = candles.length ? `${candles[0].t}:${candles.length}:${tfLabel ?? ''}` : 'empty';
    if (initKeyRef.current !== key && candles.length) {
      initKeyRef.current = key;
      const v = viewRef.current;
      if (v.spacing < 9 || v.spacing > 26) v.spacing = 22;
      const el = wrapRef.current;
      const shiftBars = el ? Math.max(8, Math.round((el.clientWidth * 0.1) / v.spacing)) : Math.max(6, Math.round(90 / v.spacing));
      const shiftExtra = propsRef.current ? Math.round((propsRef.current.chartShift - 3) * 10) : 0;
      v.rightIdx = candles.length - 1 + shiftBars + shiftExtra;
    }
    requestDraw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candles, liveCandle, tfLabel]);

  useEffect(() => { requestDraw(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [schemeId, ctype, emaFast, emaSlow, trades, levels, showEma, bidLine, askLine, lastLine, propsState, rsiData, gaps, sweeps]);

  // قياس الحجم (ResizeObserver) — DPR حقيقي لحدة الشموع
  useEffect(() => {
    const el = wrapRef.current; const cv = canvasRef.current;
    if (!el || !cv) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(120, Math.round(r.width)); const h = Math.max(300, Math.round(r.height)); // حد أدنى أكبر لشارت أوضح
      sizeRef.current = { w, h, dpr };
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
        cv.style.width = `${w}px`; cv.style.height = `${h}px`;
      }
      requestDraw();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // تفاعلات الماوس: بان + زوم بالعجلة + Crosshair (ref للأداء لحظياً)
  useEffect(() => {
    const cv = canvasRef.current; const el = wrapRef.current;
    if (!cv || !el) return;
    const pos = (e: MouseEvent) => {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onMove = (e: MouseEvent) => {
      const { x, y } = pos(e);
      const data = dataRef.current; const v = viewRef.current;
      if (dragRef.current) {
        const dx = x - dragRef.current.x;
        v.rightIdx = dragRef.current.rightIdx - dx / v.spacing;
        clampIdxView(v, data.length);
        hoverRef.current = null; setHovered(null);
        requestDraw(); return;
      }
      const plotW = sizeRef.current.w - AXIS_W;
      const idxAtX = v.rightIdx - (plotW - x) / v.spacing;
      let idx = -1;
      { const ri = Math.round(idxAtX); if (ri >= 0 && ri < data.length) idx = ri; }
      if (idx >= 0 && idx < data.length) {
        hoverRef.current = { idx, x, y };
        setHovered(data[idx]);
      } else { hoverRef.current = null; setHovered(null); }
      requestDraw();
    };
    const onDown = (e: MouseEvent) => { const { x } = pos(e); dragRef.current = { x, rightIdx: viewRef.current.rightIdx }; };
    const onClickMagnet = (e: MouseEvent) => {
      // أداة رسم نشطة؟ النقرة تُنشئ كائناً بدل الانجذاب
      const tool = drawToolRef.current;
      if (tool) {
        const { x, y } = pos(e);
        const data = dataRef.current; const v = viewRef.current; const rng = lastRangeRef.current;
        if (data.length && rng) {
          const plotW2 = sizeRef.current.w - AXIS_W;
          const idxAtX2 = v.rightIdx - (plotW2 - x) / v.spacing;
          const idx = Math.max(0, Math.min(data.length - 1, Math.round(idxAtX2)));
          const price = rng.lo + ((rng.plotH - y) / rng.plotH) * (rng.hi - rng.lo);
          const pt = { idx, price, t: data[idx].t };
          const mk = (patch: Partial<MtDrawObject>): MtDrawObject => ({ id: `${Date.now()}-${Math.floor(Math.random() * 1e6)}`, kind: tool, color: '#4d9feb', ...patch });
          if (tool === 'hline') applyObjects([...drawObjsRef.current, mk({ price: data[idx].c })]);
          else if (tool === 'vline') applyObjects([...drawObjsRef.current, mk({ idx })]);
          else if (tool === 'text') { const txt = window.prompt('نص الرسم:', 'ملاحظة') ?? ''; if (txt.trim()) applyObjects([...drawObjsRef.current, mk({ p1: pt, text: txt.trim() })]); }
          else if (!pendingRef.current) { pendingRef.current = pt; requestDraw(); return; }
          else { const p1 = pendingRef.current; pendingRef.current = null; applyObjects([...drawObjsRef.current, mk({ p1, p2: pt })]); }
          setDrawTool(null); drawToolRef.current = null;
        }
        return;
      }
      const P = propsRef.current; if (!P?.magnet) return;
      const { x, y } = pos(e);
      const data = dataRef.current; const v = viewRef.current;
      if (!data.length) return;
      const plotW = sizeRef.current.w - AXIS_W;
      const idxAtX3 = v.rightIdx - (plotW - x) / v.spacing;
      const idx = Math.max(0, Math.min(data.length - 1, Math.round(idxAtX3)));
      const c = data[idx]; if (!c) return;
      // الانجذاب: المؤشر يلتصق بإغلاق أقرب شمعة ويعرض صندوق OHLC الخاص بها
      hoverRef.current = { idx, x, y };
      setHovered(c);
      requestDraw();
    };
    const onUp = () => { dragRef.current = null; };
    const onLeave = () => { dragRef.current = null; hoverRef.current = null; setHovered(null); requestDraw(); };
    const onWheel = (e: WheelEvent) => {
      // خيار MT5 الأصلي: Mouse scrolling — إن عُطّل تبقى الأزرار فقط
      if (propsRef.current && !propsRef.current.mouseZoom) return;
      e.preventDefault();
      const { x } = pos(e);
      const v = viewRef.current; const data = dataRef.current;
      const plotW = sizeRef.current.w - AXIS_W;
      // الزوم حول موضع المؤشر: نقطة البيانات تحت المؤشر تبقى تحت المؤشر
      const idxAtCursor = v.rightIdx - (plotW - x) / v.spacing;
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      v.spacing = Math.max(1.2, Math.min(56, v.spacing * factor));
      v.rightIdx = idxAtCursor + (plotW - x) / v.spacing;
      clampIdxView(v, data.length);
      requestDraw();
    };
    const onCtx = (e: MouseEvent) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      setCtxMenu({ x: Math.min(Math.max(4, e.clientX - r.left), Math.max(4, r.width - 230)), y: Math.min(Math.max(4, e.clientY - r.top), Math.max(4, r.height - 210)) });
    };
    const onDbl = () => {
      const el2 = wrapRef.current;
      const n = dataRef.current.length;
      const shiftBars = el2 ? Math.max(8, Math.round((el2.clientWidth * 0.1) / 16)) : 9;
      viewRef.current = { spacing: 16, rightIdx: n - 1 + shiftBars };
      requestDraw();
    };
    cv.addEventListener('mousemove', onMove);
    cv.addEventListener('mousedown', onDown);
    cv.addEventListener('click', onClickMagnet);
    window.addEventListener('mouseup', onUp);
    cv.addEventListener('mouseleave', onLeave);
    cv.addEventListener('wheel', onWheel, { passive: false });
    cv.addEventListener('dblclick', onDbl);
    cv.addEventListener('contextmenu', onCtx);
    return () => {
      cv.removeEventListener('mousemove', onMove);
      cv.removeEventListener('mousedown', onDown);
      cv.removeEventListener('click', onClickMagnet);
      window.removeEventListener('mouseup', onUp);
      cv.removeEventListener('mouseleave', onLeave);
      cv.removeEventListener('wheel', onWheel);
      cv.removeEventListener('dblclick', onDbl);
      cv.removeEventListener('contextmenu', onCtx);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const zoomIn = () => { const v = viewRef.current; v.spacing = Math.min(56, v.spacing * 1.25); clampIdxView(v, dataRef.current.length); requestDraw(); };
  const zoomOut = () => { const v = viewRef.current; v.spacing = Math.max(1.2, v.spacing / 1.25); clampIdxView(v, dataRef.current.length); requestDraw(); };
  const resetView = () => {
    const n = dataRef.current.length; const el = wrapRef.current;
    const shiftBars = el ? Math.max(8, Math.round((el.clientWidth * 0.1) / 22)) : 9;
    viewRef.current = { spacing: 22, rightIdx: n - 1 + shiftBars };
    requestDraw();
  };

  const propsRef = useRef<MtChartPropsState | null>(null);
  useEffect(() => { propsRef.current = propsState; }, [propsState]);

  function draw() {
    const cv = canvasRef.current; const el = wrapRef.current;
    if (!cv || !el) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const { w, h, dpr } = sizeRef.current;
    if (!w || !h) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // خط صرفي: كل الإحداثيات قبل الرسم تُقرّب لأقرب بكسل مادي (شموع حادة بلا ضبابية)
    const px = (v: number) => Math.round(v * dpr) / dpr;

    const plotW = Math.max(10, w - AXIS_W);
    const fullH = Math.max(10, h - TIME_H); // سعر + RSI فقط؛ الزمن في شريط مستقل أدناه
    const P0 = propsRef.current;
    const paneH = P0?.showRsiPane !== false ? Math.max(76, Math.min(132, Math.round(fullH * 0.16))) : 0;
    const plotH = Math.max(30, fullH - paneH); // ارتفاع منطقة السعر (قبل نافذة RSI)
    const data = dataRef.current;
    const v = viewRef.current;

    ctx.fillStyle = S.bg; ctx.fillRect(0, 0, w, h);

    if (!data.length) {
      ctx.fillStyle = S.fg; ctx.font = FONT; ctx.textAlign = 'center';
      ctx.fillText('بانتظار الشموع الحقيقية من طرفية MT5…', plotW / 2, plotH / 2);
      return;
    }

    // محور فهرسي ثابت كشارت MT5: كل شمعة في موضع فهرسها — فجوات إغلاق
    // السوق لا تضغط الشموع ولا تترك فراغات، وبُعد الشمعة الحية ثابت.
    const tfMs = TF_MS_GUESS(tfLabel);
    const rightIdx = (v.rightIdx && Number.isFinite(v.rightIdx))
      ? v.rightIdx
      : data.length - 1 + 10;
    const leftIdx = rightIdx - plotW / v.spacing;
    // x: مركز الشمعة (نصف خطوة يمين بدايتها) — نفس اصطلاح MT5
    const x = (i: number) => (i - leftIdx) * v.spacing + v.spacing / 2;
    // نطاق الفهارس المرئية (قريب من الحدود مع هامش شمعة)
    const i0 = Math.max(0, Math.floor(leftIdx) - 1);
    const i1 = Math.min(data.length - 1, Math.ceil(rightIdx) + 1);
    if (i1 < i0) { /* لا شيء مرئي */ }

    // نطاق السعر المرئي (+ هامش 6% مثل MT5) — مع إدراج خط Bid الحي كي لا يُقصّ
    // مقياس ثابت (Fixed) من الخصائص: إن ضُبط min/max يُحترمان حرفياً
    let lo = Infinity, hi = -Infinity;
    for (let i = i0; i <= i1; i++) { const d = data[i]; if (d.l < lo) lo = d.l; if (d.h > hi) hi = d.h; }
    const bidNow = bidLine ?? (liveCandle && Number.isFinite(liveCandle.c) ? liveCandle.c : null);
    if (bidNow != null && Number.isFinite(bidNow) && bidNow > 0) { if (bidNow < lo) lo = bidNow; if (bidNow > hi) hi = bidNow; }
    if (!Number.isFinite(lo)) return;
    if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
    const pad = (hi - lo) * 0.06; hi += pad; lo -= pad;
    if (propsRef.current?.verticalScale === 'fixed') {
      const fmin = propsRef.current.scaleFixMin, fmax = propsRef.current.scaleFixMax;
      if (fmin > 0 && fmin < hi) lo = fmin;
      if (fmax > 0 && fmax > lo) hi = fmax;
      if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
    }
    lastRangeRef.current = { lo, hi, plotH };
    const y = (p: number) => plotH - ((p - lo) / (hi - lo)) * plotH;

    // شبكة + محور أسعار (خطوات «جميلة» مثل MT5)
    // الترتيب مهم: نطلي خلفيتي المحور أولاً، ثم الشبكة، ثم التسميات —
    // وإلا مسحَ طلاءُ الخلفيةُ المتأخرُ تسمياتِ المحور التي رُسمت قبله.
    ctx.fillStyle = S.bg; ctx.fillRect(plotW, 0, AXIS_W, fullH);
    ctx.fillStyle = S.bg; ctx.fillRect(0, fullH, w, TIME_H);
    ctx.strokeStyle = P0?.colors.axis ?? S.axis; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(plotW + 0.5, 0); ctx.lineTo(plotW + 0.5, plotH); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, plotH + 0.5); ctx.lineTo(w, plotH + 0.5); ctx.stroke();
    const rawStep = (hi - lo) / (plotH < 320 ? 7 : 9);
    const step = niceStep(rawStep);
    ctx.font = FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (let p = Math.ceil(lo / step) * step; p <= hi; p += step) {
      const yy = Math.round(y(p)) + 0.5;
      if (propsRef.current?.showGrid !== false) {
        ctx.strokeStyle = P0?.colors.grid ?? S.grid; ctx.globalAlpha = S.dark ? 0.35 : 0.55; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke(); ctx.globalAlpha = 1;
      }
      ctx.fillStyle = S.fg;
      ctx.fillText(propsRef.current?.verticalScale === 'percent' && data[i0] ? (((p - data[i0].o) / data[i0].o) * 100).toFixed(2) + '%' : p.toFixed(places(p)), plotW + 8, yy);
    }

    // محور الزمن (فهرسي): علامات على حدود زمنية حقيقية داخل النطاق المرئي
    const spanBars = Math.max(1, rightIdx - leftIdx);
    let tStep = TIME_STEPS[TIME_STEPS.length - 1];
    for (const s of TIME_STEPS) { if ((spanBars * tfMs) / s <= 9) { tStep = s; break; } }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    if (propsRef.current?.showGrid !== false) { ctx.strokeStyle = P0?.colors.grid ?? S.grid; ctx.globalAlpha = S.dark ? 0.25 : 0.45; } else ctx.strokeStyle = 'rgba(0,0,0,0)';
    ctx.lineWidth = 1;
    const tickCandles: { t: number; x: number; day: boolean }[] = [];
    for (let i = i0; i <= i1; i++) {
      const tt = data[i].t;
      if (tt % tStep === 0) tickCandles.push({ t: tt, x: x(i), day: tStep >= 86400e3 });
    }
    if (!tickCandles.length) {
      const stepBars = Math.max(1, Math.ceil(75 / v.spacing));
      for (let i = i0; i <= i1; i++) if (i % stepBars === 0) tickCandles.push({ t: data[i].t, x: x(i), day: tStep >= 86400e3 });
    }
    for (const tc of tickCandles) {
      const xx = Math.round(tc.x) + 0.5;
      if (xx < 0 || xx > plotW) continue;
      ctx.beginPath(); ctx.moveTo(xx, 0); ctx.lineTo(xx, plotH); ctx.stroke();
      ctx.fillStyle = S.fg;
      // منع قصّ التسميات عند الحواف: أزيحها للداخل عند الاقتراب من الحدود
      const lx = Math.max(20, Math.min(plotW - 20, xx));
      ctx.fillText(tc.day ? fmtDay(tc.t) : fmtTime(tc.t), lx, fullH + 6);
    }

    // (طلاء خلفيتي المحورين تم في الأعلى قبل الشبكة والتسميات — لا يُعاد هنا)

    // خطوط EMA تُرسم لاحقاً فوق الشموع (انظر بعد كتلة السلسلة) كي لا تُخفى عند التقاطع

    // فجوات FVG المخفية — مستطيلات شبه شفافة بين ذيل الشمعة الأولى وذيل الثالثة (فهرسياً)
    if (P0?.showFvgGaps !== false && gaps?.length) {
      ctx.save();
      ctx.font = FONT_LABEL; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      const tIdxOf = new Map<number, number>();
      data.forEach((d, i) => tIdxOf.set(d.t, i));
      for (const g of gaps) {
        const iA = tIdxOf.get(g.t0);
        if (iA === undefined || iA < i0 - 1 || iA > i1) continue;
        const iB = g.filled ? tIdxOf.get(g.t1) : i1;
        const gx1 = Math.max(0, x(iA));
        const gx2 = iB === undefined ? plotW : Math.min(plotW, x(iB) + v.spacing / 2);
        const gy1 = y(g.top), gy2 = y(g.bot);
        if (gx2 <= gx1 || gy2 <= gy1) continue;
        ctx.fillStyle = g.dir === 'up' ? 'rgba(0,200,120,0.14)' : 'rgba(255,70,85,0.14)';
        ctx.strokeStyle = g.dir === 'up' ? 'rgba(0,230,140,0.55)' : 'rgba(255,90,105,0.55)';
        ctx.lineWidth = 1.2;
        ctx.fillRect(gx1, gy1, gx2 - gx1, gy2 - gy1);
        ctx.strokeRect(gx1 + 0.5, gy1 + 0.5, gx2 - gx1 - 1, gy2 - gy1 - 1);
        if (gx2 - gx1 > 46) {
          ctx.fillStyle = g.dir === 'up' ? '#3ddc97' : '#ff7a86';
          ctx.font = FONT_TAG;
          ctx.fillText(g.filled ? 'FVG✓' : 'FVG', gx1 + 4, (gy1 + gy2) / 2);
        }
      }
      ctx.restore();
    }

    // رسم السلسلة حسب النوع
    if (ctype === 'line') {
      ctx.strokeStyle = S.line; ctx.lineWidth = 2.2; ctx.beginPath();
      let started = false;
      for (let i = i0; i <= i1; i++) {
        const xx = x(i), yy = y(data[i].c);
        if (!started) { ctx.moveTo(xx, yy); started = true; } else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    } else if (ctype === 'bars') {
      const bw = Math.max(1, Math.round(v.spacing * 0.28));
      for (let i = i0; i <= i1; i++) {
        const d = data[i]; const up = d.c >= d.o; const col = up ? S.barUp : S.barDown;
        const xx = x(i);
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.6;
        // العمود: خط رأسي من l إلى h + شرطة فتح يسار وشرطة إغلاق يمين
        ctx.beginPath(); ctx.moveTo(xx, y(d.h)); ctx.lineTo(xx, y(d.l)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(xx - bw, y(d.o)); ctx.lineTo(xx, y(d.o)); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(xx, y(d.c)); ctx.lineTo(xx + bw, y(d.c)); ctx.stroke();
      }
    } else {
// شموع يابانية (الافتراضي MT5) — جسم 62% من الخطوة (فراغ واضح بين الشموع)
// + ذيل وحدود داكنة في المخططات الداكنة حتى تُقرأ الشموع الرفيعة بوضوح.
const bw = Math.max(1, Math.round(v.spacing * 0.62));
      for (let i = i0; i <= i1; i++) {
        const d = data[i]; const up = d.c >= d.o;
        const bodyCol = up ? S.bull : S.bear;
        const edgeCol = S.wick ?? bodyCol;
        const xx = x(i);
        const yO = px(y(d.o)), yC = px(y(d.c)), yH = px(y(d.h)), yL = px(y(d.l));
        const top = Math.min(yO, yC), bot = Math.max(yO, yC);
        const doji = Math.abs(yO - yC) < 1;
        // الذيل: خط واحد داكن واضح (سماكة 2 عند المسافة الكافية)
        ctx.strokeStyle = edgeCol; ctx.lineWidth = v.spacing >= 10 ? 2 : 1.3;
        ctx.beginPath(); ctx.moveTo(px(xx), yH); ctx.lineTo(px(xx), yL); ctx.stroke();
        ctx.fillStyle = bodyCol;
        ctx.strokeStyle = edgeCol;
        if (doji) {
          const yy = Math.round((yO + yC) / 2) + 0.5;
          ctx.fillRect(px(xx - bw / 2), yy - 0.5, bw, 1.4);
        } else {
          ctx.fillRect(px(xx - bw / 2), top, bw, Math.max(1, bot - top));
          // حدود داكنة صريحة — فصل بصري حاد بين الشموع المتجاورة
          if (bw >= 3) ctx.strokeRect(px(xx - bw / 2) + 0.5, top + 0.5, bw - 1, Math.max(1, bot - top) - 1);
        }
        // إبراز وجه الجسم فقط عند عرض كافٍ — الشموع الصغيرة تبقى صلبة نظيفة
        if (!doji && bw >= 9) { ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(px(xx - bw / 2) + 1, top + 1, 2, Math.max(1, bot - top - 2)); }
      }
    }

    // EMA 20/90 — فوق الشموع دائماً (لو رُسمت تحتها لاختفت عند التقاطع مع الأجسام)
    // توضيح فائق: خطوط أسمك بكثير + هالة خفيفة + وسم EMA20/EMA90 ثابت أعلى الشارت
    if (showEma || P0?.showEmaLines !== false) {
      const drawEmaLine = (arr: { t: number; v: number | null }[], color: string) => {
        if (!arr.length) return;
        ctx.strokeStyle = color; ctx.lineWidth = 3.2; ctx.beginPath();
        let started = false;
        const t2i = new Map<number, number>();
        data.forEach((d, i) => t2i.set(d.t, i));
        let prevT = 0;
        for (const p of arr) {
          if (p.v == null) { started = false; continue; }
          const i = t2i.get(p.t); if (i === undefined) { started = false; continue; }
          if (started && p.t - prevT > tfMs * 1.6) started = false;
          const xx = x(i), yy = y(p.v);
          if (!started) { ctx.moveTo(xx, yy); started = true; } else ctx.lineTo(xx, yy);
          prevT = p.t;
        }
        ctx.stroke();
        // هالة رفيعة ملوّنة حول الخط نفسه (نفس المسار) لزيادة فصل الخط عن الشموع
        ctx.globalAlpha = 0.35; ctx.lineWidth = 5.5; ctx.stroke();
        ctx.globalAlpha = 1;
      };
      drawEmaLine(emaFast, S.emaFast); drawEmaLine(emaSlow, S.emaSlow);
      // وسمان ثابتان أعلى الشارت للألوان (EMA20 ذهبي / EMA90 بنفسجي فاتح)
      ctx.save();
      ctx.font = FONT_TAG; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      const padE = 8;
      ctx.fillStyle = S.emaFast;
      ctx.fillText('EMA 20', 10, 8);
      const wF = ctx.measureText('EMA 20').width;
      ctx.fillStyle = S.emaSlow;
      ctx.fillText('EMA 90', 10 + wF + padE + 10, 8);
      ctx.restore();
    }

    // سحب السيولة — مثلث عند كسر القمة/القاع ثم إغلاق معكوس + خط المستوى
    if (P0?.showSweeps !== false && sweeps?.length) {
      ctx.save();
      ctx.font = FONT_LABEL; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      for (const sw of sweeps) {
        let si = -1, bestD = Infinity;
        for (let i = i0; i <= i1; i++) { const dd = Math.abs(data[i].t - sw.t); if (dd < bestD) { bestD = dd; si = i; } }
        if (si < 0) continue;
        const sx = x(si);
        const isTopSweep = sw.dir === 'down'; // اختراق القمة ثم إغلاق هابط = سحب شرائي (SSL)
        const sy = y(isTopSweep ? data[si].h : data[si].l);
        const col = isTopSweep ? '#ff5b6a' : '#2ee38a';
        ctx.fillStyle = col;
        ctx.beginPath();
        if (isTopSweep) { ctx.moveTo(sx, sy - 11); ctx.lineTo(sx - 8, sy - 24); ctx.lineTo(sx + 8, sy - 24); }
        else { ctx.moveTo(sx, sy + 11); ctx.lineTo(sx - 8, sy + 24); ctx.lineTo(sx + 8, sy + 24); }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = 1;
        const ly = y(sw.level);
        ctx.beginPath(); ctx.moveTo(Math.max(0, sx - v.spacing * 3), ly + 0.5); ctx.lineTo(Math.min(plotW, sx + v.spacing * 3), ly + 0.5); ctx.stroke();
        ctx.globalAlpha = 1;
        const label = isTopSweep ? 'SSL' : 'SWEEP';
        ctx.font = '700 13.5px system-ui, "Segoe UI", Roboto, Arial, sans-serif';
        const tw = ctx.measureText(label).width;
        const bx = Math.max(2, Math.min(plotW - tw - 14, sx + 10));
        const by = isTopSweep ? sy - 38 : sy + 22;
        ctx.fillStyle = 'rgba(0,0,0,0.92)';
        ctx.strokeStyle = col; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(bx, by, tw + 14, 22, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + (tw + 14) / 2, by + 11);
        ctx.textAlign = 'left';
      }
      ctx.restore();
    }

    // فجوات إغلاق السوق + فواصل الأيام/الجلسات — خط واحد فقط لكل موضع
    // (سابقاً كانا كتلتين منفصلتين ترسمان خطين فوق بعضهما عند كل فجوة)
    if (P0?.showPeriodSeparators !== false) {
      ctx.save();
      for (let i = i0 + 1; i <= i1; i++) {
        const gapMs = data[i].t - data[i - 1].t;
        const prevD = new Date(data[i - 1].t); const curD = new Date(data[i].t);
        const dayChanged = prevD.getUTCDate() !== curD.getUTCDate();
        const sessChanged = Math.abs(curD.getUTCHours() - prevD.getUTCHours()) >= 7;
        const isGap = gapMs > tfMs * 1.5;
        if (!isGap && !dayChanged && !sessChanged) continue;
        const gx = x(i - 1) + v.spacing / 2;
        if (gx < 0 || gx > plotW) continue;
        const isWeekend = gapMs > 24 * 3600e3;
        ctx.strokeStyle = isWeekend ? 'rgba(255,255,255,0.28)' : dayChanged ? 'rgba(255,255,255,0.20)' : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(Math.round(gx) + 0.5, 0); ctx.lineTo(Math.round(gx) + 0.5, plotH); ctx.stroke();
        if (isWeekend && gx > 40 && gx < plotW - 40) {
          ctx.fillStyle = 'rgba(214,214,224,0.85)';
          ctx.font = FONT_LABEL; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
          ctx.fillText('سوق مغلق', gx, 6);
          ctx.textAlign = 'left';
        }
      }
      ctx.restore();
    }

    // الأحجام (Volumes) — أعمدة سفلية أسفل الشارت كـ MT5
    if (P0?.showVolumes) {
      let vmax = 0;
      for (let i = i0; i <= i1; i++) { const vv = data[i].v ?? 0; if (vv > vmax) vmax = vv; }
      if (vmax > 0) {
        const volH = Math.max(24, plotH * 0.16);
        const bwv = Math.max(1, Math.floor(v.spacing * 0.62));
        for (let i = i0; i <= i1; i++) {
          const d = data[i]; const vv = d.v ?? 0; if (!vv) continue;
          const up = d.c >= d.o;
          const vh = (vv / vmax) * volH;
          ctx.globalAlpha = 0.65;
          ctx.fillStyle = up ? S.bull : S.bear;
          ctx.fillRect(px(x(i) - bwv / 2), plotH - vh, bwv, vh);
          ctx.globalAlpha = 1;
        }
      }
    }

    // بطاقات المحور الأيمن تُجمع وتُرسم أخيراً (بعد كل الخطوط) مع منع التراكب:
    // دخول/وقف/هدف + Bid/Ask/Last + خطوط أفقية مرسومة + Crosshair.
    // الأولوية للرسم الأعلى: Crosshair > Bid > Ask/Last > مستويات > Hlines.
    type AxisTag = { yy: number; bg: string; fg: string; text: string; prio: number; arrow?: boolean };
    const axisTags: AxisTag[] = [];
    const pushAxisTag = (price: number, bg: string, fg: string, prio: number, arrow = false) => {
      if (!Number.isFinite(price) || price <= 0) return;
      const yy = Math.round(y(price)) + 0.5;
      if (yy < -10 || yy > plotH + 10) return;
      axisTags.push({ yy, bg, fg, text: price.toFixed(places(price)), prio, arrow });
    };

    // مستويات الصفقات/الهيكل (Entry/SL/TP) — خطوط متقطعة ببطاقات يسار كما في MT5
    ctx.font = FONT_LABEL; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    for (const lv of levels) {
      if (lv.price <= 0 || lv.price < lo - (hi - lo) * 0.5 || lv.price > hi + (hi - lo) * 0.5) continue;
      const yy = Math.round(y(lv.price)) + 0.5;
      const isStruct = lv.color === S.struct;
      ctx.strokeStyle = lv.color; ctx.lineWidth = 1;
      ctx.globalAlpha = isStruct ? 0.55 : 0.9;
      ctx.setLineDash(isStruct ? [2, 3] : [6, 4]);
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      // بطاقة يسار (داخل الرسم) — MT5 يضع العنوان على خط المستوى يساراً
      const tw = ctx.measureText(lv.title).width;
      ctx.fillStyle = S.plate;
      ctx.fillRect(2, yy - 10, tw + 10, 20);
      ctx.fillStyle = lv.color;
      ctx.fillText(lv.title, 6, yy + 0.5);
      // بطاقة المحور تُجمع للرسم الموحد أدناه (منع التراكب)
      pushAxisTag(lv.price, lv.color, S.bg, 2);
    }

    // أسهم دخول/خروج الصفقات + خطوط SL/TP لكل صفقة
    for (const tr of trades) {
      const iE = data.findIndex(d => d.t >= tr.entryT);
      if (iE >= i0 && iE <= i1) {
        const xx = x(iE);
        const isBuy = tr.dir === 'buy';
        const yy = y(tr.entryPrice) + (isBuy ? 12 : -12);
        ctx.fillStyle = isBuy ? S.buyArrow : S.sellArrow;
        ctx.beginPath();
        if (isBuy) { ctx.moveTo(xx, yy - 7); ctx.lineTo(xx - 5, yy + 3); ctx.lineTo(xx + 5, yy + 3); }
        else { ctx.moveTo(xx, yy + 7); ctx.lineTo(xx - 5, yy - 3); ctx.lineTo(xx + 5, yy - 3); }
        ctx.closePath(); ctx.fill();
      }
    }

    // كائنات الرسم (Insert): خطوط/مستطيل/فيبوناتشي/نص — محفوظة محلياً
    for (const o of drawObjsRef.current) {
      ctx.save();
      if (o.kind === 'hline' && o.price != null) {
        const yy = Math.round(y(o.price)) + 0.5;
        ctx.strokeStyle = o.color; ctx.lineWidth = 1; ctx.setLineDash([6, 3]);
        ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke(); ctx.setLineDash([]);
        pushAxisTag(o.price, o.color, S.bg, 1);
      } else if (o.kind === 'vline' && o.idx != null) {
        const xx = Math.round(x(o.idx)) + 0.5;
        ctx.strokeStyle = o.color; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
        ctx.beginPath(); ctx.moveTo(xx, 0); ctx.lineTo(xx, plotH); ctx.stroke(); ctx.setLineDash([]);
      } else if (o.p1 && o.p2) {
        const x1 = x(o.p1.idx), y1 = y(o.p1.price), x2 = x(o.p2.idx), y2 = y(o.p2.price);
        if (o.kind === 'trend') {
          ctx.strokeStyle = o.color; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        } else if (o.kind === 'rect') {
          ctx.fillStyle = o.color + '26'; ctx.strokeStyle = o.color; ctx.lineWidth = 1;
          ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
          ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        } else if (o.kind === 'fib') {
          ctx.font = FONT_LABEL; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
          for (const lv of [0, 0.382, 0.5, 0.618, 1]) {
            const yy = y1 + (y2 - y1) * lv;
            ctx.strokeStyle = (lv === 0 || lv === 1) ? o.color : o.color + 'b3'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(x1, yy); ctx.lineTo(x2, yy); ctx.stroke();
            ctx.fillStyle = o.color;
            ctx.fillText(`${lv.toFixed(3)} ${(o.p2.price + (o.p1.price - o.p2.price) * lv).toFixed(2)}`, Math.min(x1, x2) + 4, yy);
          }
        }
      } else if (o.kind === 'text' && o.p1) {
        ctx.fillStyle = o.color; ctx.font = '12px Tahoma, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
        ctx.fillText(o.text ?? '', x(o.p1.idx) + 4, y(o.p1.price) - 4);
      }
      ctx.restore();
    }
    // نقطة رسم معلّقة (النقرة الأولى من أداة بنقطتين)
    if (pendingRef.current) {
      const pp = pendingRef.current;
      ctx.fillStyle = '#4d9feb';
      ctx.beginPath(); ctx.arc(x(pp.idx), y(pp.price), 4, 0, Math.PI * 2); ctx.fill();
    }

    // خط Bid اللحظي (مثل MT5: خط متقطع رفيع + بطاقة سعره على المحور)
    const bid = bidLine ?? (liveCandle && Number.isFinite(liveCandle.c) ? liveCandle.c : null);
    if (bid != null && Number.isFinite(bid)) {
      const yy = Math.round(y(bid)) + 0.5;
      if (yy >= 0 && yy <= plotH) {
        ctx.strokeStyle = S.bid; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke();
        pushAxisTag(bid, S.bidTagBg, S.bidTagText, 5, true);
      }
    }
    // خطوط Ask / Last (اختيارية من خصائص MT5) — بطاقات ملوّنة على المحور
    const drawPriceLine = (price: number | null | undefined, color: string, dashed: number[]) => {
      if (price == null || !Number.isFinite(price)) return;
      const yy = Math.round(y(price)) + 0.5;
      if (yy < 0 || yy > plotH) return;
      ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.setLineDash(dashed);
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke(); ctx.setLineDash([]);
      pushAxisTag(price, color, S.bg, 4);
    };
    if (propsRef.current?.showAskLine) {
      const st = propsRef.current.askLineStyle;
      drawPriceLine(askLine, propsRef.current.colors.ask, st === 'solid' ? [] : st === 'dashed' ? [6, 4] : [2, 3]);
    }
    if (propsRef.current?.showLastLine) {
      drawPriceLine(lastLine ?? (data.length ? data[data.length - 1].c : null), propsRef.current.colors.last, [2, 2]);
    }

    // Crosshair: خطان متقاطعان + بطاقتا سعر وزمن
    const hov = hoverRef.current;
    if (hov && hov.idx >= i0 && hov.idx <= i1) {
      const xx = Math.round(hov.x) + 0.5;
      const yy = Math.round(hov.y) + 0.5;
      ctx.strokeStyle = S.cross; ctx.globalAlpha = 0.75; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(xx, 0); ctx.lineTo(xx, plotH); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke(); ctx.globalAlpha = 1;
      // بطاقة السعر تدخل القائمة الموحدة بأعلى أولوية (تُرسم أخيراً)
      const priceAtY = lo + ((plotH - hov.y) / plotH) * (hi - lo);
      pushAxisTag(priceAtY, S.crossTagBg, S.crossTagText, 9);
      // بطاقة الزمن على المحور السفلي
      const tAtX = data[hov.idx].t;
      const tw = ctx.measureText(fmtTime(tAtX) + ' ' + fmtDay(tAtX)).width;
      ctx.fillStyle = S.crossTagBg;
      const tx = Math.max(2, Math.min(plotW - tw - 10, xx - tw / 2 - 5));
      ctx.fillRect(tx, fullH + 1, tw + 10, TIME_H - 2);
      ctx.fillStyle = S.crossTagText;
      ctx.fillText(`${fmtTime(tAtX)} ${fmtDay(tAtX)}`, tx + (tw + 10) / 2, fullH + TIME_H / 2 + 0.5);
      ctx.font = FONT_LABEL; ctx.textAlign = 'left';
    }

    // نافذة RSI (14) — أسفل السعر كـ MT5: خطوط 30/50/70 + القيمة الحية
    // توضيح فائق: نافذة أظهر + خط RSI أسمك بكثير + مناطق التشبع ملوّنة خفيفاً
    if (paneH > 0) {
      const paneTop = plotH + 1;
      const paneBot = fullH - 2;
      // خلفية النافذة
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(0, paneTop, w, fullH - paneTop);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, paneTop + 0.5); ctx.lineTo(w, paneTop + 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, paneBot + 0.5); ctx.lineTo(w, paneBot + 0.5); ctx.stroke();
      const ry = (v: number) => paneBot - (v / 100) * (paneBot - paneTop);
      // مناطق التشبع الشرائي/البيعي (70–100 / 0–30) بصبغة خفيفة
      ctx.fillStyle = 'rgba(255,70,85,0.10)'; ctx.fillRect(0, ry(100), plotW, ry(70) - ry(100));
      ctx.fillStyle = 'rgba(0,200,120,0.10)'; ctx.fillRect(0, ry(30), plotW, ry(0) - ry(30));
      ctx.font = FONT_TAG; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      for (const lv of [30, 50, 70]) {
        const yy = Math.round(ry(lv)) + 0.5;
        ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke();
        ctx.fillStyle = S.fg; ctx.fillText(String(lv), plotW + 6, yy);
      }
      if (rsiData?.length) {
        const t2iR = new Map<number, number>();
        data.forEach((d, i) => t2iR.set(d.t, i));
        // خط RSI سميك + هالة خفيفة
        ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 3.4; ctx.beginPath();
        let started = false;
        for (const pt of rsiData) {
          if (pt.v == null || !Number.isFinite(pt.v)) continue;
          const ii = t2iR.get(pt.t); if (ii === undefined) continue;
          const xx = x(ii), yy = ry(Math.max(0, Math.min(100, pt.v)));
          if (!started) { ctx.moveTo(xx, yy); started = true; } else ctx.lineTo(xx, yy);
        }
        ctx.stroke();
        ctx.globalAlpha = 0.30; ctx.lineWidth = 6; ctx.stroke();
        ctx.globalAlpha = 1;
        const lastR = [...rsiData].reverse().find(q => q.v != null)?.v;
        if (lastR != null) {
          ctx.fillStyle = '#e879f9'; ctx.font = FONT_TAG; ctx.textAlign = 'left';
          ctx.fillText(`RSI (14)  ${lastR.toFixed(1)}`, 8, paneTop + 12);
          ctx.font = FONT_LABEL;
        }
      }
    }

    // بطاقات المحور الأيمن الموحدة — تُرسم أخيراً فوق كل شيء مع منع التراكب:
    // تُرتّب بالأولوية ثم بالموضع، وكل بطاقة تُزاح للأسفل/للأعلى كي لا تتداخل مع جارتها.
    if (axisTags.length) {
      const TAG_H = 21, GAP = 3;
      const sorted = [...axisTags].sort((a, b) => (b.prio - a.prio) || (a.yy - b.yy));
      const placed: { top: number; bot: number }[] = [];
      const finalY = new Map<AxisTag, number>();
      for (const tg of sorted) {
        let top = Math.max(0, Math.min(plotH - TAG_H, tg.yy - TAG_H / 2));
        let moved = true, guard = 0;
        while (moved && guard++ < 40) {
          moved = false;
          for (const pl of placed) {
            if (top < pl.bot + GAP && top + TAG_H > pl.top - GAP) {
              top = pl.bot + GAP; moved = true;
              if (top + TAG_H > plotH) { top = Math.max(0, pl.top - GAP - TAG_H); }
              break;
            }
          }
        }
        finalY.set(tg, top + TAG_H / 2);
        placed.push({ top, bot: top + TAG_H });
      }
      ctx.font = FONT_TAG; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const tg of axisTags) {
        const cy = finalY.get(tg) ?? tg.yy;
        ctx.fillStyle = tg.bg;
        ctx.fillRect(plotW + 1, cy - TAG_H / 2, AXIS_W - 2, TAG_H);
        if (tg.arrow) {
          ctx.beginPath();
          ctx.moveTo(plotW + 1, cy - TAG_H / 2); ctx.lineTo(plotW - 6, cy); ctx.lineTo(plotW + 1, cy + TAG_H / 2);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = tg.fg;
        ctx.fillText(tg.text, plotW + AXIS_W / 2, cy + 0.5);
      }
      ctx.font = FONT_LABEL; ctx.textAlign = 'left';
    }

    // إطار خارجي
    ctx.strokeStyle = P0?.colors.axis ?? S.axis; ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, plotW, plotH);
    if (paneH > 0) { ctx.strokeRect(0.5, plotH + 0.5, plotW, fullH - plotH); }
  }

  drawRef.current = draw;

  const hoverBox = useMemo(() => {
    const src = hovered ?? (propsState?.showDataWindow && candles.length ? candles[candles.length - 1] : null);
    if (!src) return null;
    return { ...src, chg: src.c - src.o };
  }, [hovered, propsState?.showDataWindow, candles]);

  const typeBtn = (t: Mt5ChartType, label: string, Icon: typeof CandlestickChart) => (
    <button
      key={t}
      onClick={() => onType(t)}
      title={label}
      className={cn(
        'flex items-center gap-1 px-2 py-1.5 rounded-sm border text-[11px] leading-none',
        ctype === t
          ? 'bg-[#2b3d5c] text-white border-[#4d9feb]'
          : 'bg-[#171722] text-[#9a9ab0] border-[#343446] hover:bg-[#2a2a38] hover:text-[#d6d6e0]',
      )}
    >
      <Icon size={15} /> <span className="hidden sm:inline">{label}</span>
    </button>
  );

  return (
    <div className="flex flex-col h-full min-h-0" dir="ltr">
      {/* شريط أدوات الشارت (داخل نافذة الشارت كما في MT5) — يُخفى بخيار View */}
      {propsState?.showChartToolbar !== false && (
      <div className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 bg-[#2a2a38] border-b border-[#343446] flex-wrap" dir="ltr">
        {typeBtn('candles', 'Candles', CandlestickChart)}
        {typeBtn('bars', 'Bars', BarChart3)}
        {typeBtn('line', 'Line', LineChart)}
        <span className="w-px h-4 bg-[#d4d0c8] mx-0.5" />
        <button onClick={zoomIn} title="تكبير (أو عجلة الماوس)" className="p-1.5 rounded-sm border border-[#343446] bg-[#171722] hover:bg-[#2a2a38] text-[#d6d6e0]"><Plus size={15} /></button>
        <button onClick={zoomOut} title="تصغير" className="p-1.5 rounded-sm border border-[#343446] bg-[#171722] hover:bg-[#2a2a38] text-[#d6d6e0]"><Minus size={15} /></button>
        <button onClick={resetView} title="إعادة العرض — آخر الشموع (نقر مزدوج أيضاً)" className="px-2 py-1.5 rounded-sm border border-[#343446] bg-[#171722] hover:bg-[#2a2a38] text-[11px] leading-none text-[#d6d6e0]">Fit</button>
        <span className="w-px h-4 bg-[#d4d0c8] mx-0.5" />
        <label className="flex items-center gap-1.5" title="مخطط ألوان MT5 الرسمي">
          <span className="text-[11px] text-[#9a9ab0]">Scheme</span>
          <select value={schemeId} onChange={e => onScheme(e.target.value as Mt5SchemeId)} dir="ltr"
            className="bg-[#171722] text-[#d6d6e0] border border-[#343446] rounded-sm text-[11.5px] px-1.5 py-1 outline-none cursor-pointer">
            {MT5_SCHEME_ORDER.map(id => <option key={id} value={id}>{MT5_SCHEMES[id].name}</option>)}
          </select>
        </label>
        <button onClick={() => setPropsOpen(true)} title="خصائص الشارت — Chart Properties (F7 مثل MT5)" className="flex items-center gap-1 px-2 py-1.5 rounded-sm border border-[#343446] bg-[#171722] hover:bg-[#2a2a38] text-[#9a9ab0] text-[11px] leading-none"><Settings2 size={15} /> <span className="hidden sm:inline">Properties</span></button>
        <span className="mr-auto text-[11px] text-[#6e6e86] hidden lg:inline">
          عجلة = زوم · سحب = إزاحة · نقر مزدوج = Fit
        </span>
      </div>
      )}

      {/* صندوق OHLC (MT5: أعلى الشارت) */}
      <div className="shrink-0 relative h-[32px] overflow-hidden" style={{ background: S.bg }}>
        {hoverBox ? (
          <div className="absolute inset-y-0 left-2 flex items-center gap-2 font-mono text-[13.5px] font-medium tabular-nums whitespace-nowrap" dir="ltr" style={{ color: S.fg }}>
            <span>{new Date(hoverBox.t).toISOString().slice(0, 10)} {fmtTime(hoverBox.t)}</span>
            <span>Open: <b>{hoverBox.o.toFixed(places(hoverBox.o))}</b></span>
            <span>High: <b>{hoverBox.h.toFixed(places(hoverBox.h))}</b></span>
            <span>Low: <b>{hoverBox.l.toFixed(places(hoverBox.l))}</b></span>
            <span>Close: <b>{hoverBox.c.toFixed(places(hoverBox.c))}</b></span>
            <span style={{ color: hoverBox.chg >= 0 ? S.bull : S.bear }}>{hoverBox.chg >= 0 ? '+' : ''}{hoverBox.chg.toFixed(places(hoverBox.chg))}</span>
            {hoverBox.v != null && <span>Vol: {hoverBox.v.toLocaleString('en-US')}</span>}
          </div>
        ) : (
          <div className="absolute inset-y-0 left-2 flex items-center text-[12.5px]" style={{ color: S.fg, opacity: 0.65 }}>
            XAUUSD.m{tfLabel ? `,${tfLabel}` : ''} — مرّر المؤشر لعرض OHLC الشمعة
          </div>
        )}
      </div>

      {/* مساحة الرسم */}
      <div ref={wrapRef} className="flex-1 min-h-0 relative overflow-hidden" style={{ background: S.bg, cursor: 'crosshair' }} onClick={() => setCtxMenu(null)}>
        <canvas ref={canvasRef} className="block" />
        {ctxMenu && (
          <div className="absolute z-30 min-w-[220px] bg-[#232330] border border-[#3c3c50] shadow-[4px_4px_16px_rgba(0,0,0,0.65)] py-1" style={{ left: ctxMenu.x, top: ctxMenu.y }} dir="ltr" onClick={e => e.stopPropagation()}>
            {[
              { label: 'Properties — خصائص الشارت  F7', fn: () => { setCtxMenu(null); setPropsOpen(true); } },
              { label: 'Refresh — تحديث', fn: () => { setCtxMenu(null); requestDraw(); } },
              { label: ctype === 'candles' ? 'Bars — أعمدة' : 'Candlesticks — شموع', fn: () => { setCtxMenu(null); onType(ctype === 'candles' ? 'bars' : 'candles'); } },
              { label: ctype === 'line' ? 'Candlesticks — شموع' : 'Line Chart — خط', fn: () => { setCtxMenu(null); onType(ctype === 'line' ? 'candles' : 'line'); } },
              { label: propsState?.showVolumes ? 'Volumes: ON — الأحجام' : 'Volumes: OFF — الأحجام', fn: () => { setCtxMenu(null); setPropsState(prev => { const n = { ...(prev ?? loadMtProps()), showVolumes: !(prev?.showVolumes ?? false) }; saveMtProps(n); return n; }); } },
              { label: 'Auto Scale — مقياس تلقائي', fn: () => { setCtxMenu(null); setPropsState(prev => { const n = { ...(prev ?? loadMtProps()), verticalScale: 'auto' as const }; saveMtProps(n); return n; }); } },
            ].map(it => (
              <button key={it.label} onClick={it.fn} className="w-full text-left px-3 py-1.5 text-[11.5px] text-[#d6d6e0] hover:bg-[#2b3d5c] hover:text-white">{it.label}</button>
            ))}
          </div>
        )}
      </div>

      {propsOpen && propsState && (
        <Mt5ChartProperties
          symbol="XAUUSD.m"
          timeframeLabel={tfLabel ?? 'M15'}
          chartType={ctype as MtPropType}
          onType={t => onType(t as Mt5ChartType)}
          state={propsState}
          onChange={onPropsChange}
          onClose={() => setPropsOpen(false)}
        />
      )}
    </div>
  );
}
