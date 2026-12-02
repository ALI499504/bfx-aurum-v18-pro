// ============================================================
// مولد التقارير اليومية التلقائية لـ MiMo
// يُستدعى عبر cron أو يدوياً — يرسل تقريراً يومياً عن:
//   • حالة الجسر والبيانات الحية
//   • نتائج الباك تيست وآخر صفقات
//   • الشهور الخاسرة والتوصيات
//   • فحص انتهاكات القواعد الدستورية
// ============================================================
import { generateMimoReport } from './mimo-analyzer';
import { pushAlert } from './alerts';

export interface DailyReport {
  date: string;
  healthScore: number;
  bridge: { connected: boolean; fresh: boolean; symbol: string | null };
  backtest: { netProfit?: number; totalTrades?: number; winRate?: number; profitFactor?: number; maxDrawdown?: number };
  losingMonths: Array<{ month: string; pnl: number; trades: number }>;
  recommendations: Array<{ area: string; action: string; expectedImpact: string; ruleSafe: boolean }>;
  violations: string[];
}

/** توليد التقرير اليومي وتسجيله كتنبيه في النظام */
export async function generateDailyReport(): Promise<DailyReport> {
  const report = await generateMimoReport();
  const today = new Date().toISOString().slice(0, 10);

  const daily: DailyReport = {
    date: today,
    healthScore: report.healthScore,
    bridge: {
      connected: report.bridgeStatus.connected,
      fresh: report.bridgeStatus.fresh,
      symbol: report.bridgeStatus.symbol,
    },
    backtest: {
      netProfit: report.backtest.netProfit,
      totalTrades: report.backtest.totalTrades,
      winRate: report.backtest.winRate,
      profitFactor: report.backtest.profitFactor,
      maxDrawdown: report.backtest.maxDrawdown,
    },
    losingMonths: report.losingMonths,
    recommendations: report.recommendations,
    violations: report.ruleViolations,
  };

  // دفع تنبيه يومي في النظام
  const lines = [
    `📊 تقرير MiMo اليومي — ${today}`,
    `الصحة: ${daily.healthScore}/100`,
    `الجسر: ${daily.bridge.connected ? 'متصل' : 'منفصل'} | البيانات: ${daily.bridge.fresh ? 'طازجة' : 'غير طازجة'}`,
    `الربح الصافي: ${daily.backtest.netProfit ?? '—'}$ | الصفقات: ${daily.backtest.totalTrades ?? '—'} | WR: ${daily.backtest.winRate ?? '—'}% | PF: ${daily.backtest.profitFactor ?? '—'}`,
    `الشهور الخاسرة: ${daily.losingMonths.length}`,
    `التوصيات: ${daily.recommendations.length}`,
    `انتهاكات القواعد: ${daily.violations.length}`,
  ];

  pushAlert('system', lines.join('\n'), 'تقرير تلقائي من نظام MiMo الذكي', `mimo-daily:${today}`);

  return daily;
}

/** ملخص نصي سريع للعرض في الواجهة */
export function dailyReportSummary(d: DailyReport): string {
  const lines = [
    `🤖 تقرير MiMo — ${d.date}`,
    `الصحة: ${d.healthScore}/100`,
    `الجسر: ${d.bridge.connected ? '✅ متصل' : '❌ منفصل'} | البيانات: ${d.bridge.fresh ? '✅ طازجة' : '⚠️ غير طازجة'}`,
    `الربح: ${d.backtest.netProfit ?? '—'}$ | صفقات: ${d.backtest.totalTrades ?? '—'} | WR: ${d.backtest.winRate ?? '—'}% | PF: ${d.backtest.profitFactor ?? '—'}`,
    `الشهور الخاسرة: ${d.losingMonths.length}`,
    `التوصيات: ${d.recommendations.length}`,
    `انتهاكات: ${d.violations.length}`,
    '',
    ...d.recommendations.slice(0, 3).map(r => `• ${r.area}: ${r.action}`),
    ...d.violations.map(v => `⚠️ ${v}`),
  ];
  return lines.join('\n');
}
