'use client';

// BFX AURUM v18 — بوت الذهب XAUUSD — واجهة MetaTrader 5 الكاملة كواجهة رئيسية
// الهيكل (طبق الأصل MT5): إطار نافذة MT5 (عنوان+قوائم+أدوات+حالة)
// ← مستكشف يسار (Navigator/Market Watch) + شارت XAUUSD.m الرئيسي الدائم
// (شموع/أعمدة/خط حية) + صندوق طرفية سفلي (Trade/History/Journal)
// + الشاشة الجانبية للبوت يميناً. نوافذ البوت (إعدادات/باك تست/…) تُفتح
// كلوحة عائمة فوق الشارت — الشارت لا يختفي أبداً، والإغلاق يعيد التركيز له.
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useBot } from '@/components/bot/store';
import { Mt5WindowFrame } from '@/components/bot/Mt5WindowFrame';
import { Mt5Navigator } from '@/components/bot/Mt5Navigator';
import { Mt5TerminalBox } from '@/components/bot/Mt5TerminalBox';
import { TopBar } from '@/components/bot/TopBar';
import { Sidebar } from '@/components/bot/Sidebar';
import { Dashboard } from '@/components/bot/Dashboard';
import { TradesWindow } from '@/components/bot/TradesWindow';
import { AccountWindow } from '@/components/bot/AccountWindow';
import { BacktestWindow } from '@/components/bot/BacktestWindow';
import { BasketWindow } from '@/components/bot/BasketWindow';
import { LiveSignalsWindow } from '@/components/bot/LiveSignalsWindow';
import { SessionsWindow } from '@/components/bot/SessionsWindow';
import { PriorityWindow } from '@/components/bot/PriorityWindow';
import { GlobalRulesWindow } from '@/components/bot/GlobalRulesWindow';
import { IndicatorsWindow } from '@/components/bot/IndicatorsWindow';
import { StrategiesWindow } from '@/components/bot/StrategiesWindow';
import { AutoTuneWindow } from '@/components/bot/AutoTuneWindow';
import { TrainerWindow } from '@/components/bot/TrainerWindow';
import { ManualLevelsWindow } from '@/components/bot/ManualLevelsWindow';
import { JarvisCore } from '@/components/bot/JarvisCore';
import { VisitorsPanel } from '@/components/bot/VisitorsPanel';
import { TradeSound } from '@/components/bot/TradeSound';
import { JARVIS_SECTION_CLOSED } from '@/lib/jarvis-flag';

const WINDOW_TITLES: Record<string, string> = {
  trades: 'سجل الصفقات — Toolbox / History',
  autotune: 'الضبط الذاتي — Optimization',
  signals: 'الإشارات الحية — Live Signals',
  account: 'حسابي — Account',
  backtest: 'الباك تيست والتقارير — Strategy Tester',
  basket: 'السلة المعتمدة — Basket',
  strategies: 'الاستراتيجيات A–W — Expert Advisors',
  sessions: 'جدولة الجلسات — Sessions',
  priority: 'سلم الأولويات — Priority',
  rules: 'القواعد العليا — Global Rules',
  indicators: 'المؤشرات الفنية — Indicators',
  trainer: 'المدرب الذكي — Trainer',
  levels: 'المستويات اليدوية — Manual Levels',
};

export default function Home() {
  const { tab, setTab, loadSettings, loadLastRun, startSync, loaded } = useBot();

  // قسم «جارفس — القلب النابض» مغلق بقرار المالك: أي تاب «jarvis» متبقٍ يُحوّل
  // إلى الشارت الرئيسي — الدخول والاستخدام يبقيان شغالين بشكل طبيعي
  const activeTab = JARVIS_SECTION_CLOSED && tab === 'jarvis' ? 'dashboard' : tab;
  const isDashboard = activeTab === 'dashboard' || activeTab === 'jarvis';
  const openWindow = !isDashboard ? activeTab : null;

  const [docks, setDocks] = useState({ mw: true, nav: true, term: true });
  useEffect(() => {
    const onDock = (e: Event) => {
      const d = (e as CustomEvent<Record<string, boolean>>).detail ?? {};
      setDocks(prev => ({ ...prev, ...d }));
    };
    window.addEventListener('bfx:dock', onDock);
    return () => window.removeEventListener('bfx:dock', onDock);
  }, []);

  useEffect(() => {
    loadSettings();
    loadLastRun();
    // حلقة المزامنة اللحظية: أي إجراء من أي مستخدم (إعدادات/باك تيست) يظهر عند الجميع تلقائياً
    startSync();
  }, [loadSettings, loadLastRun, startSync]);

  return (
    <Mt5WindowFrame>
      {/* التنبيه الصوتي لدخول الصفقات — حارس صامت عام يعمل على كل التبويبات */}
      <TradeSound />

      {/* لوحة الزوار الصغيرة — عائمة، لا تؤثر على التخطيط */}
      <VisitorsPanel />

      {/* شريط صندوق السوق MT5 (سعر لحظي + جلسة + ساعة دمشق) */}
      <TopBar />

      <div className="flex-1 min-h-0 flex">
        {/* مستكشف MT5 الأيسر — Navigator + Market Watch */}
        {(docks.nav || docks.mw) && <Mt5Navigator showNav={docks.nav} showMw={docks.mw} />}

        {/* مساحة العمل: الشارت الرئيسي دائم الحضور */}
        {!loaded ? (
          <main className="flex-1 min-w-0 min-h-0 flex items-center justify-center bg-[#171722] text-[#9a9ab0] text-sm" style={{ fontFamily: 'Tahoma, sans-serif' }}>
            جارٍ تهيئة البوت...
          </main>
        ) : activeTab === 'jarvis' ? (
          // جارفس — القلب النابض: طبقة كاملة بملء الشاشة (fixed inset-0) — تتحكم في تخطيطها بنفسها
          <JarvisCore />
        ) : (
          <main className="flex-1 min-w-0 min-h-0 flex flex-col relative">
            {/* الشارت + صندوق الطرفية — دائماً مرئي (الواجهة الرئيسية) */}
            <div className="flex-1 min-h-0">
              <Dashboard />
            </div>
            {docks.term && <Mt5TerminalBox />}

            {/* نافذة البوت العائمة — فوق الشارت دون إخفائه (MT5: نافذة منفصلة) */}
            {openWindow && (
              <div
                className="absolute inset-0 z-30 flex items-stretch justify-center p-2 sm:p-3 bg-black/60"
                role="dialog" aria-modal="true" aria-label={WINDOW_TITLES[openWindow] ?? openWindow}
              >
                <div className="flex flex-col w-full max-w-[1320px] min-h-0 bg-[#1e1e28] border border-[#3c3c50] shadow-[8px_8px_32px_rgba(0,0,0,0.7)]">
                  <div className="shrink-0 h-[34px] flex items-center gap-2 px-3 bg-[#2a2a38] border-b border-[#3c3c50] text-white" dir="ltr">
                    <span className="text-[12.5px] font-bold truncate" style={{ fontFamily: 'Tahoma, sans-serif' }}>
                      {WINDOW_TITLES[openWindow] ?? openWindow}
                    </span>
                    <span className="mr-auto flex items-center gap-1">
                      <button
                        onClick={() => setTab('dashboard')}
                        title="إغلاق النافذة والعودة للشارت (Chart Window)"
                        className="w-[26px] h-[22px] flex items-center justify-center rounded-[2px] bg-[#e81123] hover:bg-[#c50f1f] border border-[#ff6b6b]/60 text-white"
                      >
                        <X size={12} strokeWidth={2.5} />
                      </button>
                    </span>
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto bg-[#1e1e28]">
                    <div className="max-w-[1480px] mx-auto p-4">
                      {openWindow === 'trades' && <TradesWindow />}
                      {openWindow === 'autotune' && <AutoTuneWindow />}
                      {openWindow === 'signals' && <LiveSignalsWindow />}
                      {openWindow === 'account' && <AccountWindow />}
                      {openWindow === 'backtest' && <BacktestWindow />}
                      {openWindow === 'basket' && <BasketWindow />}
                      {openWindow === 'strategies' && <StrategiesWindow />}
                      {openWindow === 'sessions' && <SessionsWindow />}
                      {openWindow === 'priority' && <PriorityWindow />}
                      {openWindow === 'rules' && <GlobalRulesWindow />}
                      {openWindow === 'indicators' && <IndicatorsWindow />}
                      {openWindow === 'trainer' && <TrainerWindow />}
                      {openWindow === 'levels' && <ManualLevelsWindow />}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </main>
        )}

        {/* الشاشة الجانبية للبوت — محفوظة كاملة (يمين في RTL كما كانت) */}
        <Sidebar />
      </div>
    </Mt5WindowFrame>
  );
}
