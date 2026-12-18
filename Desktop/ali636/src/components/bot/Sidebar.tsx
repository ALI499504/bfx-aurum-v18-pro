'use client';
// الشاشة الجانبية — نافذة التنقل وحالة المحرك (محفوظة كما هي — إصلاح أزواج الوسوم)
import { useBot } from './store';
import { JARVIS_SECTION_CLOSED } from '@/lib/jarvis-flag';
import { cn } from '@/lib/utils';
import { Activity, BarChart3, Crosshair, Gauge, GraduationCap, Layers, LayoutDashboard, LineChart, ListOrdered, Radar, ReceiptText, RefreshCw, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
// تبويبات نظام TAMSA الكامل — وفق ملف XAU-TAMSA7.pdf
const TABS = [
  { id: 'dashboard', label: 'لوحة القيادة', sub: 'الشارت الحقيقي MT5 كامل الشاشة', icon: LayoutDashboard },
  { id: 'autotune', label: 'الضبط الذاتي', sub: 'بحث شبكي + مدير آلي بالأداء', icon: Sparkles },
  { id: 'strategies', label: 'الاستراتيجيات A–W', sub: 'الشجرة الآلية (بلا تحكم يدوي)', icon: Radar },
  { id: 'signals', label: 'الإشارات الحية', sub: 'دخول فوري لحظة اكتمال الشروط', icon: Crosshair },
  { id: 'trainer', label: 'المدرب الذكي', sub: 'تقرير أداء + مقترحات بالأرقام', icon: GraduationCap },
  { id: 'levels', label: 'المستويات اليدوية', sub: 'تعليماتك المباشرة للبوت', icon: Activity },
  { id: 'trades', label: 'سجل الصفقات', sub: 'كل صفقة بتقرير وشارت', icon: ReceiptText },
  { id: 'account', label: 'حسابي', sub: 'الرصيد ومنحنى النمو', icon: Wallet },
  { id: 'backtest', label: 'الباك تيست والتقارير', sub: 'اختبار على شموع MT5 الحقيقية', icon: BarChart3 },
  { id: 'basket', label: 'السلة المعتمدة', sub: 'محفظة الظل على أساس 1000$', icon: Layers },
  { id: 'sessions', label: 'جدولة الجلسات', sub: 'بوابات آلية بالأداء المقاس', icon: LineChart },
  { id: 'priority', label: 'سلم الأولويات', sub: '4 لوحات جلسات + حل النزاعات', icon: ListOrdered },
  { id: 'rules', label: 'القواعد العليا', sub: 'إدارة المخاطر الحاكمة (21 قاعدة)', icon: ShieldCheck },
  { id: 'indicators', label: 'المؤشرات الفنية', sub: 'الجلسات + EMA 20/90', icon: Gauge },
];
// قسم «جارفس — القلب النابض» مغلق بقرار المالك — التبويب يختفي من القائمة
const VISIBLE_TABS = JARVIS_SECTION_CLOSED ? TABS.filter(t => t.id !== 'jarvis') : TABS;
export function Sidebar() {
  const { tab, setTab, stats, running, runBacktest, dirty, saving } = useBot();
  const trend = stats?.finalStructure?.trend1h;
  const trend4h = stats?.finalStructure?.trend4h;
  const trendCls = (t?: string) => (t === 'up' ? 'text-[#2ebd85]' : t === 'down' ? 'text-[#f6465d]' : 'text-[#8a94a6]');
  const trendTxt = (t?: string) => (t === 'up' ? 'صاعد ▲' : t === 'down' ? 'هابط ▼' : 'عرضي ◆');
  return (
    <aside className="w-full lg:w-[246px] xl:w-[264px] shrink-0 border-l border-[#343446] bg-[#232330] flex flex-col lg:h-full max-h-[45vh] lg:max-h-none overflow-y-auto" dir="ltr">
      <nav className="p-2.5 flex-1">
        <div className="text-[11px] font-bold text-[#9a9ab0] px-2 pt-1 pb-1.5 border-b border-[#343446] mb-1.5 bg-[#2a2a38]" dir="rtl">BFX AURUM — أقسام البوت</div>
        {VISIBLE_TABS.map(t => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'relative w-full text-right flex items-start gap-3 rounded-lg px-3 py-2.5 mb-0.5 transition-colors border',
                active
                  ? 'bg-[#2b3d5c] border-[#4d9feb]'
                  : 'border-transparent hover:bg-[#2a2a38]'
              )}
            >
              {active && <span className="absolute inset-y-1.5 left-0 w-[3px] bg-[#ffc73b]" />}
              <Icon className={cn('mt-0.5 shrink-0', active ? 'text-white' : 'text-[#9a9ab0]')} size={17} />
              <span className="min-w-0">
                <span className={cn('block text-[13px] font-bold', active ? 'text-white' : 'text-[#d6d6e0]')}>{t.label}</span>
                <span className={cn('block text-[10.5px] truncate mt-px', active ? 'text-white/70' : 'text-[#6e6e86]')}>{t.sub}</span>
              </span>
            </button>
          );
        })}
      </nav>
      <div className="p-2.5 border-t border-[#343446] space-y-2 bg-[#1e1e28]">
        <div className="text-[11px] font-bold text-[#9a9ab0] bg-[#2a2a38] border border-[#343446] px-1.5 py-1" dir="rtl">Experts — حالة المحرك</div>
        <div className="rounded-sm bg-[#171722] border border-[#3c3c50] p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="text-[#9a9ab0]">اتجاه 1H</span>
            <span className={cn('font-bold', trendCls(trend))}>{trendTxt(trend)}</span>
          </div>
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="text-[#9a9ab0]">اتجاه 4H</span>
            <span className={cn('font-bold', trendCls(trend4h))}>{trendTxt(trend4h)}</span>
          </div>
          {stats && (
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="text-[#9a9ab0]">صافي الباك تيست</span>
              <span className={cn('font-mono font-bold', stats.netPnl >= 0 ? 'text-[#2ebd85]' : 'text-[#f6465d]')}>
                {stats.netPnl >= 0 ? '+' : ''}{stats.netPnl.toFixed(2)}$
              </span>
            </div>
          )}
        </div>
        <button
          onClick={() => { if (!running) void runBacktest(); }}
          disabled={running}
          className="w-full flex items-center justify-center gap-2 rounded-sm bg-[#2b3d5c] hover:bg-[#35507a] disabled:opacity-60 text-white font-bold text-[12.5px] py-2.5 border border-[#4d9feb] transition-all"
          dir="rtl"
        >
          {running ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Gauge className="w-4 h-4" />}
          {running ? 'جارٍ إعادة الاختبار...' : 'تحديث وإعادة الاختبار'}
        </button>
        <div className="text-center text-[9.5px] text-[#6e6e86]">
          {dirty ? 'هناك تعديلات غير محفوظة...' : saving ? 'جارٍ الحفظ...' : 'الإعدادات محفوظة تلقائياً'}
        </div>
      </div>
    </aside>
  );
}
