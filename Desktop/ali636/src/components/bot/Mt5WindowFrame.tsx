'use client';

// ============================================================
// إطار نافذة MetaTrader 5 — نسخ طبق الأصل لهيكل الطرفية:
// عنوان (اسم الحساب — الشركة — [XAUUSD.m,M15]) + شريط قوائم
// (File/View/Insert/Charts/Tools/Window/Help) + شريط أدوات
// (Market Watch والنافذة والمستكشف والاختبار + One Click Trading)
// + شريط حالة سفلي (اتصال/بنج/حقوق ملكية). كل العناصر وظيفية:
// القوائم تفتح أقسام البوت، وأزرار الأدوات تبدّل النوافذ،
// وOne Click يعرض Bid/Ask اللحظي من الجسر.
// ============================================================
import { useEffect, useRef, useState } from 'react';
import { useBot } from './store';
import { Mt5Options } from './Mt5Options';
import { cn } from '@/lib/utils';
import {
  Activity, BarChart3, ChevronDown, Crosshair, FileText, Gauge, HelpCircle, Layers,
  LayoutDashboard, LineChart, ListOrdered, Monitor, PieChart, Radar, ReceiptText,
  RefreshCw, Settings2, ShieldCheck, Sparkles, Table2, Wallet, Wrench, SlidersHorizontal,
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

const MENUS: { label: string; items: { label: string; tab?: string; action?: 'backtest' | 'reload' | 'options' }[] }[] = [
  {
    label: 'ملف File', items: [
      { label: 'لوحة القيادة — الشارت', tab: 'dashboard' },
      { label: 'سجل الصفقات', tab: 'trades' },
      { label: 'حسابي', tab: 'account' },
      { label: 'الباك تيست والتقارير', tab: 'backtest' },
    ],
  },
  {
    label: 'عرض View', items: [
      { label: 'الإشارات الحية', tab: 'signals' },
      { label: 'الاستراتيجيات A–W', tab: 'strategies' },
      { label: 'المستويات اليدوية', tab: 'levels' },
      { label: 'المدرب الذكي', tab: 'trainer' },
    ],
  },
  {
    label: 'إدراج Insert', items: [
      { label: 'المؤشرات الفنية', tab: 'indicators' },
      { label: 'جدولة الجلسات', tab: 'sessions' },
      { label: 'السلة المعتمدة', tab: 'basket' },
    ],
  },
  {
    label: 'مخططات Charts', items: [
      { label: 'لوحة القيادة — الشارت', tab: 'dashboard' },
      { label: 'تشغيل الباك تيست الآن', action: 'backtest' },
      { label: 'تحديث البيانات', action: 'reload' },
    ],
  },
  {
    label: 'أدوات Tools', items: [
      { label: 'القواعد العليا', tab: 'rules' },
      { label: 'خيارات Options — Ctrl+O', action: 'options' },
      { label: 'سلم الأولويات', tab: 'priority' },
      { label: 'الضبط الذاتي', tab: 'autotune' },
    ],
  },
  {
    label: 'نافذة Window', items: [
      { label: 'لوحة القيادة', tab: 'dashboard' },
      { label: 'حسابي', tab: 'account' },
      { label: 'الباك تيست', tab: 'backtest' },
      { label: 'الإشارات الحية', tab: 'signals' },
    ],
  },
  {
    label: 'مساعدة Help', items: [
      { label: 'حالة النظام — حسابي', tab: 'account' },
      { label: 'المدرب الذكي', tab: 'trainer' },
    ],
  },
];

export function Mt5WindowFrame({ children }: { children: React.ReactNode }) {
  const { tab, setTab, running, runBacktest } = useBot();
  const tick = useMt5Tick();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [lastSync, setLastSync] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); setOptionsOpen(o => !o); }
      if (e.key === 'Escape') { setOptionsOpen(false); setOpenMenu(null); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const goto = (item: { tab?: string; action?: string }) => {
    setOpenMenu(null);
    if (item.action === 'backtest') { if (!running) void runBacktest(); return; }
    if (item.action === 'reload') { window.location.reload(); return; }
    if (item.action === 'options') { setOptionsOpen(true); return; }
    if (item.tab) setTab(item.tab);
  };

  const titleLogin = tick.login ?? '2002191205';
  const titleCompany = tick.broker ?? 'JustMarkets-Demo';

  const toolBtn = 'flex flex-col items-center justify-center gap-0.5 min-w-[52px] px-1.5 py-1 text-[#d6d6e0] rounded-sm border border-transparent hover:border-[#3c3c50] hover:bg-[#2a2a38]';

  return (
    <div ref={rootRef} className="h-full flex flex-col bg-[#1e1e28] text-[#d6d6e0] select-none" style={{ fontFamily: "Tahoma, 'Segoe UI', Arial, sans-serif" }} dir="ltr">
      {/* ── شريط عنوان نافذة MT5 ── */}
      <div className="h-[30px] shrink-0 flex items-center gap-2 px-2 bg-gradient-to-r from-[#101018] via-[#1a1a26] to-[#232330] border-b border-[#3c3c50] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]">
        <span className="w-[18px] h-[18px] rounded-[3px] bg-white/15 border border-white/30 flex items-center justify-center text-[10px] font-bold leading-none">M5</span>
        <span className="text-[12px] font-bold truncate" dir="ltr">
          {titleLogin} — {titleCompany} — [XAUUSD.m,M15]
        </span>
        <span className="hidden md:inline text-[10px] text-white/70 truncate">— BFX AURUM Terminal</span>
        <span className="mr-auto flex items-center gap-1" dir="ltr">
          <span className="w-[22px] h-[18px] hidden sm:flex items-center justify-center rounded-[2px] bg-white/10 border border-white/25 text-[10px] leading-none" title="تصغير">_</span>
          <span className="w-[22px] h-[18px] hidden sm:flex items-center justify-center rounded-[2px] bg-white/10 border border-white/25 text-[10px] leading-none" title="تكبير">▢</span>
          <span className="w-[22px] h-[18px] flex items-center justify-center rounded-[2px] bg-[#e81123] border border-[#ff6b6b]/60 text-[11px] leading-none font-bold" title="إغلاق (تجريبي)">×</span>
        </span>
      </div>

      {/* ── شريط قوائم MT5 ── */}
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
              <div className="absolute top-full left-0 mt-px min-w-[210px] bg-[#232330] border border-[#3c3c50] shadow-[4px_4px_12px_rgba(0,0,0,0.6)] py-1 z-40">
                {m.items.map(it => (
                  <button key={it.label} onClick={() => goto(it)} className="w-full text-left px-3 py-1.5 text-[11.5px] text-[#d6d6e0] hover:bg-[#2b3d5c] hover:text-white flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-50 shrink-0" />
                    <span className="truncate">{it.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        <span className="mr-auto hidden lg:flex items-center gap-1 text-[10px] text-[#9a9ab0]">
          <Monitor size={12} /> MetaTrader 5 — BFX AURUM v18 PRO
        </span>
      </div>

      {/* ── شريط أدوات MT5 ── */}
      <div className="shrink-0 flex items-stretch gap-1 px-1.5 py-1 bg-[#232330] border-b border-[#3c3c50] overflow-x-auto">
        <div className="flex items-center gap-0.5 shrink-0">
          <button className={toolBtn} onClick={() => setTab('dashboard')} title="Market Watch — لوحة القيادة">
            <Table2 size={18} className="text-[#4d9feb]" /><span className="text-[9px] leading-none">Market Watch</span>
          </button>
          <button className={toolBtn} onClick={() => setTab('dashboard')} title="شارت واحد XAUUSD.m">
            <LineChart size={18} className="text-[#00c853]" /><span className="text-[9px] leading-none">Chart</span>
          </button>
          <button className={toolBtn} onClick={() => setTab('strategies')} title="Navigator — الاستراتيجيات">
            <Radar size={18} className="text-[#d9b45c]" /><span className="text-[9px] leading-none">Navigator</span>
          </button>
          <button className={toolBtn} onClick={() => { if (!running) void runBacktest(); }} title="Strategy Tester — الباك تيست" disabled={running}>
            <Gauge size={18} className="text-[#4d9feb]" /><span className="text-[9px] leading-none">{running ? 'Testing…' : 'Tester'}</span>
          </button>
        </div>

        <div className="w-px bg-[#3c3c50] mx-1 shrink-0" />

        {/* One Click Trading — Bid/Ask لحظي مثل MT5 */}
        <div className="flex items-center gap-1 shrink-0" dir="ltr" title="One Click Trading — أسعار حية من بث MT5 (التنفيذ من واجهة البوت)">
          <span className="text-[9px] text-[#9a9ab0] leading-tight text-center px-0.5">One<br />Click</span>
          <div className="flex items-stretch overflow-hidden border border-[#3c3c50] rounded-sm">
            <button onClick={() => setTab('signals')} className="px-2.5 py-1 bg-[#8e1f28] hover:bg-[#a9323d] text-white leading-none">
              <span className="block text-[8px] opacity-80">SELL</span>
              <span className="block font-mono font-bold text-[13px] tabular-nums">{tick.bid != null ? tick.bid.toFixed(2) : '—.—'}</span>
            </button>
            <span className="px-1.5 flex items-center bg-[#171722] font-mono text-[10px] text-[#9a9ab0] tabular-nums border-x border-[#3c3c50]">
              {tick.spread != null ? tick.spread.toFixed(2) : '0.30'}
            </span>
            <button onClick={() => setTab('signals')} className="px-2.5 py-1 bg-[#145222] hover:bg-[#1a6b2c] text-white leading-none">
              <span className="block text-[8px] opacity-80">BUY</span>
              <span className="block font-mono font-bold text-[13px] tabular-nums">{tick.ask != null ? tick.ask.toFixed(2) : '—.—'}</span>
            </button>
          </div>
          <span className={cn('w-2 h-2 rounded-full shrink-0 border border-black/20', tick.connected ? 'bg-[#00c853]' : 'bg-[#ff3b46]')} title={tick.connected ? 'متصل بالطرفية' : 'غير متصل'} />
        </div>

        <div className="w-px bg-[#3c3c50] mx-1 shrink-0" />

        <div className="flex items-center gap-0.5 shrink-0">
          <button className={toolBtn} onClick={() => setTab('trades')} title="Toolbox — الصفقات"><ReceiptText size={16} /><span className="text-[9px] leading-none">Toolbox</span></button>
          <button className={toolBtn} onClick={() => setTab('account')} title="الحساب"><Wallet size={16} /><span className="text-[9px] leading-none">Account</span></button>
          <button className={toolBtn} onClick={() => setTab('backtest')} title="الباك تيست"><BarChart3 size={16} /><span className="text-[9px] leading-none">Backtest</span></button>
          <button className={toolBtn} onClick={() => window.location.reload()} title="تحديث"><RefreshCw size={16} /><span className="text-[9px] leading-none">Refresh</span></button>
          <button className={toolBtn} onClick={() => setOptionsOpen(true)} title="خيارات Options — Tools > Options (Ctrl+O)"><SlidersHorizontal size={16} className="text-[#4d9feb]" /><span className="text-[9px] leading-none">Options</span></button>
        </div>

        <span className="mr-auto hidden xl:flex items-center gap-1 text-[10px] text-[#9a9ab0] shrink-0 pl-2">
          <HelpCircle size={13} /> BFX AURUM — XAUUSD.m
        </span>
      </div>

      {/* ── مساحة العمل (المستكشف + المحتوى) ── */}
      <div className="flex-1 min-h-0 flex flex-col">{children}</div>

      {optionsOpen && (
        <Mt5Options
          onClose={() => setOptionsOpen(false)}
          onOpenChartProps={() => { setOptionsOpen(false); window.dispatchEvent(new Event('bfx:openprops')); }}
        />
      )}

      {/* ── شريط حالة MT5 ── */}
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
        <span className="mr-auto flex items-center gap-1 text-[#9a9ab0]">
          <Activity size={11} /> BFX AURUM Terminal — {titleLogin} <span className="hidden sm:inline">({tab})</span>
        </span>
      </div>
    </div>
  );
}

// أيقونات مساعدة (تُستخدم من المستكشف)
export const MT5_ICONS = { Activity, BarChart3, Crosshair, FileText, Gauge, Layers, LayoutDashboard, LineChart, ListOrdered, PieChart, Radar, ReceiptText, Settings2, ShieldCheck, Sparkles, Wrench };
