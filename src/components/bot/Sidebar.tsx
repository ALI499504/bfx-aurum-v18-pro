'use client';

// الشاشة الجانبية — نافذة التنقل وحالة المحرك (تصميم modern)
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

  return (
    <aside className="w-full lg:w-[280px] shrink-0 border-l border-[#2a2e39] bg-gradient-to-b from-[#131722] via-[#0d1117] to-[#0a0e17] flex flex-col lg:h-full max-h-[45vh] lg:max-h-none overflow-y-auto backdrop-blur-xl">
      {/* التنقل */}
      <nav className="p-3 flex-1">
        <div className="text-[9px] font-bold text-[#787b86] tracking-widest px-2 pt-1 pb-2 uppercase">التنقل</div>
        {VISIBLE_TABS.map(t => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'relative w-full text-right flex items-start gap-3 rounded-xl px-3.5 py-3 mb-1 transition-all duration-200 border group',
                active
                  ? 'bg-gradient-to-l from-[#2962ff]/20 to-[#2962ff]/5 border-[#2962ff]/40 shadow-[0_0_20px_rgba(41,98,255,0.15)]'
                  : 'border-transparent hover:bg-[#1e222d] hover:border-[#2a2e39]'
              )}
            >
              {active && <span className="absolute inset-y-2 right-0 w-[3px] rounded-full bg-gradient-to-b from-[#2962ff] to-[#26a69a]" />}
              <Icon className={cn('mt-0.5 shrink-0 transition-transform duration-200 group-hover:scale-110', active ? 'text-[#2962ff]' : 'text-[#787b86] group-hover:text-[#d1d4dc]')} size={18} />
              <span className="min-w-0">
                <span className={cn('block text-[13px] font-bold transition-colors', active ? 'text-[#d1d4dc]' : 'text-[#d1d4dc] group-hover:text-white')}>{t.label}</span>
                <span className="block text-[10px] text-[#787b86] truncate mt-0.5 group-hover:text-[#9598a1]">{t.sub}</span>
              </span>
            </button>
          );
        })}
      </nav>

      {/* حالة المحرك */}
      <div className="p-3 border-t border-[#2a2e39] space-y-2 bg-gradient-to-b from-[#0d1117] to-[#0a0e17]">
        <div className="text-[9px] font-bold text-[#787b86] tracking-widest px-1 uppercase">حالة المحرك</div>
        <div className="rounded-xl bg-gradient-to-br from-[#1e222d] to-[#131722] border border-[#2a2e39] p-3 space-y-2 shadow-[0_4px_12px_rgba(0,0,0,0.3)]">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#787b86]">اتجاه 1H</span>
            <span className={cn('font-bold font-mono', trend === 'up' ? 'text-[#26a69a]' : trend === 'down' ? 'text-[#ef5350]' : 'text-[#787b86]')}>
              {trend === 'up' ? 'صاعد ▲' : trend === 'down' ? 'هابط ▼' : 'عرضي ◆'}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#787b86]">اتجاه 4H</span>
            <span className={cn('font-bold font-mono',
              stats?.finalStructure?.trend4h === 'up' ? 'text-[#26a69a]' : stats?.finalStructure?.trend4h === 'down' ? 'text-[#ef5350]' : 'text-[#787b86]')}>
              {stats?.finalStructure?.trend4h === 'up' ? 'صاعد ▲' : stats?.finalStructure?.trend4h === 'down' ? 'هابط ▼' : 'عرضي ◆'}
            </span>
          </div>
          {stats && (
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#787b86]">صافي الباك تيست</span>
              <span className={cn('font-mono font-bold', stats.netPnl >= 0 ? 'text-[#26a69a]' : 'text-[#ef5350]')}>
                {stats.netPnl >= 0 ? '+' : ''}{stats.netPnl.toFixed(2)}$
              </span>
            </div>
          )}
        </div>
        <button
          onClick={() => { if (!running) runBacktest(); }}
          disabled={running}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#2962ff] to-[#1e88e5] hover:from-[#3b7bff] hover:to-[#2196f3] disabled:opacity-60 text-white font-black text-[12px] py-2.5 shadow-[0_4px_16px_rgba(41,98,255,0.3)] transition-all duration-200 hover:shadow-[0_6px_20px_rgba(41,98,255,0.4)]"
        >
          {running ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Gauge className="w-4 h-4" />}
          {running ? 'جارٍ إعادة الاختبار...' : 'تحديث وإعادة الاختبار'}
        </button>
        <div className="text-center text-[9.5px] text-[#787b86]">
          {dirty ? 'هناك تعديلات غير محفوظة...' : saving ? 'جارٍ الحفظ...' : 'الإعدادات محفوظة تلقائياً'}
        </div>
      </div>
    </aside>
  );
}
