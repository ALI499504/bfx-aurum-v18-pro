'use client';

// ============================================================
// صندوق أدوات الطرفية السفلي — Terminal / Toolbox طبق الأصل:
// تبويبات Trade | History | Backtest Result | Alerts | Journal
// بيانات حقيقية: الصفقات الحية من /api/mt5/account،
// السجل من مخزن الصفقات، نتيجة الباك تيست من المخزن.
// ============================================================
import { useEffect, useMemo, useState } from 'react';
import { useBot } from './store';
import { cn } from '@/lib/utils';
import { ChevronDown, ChevronUp, History, ListChecks, ScrollText } from 'lucide-react';

interface LivePos {
  ticket: string; dir: 'buy' | 'sell'; strategy: string;
  entry: number; sl: number; tp: number; profit?: number; t?: number;
}

type BoxTab = 'trade' | 'history' | 'backtest' | 'journal';

export function Mt5TerminalBox() {
  const { trades, stats, setTab } = useBot();
  const [open, setOpen] = useState(true);
  const [boxTab, setBoxTab] = useState<BoxTab>('trade');
  const [positions, setPositions] = useState<LivePos[]>([]);
  const [acct, setAcct] = useState<{ balance?: number; equity?: number; profit?: number } | null>(null);
  const [journal, setJournal] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const r = await fetch('/api/mt5/account', { cache: 'no-store' });
        if (!r.ok || !alive) return;
        const j = await r.json();
        const lv: LivePos[] = (Array.isArray(j.liveLevels) ? j.liveLevels : [])
          .filter((l: LivePos & { kind?: string }) => l.kind === 'position')
          .map((l: LivePos) => ({ ticket: l.ticket, dir: l.dir, strategy: l.strategy, entry: l.entry, sl: l.sl, tp: l.tp, profit: l.profit, t: l.t }));
        setPositions(lv);
        if (j.account) setAcct({ balance: j.account.balance, equity: j.account.equity, profit: j.account.profit });
      } catch { /* ignore */ }
    };
    poll();
    const id = setInterval(poll, 4000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  useEffect(() => {
    if (!stats) return;
    const line = `[${new Date().toLocaleTimeString('en-GB')}] BFX AURUM — آخر باك تيست: صافي ${stats.netPnl >= 0 ? '+' : ''}${stats.netPnl.toFixed(2)}$ · ${stats.totalTrades} صفقة · PF ${stats.profitFactor.toFixed(2)}`;
    setJournal(prev => [line, ...prev].slice(0, 8));
  }, [stats?.netPnl, stats?.totalTrades]);

  const tabs: { id: BoxTab; label: string }[] = [
    { id: 'trade', label: 'Trade' },
    { id: 'history', label: 'History' },
    { id: 'backtest', label: 'Backtest Result' },
    { id: 'journal', label: 'Journal / Experts' },
  ];

  const head = 'px-2 py-1 text-left text-[11px] font-bold text-[#9a9ab0] bg-[#2a2a38] border-b border-[#3c3c50] whitespace-nowrap';
  const cell = 'px-2 py-[3px] font-mono text-[11.5px] tabular-nums text-[#d6d6e0] whitespace-nowrap';

  const posProfit = positions.reduce((s, p) => s + (p.profit ?? 0), 0);
  const hist = useMemo(() => [...trades].slice(-30).reverse(), [trades]);

  return (
    <section className="shrink-0 bg-[#232330] border-t border-[#343446] flex flex-col" dir="ltr">
      <div className="flex items-center gap-0.5 px-1 pt-1">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => { setBoxTab(t.id); setOpen(true); }}
            className={cn(
              'px-3 py-1.5 text-[11.5px] rounded-t-sm border border-b-0',
              boxTab === t.id && open
                ? 'bg-[#171722] border-[#3c3c50] text-[#4d9feb] font-bold shadow-[0_-1px_3px_rgba(0,0,0,0.4)]'
                : 'bg-[#2a2a38] border-[#343446] text-[#9a9ab0] hover:bg-[#33334a] hover:text-[#d6d6e0]',
            )}
          >
            {t.label}{t.id === 'trade' && positions.length > 0 ? ` (${positions.length})` : ''}
          </button>
        ))}
        <span className="mr-auto flex items-center gap-2">
          <span className="hidden md:inline font-mono text-[10.5px] tabular-nums text-[#9a9ab0]">
            Balance: <b>{acct?.balance != null ? acct.balance.toFixed(2) : '—'}</b> · Equity: <b>{acct?.equity != null ? acct.equity.toFixed(2) : '—'}</b> · Profit: <b className={posProfit >= 0 ? 'text-[#00c853]' : 'text-[#ff3b46]'}>{posProfit >= 0 ? '+' : ''}{posProfit.toFixed(2)}</b>
          </span>
          <button onClick={() => setOpen(o => !o)} className="p-1 rounded-sm hover:bg-[#2a2a38] text-[#9a9ab0]" title={open ? 'طيّ الصندوق' : 'فتح الصندوق'}>
            {open ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        </span>
      </div>

      {open && (
        <div className="h-[144px] overflow-auto bg-[#171722] border-t border-[#3c3c50]">
          {boxTab === 'trade' && (
            positions.length ? (
              <table className="w-full border-collapse">
                <thead><tr>{['Ticket', 'Symbol', 'Type', 'Volume', 'Open Price', 'S/L', 'T/P', 'Profit'].map(h => <th key={h} className={head}>{h}</th>)}</tr></thead>
                <tbody>
                  {positions.map(p => (
                    <tr key={p.ticket} className="border-b border-[#2a2a38] hover:bg-[#232330]">
                      <td className={cell}>{p.ticket}</td>
                      <td className={cell} style={{ fontFamily: 'Tahoma, sans-serif' }}>XAUUSD.m [{p.strategy}]</td>
                      <td className={cn(cell, 'font-bold', p.dir === 'buy' ? 'text-[#00c853]' : 'text-[#ff3b46]')}>{p.dir}</td>
                      <td className={cell}>0.01</td>
                      <td className={cell}>{p.entry.toFixed(2)}</td>
                      <td className={cell + ' text-[#ff3b46]'}>{p.sl > 0 ? p.sl.toFixed(2) : '—'}</td>
                      <td className={cell + ' text-[#00c853]'}>{p.tp > 0 ? p.tp.toFixed(2) : '—'}</td>
                      <td className={cn(cell, 'font-bold', (p.profit ?? 0) >= 0 ? 'text-[#00c853]' : 'text-[#ff3b46]')}>{p.profit != null ? `${p.profit >= 0 ? '+' : ''}${p.profit.toFixed(2)}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="h-full flex flex-col items-center justify-center gap-1 text-[#6e6e86]">
                <ListChecks size={20} />
                <span className="text-[11.5px]" style={{ fontFamily: 'Tahoma, sans-serif' }}>لا توجد صفقات مفتوحة الآن — الصفقات الحية من بث MT5 تظهر هنا تلقائياً</span>
                <button onClick={() => setTab('signals')} className="text-[11px] text-[#4d9feb] underline hover:text-[#7db9f2]">فتح الإشارات الحية</button>
              </div>
            )
          )}

          {boxTab === 'history' && (
            hist.length ? (
              <table className="w-full border-collapse">
                <thead><tr>{['Time', 'Symbol', 'Type', 'S/L', 'T/P', 'Result', 'Profit'].map(h => <th key={h} className={head}>{h}</th>)}</tr></thead>
                <tbody>
                  {hist.map((t, i) => (
                    <tr key={`${t.id}-${i}`} className="border-b border-[#2a2a38] hover:bg-[#232330]">
                      <td className={cell}>{new Date(t.exitT || t.entryT).toLocaleString('en-GB')}</td>
                      <td className={cell} style={{ fontFamily: 'Tahoma, sans-serif' }}>XAUUSD.m [{t.strategy}]</td>
                      <td className={cn(cell, 'font-bold', t.dir === 'buy' ? 'text-[#00c853]' : 'text-[#ff3b46]')}>{t.dir}</td>
                      <td className={cell}>{t.sl?.toFixed(2) ?? '—'}</td>
                      <td className={cell}>{t.tp?.toFixed(2) ?? '—'}</td>
                      <td className={cell}>{t.result}</td>
                      <td className={cn(cell, 'font-bold', t.pnl >= 0 ? 'text-[#00c853]' : 'text-[#ff3b46]')}>{t.pnl >= 0 ? '+' : ''}{t.pnl.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="h-full flex flex-col items-center justify-center gap-1 text-[#6e6e86]">
                <History size={20} />
                <span className="text-[11.5px]" style={{ fontFamily: 'Tahoma, sans-serif' }}>سجل الباك تيست فارغ — شغّل «Tester» من شريط الأدوات</span>
              </div>
            )
          )}

          {boxTab === 'backtest' && (
            stats ? (
              <div className="p-3 grid grid-cols-2 md:grid-cols-4 gap-2" style={{ fontFamily: 'Tahoma, sans-serif' }}>
                <div className="border border-[#3c3c50] bg-[#232330] rounded-sm p-2"><div className="text-[10px] text-[#9a9ab0]">Net Profit</div><div className={cn('font-mono font-bold text-[16px] tabular-nums', stats.netPnl >= 0 ? 'text-[#00c853]' : 'text-[#ff3b46]')}>{stats.netPnl >= 0 ? '+' : ''}{stats.netPnl.toFixed(2)}$</div></div>
                <div className="border border-[#3c3c50] bg-[#232330] rounded-sm p-2"><div className="text-[10px] text-[#9a9ab0]">Total Trades</div><div className="font-mono font-bold text-[16px] tabular-nums">{stats.totalTrades}</div></div>
                <div className="border border-[#3c3c50] bg-[#232330] rounded-sm p-2"><div className="text-[10px] text-[#9a9ab0]">Profit Factor</div><div className="font-mono font-bold text-[16px] tabular-nums">{stats.profitFactor.toFixed(2)}</div></div>
                <div className="border border-[#3c3c50] bg-[#232330] rounded-sm p-2"><div className="text-[10px] text-[#9a9ab0]">Max Drawdown</div><div className="font-mono font-bold text-[16px] tabular-nums text-[#ff3b46]">{stats.maxDrawdownPct.toFixed(1)}% ({stats.maxDrawdown.toFixed(2)}$)</div></div>
                <div className="col-span-2 md:col-span-4 text-[11px] text-[#9a9ab0] flex flex-wrap gap-x-4 gap-y-1 items-center">
                  <span>أشهر رابحة: <b className="text-[#00c853] font-mono">{stats.monthly.filter(m => m.net > 0).length}/{stats.monthly.length}</b></span>
                  <span>Win rate: <b className="font-mono">{stats.winRate.toFixed(1)}%</b></span>
                  <button onClick={() => setTab('backtest')} className="text-[#4d9feb] underline hover:text-[#7db9f2]">فتح تقرير الباك تيست الكامل ←</button>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-[#6e6e86] text-[11.5px]" style={{ fontFamily: 'Tahoma, sans-serif' }}>لا توجد نتيجة باك تيست بعد</div>
            )
          )}

          {boxTab === 'journal' && (
            <div className="p-2 font-mono text-[11px] leading-relaxed text-[#d6d6e0]">
              {journal.length ? journal.map((l, i) => <div key={i} className="truncate">{l}</div>) : <div className="text-[#6e6e86]">Journal فارغ</div>}
              <div className="text-[#6e6e86] flex items-center gap-1 mt-1"><ScrollText size={12} /> BFX-AURUM-EX — Experts initialized · XAUUSD.m</div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
