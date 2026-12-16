'use client';

// ============================================================
// خصائص شارت MetaTrader 5 — نافذة Properties طبق الأصل:
// Common (Symbol/Period/Description) | Chart (نوع + Scheme + Show)
// Colors (كل عنصر بلون MT5 الأصلي) | Shift/Left offset | Scale
// تُحفظ محلياً (localStorage) — لا تمس إعدادات البوت إطلاقاً.
// ============================================================
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type MtSchemeId = 'green' | 'yellow' | 'blackOnWhite' | 'colorOnWhite' | 'blueOnBlack' | 'redOnBlack';
export type MtChartType = 'candles' | 'bars' | 'line';

export interface MtChartColors {
  bg: string; fg: string; grid: string; axis: string;
  barUp: string; barDown: string; line: string; vol: string;
  bid: string; ask: string; last: string;
  entry: string; sl: string; tp: string; struct: string;
  buyArrow: string; sellArrow: string;
}

export interface MtChartPropsState {
  scheme: MtSchemeId;
  colors: MtChartColors;
  showGrid: boolean;
  showVolumes: boolean;
  showPeriodSeparators: boolean;
  showAskLine: boolean;
  showLastLine: boolean;
  showBidLine: boolean;
  askLineStyle: 'solid' | 'dashed' | 'dotted';
  verticalScale: 'auto' | 'fixed' | 'percent';
  chartShift: number; // 0..5 — إزاحة الشارت يميناً (افتراضي MT5 = 3)
  leftOffset: number; // 0..3
  scaleFixMin: number; // 0 = تلقائي
  scaleFixMax: number;
  // أعمدة مثل خصائص MT5 الحرفية — كلها فعّالة فعلاً (افتراضي MT5 مذكور)
  oneClickTrading: boolean; // true افتراضي MT4
  chartBackground: boolean; // false افتراضي — خلفية صورة
  chartForeground: boolean; // true افتراضي — الرسم فوق الخلفية
  showDescriptions: boolean; // true افتراضي — أوصاف أعلى الشارت
  mouseZoom: boolean; // true افتراضي — عجلة الماوس للزوم
  magnet: boolean; // magnets to candle values عند النقر على الشموع
  showDataWindow: boolean; // Ctrl+D — إبقاء صندوق OHLC لآخر شمعة دائماً
  showChartToolbar: boolean; // إظهار شريط أدوات الشارت (View > Toolbars > Charts)
  showLineStudies: boolean; // إظهار أزرار أنواع الرسم (View > Toolbars > Line Studies)
  showEmaLines: boolean; // EMA 20/90 على الشموع (افتراضي MT5 للبوت: مفعّل)
  showRsiPane: boolean; // نافذة RSI أسفل الشارت
  showFvgGaps: boolean; // فجوات FVG المخفية (Fair Value Gaps)
  showSweeps: boolean; // سحب السيولة (Liquidity sweeps)
}

export const MT5_DEFAULT_COLORS: MtChartColors = {
  bg: '#05070a', fg: '#e9edf2', grid: '#141a24', axis: '#2c3646',
  barUp: '#22c55e', barDown: '#f43f5e', line: '#22c55e', vol: '#14532d',
  bid: '#d7dde8', ask: '#f59e0b', last: '#38bdf8',
  entry: '#60a5fa', sl: '#fb7185', tp: '#4ade80', struct: '#94a3b8',
  buyArrow: '#60a5fa', sellArrow: '#fb7185',
};

export const MT5_SCHEMES: Record<MtSchemeId, { name: string; colors: MtChartColors }> = {
  green: {
    name: 'Green on Black',
    colors: {
      bg: '#05070a', fg: '#e9edf2', grid: '#141a24', axis: '#2c3646',
      barUp: '#22c55e', barDown: '#f43f5e', line: '#22c55e', vol: '#14532d',
      bid: '#d7dde8', ask: '#f59e0b', last: '#38bdf8',
      entry: '#60a5fa', sl: '#fb7185', tp: '#4ade80', struct: '#94a3b8',
      buyArrow: '#60a5fa', sellArrow: '#fb7185',
    },
  },
  yellow: {
    name: 'Yellow on Black',
    colors: {
      bg: '#000000', fg: '#c8c8c8', grid: '#282828', axis: '#3a3a3a',
      barUp: '#ffff00', barDown: '#ffff00', line: '#ffff00', vol: '#008000',
      bid: '#c8c8c8', ask: '#ff9900', last: '#4d9feb',
      entry: '#4e86e0', sl: '#ff2d2d', tp: '#00e70b', struct: '#7a7a7a',
      buyArrow: '#4d9feb', sellArrow: '#ff4444',
    },
  },
  blackOnWhite: {
    name: 'Black on White',
    colors: {
      bg: '#ffffff', fg: '#000000', grid: '#c0c0c0', axis: '#a0a0a0',
      barUp: '#000000', barDown: '#000000', line: '#000000', vol: '#008000',
      bid: '#909090', ask: '#cc6600', last: '#0000cc',
      entry: '#0000cc', sl: '#cc0000', tp: '#008000', struct: '#808080',
      buyArrow: '#0000cc', sellArrow: '#cc0000',
    },
  },
  colorOnWhite: {
    name: 'Color on White',
    colors: {
      bg: '#ffffff', fg: '#000000', grid: '#c0c0c0', axis: '#a0a0a0',
      barUp: '#008000', barDown: '#ff0000', line: '#0000ff', vol: '#008000',
      bid: '#909090', ask: '#cc6600', last: '#0000cc',
      entry: '#0000cc', sl: '#cc0000', tp: '#008000', struct: '#808080',
      buyArrow: '#0000cc', sellArrow: '#cc0000',
    },
  },
  blueOnBlack: {
    name: 'Blue on Black',
    colors: {
      bg: '#000000', fg: '#c8c8c8', grid: '#282828', axis: '#3a3a3a',
      barUp: '#4d9feb', barDown: '#ff3b46', line: '#4d9feb', vol: '#2b3d5c',
      bid: '#c8c8c8', ask: '#ff9900', last: '#00e70b',
      entry: '#4e86e0', sl: '#ff2d2d', tp: '#00e70b', struct: '#7a7a7a',
      buyArrow: '#4d9feb', sellArrow: '#ff4444',
    },
  },
  redOnBlack: {
    name: 'Red on Black',
    colors: {
      bg: '#000000', fg: '#c8c8c8', grid: '#282828', axis: '#3a3a3a',
      barUp: '#ff3b46', barDown: '#ff9933', line: '#ff3b46', vol: '#8e1f28',
      bid: '#c8c8c8', ask: '#4d9feb', last: '#00e70b',
      entry: '#4e86e0', sl: '#ff2d2d', tp: '#00e70b', struct: '#7a7a7a',
      buyArrow: '#4d9feb', sellArrow: '#ff4444',
    },
  },
};
export const MT5_SCHEME_ORDER: MtSchemeId[] = ['green', 'yellow', 'blackOnWhite', 'colorOnWhite', 'blueOnBlack', 'redOnBlack'];

export const DEFAULT_PROPS: MtChartPropsState = {
  scheme: 'green',
  colors: { ...MT5_DEFAULT_COLORS },
  showGrid: true,
  showVolumes: false,
  showPeriodSeparators: true,
  showAskLine: false,
  showLastLine: false,
  showBidLine: true,
  askLineStyle: 'solid',
  verticalScale: 'auto',
  chartShift: 3,
  leftOffset: 0,
  scaleFixMin: 0,
  scaleFixMax: 0,
  oneClickTrading: true,
  chartBackground: false,
  chartForeground: true,
  showDescriptions: true,
  mouseZoom: true,
  magnet: true,
  showDataWindow: false,
  showChartToolbar: true,
  showLineStudies: true,
  showEmaLines: true,
  showRsiPane: true,
  showFvgGaps: true,
  showSweeps: true,
};

const LS_PROPS = 'bfx-mt5-chartprops-v1';
export function loadMtProps(): MtChartPropsState {
  try {
    const raw = localStorage.getItem(LS_PROPS);
    if (!raw) return { ...DEFAULT_PROPS };
    const j = JSON.parse(raw) as Partial<MtChartPropsState>;
    return {
      ...DEFAULT_PROPS,
      ...j,
      // فرض الوضوح: RSI + سحب السيولة ظاهران دائماً (طلب المالك — حتى لو حُفظ إخفاؤهما قديماً)
      showRsiPane: true,
      showSweeps: true,
      showFvgGaps: true,
      showEmaLines: true,
      colors: { ...DEFAULT_PROPS.colors, ...(j.colors ?? {}) },
    };
  } catch { return { ...DEFAULT_PROPS }; }
}
export function saveMtProps(p: MtChartPropsState) {
  try { localStorage.setItem(LS_PROPS, JSON.stringify(p)); } catch { /* ignore */ }
}

// عناوين عناصر الألوان بنفس أسماء MT5
const COLOR_FIELDS: { key: keyof MtChartColors; label: string }[] = [
  { key: 'bg', label: 'Chart background' },
  { key: 'fg', label: 'Chart foreground' },
  { key: 'grid', label: 'Grid' },
  { key: 'axis', label: 'Axes' },
  { key: 'barUp', label: 'Bull candle' },
  { key: 'barDown', label: 'Bear candle' },
  { key: 'line', label: 'Line chart' },
  { key: 'vol', label: 'Volumes' },
  { key: 'bid', label: 'Bid line' },
  { key: 'ask', label: 'Ask line' },
  { key: 'last', label: 'Last price line' },
  { key: 'entry', label: 'Entry level' },
  { key: 'sl', label: 'Stop loss' },
  { key: 'tp', label: 'Take profit' },
  { key: 'buyArrow', label: 'Buy arrow' },
  { key: 'sellArrow', label: 'Sell arrow' },
];

type Tab = 'common' | 'chart' | 'colors' | 'objects' | 'shift' | 'scale';

export function Mt5ChartProperties({
  symbol, timeframeLabel, chartType, onType, state, onChange, onClose, initialTab,
}: {
  symbol: string;
  timeframeLabel: string;
  chartType: MtChartType;
  onType: (t: MtChartType) => void;
  state: MtChartPropsState;
  onChange: (p: MtChartPropsState) => void;
  onClose: () => void;
  initialTab?: string;
}) {
  const [tab, setTab] = useState<Tab>(() => { const v = initialTab; return v === 'common' || v === 'colors' || v === 'objects' || v === 'shift' || v === 'scale' || v === 'chart' ? v : 'chart'; });
  const [draft, setDraft] = useState<MtChartPropsState>(state);
  useEffect(() => { setDraft(state); }, [state]);

  const set = (patch: Partial<MtChartPropsState>) => setDraft(d => ({ ...d, ...patch }));
  const setColor = (k: keyof MtChartColors, v: string) =>
    setDraft(d => ({ ...d, colors: { ...d.colors, [k]: v } }));

  const applyScheme = (id: MtSchemeId) => {
    setDraft(d => ({ ...d, scheme: id, colors: { ...MT5_SCHEMES[id].colors } }));
  };

  const commit = () => { onChange(draft); saveMtProps(draft); onClose(); };
  const resetAll = () => { const d = { ...DEFAULT_PROPS, colors: { ...MT5_DEFAULT_COLORS } }; setDraft(d); onChange(d); saveMtProps(d); onClose(); };

  const tabBtn = (id: Tab, label: string) => (
    <button key={id} onClick={() => setTab(id)}
      className={cn('px-2.5 py-1 text-[11px] rounded-t-sm border border-b-0',
        tab === id ? 'bg-[#171722] border-[#3c3c50] text-[#4d9feb] font-bold' : 'bg-[#2a2a38] border-[#343446] text-[#9a9ab0] hover:bg-[#33334a]')}>
      {label}
    </button>
  );

  const chk = (label: string, v: boolean, fn: (b: boolean) => void) => (
    <label className="flex items-center gap-2 text-[12px] text-[#d6d6e0] cursor-pointer py-0.5">
      <input type="checkbox" checked={v} onChange={e => fn(e.target.checked)} className="accent-[#4d9feb] w-3.5 h-3.5" />
      {label}
    </label>
  );

  const numInp = (label: string, v: number, fn: (n: number) => void, step = 1) => (
    <label className="flex items-center justify-between gap-3 py-1">
      <span className="text-[12px] text-[#9a9ab0]">{label}</span>
      <input type="number" value={v} step={step} onChange={e => fn(Number(e.target.value))}
        className="w-[110px] bg-[#171722] border border-[#3c3c50] rounded-sm px-1.5 py-1 font-mono text-[12px] text-[#d6d6e0] outline-none focus:border-[#4d9feb]" dir="ltr" />
    </label>
  );

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-3" role="dialog" aria-modal="true" aria-label="خصائص الشارت — Chart Properties">
      <div className="w-full max-w-[560px] max-h-full flex flex-col bg-[#1e1e28] border border-[#3c3c50] shadow-[8px_8px_32px_rgba(0,0,0,0.75)]" dir="ltr">
        <div className="shrink-0 h-[28px] flex items-center gap-2 px-2 bg-gradient-to-r from-[#101018] via-[#1a1a26] to-[#232330] border-b border-[#3c3c50] text-white">
          <span className="text-[11.5px] font-bold truncate">Properties — {symbol},{timeframeLabel}</span>
          <span className="mr-auto">
            <button onClick={onClose} title="إغلاق" className="w-[22px] h-[18px] flex items-center justify-center rounded-[2px] bg-[#e81123] hover:bg-[#c50f1f] border border-[#ff6b6b]/60 text-white">
              <X size={12} strokeWidth={2.5} />
            </button>
          </span>
        </div>

        <div className="shrink-0 flex items-end gap-0.5 px-2 pt-2">
          {tabBtn('common', 'Common')}
          {tabBtn('chart', 'Chart')}
          {tabBtn('colors', 'Colors')}
          {tabBtn('objects', 'Objects')}
          {tabBtn('shift', 'Shift')}
          {tabBtn('scale', 'Scale')}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto bg-[#171722] border-t border-[#3c3c50] p-3">
          {tab === 'common' && (
            <div>
              <div className="space-y-1 text-[12px]">
                <div className="flex justify-between py-1 border-b border-[#2a2a38]"><span className="text-[#9a9ab0]">Symbol</span><span className="font-mono text-[#4d9feb] font-bold">{symbol}</span></div>
                <div className="flex justify-between py-1 border-b border-[#2a2a38]"><span className="text-[#9a9ab0]">Period</span><span className="font-mono">{timeframeLabel}</span></div>
                <div className="flex justify-between py-1 border-b border-[#2a2a38]"><span className="text-[#9a9ab0]">Description</span><span>Gold vs US Dollar — JustMarkets</span></div>
                <div className="flex justify-between py-1 border-b border-[#2a2a38]"><span className="text-[#9a9ab0]">Chart type</span>
                  <span className="flex gap-1">
                    {(['candles', 'bars', 'line'] as MtChartType[]).map(t => (
                      <button key={t} onClick={() => onType(t)}
                        className={cn('px-2 py-0.5 rounded-sm border text-[11px]', chartType === t ? 'bg-[#2b3d5c] border-[#4d9feb] text-white' : 'bg-[#232330] border-[#343446] text-[#9a9ab0] hover:bg-[#2a2a38]')}>
                        {t === 'candles' ? 'Candlesticks' : t === 'bars' ? 'Bars' : 'Line'}
                      </button>
                    ))}
                  </span>
                </div>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-[#6e6e86]">
                الشموع الحقيقية 100% من طرفية MT5 عبر الجسر — لا بيانات محاكاة. تغيير الألوان والخيارات هنا تجميلي فقط ولا يمس إعدادات البوت.
              </p>
            </div>
          )}

          {tab === 'chart' && (
            <div>
              <div className="mb-3">
                <div className="text-[11px] font-bold text-[#9a9ab0] mb-1">Scheme — مخطط ألوان MT5 الرسمي</div>
                <div className="grid grid-cols-2 gap-1">
                  {MT5_SCHEME_ORDER.map(id => (
                    <button key={id} onClick={() => applyScheme(id)}
                      className={cn('flex items-center gap-2 px-2 py-1.5 rounded-sm border text-[11.5px] text-left',
                        draft.scheme === id ? 'bg-[#2b3d5c] border-[#4d9feb] text-white' : 'bg-[#232330] border-[#343446] text-[#d6d6e0] hover:bg-[#2a2a38]')}>
                      <span className="flex gap-0.5 shrink-0">
                        <span className="w-3 h-3 rounded-[2px] border border-black/40" style={{ background: MT5_SCHEMES[id].colors.barUp }} />
                        <span className="w-3 h-3 rounded-[2px] border border-black/40" style={{ background: MT5_SCHEMES[id].colors.barDown }} />
                        <span className="w-3 h-3 rounded-[2px] border border-black/40" style={{ background: MT5_SCHEMES[id].colors.bg }} />
                      </span>
                      {MT5_SCHEMES[id].name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="text-[11px] font-bold text-[#9a9ab0] mb-1">Show — إظهار</div>
              {chk('Grid — الشبكة', draft.showGrid, b => set({ showGrid: b }))}
              {chk('Volumes — الأحجام', draft.showVolumes, b => set({ showVolumes: b }))}
              {chk('EMA 20/90 — خطوط المتوسطات على الشموع', draft.showEmaLines, b => set({ showEmaLines: b }))}
              {chk('RSI (14) — نافذة المؤشر أسفل الشارت', draft.showRsiPane, b => set({ showRsiPane: b }))}
              {chk('Hidden gaps FVG — الفجوات السعرية المخفية', draft.showFvgGaps, b => set({ showFvgGaps: b }))}
              {chk('Liquidity sweeps — سحب السيولة', draft.showSweeps, b => set({ showSweeps: b }))}
              {chk('Period separators — فواصل الجلسات/الأيام', draft.showPeriodSeparators, b => set({ showPeriodSeparators: b }))}
              {chk('Bid line — خط العرض', draft.showBidLine, b => set({ showBidLine: b }))}
              {chk('Ask line — خط الطلب', draft.showAskLine, b => set({ showAskLine: b }))}
              {chk('Last price line — خط آخر سعر', draft.showLastLine, b => set({ showLastLine: b }))}
              {chk('One Click Trading access — الوصول للتداول بنقرة (افتراضي MT4)', draft.oneClickTrading, b => set({ oneClickTrading: b }))}
              {chk('Chart background — الخلفية (افتراضي MT4)', draft.chartBackground, b => set({ chartBackground: b }))}
              {chk('Chart foreground — الرسم فوق الخلفية (افتراضي MT5)', draft.chartForeground, b => set({ chartForeground: b }))}
              {chk('Show descriptions — أوصاف الرمز/الفريم (افتراضي MT5)', draft.showDescriptions, b => set({ showDescriptions: b }))}
              {chk('Mouse scrolling — عجلة الماوس للزوم (افتراضي MT5)', draft.mouseZoom, b => set({ mouseZoom: b }))}
              {chk('Magnetism — الانجذاب لقيم الشموع عند النقر (افتراضي MT5)', draft.magnet, b => set({ magnet: b }))}
              <label className="flex items-center justify-between gap-3 py-1">
                <span className="text-[12px] text-[#9a9ab0]">Ask line style</span>
                <select value={draft.askLineStyle} onChange={e => set({ askLineStyle: e.target.value as MtChartPropsState['askLineStyle'] })}
                  className="bg-[#232330] border border-[#343446] rounded-sm px-1.5 py-1 text-[12px] text-[#d6d6e0] outline-none" dir="ltr">
                  <option value="solid">Solid</option>
                  <option value="dashed">Dashed</option>
                  <option value="dotted">Dotted</option>
                </select>
              </label>
            </div>
          )}

          {tab === 'colors' && (
            <div>
              <p className="text-[11px] text-[#6e6e86] mb-2">انقر أي لون لتعديله — الافتراضي Green on Black الأصلي. «Reset» يعيد الألوان الافتراضية.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                {COLOR_FIELDS.map(f => (
                  <label key={f.key} className="flex items-center justify-between gap-2 py-1 cursor-pointer">
                    <span className="text-[12px] text-[#d6d6e0]">{f.label}</span>
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] text-[#6e6e86] uppercase">{draft.colors[f.key]}</span>
                      <input type="color" value={draft.colors[f.key]} onChange={e => setColor(f.key, e.target.value)}
                        className="w-8 h-6 rounded-sm border border-[#3c3c50] bg-transparent cursor-pointer p-0" title={f.label} />
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}


          {tab === 'objects' && (
            <div>
              <p className="text-[11px] text-[#6e6e86] mb-2">نفس تبويب Objects في خصائص MT5 — يتحكم بما تراه على الشارت الآن:</p>
              {chk('Grid lines — خطوط الشبكة', draft.showGrid, b => set({ showGrid: b }))}
              {chk('Volumes — أعمدة الأحجام أسفل الشارت', draft.showVolumes, b => set({ showVolumes: b }))}
              {chk('EMA 20/90 — خطوط المتوسطات', draft.showEmaLines, b => set({ showEmaLines: b }))}
              {chk('RSI pane — نافذة RSI', draft.showRsiPane, b => set({ showRsiPane: b }))}
              {chk('FVG gaps — الفجوات المخفية', draft.showFvgGaps, b => set({ showFvgGaps: b }))}
              {chk('Liquidity sweeps — سحب السيولة', draft.showSweeps, b => set({ showSweeps: b }))}
              {chk('Period separators — فواصل الأيام والجلسات', draft.showPeriodSeparators, b => set({ showPeriodSeparators: b }))}
              {chk('Bid line — خط العرض', draft.showBidLine, b => set({ showBidLine: b }))}
              {chk('Ask line — خط الطلب', draft.showAskLine, b => set({ showAskLine: b }))}
              {chk('Last price line — خط آخر سعر', draft.showLastLine, b => set({ showLastLine: b }))}
              <p className="mt-3 text-[11px] leading-relaxed text-[#6e6e86]">
                مستويات الدخول/الوقف/الهدف للصفقات الحية تُرسم دائماً كخطوط متقطعة بأسماء الصفقات — لا يمكن إخفاؤها (حماية ضد فقدانها بصرياً).
              </p>
            </div>
          )}

          {tab === 'shift' && (
            <div>
              {numInp('Chart shift (0-5) — إزاحة الشارت', draft.chartShift, n => set({ chartShift: Math.max(0, Math.min(5, Math.round(n))) }))}
              {numInp('Left offset (0-3) — إزاحة يسار', draft.leftOffset, n => set({ leftOffset: Math.max(0, Math.min(3, Math.round(n))) }))}
              <p className="mt-2 text-[11px] leading-relaxed text-[#6e6e86]">
                الإزاحة الأصلية في MT5 (افتراضي 3) تترك فراغاً يمين الشارت كي لا يلتصق آخر شمعة بمحور الأسعار. الإزاحة اليسرى تبعد أول شمعة عن الحافة اليسرى.
              </p>
            </div>
          )}

          {tab === 'scale' && (
            <div>
              <label className="flex items-center justify-between gap-3 py-1">
                <span className="text-[12px] text-[#9a9ab0]">Vertical scale</span>
                <select value={draft.verticalScale} onChange={e => set({ verticalScale: e.target.value as MtChartPropsState['verticalScale'] })}
                  className="bg-[#232330] border border-[#343446] rounded-sm px-1.5 py-1 text-[12px] text-[#d6d6e0] outline-none" dir="ltr">
                  <option value="auto">Auto (افتراضي MT5)</option>
                  <option value="fixed">Fixed min/max</option>
                  <option value="percent">Percent %</option>
                </select>
              </label>
              {draft.verticalScale === 'fixed' && (
                <>
                  {numInp('Scale fix min (0 = auto)', draft.scaleFixMin, n => set({ scaleFixMin: Math.max(0, n) }), 0.01)}
                  {numInp('Scale fix max (0 = auto)', draft.scaleFixMax, n => set({ scaleFixMax: Math.max(0, n) }), 0.01)}
                </>
              )}
              {draft.verticalScale === 'percent' && (
                <p className="mt-2 text-[11px] text-[#6e6e86]">المحور يعرض تغيّر السعر بالنسبة المئوية من أول شمعة ظاهرة.</p>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 flex items-center gap-2 px-2 py-2 border-t border-[#343446] bg-[#232330]">
          <button onClick={() => { onChange(draft); saveMtProps(draft); }} className="px-3 py-1.5 rounded-sm border border-[#343446] bg-[#171722] text-[#d6d6e0] text-[12px] hover:bg-[#2a2a38]">Apply — تطبيق</button>
          <button onClick={resetAll} className="px-3 py-1.5 rounded-sm border border-[#343446] bg-[#171722] text-[#ff3b46] text-[12px] hover:bg-[#2a2a38]">Reset — إعادة</button>
          <span className="mr-auto flex gap-2">
            <button onClick={onClose} className="px-3 py-1.5 rounded-sm border border-[#343446] bg-[#171722] text-[#d6d6e0] text-[12px] hover:bg-[#2a2a38]">Cancel</button>
            <button onClick={commit} className="px-3 py-1.5 rounded-sm border border-[#4d9feb] bg-[#2b3d5c] text-white text-[12px] font-bold hover:bg-[#35507a]">OK — موافق</button>
          </span>
        </div>
      </div>
    </div>
  );
}
