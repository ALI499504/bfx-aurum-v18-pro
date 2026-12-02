// ============================================================
// Online Learning — التعلم المستمر من الصفقات الحية
// يحدث النموذج أسبوعياً دون إعادة تدريب كاملة
// ============================================================
import { FeatureVector, LightGBMModel, LightGBMPrediction } from './lightgbm-filter';
import { Trade } from './types';

export interface TradeOutcome {
  features: FeatureVector;
  predictedTrend: string;
  actualTrend: 'up' | 'down' | 'range';
  profit: number;
  timestamp: number;
}

export function createTradeOutcome(features: FeatureVector, predictedTrend: string, actualTrend: 'up' | 'down' | 'range', profit: number, timestamp: number): TradeOutcome {
  return { features, predictedTrend, actualTrend, profit, timestamp };
}

export interface ModelPerformance {
  totalTrades: number;
  winRate: number;
  avgProfit: number;
  profitFactor: number;
  accuracy: number;
  lastUpdate: number;
  monthlyNet?: number;  // صافي الشهر الحالي
  monthlyTrades?: number; // صفقات الشهر الحالي
}

interface MonthlyStats {
  month: string;
  net: number;
  trades: number;
  wins: number; // عدد الصفقات الرابحة في الشهر — كان مستخدماً بلا تعريف فأوقف بناء الإنتاج
  winRate: number;
}

const STORAGE_KEY = 'online_learning_buffer';

export class OnlineLearner {
  private buffer: TradeOutcome[] = [];
  private maxBufferSize = 5000;
  private minUpdateSize = 100;
  private model: any; // سيتم تعيينه عند التهيئة
  private monthlyStats: MonthlyStats[] = []; // إحصائياتMonthly
  
  constructor(model?: any) {
    this.model = model;
    this.loadFromStorage();
  }
  
  /** إضافة نتيجة صفقة للتدريب */
  addOutcome(outcome: TradeOutcome): void {
    this.buffer.push(outcome);
    if (this.buffer.length > this.maxBufferSize) {
      this.buffer = this.buffer.slice(-this.maxBufferSize);
    }
    
    // تتبع الإحصائيات الشهرية
    const monthKey = new Date(outcome.timestamp).toLocaleString('en-US', { month: 'short', year: 'numeric' });
    const existing = this.monthlyStats.find(m => m.month === monthKey);
    if (existing) {
      existing.trades++;
      existing.net += outcome.profit;
      if (outcome.profit > 0) existing.wins++;
      existing.winRate = existing.wins / existing.trades * 100;
      existing.net = Math.round(existing.net * 100) / 100;
    } else {
      this.monthlyStats.push({
        month: monthKey,
        net: outcome.profit,
        trades: 1,
        wins: outcome.profit > 0 ? 1 : 0,
        winRate: outcome.profit > 0 ? 100 : 0,
      });
    }
    
    // Keep only last 12 months
    if (this.monthlyStats.length > 12) {
      this.monthlyStats = this.monthlyStats.slice(-12);
    }
    
    this.saveToStorage();
  }
  
  /** التحقق مما إذا كان الوقت مناسباً للتحديث */
  shouldUpdate(): boolean {
    return this.buffer.length >= this.minUpdateSize;
  }
  
  /** تحديث النموذج باستخدام البيانات الجديدة (Gradient Boosting تدريجي) */
  updateModel(baseModel: any): any {
    if (!this.shouldUpdate()) return baseModel;
    
    console.log(`[OnlineLearning] تحديث النموذج بـ ${this.buffer.length} صفقة جديدة...`);
    
    // حساب الأوزان بناءً على الأداء
    const recent = this.buffer.slice(-500);
    const performance = this.calculatePerformance(recent);
    
    // تحديث الأوزان في النموذج البديل (Simulated)
    if (this.model && this.model.updateWeights) {
      this.model.updateWeights(recent, performance);
    }
    
    console.log(`[OnlineLearning] تم التحديث. Performance: WR=${performance.winRate.toFixed(1)}%, PF=${performance.profitFactor.toFixed(2)}`);
    
    this.buffer = this.buffer.slice(-2000); // الاحتفاظ بالأحدث
    this.saveToStorage();
    
    return baseModel; // في التطبيق الحقيقي، يعيد النموذج المحدث
  }
  
  private calculatePerformance(trades: TradeOutcome[]): ModelPerformance {
    if (trades.length === 0) {
      return { totalTrades: 0, winRate: 0, avgProfit: 0, profitFactor: 0, accuracy: 0, lastUpdate: Date.now() };
    }
    
    const wins = trades.filter(t => t.profit > 0);
    const losses = trades.filter(t => t.profit <= 0);
    const correct = trades.filter(t => t.predictedTrend === t.actualTrend);
    
    const grossProfit = wins.reduce((s, t) => s + t.profit, 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + t.profit, 0));
    
    return {
      totalTrades: trades.length,
      winRate: (wins.length / trades.length) * 100,
      avgProfit: trades.reduce((s, t) => s + t.profit, 0) / trades.length,
      profitFactor: grossLoss > 0 ? grossProfit / grossLoss : 999,
      accuracy: (correct.length / trades.length) * 100,
      lastUpdate: Date.now(),
    };
  }
  
  /** استخراج النتيجة الفعلية من الصفقة */
  static createOutcome(trade: Trade, features: FeatureVector, prediction: string): TradeOutcome {
    const actualTrend = trade.pnl > 0 ? 'up' : trade.pnl < 0 ? 'down' : 'range';
    return createTradeOutcome(features, prediction, actualTrend, trade.pnl, trade.exitT ?? Date.now());
  }
  
  private saveToStorage(): void {
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.buffer.slice(-2000)));
      }
    } catch {}
  }
  
  private loadFromStorage(): void {
    try {
      if (typeof window !== 'undefined') {
        const data = localStorage.getItem(STORAGE_KEY);
        if (data) this.buffer = JSON.parse(data);
      }
    } catch {}
  }
  
  /** الحصول على إحصائيات الأداء الحالية */
  getPerformance(): ModelPerformance {
    return this.calculatePerformance(this.buffer);
  }
  
  /** الحصول على إحصائيات الشهر الحالي وتوصيات التعافي */
  getMonthlyStats(): { stats: MonthlyStats[]; recommendations: string[] } {
    const recs: string[] = [];
    
    // تصفية الأشهر الخاسرة (صافي سلبي لأكثر من شهر واحد)
    const losingMonths = this.monthlyStats.filter(m => m.net < 0);
    const winningMonths = this.monthlyStats.filter(m => m.net >= 0);
    
    if (losingMonths.length >= 2) {
      recs.push('⚠️ أشهر خاسرة متتالية: خفض المخاطرة 50% حتى يتحسن النمط');
    }
    
    if (losingMonths.length >= 3) {
      recs.push('⚠️ 3 أشهر خاسرة: تحليل استراتيجيات الأداء الضعيف وتعطيل الأقل ربحية');
    }
    
    if (winningMonths.length > 0 && losingMonths.length > 0) {
      const winPct = winningMonths.reduce((s, m) => s + m.winRate, 0) / winningMonths.length;
      const lossPct = losingMonths.reduce((s, m) => s + m.winRate, 0) / losingMonths.length;
      if (winPct > lossPct + 15) {
        recs.push('✓ الأداء الحالي أفضل من الأشهر السابقة - حافظ على الإعدادات الحالية');
      }
    }
    
    // تحقق من تباين أحجام الصفقات
    const recentTrades = this.buffer.slice(-100);
    if (recentTrades.length >= 30) {
      const recentNet = recentTrades.reduce((s, t) => s + t.profit, 0);
      if (recentNet < 0 && losingMonths.length > 0) {
        recs.push('⚠️ انخفاض الربحية الحالي - النظر في إيقاف الاستراتيجيات الخاسرة');
      }
    }
    
    return { stats: this.monthlyStats, recommendations: recs };
  }
}
