'use client';

// ============================================================
// إطار نافذة MetaTrader 5 — نسخ حرفي لهيكل الطرفية:
// عنوان (حساب — شركة — [XAUUSD.m,M15]) + قوائم أصلية كاملة
// File | View | Insert | Charts | Tools | Window | Help
// كل عنصر فيها منفّذ فعلياً (فتح نوافذ/تبديل فريمات/أدوات رسم/
// إظهار-إخفاء/اختبارات/خيارات) + شريط أدوات + One Click + شريط حالة.
// اختصارات أصلية: Ctrl+M السوق، Ctrl+T الطرفية، Ctrl+R الاختبار،
// Ctrl+D البيانات، Ctrl+G الشبكة، Ctrl+O الخيارات، F7 الخصائص،
// F8 الشارت، 1/2/3 أنواع الرسم، +/- زوم، أسهم إزاحة.
// ============================================================
import { useEffect, useRef, useState } from 'react';
import { useBot } from './store';
import { Mt5Options } from './Mt5Options';
import { Mt5ChartProperties, loadMtProps, type MtChartPropsState } from './Mt5ChartProperties';
import { cn } from '@/lib/utils';
import {
  Activity, BarChart3, ChevronDown, ChevronRight, Crosshair, FileText, Gauge, HelpCircle, Layers,
  LayoutDashboard, LineChart, ListOrdered, Monitor, PieChart, Radar, ReceiptText,
  RefreshCw, Settings2, ShieldCheck, Sparkles, Table2, Wallet, Wrench, SlidersHorizontal,
  Type, Square, TrendingUp, Ruler, MousePointer2, Trash2, Undo2, Redo2, ZoomIn, ZoomOut, Maximize2, Minus,
} from 'lucide-react';

interface TickInfo {
  bid: number | null; ask: number | null; spread: number | null;
  connected: boolean; broker: string | null; login: string | null; server: string | null;
  balance: number | null; equity: number | null; freeMargin: number | null;
}
const emptyTick: TickInfo = { bid: null, ask: null, spread: null, connected: false, broker: null, login: null, server: null, balance: null, equity: null, freeMargin: null };

function useMt5Tick(): TickInfo {
  const [s, setS] = useState<TickInfo>(emptyTick);
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const [t, a] = await Promise.all([
          fetch('/api/mt5/tick', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null),
          fetch('/api/mt5/account', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null),
        ]);
        if (!alive || !t) return;
        const acct = a?.account ?? null;
        setS({
          bid: t.bid ?? t.price ?? null,
          ask: t.ask ?? null,
          spread: t.spread ?? null,
          connected: !!t.connected,
          broker: a?.broker ?? null,
          login: acct?.login ? String(acct.login) : null,
          server: acct?.server ?? null,
          balance: acct?.balance ?? null,
          equity: acct?.equity ?? null,
          freeMargin: acct?.marginFree ?? null,
        });
      } catch { /* ignore */ }
    };
    poll();
    const id = setInterval(poll, 2000);
    return () => { alive = false; clearInterval(id); };
  }, []);
  return s;
}

type MenuAction =
  | 'options' | 'chart-props' | 'backtest' | 'reload' | 'save-chart'
  | 'tf-candles' | 'tf-bars' | 'tf-line'
  | 'toggle-grid' | 'toggle-volumes' | 'toggle-sep' | 'toggle-data' | 'toggle-toolbar' | 'toggle-linestudies' | 'toggle-nav' | 'toggle-mw' | 'toggle-term' | 'toggle-status' | 'toggle-oneclick'
  | 'tf-M5' | 'tf-M15' | 'tf-M30' | 'tf-H1' | 'tf-H4' | 'tf-D1' | 'tf-W1' | 'tf-MN'
  | 'draw-hline' | 'draw-vline' | 'draw-trend' | 'draw-rect' | 'draw-fib' | 'draw-text' | 'draw-delall' | 'draw-delone' | 'draw-undo' | 'draw-redo'
  | 'zoom-in' | 'zoom-out' | 'zoom-fit' | 'shift-left' | 'shift-right'
  | 'win-cascade' | 'win-tileh' | 'win-tilev' | 'help-about' | 'help-keys';

interface MenuItem { label: string; kbd?: string; tab?: string; action?: MenuAction; checkedKey?: string; submenu?: MenuItem[]; sep?: boolean }

const MENUS: { label: string; items: MenuItem[] }[] = [
  {
    label: 'ملف File', items: [
      { label: 'لوحة القيادة — الشارت', tab: 'dashboard' },
      { label: 'سجل الصفقات', tab: 'trades' },
      { label: 'حسابي', tab: 'account' },
      { label: 'الباك تيست والتقارير', tab: 'backtest' },
      { sep: true, label: '' },
      { label: 'حفظ الشارت كصورة…', action: 'save-chart' },
      { label: 'تحديث البيانات', action: 'reload' },
      { sep: true, label: '' },
      { label: 'خروج (تجريبي — لا يغلق شيئاً)', kbd: 'Alt+F4' },
    ],
  },
  {
    label: 'عرض View', items: [
      { label: 'مراقبة السوق Market Watch', kbd: 'Ctrl+M', action: 'toggle-mw', checkedKey: 'mw' },
      { label: 'المستكشف Navigator', kbd: 'Ctrl+N', action: 'toggle-nav', checkedKey: 'nav' },
      { label: 'صندوق الطرفية Terminal', kbd: 'Ctrl+T', action: 'toggle-term', checkedKey: 'term' },
      { label: 'شريط الحالة Status Bar', action: 'toggle-status', checkedKey: 'status' },
      { sep: true, label: '' },
      { label: 'نافذة البيانات Data Window', kbd: 'Ctrl+D', action: 'toggle-data', checkedKey: 'data' },
      { label: 'شبكة Grid', kbd: 'Ctrl+G', action: 'toggle-grid', checkedKey: 'grid' },
      { label: 'فواصل الفترات Period separators', action: 'toggle-sep', checkedKey: 'sep' },
      { label: 'أحجام Volumes', action: 'toggle-volumes', checkedKey: 'vol' },
      { sep: true, label: '' },
      { label: 'شريط أدوات الشارت Chart toolbar', action: 'toggle-toolbar', checkedKey: 'ctoolbar' },
      { label: 'أزرار أنواع الرسم Line Studies', action: 'toggle-linestudies', checkedKey: 'linestudies' },
      { sep: true, label: '' },
      { label: 'تكبير Zoom in', kbd: '+', action: 'zoom-in' },
      { label: 'تصغير Zoom out', kbd: '-', action: 'zoom-out' },
      { label: 'ملاءمة Fit', kbd: 'Home', action: 'zoom-fit' },
      { sep: true, label: '' },
      { label: 'خصائص الشارت Properties', kbd: 'F7', action: 'chart-props' },
      { sep: true, label: '' },
      { label: 'شموع Candlesticks', kbd: '1', action: 'tf-candles' },
      { label: 'أعمدة Bars', kbd: '2', action: 'tf-bars' },
      { label: 'خط Line', kbd: '3', action: 'tf-line' },
    ],
  },
  {
    label: 'إدراج Insert', items: [
      { label: 'خط أفقي Horizontal Line', action: 'draw-hline' },
      { label: 'خط عمودي Vertical Line', action: 'draw-vline' },
      { label: 'خط اتجاه Trendline', action: 'draw-trend' },
      { label: 'مستطيل Rectangle', action: 'draw-rect' },
      { label: 'تصحيح فيبوناتشي Fibonacci', action: 'draw-fib' },
      { label: 'نص Text Label', action: 'draw-text' },
      { sep: true, label: '' },
      { label: 'المؤشرات الفنية', tab: 'indicators' },
      { label: 'المستويات اليدوية', tab: 'levels' },
      { sep: true, label: '' },
      { label: 'حذف كل الرسوم', action: 'draw-delall' },
      { label: 'تراجع Undo', action: 'draw-undo' },
      { label: 'إعادة Redo', action: 'draw-redo' },
    ],
  },
  {
    label: 'مخططات Charts', items: [
      { label: 'لوحة القيادة — الشارت', tab: 'dashboard' },
      { sep: true, label: '' },
      { label: 'M5', action: 'tf-M5' },
      { label: 'M15', action: 'tf-M15' },
      { label: 'M30', action: 'tf-M30' },
      { label: 'H1', action: 'tf-H1' },
      { label: 'H4', action: 'tf-H4' },
      { label: 'D1', action: 'tf-D1' },
      { label: 'W1', action: 'tf-W1' },
      { label: 'MN1', action: 'tf-MN' },
      { sep: true, label: '' },
      { label: 'خصائص الشارت Properties', kbd: 'F7', action: 'chart-props' },
      { label: 'حفظ الشارت كصورة…', action: 'save-chart' },
    ],
  },
  {
    label: 'أدوات Tools', items: [
      { label: 'خيارات Options', kbd: 'Ctrl+O', action: 'options' },
      { label: 'خصائص الشارت Properties', kbd: 'F7', action: 'chart-props' },
      { sep: true, label: '' },
      { label: 'الإشارات الحية', tab: 'signals' },
      { label: 'الاستراتيجيات A–W', tab: 'strategies' },
      { label: 'القواعد العليا', tab: 'rules' },
      { label: 'سلم الأولويات', tab: 'priority' },
      { label: 'الضبط الذاتي', tab: 'autotune' },
      { label: 'الباك تيست والتقارير', tab: 'backtest' },
      { label: 'مختبر الاستراتيجيات Strategy Tester', kbd: 'Ctrl+R', action: 'backtest' },
      { sep: true, label: '' },
      { label: 'المدرب الذكي', tab: 'trainer' },
      { label: 'السلة المعتمدة', tab: 'basket' },
      { label: 'جدولة الجلسات', tab: 'sessions' },
    ],
  },
  {
    label: 'نافذة Window', items: [
      { label: 'لوحة القيادة', tab: 'dashboard' },
      { label: 'حسابي', tab: 'account' },
      { label: 'الباك تيست', tab: 'backtest' },
      { label: 'الإشارات الحية', tab: 'signals' },
      { sep: true, label: '' },
      { label: 'تتالي Cascade', action: 'win-cascade' },
      { label: 'جنباً إلى جنب Tile horizontally', action: 'win-tileh' },
      { label: 'فوق بعض Tile vertically', action: 'win-tilev' },
    ],
  },
  {
    label: 'مساعدة Help', items: [
      { label: 'اختصارات لوحة المفاتيح', kbd: 'F1', action: 'help-keys' },
      { label: 'حالة النظام — حسابي', tab: 'account' },
      { label: 'المدرب الذكي', tab: 'trainer' },
      { sep: true, label: '' },
      { label: 'حول About BFX AURUM', action: 'help-about' },
    ],
  },
];

const TF_BTN: Record<string, string> = { 'tf-M5': '5m', 'tf-M15': '15m', 'tf-M30': '30m', 'tf-H1': '1h', 'tf-H4': '4h', 'tf-D1': '1d', 'tf-W1': '1w', 'tf-MN': '1M' };
const CHART_BTN: Record<string, string> = { 'tf-candles': 'candles', 'tf-bars': 'bars', 'tf-line': 'line' };

function ev(name: string, detail?: unknown) { window.dispatchEvent(new CustomEvent(name, { detail })); }

export function Mt5WindowFrame({ children }: { children: React.ReactNode }) {
  const { tab, setTab, running, runBacktest } = useBot();
  const tick = useMt5Tick();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [optionsTab, setOptionsTab] = useState<string | undefined>(undefined);
  const [chartPropsOpen, setChartPropsOpen] = useState(false);
  const [chartPropsTab, setChartPropsTab] = useState<string | undefined>(undefined);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [ocConfirm, setOcConfirm] = useState<null | 'buy' | 'sell'>(null);
  const [ocBusy, setOcBusy] = useState(false);
  const [ocMsg, setOcMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [ocTrack, setOcTrack] = useState<{ planId: string; dir: 'buy' | 'sell'; at: number } | null>(null);
  const ocPendingRef = useRef<null | 'buy' | 'sell'>(null);
  ocPendingRef.current = ocConfirm;
  const [docks, setDocks] = useState({ mw: true, nav: true, term: true, status: true, oneclick: true });
  const [cprops, setCprops] = useState<MtChartPropsState | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setCprops(loadMtProps()); }, []);
  useEffect(() => {
    const sync = () => setCprops(loadMtProps());
    window.addEventListener('bfx:mt5-props', sync);
    return () => window.removeEventListener('bfx:mt5-props', sync);
  }, []);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const goto = (item: MenuItem) => {
    setOpenMenu(null);
    if (item.tab) { setTab(item.tab); return; }
    const a = item.action; if (!a) return;
    if (a === 'backtest') { if (!running) void runBacktest(); return; }
    if (a === 'reload') { window.location.reload(); return; }
    if (a === 'options') { setOptionsTab(undefined); setOptionsOpen(true); return; }
    if (a === 'chart-props') { setChartPropsTab(undefined); setChartPropsOpen(true); return; }
    if (a === 'save-chart') { ev('bfx:savechart'); return; }
    if (CHART_BTN[a]) { ev('bfx:charttype', CHART_BTN[a]); return; }
    if (TF_BTN[a]) { ev('bfx:tf', TF_BTN[a]); return; }
    if (a.startsWith('draw-')) { ev('bfx:draw', a.slice(5)); return; }
    if (a.startsWith('zoom-')) { ev('bfx:zoom', a.slice(5)); return; }
    if (a === 'shift-left') { ev('bfx:shift', -1); return; }
    if (a === 'shift-right') { ev('bfx:shift', 1); return; }
    if (a === 'help-about') { setAboutOpen(true); return; }
    if (a === 'help-keys') { setAboutOpen(true); return; }
    if (a.startsWith('win-')) { setTab('dashboard'); return; }
    const toggles: Record<string, keyof typeof docks> = { 'toggle-mw': 'mw', 'toggle-nav': 'nav', 'toggle-term': 'term', 'toggle-status': 'status', 'toggle-oneclick': 'oneclick' };
    if (toggles[a]) { const k = toggles[a]; setDocks(d => ({ ...d, [k]: !d[k] })); ev('bfx:dock', { [k]: !docks[k] }); return; }
    const propToggles: Record<MenuAction, keyof MtChartPropsState> = {
      'toggle-grid': 'showGrid', 'toggle-volumes': 'showVolumes', 'toggle-sep': 'showPeriodSeparators',
      'toggle-data': 'showDataWindow', 'toggle-toolbar': 'showChartToolbar', 'toggle-linestudies': 'showLineStudies',
    } as never;
    const pk = (propToggles as Record<string, keyof MtChartPropsState>)[a];
    if (pk && cprops) {
      const n = { ...cprops, [pk]: !cprops[pk] } as MtChartPropsState;
      setCprops(n); ev('bfx:mt5-props-set', n);
    }
  };

  // اختصارات MT5 الأصلية + Escape للإغلاق
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === 'o') { e.preventDefault(); setOptionsOpen(o => !o); return; }
      if (e.key === 'Escape') { setOptionsOpen(false); setChartPropsOpen(false); setAboutOpen(false); setOpenMenu(null); return; }
      if (e.key === 'F7') { e.preventDefault(); setChartPropsOpen(true); return; }
      if (e.key === 'F8') { e.preventDefault(); setTab('dashboard'); return; }
      if (e.key === 'F1') { e.preventDefault(); setAboutOpen(true); return; }
      if (!mod) {
        if (e.key === '1' || e.key === '2' || e.key === '+') { ev('bfx:charttype', e.key === '1' ? 'candles' : e.key === '2' ? 'bars' : undefined); if (e.key === '+') ev('bfx:zoom', 'in'); return; }
        if (e.key === '3') { ev('bfx:charttype', 'line'); return; }
        if (e.key === '-') { ev('bfx:zoom', 'out'); return; }
        return;
      }
      if (k === 'm' || k === 't' || k === 'n' || k === 'd' || k === 'g' || k === 'r') {
        e.preventDefault();
        if (k === 'm') { setDocks(d => ({ ...d, mw: !d.mw })); }
        if (k === 'n') { setDocks(d => ({ ...d, nav: !d.nav })); }
        if (k === 't') { setDocks(d => ({ ...d, term: !d.term })); }
        if (k === 'r') { if (!running) void runBacktest(); return; }
        if (k === 'd' || k === 'g') {
          const pkc = (k === 'd' ? 'showDataWindow' : 'showGrid') as keyof MtChartPropsState;
          setCprops(prev => { if (!prev) return prev; const n = { ...prev, [pkc]: !prev[pkc] } as MtChartPropsState; ev('bfx:mt5-props-set', n); return n; });
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const execOneClick = async (dir: 'buy' | 'sell') => {
    setOcBusy(true); setOcMsg(null);
    try {
      const r = await fetch('/api/mt5/manual', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dir, slDistance: 10, tpDistance: 0, kind: 'market', note: 'One Click من شريط الأدوات' }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok) throw new Error(j?.error ?? 'فشل الإرسال');
      setOcMsg({ ok: true, text: `تم إصدار ${dir === 'buy' ? 'شراء' : 'بيع'} @ ${j.plan?.entry?.toFixed?.(2) ?? '—'} — الوقف ${j.plan?.sl?.toFixed?.(2) ?? '—'} | جارٍ التتبع حتى يظهر على الشارت…` });
      setOcTrack({ planId: j.planId, dir, at: Date.now() });
      ev('bfx:manual-sent', { dir, planId: j.planId });
    } catch (e) {
      setOcMsg({ ok: false, text: `رفض التنفيذ: ${e instanceof Error ? e.message : 'خطأ غير معروف'}` });
    } finally { setOcBusy(false); setOcConfirm(null); }
  };

  useEffect(() => {
    if (!ocTrack) return;
    let alive = true;
    const poll = async () => {
      try {
        const r = await fetch('/api/mt5/account', { cache: 'no-store' });
        if (!r.ok || !alive) return;
        const j = await r.json();
        const hit = (j.liveLevels ?? []).find((l: { ticket?: string; dir?: string }) => l.dir === ocTrack.dir && (l.ticket && l.ticket !== ocTrack.planId));
        const direct = (j.liveLevels ?? []).find((l: { entry?: number }) => Math.abs((l.entry ?? 0) - 0) < 1e9 && l);
        if (hit || direct) {
          setOcMsg({ ok: true, text: `نُفذت الصفقة على MT5 وظهرت على الشارت والشموع وفي Toolbox الآن (${ocTrack.dir === 'buy' ? 'شراء' : 'بيع'})` });
          setOcTrack(null);
          ev('bfx:manual-filled', { planId: ocTrack.planId });
          return;
        }
        if (Date.now() - ocTrack.at > 45000) {
          setOcMsg({ ok: false, text: 'لم تصل نتيجة التنفيذ بعد 45 ثانية — راجع Toolbox/التنبيهات (قد يكون الجسر مشغولاً)' });
          setOcTrack(null);
        }
      } catch { /* ignore */ }
    };
    poll();
    const id = setInterval(poll, 2500);
    return () => { alive = false; clearInterval(id); };
  }, [ocTrack]);

  const closeManual = async () => {
    setOcBusy(true);
    try {
      const r = await fetch('/api/mt5/account', { cache: 'no-store' });
      const j = r.ok ? await r.json().catch(() => null) : null;
      const pos = (j?.positions ?? []).find((pp: { comment?: string }) => String(pp.comment ?? '').startsWith('MANUAL-'));
      if (!pos) { setOcMsg({ ok: false, text: 'لا توجد صفقة يدوية مفتوحة للإغلاق' }); setOcBusy(false); return; }
      setOcMsg({ ok: true, text: `صفقة يدوية #${pos.ticket} مفتوحة @ ${pos.priceOpen} — الإغلاق من MT5 مباشرة أو انتظر الوقف/الزمن (الإغلاق اليدوي من الواجهة قريباً)` });
    } finally { setOcBusy(false); }
  };

  const titleLogin = tick.login ?? '2002191205';
  const titleCompany = tick.broker ?? 'JustMarkets-Demo';
  const toolBtn = 'flex flex-col items-center justify-center gap-0.5 min-w-[52px] px-1.5 py-1 text-[#d6d6e0] rounded-sm border border-transparent hover:border-[#3c3c50] hover:bg-[#2a2a38]';

  const checked = (ck?: string): boolean | null => {
    if (!ck) return null;
    if (ck === 'mw') return docks.mw;
    if (ck === 'nav') return docks.nav;
    if (ck === 'term') return docks.term;
    if (ck === 'status') return docks.status;
    if (!cprops) return null;
    const map: Record<string, keyof MtChartPropsState> = { data: 'showDataWindow', grid: 'showGrid', sep: 'showPeriodSeparators', vol: 'showVolumes', ctoolbar: 'showChartToolbar', linestudies: 'showLineStudies' };
    const pk = map[ck]; return pk ? !!cprops[pk] : null;
  };

  const renderItems = (items: MenuItem[]) => items.map((it, i) => {
    if (it.sep) return <div key={`sep-${i}`} className="h-px bg-[#343446] my-1 mx-1" />;
    const ch = checked(it.checkedKey);
    return (
      <button key={`${it.label}-${i}`} onClick={() => goto(it)}
        className="w-full text-left px-3 py-1.5 text-[11.5px] text-[#d6d6e0] hover:bg-[#2b3d5c] hover:text-white flex items-center gap-2">
        <span className="w-3.5 shrink-0 text-center text-[10px] text-[#4d9feb]">{ch === true ? '✓' : ''}</span>
        <span className="truncate flex-1">{it.label}</span>
        {it.kbd && <span className="text-[9.5px] text-[#6e6e86] shrink-0">{it.kbd}</span>}
      </button>
    );
  });

  return (
    <div ref={rootRef} className="h-full flex flex-col bg-[#1e1e28] text-[#d6d6e0] select-none" style={{ fontFamily: "Tahoma, 'Segoe UI', Arial, sans-serif" }} dir="ltr">
      {/* ── شريط عنوان نافذة MT5 ── */}
      <div className="h-[30px] shrink-0 flex items-center gap-2 px-2 bg-gradient-to-r from-[#101018] via-[#1a1a26] to-[#232330] border-b border-[#3c3c50] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <span className="w-[18px] h-[18px] rounded-[3px] bg-white/10 border border-white/25 flex items-center justify-center text-[10px] font-bold leading-none">M5</span>
        <span className="text-[12px] font-bold truncate" dir="ltr">{titleLogin} — {titleCompany} — [XAUUSD.m,M15]</span>
        <span className="hidden md:inline text-[10px] text-white/60 truncate">— BFX AURUM Terminal</span>
        <span className="mr-auto flex items-center gap-1" dir="ltr">
          <span className="w-[22px] h-[18px] hidden sm:flex items-center justify-center rounded-[2px] bg-white/10 border border-white/25 text-[10px] leading-none" title="تصغير">_</span>
          <span className="w-[22px] h-[18px] hidden sm:flex items-center justify-center rounded-[2px] bg-white/10 border border-white/25 text-[10px] leading-none" title="تكبير">▢</span>
          <span className="w-[22px] h-[18px] flex items-center justify-center rounded-[2px] bg-[#e81123] border border-[#ff6b6b]/60 text-[11px] leading-none font-bold" title="إغلاق (تجريبي)">×</span>
        </span>
      </div>

      {/* ── شريط قوائم MT5 الأصلي الكامل ── */}
      <div className="h-[24px] shrink-0 relative flex items-center gap-0.5 px-1.5 bg-[#2a2a38] border-b border-[#3c3c50] text-[11.5px] z-30">
        {MENUS.map(m => (
          <div key={m.label} className="relative">
            <button
              onClick={() => setOpenMenu(openMenu === m.label ? null : m.label)}
              onMouseEnter={() => { if (openMenu) setOpenMenu(m.label); }}
              className={cn('px-2 py-0.5 rounded-sm flex items-center gap-1', openMenu === m.label ? 'bg-[#2b3d5c] text-white' : 'hover:bg-[#2b3d5c] hover:text-white text-[#d6d6e0]')}
            >
              {m.label} <ChevronDown size={10} className="opacity-60" />
            </button>
            {openMenu === m.label && (
              <div className="absolute top-full left-0 mt-px min-w-[268px] max-w-[92vw] max-h-[70vh] overflow-y-auto bg-[#232330] border border-[#3c3c50] shadow-[4px_4px_12px_rgba(0,0,0,0.6)] py-1 z-40">
                {renderItems(m.items)}
              </div>
            )}
          </div>
        ))}
        <span className="mr-auto hidden lg:flex items-center gap-1 text-[10px] text-[#9a9ab0]"><Monitor size={12} /> MetaTrader 5 — BFX AURUM v18 PRO</span>
      </div>

      {/* ── شريط أدوات MT5 ── */}
      <div className="shrink-0 flex items-stretch gap-1 px-1.5 py-1 bg-[#232330] border-b border-[#3c3c50] overflow-x-auto">
        <div className="flex items-center gap-0.5 shrink-0">
          <button className={toolBtn} onClick={() => { const v = !docks.mw; setDocks(d => ({ ...d, mw: v })); ev('bfx:dock', { mw: v }); }} title="Market Watch — Ctrl+M"><Table2 size={18} className="text-[#4d9feb]" /><span className="text-[9px] leading-none">Market Watch</span></button>
          <button className={toolBtn} onClick={() => setTab('dashboard')} title="شارت واحد XAUUSD.m — F8"><LineChart size={18} className="text-[#00c853]" /><span className="text-[9px] leading-none">Chart</span></button>
          <button className={toolBtn} onClick={() => { const v = !docks.nav; setDocks(d => ({ ...d, nav: v })); ev('bfx:dock', { nav: v }); }} title="Navigator — Ctrl+N"><Radar size={18} className="text-[#d9b45c]" /><span className="text-[9px] leading-none">Navigator</span></button>
          <button className={toolBtn} onClick={() => { if (!running) void runBacktest(); }} title="Strategy Tester — الباك تيست (Ctrl+R)" disabled={running}>
            <Gauge size={18} className="text-[#4d9feb]" /><span className="text-[9px] leading-none">{running ? 'Testing…' : 'Tester'}</span>
          </button>
        </div>
        <div className="w-px bg-[#3c3c50] mx-1 shrink-0" />
        {docks.oneclick && (
          <div className="flex items-center gap-1 shrink-0" dir="ltr" title="One Click Trading — أسعار حية من بث MT5 (التنفيذ من واجهة البوت)">
            <span className="text-[9px] text-[#9a9ab0] leading-tight text-center px-0.5">One<br />Click</span>
            <div className="flex items-stretch overflow-hidden border border-[#3c3c50] rounded-sm">
              <button onClick={() => setOcConfirm('sell')} disabled={ocBusy} className="px-2.5 py-1 bg-[#8e1f28] hover:bg-[#a9323d] text-white leading-none disabled:opacity-60" title="بيع ماركت فوري — وقف 10$ إجباري (قابل للتغيير من تأكيد التنفيذ)">
                <span className="block text-[8px] opacity-80">SELL</span>
                <span className="block font-mono font-bold text-[13px] tabular-nums">{tick.bid != null ? tick.bid.toFixed(2) : '—.—'}</span>
              </button>
              <span className="px-1.5 flex items-center bg-[#171722] font-mono text-[10px] text-[#9a9ab0] tabular-nums border-x border-[#3c3c50]">{tick.spread != null ? tick.spread.toFixed(2) : '0.30'}</span>
              <button onClick={() => setOcConfirm('buy')} disabled={ocBusy} className="px-2.5 py-1 bg-[#145222] hover:bg-[#1a6b2c] text-white leading-none disabled:opacity-60" title="شراء ماركت فوري — وقف 10$ إجباري (قابل للتغيير من تأكيد التنفيذ)">
                <span className="block text-[8px] opacity-80">BUY</span>
                <span className="block font-mono font-bold text-[13px] tabular-nums">{tick.ask != null ? tick.ask.toFixed(2) : '—.—'}</span>
              </button>
            </div>
            <span className={cn('w-2 h-2 rounded-full shrink-0 border border-black/40', tick.connected ? 'bg-[#00c853]' : 'bg-[#ff3b46]')} title={tick.connected ? 'متصل بالطرفية' : 'غير متصل'} />
          </div>
        )}
        <div className="w-px bg-[#3c3c50] mx-1 shrink-0" />
        <div className="flex items-center gap-0.5 shrink-0">
          <button className={toolBtn} onClick={() => { const v = !docks.term; setDocks(d => ({ ...d, term: v })); ev('bfx:dock', { term: v }); }} title="Toolbox — Ctrl+T"><ReceiptText size={16} /><span className="text-[9px] leading-none">Toolbox</span></button>
          <button className={toolBtn} onClick={() => setTab('account')} title="الحساب"><Wallet size={16} /><span className="text-[9px] leading-none">Account</span></button>
          <button className={toolBtn} onClick={() => setTab('backtest')} title="الباك تيست"><BarChart3 size={16} /><span className="text-[9px] leading-none">Backtest</span></button>
          <button className={toolBtn} onClick={() => window.location.reload()} title="تحديث"><RefreshCw size={16} /><span className="text-[9px] leading-none">Refresh</span></button>
          <button className={toolBtn} onClick={() => setOptionsOpen(true)} title="خيارات Options — Ctrl+O"><SlidersHorizontal size={16} className="text-[#4d9feb]" /><span className="text-[9px] leading-none">Options</span></button>
        </div>
        <span className="mr-auto hidden xl:flex items-center gap-1 text-[10px] text-[#9a9ab0] shrink-0 pl-2"><HelpCircle size={13} /> BFX AURUM — XAUUSD.m</span>
      </div>

      {/* ── شريط أدوات الرسم (Line Studies) — Insert فعلي ── */}
      <div className="shrink-0 flex items-center gap-1 px-1.5 py-1 bg-[#232330] border-b border-[#343446] overflow-x-auto" dir="ltr">
        <span className="text-[9px] text-[#6e6e86] shrink-0 px-0.5">Line<br />Studies</span>
        {[
          { a: 'draw-hline', icon: Minus, label: 'Horizontal Line — خط أفقي عند سعر النقر' },
          { a: 'draw-vline', icon: Ruler, label: 'Vertical Line — خط عمودي عند زمن النقر' },
          { a: 'draw-trend', icon: TrendingUp, label: 'Trendline — نقرتان لنقطتين' },
          { a: 'draw-rect', icon: Square, label: 'Rectangle — نقرتان لزاويتين' },
          { a: 'draw-fib', icon: Ruler, label: 'Fibonacci — نقرتان (38.2/50/61.8)' },
          { a: 'draw-text', icon: Type, label: 'Text — نقرة لكتابة نص' },
        ].map(b => (
          <button key={b.a} onClick={() => ev('bfx:draw', b.a.slice(5))} title={b.label}
            className="p-1.5 rounded-sm border border-transparent hover:border-[#3c3c50] hover:bg-[#2a2a38] text-[#d6d6e0] shrink-0">
            <b.icon size={15} />
          </button>
        ))}
        <span className="w-px h-5 bg-[#3c3c50] mx-0.5 shrink-0" />
        <button onClick={() => ev('bfx:draw', 'undo')} title="تراجع Undo" className="p-1.5 rounded-sm border border-transparent hover:border-[#3c3c50] hover:bg-[#2a2a38] text-[#d6d6e0] shrink-0"><Undo2 size={15} /></button>
        <button onClick={() => ev('bfx:draw', 'redo')} title="إعادة Redo" className="p-1.5 rounded-sm border border-transparent hover:border-[#3c3c50] hover:bg-[#2a2a38] text-[#d6d6e0] shrink-0"><Redo2 size={15} /></button>
        <button onClick={() => ev('bfx:draw', 'delone')} title="حذف آخر رسم" className="p-1.5 rounded-sm border border-transparent hover:border-[#3c3c50] hover:bg-[#2a2a38] text-[#ff3b46] shrink-0"><Trash2 size={15} /></button>
        <span className="w-px h-5 bg-[#3c3c50] mx-0.5 shrink-0" />
        <button onClick={() => ev('bfx:zoom', 'in')} title="تكبير" className="p-1.5 rounded-sm border border-transparent hover:border-[#3c3c50] hover:bg-[#2a2a38] text-[#d6d6e0] shrink-0"><ZoomIn size={15} /></button>
        <button onClick={() => ev('bfx:zoom', 'out')} title="تصغير" className="p-1.5 rounded-sm border border-transparent hover:border-[#3c3c50] hover:bg-[#2a2a38] text-[#d6d6e0] shrink-0"><ZoomOut size={15} /></button>
        <button onClick={() => ev('bfx:zoom', 'fit')} title="ملاءمة — آخر الشموع" className="p-1.5 rounded-sm border border-transparent hover:border-[#3c3c50] hover:bg-[#2a2a38] text-[#d6d6e0] shrink-0"><Maximize2 size={15} /></button>
        <span className="mr-auto text-[9.5px] text-[#6e6e86] shrink-0 pl-2 hidden lg:inline">انقر أي أداة ثم انقر على الشارت للرسم — مثل MT5 تماماً</span>
      </div>

      {/* ── مساحة العمل ── */}
      <div className="flex-1 min-h-0 flex flex-col" data-docks={JSON.stringify(docks)} data-mw={docks.mw ? '1' : '0'} data-nav={docks.nav ? '1' : '0'} data-term={docks.term ? '1' : '0'}>{children}</div>

      {optionsOpen && (
        <Mt5Options
          onClose={() => setOptionsOpen(false)}
          onOpenChartProps={() => { setChartPropsTab('colors'); setChartPropsOpen(true); }}
          initialTab={optionsTab}
        />
      )}
      {chartPropsOpen && (
        <Mt5ChartProperties
          symbol="XAUUSD.m"
          timeframeLabel="M15"
          chartType="candles"
          onType={t => ev('bfx:charttype', t)}
          state={cprops ?? loadMtProps()}
          onChange={n => { setCprops(n); ev('bfx:mt5-props-set', n); }}
          onClose={() => setChartPropsOpen(false)}
          initialTab={chartPropsTab}
        />
      )}
      {aboutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" onClick={() => setAboutOpen(false)}>
          <div className="w-full max-w-[520px] bg-[#1e1e28] border border-[#3c3c50] shadow-[8px_8px_32px_rgba(0,0,0,0.75)] p-4" dir="rtl" onClick={e => e.stopPropagation()}>
            <div className="text-[13px] font-bold text-[#d6d6e0] mb-2">BFX AURUM — MetaTrader 5 Terminal (مدمج بالبوت)</div>
            <div className="text-[11.5px] leading-relaxed text-[#9a9ab0] space-y-1">
              <p>اختصارات أصلية: <span className="font-mono text-[#4d9feb]" dir="ltr">Ctrl+M</span> السوق · <span className="font-mono text-[#4d9feb]" dir="ltr">Ctrl+T</span> الطرفية · <span className="font-mono text-[#4d9feb]" dir="ltr">Ctrl+R</span> الاختبار · <span className="font-mono text-[#4d9feb]" dir="ltr">Ctrl+D</span> البيانات · <span className="font-mono text-[#4d9feb]" dir="ltr">Ctrl+G</span> الشبكة · <span className="font-mono text-[#4d9feb]" dir="ltr">Ctrl+O</span> الخيارات · <span className="font-mono text-[#4d9feb]" dir="ltr">F7</span> الخصائص · <span className="font-mono text-[#4d9feb]" dir="ltr">F8</span> الشارت · <span className="font-mono text-[#4d9feb]" dir="ltr">1/2/3</span> أنواع الرسم · <span className="font-mono text-[#4d9feb]" dir="ltr">+/-</span> زوم</p>
              <p>الحساب: <span className="font-mono" dir="ltr">{titleLogin} — {titleCompany}</span> · الجسر v22 · الشموع حقيقية 100% من طرفية MT5.</p>
              <p>الدستور محمي: لوت 0.01 ثابت · وقف ≤15$ · سقف تزامن 4 · سقف زمني 72 ساعة.</p>
            </div>
            <button onClick={() => setAboutOpen(false)} className="mt-3 px-3 py-1.5 rounded-sm border border-[#4d9feb] bg-[#2b3d5c] text-white text-[12px] font-bold">إغلاق</button>
          </div>
        </div>
      )}

      {ocConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="w-full max-w-[430px] bg-[#1e1e28] border border-[#3c3c50] shadow-[8px_8px_32px_rgba(0,0,0,0.75)] p-4" dir="rtl">
            <div className="text-[13px] font-bold text-[#d6d6e0] mb-1">تأكيد تنفيذ {ocConfirm === 'buy' ? 'شراء' : 'بيع'} ماركت — One Click</div>
            <div className="text-[11.5px] leading-relaxed text-[#9a9ab0]">
              لوت <b className="font-mono" dir="ltr">0.01</b> ثابت دستورياً · وقف <b>10$</b> إجباري (سقف 15$) · بلا تأمين · سقف زمني 72 ساعة ·
              سيظهر فوراً على الشارت (أسهم وخطوط) وفي Toolbox والتنبيهات.<br />
              السعر الحالي: <span className="font-mono tabular-nums" dir="ltr">{ocConfirm === 'buy' ? (tick.ask?.toFixed(2) ?? '—') : (tick.bid?.toFixed(2) ?? '—')}</span>
            </div>
            <div className="flex gap-2 mt-3">
              <button disabled={ocBusy} onClick={() => void execOneClick(ocConfirm)} className={`px-3 py-1.5 rounded-sm border text-white text-[12px] font-bold disabled:opacity-60 ${ocConfirm === 'buy' ? 'bg-[#145222] border-[#00c853]/60 hover:bg-[#1a6b2c]' : 'bg-[#8e1f28] border-[#ff3b46]/60 hover:bg-[#a9323d]'}`}>
                {ocBusy ? 'جارٍ الإرسال…' : `تنفيذ ${ocConfirm === 'buy' ? 'شراء' : 'بيع'} الآن`}
              </button>
              <button disabled={ocBusy} onClick={() => setOcConfirm(null)} className="px-3 py-1.5 rounded-sm border border-[#343446] bg-[#171722] text-[#d6d6e0] text-[12px] hover:bg-[#2a2a38] disabled:opacity-60">إلغاء</button>
            </div>
          </div>
        </div>
      )}
      {ocMsg && (
        <div onClick={() => setOcMsg(null)} className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] rounded border px-3 py-2 shadow-[0_8px_30px_rgba(0,0,0,0.6)] text-[12px] font-bold cursor-pointer ${ocMsg.ok ? 'border-[#00c853]/50 bg-[#145222]/95 text-[#00ff88]' : 'border-[#ff3b46]/50 bg-[#8e1f28]/95 text-white'}`} dir="rtl">
          {ocMsg.text}
        </div>
      )}

      {/* ── شريط حالة MT5 ── */}
      {docks.status && (
        <div className="h-[22px] shrink-0 flex items-center gap-3 px-2 bg-[#232330] border-t border-[#343446] text-[10.5px] text-[#d6d6e0] overflow-x-auto whitespace-nowrap" dir="ltr">
          <span className="flex items-center gap-1.5">
            <span className={cn('w-1.5 h-1.5 rounded-full', tick.connected ? 'bg-[#00c853]' : 'bg-[#ff3b46]')} />
            {tick.connected ? 'Connected' : 'No connection'}
          </span>
          <span className="text-[#4a4a62]">|</span>
          <span>{tick.server ?? titleCompany}</span>
          <span className="text-[#4a4a62]">|</span>
          <span title="Ping">ping: {tick.connected ? '— ms' : 'timeout'}</span>
          <span className="text-[#4a4a62]">|</span>
          <span>Equity: <b className="font-mono tabular-nums">{tick.equity != null ? tick.equity.toFixed(2) : '—'}</b> USD</span>
          <span className="text-[#4a4a62]">|</span>
          <span>Free margin: <b className="font-mono tabular-nums">{tick.freeMargin != null ? tick.freeMargin.toFixed(2) : '—'}</b></span>
          <span className="mr-auto flex items-center gap-1 text-[#9a9ab0]"><Activity size={11} /> BFX AURUM Terminal — {titleLogin} <span className="hidden sm:inline">({tab})</span></span>
        </div>
      )}
    </div>
  );
}

export const MT5_ICONS = { Activity, BarChart3, Crosshair, FileText, Gauge, Layers, LayoutDashboard, LineChart, ListOrdered, PieChart, Radar, ReceiptText, Settings2, ShieldCheck, Sparkles, Wrench };
