'use client';

// لوحة القيادة — شارت MetaTrader 5 الحقيقي كواجهة رئيسية دائمة:
// رأس بفريمات MT5 (M5..MN) + شارت شموع/أعمدة/خط حي من طرفية MT5
// + مستويات الصفقات الحية (دخول/وقف/هدف) + شريط قرار سفلي بنمط حالة MT5.
// البيانات: /api/chart (شموع حقيقية من getLiveCandles — بلا محرك) +
// نبضة /api/mt5/tick كل 700ms لخط Bid والشمعة الجارية.
import { useEffect, useRef, useState } from 'react';
import { useBot } from './store';
import { ChartLW } from './ChartLW';
import type { Mt5Candle, Mt5Level, Mt5TradeMark, Mt5Gap, Mt5Sweep } from './Mt5Chart';
import { Mt5Badge } from './Mt5Badge';
import { cn } from '@/lib/utils';

const TFS = ['5m', '15m', '30m', '1h', '4h', '1d', '1w', '1M'];
const MT5_TF: Record<string, string> = {
  '5m': 'M5', '15m': 'M15', '30m': 'M30', '1h': 'H1', '4h': 'H4', '1d': 'D1', '1w': 'W1', '1M': 'MN',
};

interface ChartCandle { t: number; o: number; h: number; l: number; c: number; v?: number }
interface LiveLevel {
  kind: 'position' | 'pending';
  ticket: string;
  dir: 'buy' | 'sell';
  strategy: string;
  entry: number; sl: number; tp: number;
  t: number;
}
interface ForecastData {
  decision?: { dir: string; confidence: number; pUpOverall: number };
  structure?: {
    trend: string;
    lastRealHigh?: { kind: string; price: number };
    lastRealLow?: { kind: string; price: number };
    lastEvent?: { type: string; dir: string; level: number };
  };
  drivers?: { label: string; detail: string; score: number; weight: number }[];
}

function dirAr(d?: string) {
  if (d === 'up') return 'صاعد ▲';
  if (d === 'down') return 'هابط ▼';
  return 'عرضي ◆';
}
function dirCls(d?: string) {
  return d === 'up' ? 'text-[#00c853]' : d === 'down' ? 'text-[#ff3b46]' : 'text-[#9a9ab0]';
}

/** لوحة انتظار البيانات الحقيقية — تظهر حين لا يكون جسر MT5 متصلاً */
function WaitReal({ title }: { title: string }) {
  return (
    <div className="w-full h-full min-h-[250px] flex flex-col items-center justify-center gap-3 text-center px-6 bg-[#0a0e17]">
      <div className="w-12 h-12 rounded-2xl border border-[#d9b45c]/35 bg-[#d9b45c]/15 flex items-center justify-center">
        <svg className="w-6 h-6 text-[#d9b45c] animate-pulse" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 5v14M15 5v14M9 8h2M9 16h2M4 9v6M20 9v6M4 12h16" /></svg>
      </div>
      <div>
        <div className="text-[14px] font-bold text-[#d9b45c] tracking-wide">{title} — بانتظار البيانات الحقيقية</div>
        <div className="text-[11.5px] text-[#c3cbd9] mt-1 max-w-[480px] leading-relaxed">
          هذا الشارت يعرض شموع XAUUSD الحقيقية فقط من طرفية MetaTrader 5 على جهازك — لا محاكاة ولا بيانات وهمية.
          شغّل الجسر على كمبيوترك وبمجرد اتصاله ستظهر الشموع تلقائياً.
        </div>
      </div>
      <details className="mt-1 max-w-[480px] text-right">
        <summary className="text-[11px] text-[#d9b45c] cursor-pointer hover:text-[#e8c66f] transition-colors">
          ظهر لك خطأ «sandbox is inactive»؟ اضغط للحل
        </summary>
        <div className="mt-2 text-[10.5px] text-[#c3cbd9] bg-[#111827] border border-[#1b2334] rounded-lg p-3 leading-relaxed text-right space-y-1.5">
          <p><b className="text-[#2ebd85]">السبب:</b> قناة API الداخلية بين مكتبة MetaTrader5 والطرفية انقطعت.</p>
          <p><b className="text-[#2ebd85]">الحل خطوة بخطوة:</b></p>
          <ol className="list-decimal list-inside space-y-1 text-[#c3cbd9]">
            <li>أغلق طرفية MetaTrader 5 كلياً (من علامة X أو Ctrl+Q)</li>
            <li>أعد فتحها وسجّل الدخول (حتى حساب تجريبي Demo يكفي)</li>
            <li>فعّل زر <b className="text-[#2ebd85]">Algo Trading</b> الأخضر في شريط الأدوات العلوي</li>
            <li>أعد تشغيل الجسر — الآن يعود البث تلقائياً</li>
          </ol>
        </div>
      </details>
    </div>
  );
}

export function Dashboard() {
  const { trades } = useBot();
  const [tf, setTf] = useState('15m');
  const [reloadKey, setReloadKey] = useState(0);
  const [mt5Live, setMt5Live] = useState(false);
  const [chartData, setChartData] = useState<{
    candles: ChartCandle[];
    emaFast: { t: number; v: number | null }[];
    emaSlow: { t: number; v: number | null }[];
    rsi?: { t: number; v: number | null }[];
    gaps?: Mt5Gap[];
    sweeps?: Mt5Sweep[];
  } | null>(null);
  const [fc, setFc] = useState<ForecastData | null>(null);
  const [liveCandle, setLiveCandle] = useState<Mt5Candle | null>(null);
  const [bidLine, setBidLine] = useState<number | null>(null);
  const [askLine, setAskLine] = useState<number | null>(null);
  const [lastLine, setLastLine] = useState<number | null>(null);
  const [liveLevels, setLiveLevels] = useState<LiveLevel[]>([]);
  const tfRef = useRef('15m');
  const prevLiveTRef = useRef(0);

  useEffect(() => {
    tfRef.current = tf;
    prevLiveTRef.current = 0;
    setLiveCandle(null);
    setBidLine(null);
    window.dispatchEvent(new CustomEvent('bfx:tf', { detail: tf }));
  }, [tf]);

  // نبضة التيك كل 700ms — آخر شمعة مدموجة مع Bid الحي (خط Bid في MT5) + إعادة تحميل عند شمعة جديدة
  useEffect(() => {
    let alive = true;
    let wasOn = false;
    const poll = async () => {
      try {
        const r = await fetch('/api/mt5/tick', { cache: 'no-store' });
        if (!r.ok || !alive) return;
        const j = await r.json();
        const on = !!j.connected;
        setMt5Live(prev => (prev === on ? prev : on));
        const cur = tfRef.current;
        const lc = on && j.last?.[cur] ? (j.last[cur] as Mt5Candle) : null;
        setLiveCandle(lc);
        setBidLine(on && typeof j.bid === 'number' ? j.bid : null);
        setAskLine(on && typeof j.ask === 'number' ? j.ask : null);
        setLastLine(on && typeof j.price === 'number' ? j.price : null);
        if (on && lc) {
          if (prevLiveTRef.current && lc.t > prevLiveTRef.current) setReloadKey(k => k + 1);
          prevLiveTRef.current = lc.t;
        }
        if (on && !wasOn) setReloadKey(k => k + 1);
        wasOn = on;
      } catch { /* ignore */ }
    };
    poll();
    const id = setInterval(() => { if (!document.hidden) poll(); }, 700);
    return () => { alive = false; clearInterval(id); };
  }, []);

  // الشموع (خفيفة — من getLiveCandles مباشرة)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await fetch(`/api/chart?tf=${tf}&limit=350`, { cache: 'no-store' });
        if (!r.ok) { if (alive) setChartData(null); return; }
        const j = await r.json();
        if (alive) setChartData(j);
      } catch { if (alive) setChartData(null); }
    })();
    return () => { alive = false; };
  }, [tf, reloadKey]);

  // تحليل الهيكل لشريط القرار والمستويات (اختياري — لا يعطّل الشارت إن فشل)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await fetch(`/api/forecast?tf=${tf}`, { cache: 'no-store' });
        if (!r.ok) return;
        const j = await r.json();
        if (alive) setFc(j);
      } catch { /* الشارت يعمل بلا توقعات */ }
    })();
    return () => { alive = false; };
  }, [tf, reloadKey]);

  // المستويات الحية للصفقات
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const r = await fetch('/api/mt5/account', { cache: 'no-store' });
        if (!r.ok || !alive) return;
        const j = await r.json();
        if (alive) setLiveLevels(Array.isArray(j.liveLevels) ? j.liveLevels : []);
      } catch { /* ignore */ }
    };
    poll();
    const id = setInterval(() => { if (!document.hidden) poll(); }, 4000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  const levels: Mt5Level[] = [];
  if (fc?.structure?.lastRealHigh) {
    levels.push({ price: fc.structure.lastRealHigh.price, title: fc.structure.lastRealHigh.kind, color: '#7a7a7a' });
  }
  if (fc?.structure?.lastRealLow) {
    levels.push({ price: fc.structure.lastRealLow.price, title: fc.structure.lastRealLow.kind, color: '#7a7a7a' });
  }
  for (const l of liveLevels) {
    const dirEn = l.dir === 'buy' ? 'buy' : 'sell';
    const name = `${dirEn} 0.01 XAUUSD.m [${l.strategy}]`;
    const tag = l.kind === 'position' ? name : `${name} معلقة`;
    levels.push({ price: l.entry, title: tag, color: '#4e86e0', t: l.t });
    if (l.sl > 0) levels.push({ price: l.sl, title: `sl ${l.sl.toFixed(2)} [${l.strategy}]`, color: '#ff2d2d', t: l.t });
    if (l.tp > 0) levels.push({ price: l.tp, title: `tp ${l.tp.toFixed(2)} [${l.strategy}]`, color: '#00e70b', t: l.t });
  }

  const tradeMarks: Mt5TradeMark[] = [
    ...liveLevels.filter(l => l.kind === 'position').map(l => ({
      entryT: l.t, exitT: l.t, dir: l.dir, strategy: l.strategy,
      entryPrice: l.entry ?? 0, exitPrice: 0, slPrice: l.sl ?? 0, tpPrice: l.tp ?? 0, pnl: 0,
    })),
    ...trades.map(t => ({
      entryT: t.entryT, exitT: t.exitT ?? t.entryT, dir: t.dir, strategy: t.strategy,
      entryPrice: t.entry ?? 0, exitPrice: t.exit ?? 0, slPrice: t.sl ?? 0, tpPrice: t.tp ?? 0, pnl: t.pnl,
    })),
  ];

  const pUp = fc?.decision?.pUpOverall ?? 0.5;
  const conf = fc?.decision?.confidence ?? 0;
  const dir = fc?.decision?.dir;
  const trend = fc?.structure?.trend;

  return (
    <div className="h-full flex flex-col min-h-0 bg-[#1e1e28]">
      <section className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#1e1e28] border border-[#343446]">
        {/* رأس نافذة الشارت — عنوان MT5 + شارة الاتصال + أزرار الفريمات */}
        <div className="flex flex-wrap items-center gap-2 px-2 py-1 border-b border-[#343446] shrink-0 bg-[#232330]" dir="ltr">
          <span className="text-[12px] font-bold text-[#4d9feb]" style={{ fontFamily: 'Tahoma, sans-serif' }}>
            XAUUSD.m,{MT5_TF[tf] ?? tf} — [Chart Window]
          </span>
          <Mt5Badge />
          <span className={cn('text-[10px] px-1.5 py-0.5 rounded-sm border', mt5Live ? 'text-[#00c853] border-[#00c853]/40 bg-[#00c853]/10' : 'text-[#ff3b46] border-[#ff3b46]/40 bg-[#ff3b46]/10')} style={{ fontFamily: 'Tahoma, sans-serif' }}>
            {mt5Live ? 'بث MT5 حي' : 'بانتظار الجسر'}
          </span>
          <div className="flex gap-0 mr-auto p-0.5 rounded-sm bg-[#171722] border border-[#343446]" dir="ltr">
            {TFS.map(f => (
              <button key={f} onClick={() => setTf(f)}
                className={cn('px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-all duration-200',
                  tf === f
                    ? 'bg-[#2b3d5c] text-white border-[#4d9feb] font-bold'
                    : 'bg-[#171722] border-[#343446] text-[#9a9ab0] hover:bg-[#2a2a38] hover:text-[#d6d6e0]')}
                style={{ fontFamily: 'Tahoma, sans-serif' }} title={`الفريم ${MT5_TF[f]}`}>
                {MT5_TF[f]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 min-h-0 min-w-0 bg-[#000000]">
          {chartData ? (
            <ChartLW
              tfLabel={tf}
              candles={chartData.candles}
              emaFast={chartData.emaFast}
              emaSlow={chartData.emaSlow}
              trades={tradeMarks}
              showEma
              rsiData={chartData.rsi ?? []}
              gaps={chartData.gaps ?? []}
              sweeps={chartData.sweeps ?? []}
              levels={levels}
              liveCandle={liveCandle}
              bidLine={bidLine}
              askLine={askLine}
              lastLine={lastLine}
            />
          ) : (
            <WaitReal title="الشارت الحقيقي MT5" />
          )}
        </div>

        {/* شريط القرار السفلي — بنمط شريط حالة MT5 */}
        <div className="shrink-0 border-t border-[#343446] bg-[#232330] px-2 py-1.5 flex flex-wrap items-center gap-x-3 gap-y-1" dir="rtl">
          <div className="flex items-center gap-2">
            <span className="text-[10.5px] text-[#9a9ab0] font-medium">مزيج القرار:</span>
            <span className={cn('text-[12px] font-bold', dirCls(dir))}>{dirAr(dir)}</span>
            <span className="text-[10.5px] font-mono text-[#4d9feb] bg-[#2b3d5c] border border-[#3c3c50] rounded-sm px-1.5 py-px">{conf}%</span>
          </div>
          <div className="flex items-center gap-2 flex-1 min-w-[150px] max-w-[300px]">
            <div className="flex-1 h-1.5 rounded-full overflow-hidden bg-red-500/30 flex">
              <div className="h-full bg-gradient-to-l from-emerald-400 to-emerald-500 transition-all duration-300 rounded-full" style={{ width: `${(pUp * 100).toFixed(1)}%` }} />
            </div>
            <span className="text-[9.5px] font-mono text-[#9a9ab0] shrink-0">{(pUp * 100).toFixed(0)}/{(100 - pUp * 100).toFixed(0)}</span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {fc?.drivers?.map(d => (
              <span key={d.label} title={d.detail}
                className={cn('text-[9.5px] px-2 py-1 rounded-full border transition-all duration-200 font-medium',
                  d.score > 0.08 ? 'text-[#00c853] border-[#00c853]/40 bg-[#00c853]/10'
                    : d.score < -0.08 ? 'text-[#ff3b46] border-[#ff3b46]/40 bg-[#ff3b46]/10'
                      : 'text-[#9a9ab0] border-[#343446] bg-[#171722]')}>
                {d.label} {d.score > 0.08 ? '▲' : d.score < -0.08 ? '▼' : '◆'}
              </span>
            ))}
            {!fc && <span className="text-[10px] text-[#6e6e86]">جارٍ حساب مزيج القرار...</span>}
          </div>
          <div className="flex items-center gap-3 text-[10.5px]">
            <span className="text-[#9a9ab0]">اتجاه الفريم: <b className={cn('font-semibold', dirCls(trend))}>{dirAr(trend)}</b></span>
            {fc?.structure?.lastEvent && (
              <span className="text-[#9a9ab0]">
                آخر حدث: <b className={cn('font-semibold', fc.structure.lastEvent.dir === 'up' ? 'text-[#00c853]' : 'text-[#d9b45c]')}>
                  {fc.structure.lastEvent.type === 'BOS' ? 'BOS' : fc.structure.lastEvent.type === 'CHoCH' ? 'CHoCH' : 'سحب سيولة'}
                  {' '}{fc.structure.lastEvent.dir === 'up' ? '▲' : '▼'}
                </b>{' '}
                <span className="font-mono text-[#4d9feb]">{fc.structure.lastEvent.level.toFixed(2)}</span>
              </span>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
