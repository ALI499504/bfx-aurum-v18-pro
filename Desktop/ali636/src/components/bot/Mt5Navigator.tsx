'use client';

// ============================================================
// مستكشف MT5 الأيسر — Navigator طبق الأصل:
// شجرة Accounts / Indicators / Expert Advisors
// نقرة = فتح قسم البوت المقابل (نفس تبويبات المخزن الحالية).
// + Market Watch مصغر بسعر الذهب اللحظي أعلى الشجرة.
// ============================================================
import { useEffect, useState } from 'react';
import { useBot } from './store';
import { cn } from '@/lib/utils';
import {
  Activity, BarChart3, ChevronDown, ChevronRight, Crosshair, FileCode2, Folder, FolderOpen,
  Gauge, Layers, LineChart, ListOrdered, Radar, ReceiptText, Settings2, ShieldCheck, Sparkles, TrendingUp, Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface NavNode { label: string; sub?: string; icon: LucideIcon; tab?: string; children?: NavNode[] }

const TREE: NavNode[] = [
  {
    label: 'Accounts', icon: Wallet, children: [
      { label: '2002191205 — JustMarkets-Demo', sub: 'حسابي', icon: Wallet, tab: 'account' },
      { label: 'سجل الصفقات', icon: ReceiptText, tab: 'trades' },
    ],
  },
  {
    label: 'Indicators', icon: LineChart, children: [
      { label: 'المؤشرات الفنية', icon: Gauge, tab: 'indicators' },
      { label: 'المستويات اليدوية', icon: Activity, tab: 'levels' },
      { label: 'جدولة الجلسات', icon: LineChart, tab: 'sessions' },
    ],
  },
  {
    label: 'Expert Advisors', icon: FileCode2, children: [
      { label: 'BFX-AURUM-EX (A–W)', sub: 'الاستراتيجيات', icon: Radar, tab: 'strategies' },
      { label: 'BFX-AURUM-Basket (AA/W/X)', sub: 'السلة المعتمدة', icon: Layers, tab: 'basket' },
      { label: 'الضبط الذاتي', icon: Sparkles, tab: 'autotune' },
      { label: 'المدرب الذكي', icon: Settings2, tab: 'trainer' },
    ],
  },
  {
    label: 'Scripts', icon: FileCode2, children: [
      { label: 'القواعد العليا', icon: ShieldCheck, tab: 'rules' },
      { label: 'سلم الأولويات', icon: ListOrdered, tab: 'priority' },
      { label: 'الإشارات الحية', icon: Crosshair, tab: 'signals' },
      { label: 'الباك تيست والتقارير', icon: BarChart3, tab: 'backtest' },
    ],
  },
];

function NodeRow({ node, depth, tab, setTab }: { node: NavNode; depth: number; tab: string; setTab: (t: string) => void }) {
  const [open, setOpen] = useState(depth < 2);
  const Icon = node.icon;
  const hasKids = !!node.children?.length;
  const active = !!node.tab && tab === node.tab;
  return (
    <div>
      <div className="flex flex-col">
        <button
          onClick={() => { if (hasKids) setOpen(o => !o); if (node.tab) setTab(node.tab); }}
          className={cn(
            'flex items-center gap-1 px-1.5 py-1 text-left text-[12px] rounded-sm mx-1',
            active ? 'bg-[#2b3d5c] text-white' : 'text-[#d6d6e0] hover:bg-[#2a2a38]',
          )}
          style={{ paddingLeft: 6 + depth * 14 }}
          dir="ltr"
        >
          <span className="w-3.5 shrink-0 flex items-center justify-center opacity-70">
            {hasKids ? (open ? <ChevronDown size={12} /> : <ChevronRight size={12} />) : <span className="w-1 h-1 rounded-full bg-current opacity-40" />}
          </span>
          {hasKids
            ? (open ? <FolderOpen size={14} className="text-[#d9b45c] shrink-0" /> : <Folder size={14} className="text-[#d9b45c] shrink-0" />)
            : <Icon size={14} className={cn('shrink-0', active ? 'text-white' : 'text-[#4d9feb]')} />}
          <span className="truncate font-semibold">{node.label}</span>
          {node.sub && <span className={cn('text-[9.5px] truncate', active ? 'text-white/75' : 'text-[#6e6e86]')}>— {node.sub}</span>}
        </button>
      </div>
      {hasKids && open && (
        <div>
          {node.children!.map(c => <NodeRow key={c.label} node={c} depth={depth + 1} tab={tab} setTab={setTab} />)}
        </div>
      )}
    </div>
  );
}

export function Mt5Navigator({ showNav = true, showMw = true }: { showNav?: boolean; showMw?: boolean } = {}) {
  const { tab, setTab } = useBot();
  const [bid, setBid] = useState<number | null>(null);
  const [ask, setAsk] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const r = await fetch('/api/mt5/tick', { cache: 'no-store' });
        if (!r.ok || !alive) return;
        const j = await r.json();
        setBid(j.bid ?? j.price ?? null);
        setAsk(j.ask ?? null);
      } catch { /* ignore */ }
    };
    poll();
    const id = setInterval(poll, 1500);
    return () => { alive = false; clearInterval(id); };
  }, []);

  return (
    <aside className="w-[230px] xl:w-[252px] shrink-0 hidden md:flex flex-col bg-[#232330] border-r border-[#343446] min-h-0" dir="ltr">
      {showMw && (<>
      {/* Market Watch مصغر */}
      <div className="shrink-0 px-2 py-1.5 bg-[#2a2a38] text-[#d6d6e0] border-b border-[#343446] flex items-center gap-1.5">
        <TrendingUp size={13} />
        <span className="text-[12px] font-bold">Market Watch</span>
        <span className="mr-auto text-[9px] opacity-80">XAUUSD.m</span>
      </div>
      <div className="shrink-0 grid grid-cols-[1fr_auto_auto] gap-x-2 px-2 py-1 bg-[#171722] border-b border-[#343446] font-mono text-[12.5px] tabular-nums">
        <span className="font-bold text-[#4d9feb]" style={{ fontFamily: 'Tahoma, sans-serif' }}>XAUUSD.m</span>
        <span className="text-[#ff3b46] font-bold">{bid != null ? bid.toFixed(2) : '—.—'}</span>
        <span className="text-[#00c853] font-bold">{ask != null ? ask.toFixed(2) : '—.—'}</span>
        <span className="text-[10px] text-[#6e6e86]" style={{ fontFamily: 'Tahoma, sans-serif' }}>Bid / Ask (5 digits: 2)</span>
        <span />
        <span />
      </div>

      </>)}
      {showNav && (<>
      {/* Navigator */}
      <div className="shrink-0 px-2 py-1.5 bg-[#2a2a38] border-b border-[#343446] flex items-center gap-1.5">
        <Radar size={13} className="text-[#4d9feb]" />
        <span className="text-[11px] font-bold text-[#d6d6e0]">Navigator</span>
      </div>
      <div className="flex-1 overflow-y-auto py-1.5 min-h-0">
        <button onClick={() => setTab('dashboard')} className={cn('flex items-center gap-1.5 w-[calc(100%-8px)] mx-1 px-1.5 py-1 rounded-sm text-[12px] font-bold text-left', tab === 'dashboard' ? 'bg-[#2b3d5c] text-white' : 'text-[#4d9feb] hover:bg-[#2a2a38]')}>
          <LineChart size={14} /> Chart — XAUUSD.m
        </button>
        <div className="mt-1">
          {TREE.map(n => <NodeRow key={n.label} node={n} depth={0} tab={tab} setTab={setTab} />)}
        </div>
      </div>
      <div className="shrink-0 px-2 py-1 bg-[#171722] border-t border-[#343446] text-[10.5px] text-[#6e6e86] truncate">
        Navigator — نقرة تفتح القسم في مساحة العمل
      </div>
      </>)}
    </aside>
  );
}
