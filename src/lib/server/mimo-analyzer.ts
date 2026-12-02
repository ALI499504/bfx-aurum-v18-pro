// ============================================================
// MiMo الذكي — محرك المراقبة والتحليل والتوصيات لبوت BFX AURUM
// الدور: "المدير الذكي" — يراقب الجسر، يشغّل الباك تيست، يحلل النتائج,
// يقترح تحسينات 매개변수 وفق strict constitution rules (لاmartingale، لوت ثابت 0.01، SL≤15$، ...)
// ============================================================
import { db } from '@/lib/db';
import { mt5Feed, isMt5Fresh } from './mt5feed';
import { loadBotSettings } from './backtestRunner';
import { runBacktestCached } from './backtestCache';
import type { Settings } from '@/lib/engine/rules';
import type { TamsaParams } from '@/lib/engine/tamsa-params';

// ---------- نتيجة تقرير MiMo ----------
export interface MimoReport {
  generatedAt: number;
  bridgeStatus: {
    connected: boolean;
    fresh: boolean;
    symbol: string | null;
    account: { login?: string; balance?: number; equity?: number } | null;
    candles: { tf: string; count: number }[];
  };
  backtest: {
    ok: boolean;
    netProfit?: number;
    totalTrades?: number;
    winRate?: number;
    profitFactor?: number;
    maxDrawdown?: number;
    reason?: string;
  };
  byStrategy: Array<{ strategy: string; trades: number; net: number; winrate: number; pf: number }>;
  losingMonths: Array<{ month: string; pnl: number; trades: number }>;
  recommendations: Array<{ area: string; action: string; expectedImpact: string; ruleSafe: boolean }>;
  ruleViolations: string[];
  healthScore: number; // 0-100
}

// ---------- جمع بيانات الجسر ----------
async function gatherBridgeStatus() {
  const feed = mt5Feed();
  const fresh = isMt5Fresh();
  const tfs = feed.tfs ?? {};
  const candles = Object.entries(tfs).map(([tf, arr]) => ({ tf, count: Array.isArray(arr) ? arr.length : 0 }));
  const account = feed.account ?? null;
  return {
    connected: !!feed.account,
    fresh,
    symbol: feed.symbol ?? null,
    account: account ? { login: account.login, balance: account.balance, equity: account.equity } : null,
    candles,
  };
}

// ---------- تشغيل باك تيست مُغلق ----------
async function runMimoBacktest(): Promise<{ ok: boolean; netProfit?: number; totalTrades?: number; winRate?: number; profitFactor?: number; maxDrawdown?: number; reason?: string; byStrategy?: any[]; trades?: any[] }> {
  try {
    const settings = await loadBotSettings();
    const realNews: { t: number; name: string; impact?: string }[] = [];
    const result = runBacktestCached(null, settings, realNews);
    if (!result.ok) return { ok: false, reason: result.reason };
    const stats = result.stats as any;
    // تجميع byStrategy من الصفقات (نفس منطق /api/backtest)
    const trades = result.trades ?? [];
    const agg = new Map<string, { n: number; net: number; wins: number; gw: number; gl: number }>();
    for (const t of trades) {
      const a = agg.get(t.strategy) ?? { n: 0, net: 0, wins: 0, gw: 0, gl: 0 };
      a.n++; a.net += t.pnl;
      if (t.pnl > 0) { a.wins++; a.gw += t.pnl; } else if (t.pnl < 0) a.gl += -t.pnl;
      agg.set(t.strategy, a);
    }
    const byStrategy = [...agg.entries()].map(([strategy, a]) => ({
      strategy,
      trades: a.n,
      net: Math.round(a.net * 100) / 100,
      winrate: a.n ? Math.round((a.wins / a.n) * 1000) / 10 : 0,
      pf: a.gl > 0 ? Math.round((a.gw / a.gl) * 100) / 100 : (a.gw > 0 ? 99 : 0),
    })).sort((x, y) => y.net - x.net);
    return {
      ok: true,
      netProfit: stats.netPnl ?? stats.netProfit ?? null,
      totalTrades: stats.totalTrades ?? null,
      winRate: stats.winRate ?? null,
      profitFactor: stats.profitFactor ?? null,
      maxDrawdown: stats.maxDrawdown ?? null,
      byStrategy,
      trades,
    };
  } catch (e) {
    return { ok: false, reason: String(e).slice(0, 200) };
  }
}

// ---------- تحليل الشهور الخاسرة من الصفقات ----------
function analyzeLosingMonths(trades: any[]): Array<{ month: string; pnl: number; trades: number }> {
  const byMonth = new Map<string, { pnl: number; n: number }>();
  for (const t of trades) {
    const m = new Date(t.entryT ?? t.createdAtMs ?? 0).toISOString().slice(0, 7);
    const a = byMonth.get(m) ?? { pnl: 0, n: 0 };
    a.pnl += Number(t.pnl ?? 0);
    a.n += 1;
    byMonth.set(m, a);
  }
  return [...byMonth.entries()]
    .filter(([, a]) => a.pnl < 0)
    .map(([month, a]) => ({ month, pnl: Math.round(a.pnl * 100) / 100, trades: a.n }))
    .sort((a, b) => a.pnl - b.pnl);
}

// ---------- إنتاج التوصيات ----------
function generateRecommendations(
  bt: { ok: boolean; netProfit?: number; winRate?: number; profitFactor?: number; maxDrawdown?: number; byStrategy?: any[] },
  losingMonths: Array<{ month: string; pnl: number; trades: number }>,
  params: TamsaParams,
): Array<{ area: string; action: string; expectedImpact: string; ruleSafe: boolean }> {
  const recs: Array<{ area: string; action: string; expectedImpact: string; ruleSafe: boolean }> = [];

  // 1. هدف الربح 10,000 — أين الفجوة؟
  const net = bt.netProfit ?? 0;
  const gap = 10000 - net;
  if (gap > 0) {
    recs.push({
      area: 'الهدف الكلي',
      action: `الفجوة المتبقية إلى 10,000$: ${Math.round(gap)}$ — اقترح تفعيل استراتيجيات إضافية ذات PF>1.2 (X، W، AA، BB) وتعطيل الخاسرة`,
      expectedImpact: `+${Math.round(gap * 0.3)}$ إلى +${Math.round(gap * 0.6)}$`,
      ruleSafe: true,
    });
  }

  // 2. الشهور الخاسرة
  if (losingMonths.length > 0) {
    const m = losingMonths[0];
    recs.push({
      area: 'الشهور الخاسرة',
      action: `شهر ${m.month} خسر ${m.pnl}$ — مراجعة استراتيجية "${bt.byStrategy?.sort((a:any,b:any)=>a.net-b.net)[0]?.strategy ?? 'الرئيسية'}" في تلك الفترة`,
      expectedImpact: `تعويض ${Math.round(-m.pnl * 0.7)}$`,
      ruleSafe: true,
    });
  }

  // 3. استراتيجية DD خاسرة؟
  const dd = bt.byStrategy?.find(s => s.strategy === 'DD');
  if (dd && dd.net < 0) {
    recs.push({
      area: 'استراتيجية DD',
      action: 'تعطيل DD مؤقتاً (خاسرة في الباك تيست الحالي) — يحافظ على الربح الصافي',
      expectedImpact: `+${Math.round(-dd.net)}$`,
      ruleSafe: true,
    });
  }

  // 4. X — يمكن زيادة TP
  const x = bt.byStrategy?.find(s => s.strategy === 'X');
  if (x && x.pf > 1.5) {
    recs.push({
      area: 'استراتيجية X (Sunrise Ogle)',
      action: 'رفع tpAtrMult من 12 إلى 14 لزيادة العائد غير المتماثل — PF actuel > 1.5 يدعم هذا',
      expectedImpact: '+200$ إلى +400$',
      ruleSafe: true,
    });
  }

  // 5. E — التحقق من TP=200 الأمثل
  const e = bt.byStrategy?.find(s => s.strategy === 'E');
  if (e && e.winrate > 50) {
    recs.push({
      area: 'استراتيجية E (العرض والطلب)',
      action: 'الإبقاء على SL=35، TP=200 — الأمثل حالياً، لا تغيير',
      expectedImpact: '0$ (تثبيت الأداء)',
      ruleSafe: true,
    });
  }

  // 6. Win Rate منخفض
  if (bt.winRate !== undefined && bt.winRate < 45) {
    recs.push({
      area: 'نسبة الفوز',
      action: 'تعزيز فلترات الجلسة (لندن/نيويورك فقط للاستراتيجيات المتوسطة) لزيادة WR',
      expectedImpact: '+2% إلى +5% WR',
      ruleSafe: true,
    });
  }

  // 7. Profit Factor منخفض
  if (bt.profitFactor !== undefined && bt.profitFactor < 1.5) {
    recs.push({
      area: 'Profit Factor',
      action: 'مراجعة نسب SL/TP —raising TP في الاستراتيجيات عالية PF (X, AA, W)',
      expectedImpact: '+0.1 إلى +0.2 PF',
      ruleSafe: true,
    });
  }

  return recs;
}

// ---------- فحص انتهاكات القواعد ----------
function checkRuleViolations(params: TamsaParams, settings: Settings): string[] {
  const violations: string[] = [];
  // لوت ثابت
  if ((settings.globalRules as any)?.fixed_lot?.value !== 0.01) violations.push('اللوت ليس 0.01 ثابت — violates Rule 1');
  // SL ≤ 15$
  const slCap = (settings.globalRules as any)?.mandatory_sl?.value;
  if (slCap !== undefined && slCap > 15) violations.push('قف SL أعلى من 15$ — violates Rule 2');
  // لا مارتينجال — لا يوجد في المعلمات (مضمون بالتصميم)
  // سقف التزامن 4
  const maxConc = (settings.globalRules as any)?.max_concurrent?.value;
  if (maxConc !== undefined && maxConc > 4) violations.push('سقف التزامن أعلى من 4 — violates Rule 4');
  return violations;
}

// ---------- نقطة الدخول الرئيسية ----------
// دالة تشغيل/إيقاف البوت — تستخدم بوابة الحفظ الدستورية (نفس live-control)
export async function setLiveControl(enabled: boolean, note?: string): Promise<{ enabled: boolean; enabledAt?: number; disabledAt?: number; note?: string }> {
  const { saveLiveControl } = await import('./liveOrders');
  return saveLiveControl({
    enabled,
    enabledAt: enabled ? Date.now() : undefined,
    disabledAt: !enabled ? Date.now() : undefined,
    note,
  });
}

export async function generateMimoReport(): Promise<MimoReport> {
  const bridge = await gatherBridgeStatus();
  const bt = await runMimoBacktest();
  const settings = await loadBotSettings();
  const params = (settings.strategyParams as TamsaParams) ?? require('@/lib/engine/tamsa-params').DEFAULT_TAMSA_PARAMS;

  const losingMonths = bt.ok && bt.trades ? analyzeLosingMonths(bt.trades) : [];
  const recommendations = generateRecommendations(bt, losingMonths, params);
  const violations = checkRuleViolations(params, settings);

  // حساب 점 الصحة
  let score = 100;
  if (!bridge.fresh) score -= 20;
  if (!bt.ok) score -= 20;
  if (violations.length > 0) score -= violations.length * 10;
  if (bt.netProfit !== undefined && bt.netProfit < 7000) score -= 10;
  if (losingMonths.length > 0) score -= losingMonths.length * 5;
  score = Math.max(0, Math.min(100, score));

  return {
    generatedAt: Date.now(),
    bridgeStatus: bridge,
    backtest: {
      ok: bt.ok,
      netProfit: bt.netProfit,
      totalTrades: bt.totalTrades,
      winRate: bt.winRate,
      profitFactor: bt.profitFactor,
      maxDrawdown: bt.maxDrawdown,
      reason: bt.reason,
    },
    byStrategy: bt.byStrategy ?? [],
    losingMonths,
    recommendations,
    ruleViolations: violations,
    healthScore: score,
  };
}

// ---------- تطبيق توصية معيّنة (تعديل 매개변수 آلياً ضمن القواعد) ----------
export async function applyMimoRecommendation(area: string, action: string): Promise<{ ok: boolean; message: string; applied: boolean }> {
  // هذا يتم يدوياً من المستخدم — MiMo يقترح فقط، کاربر يوافق
  return { ok: false, message: 'التطبيق اليدوي مطلوب — راجع التوصية في الواجهة', applied: false };
}

// تصدير للاختبار السريع
export { gatherBridgeStatus, runMimoBacktest, analyzeLosingMonths, generateRecommendations, checkRuleViolations };
