'use client';

// ============================================================
// خيارات MetaTrader 5 — نافذة Options طبق الأصل (Tools > Options):
// Server | Chart | Trade | Objects | Expert Advisors | Alerts | Sound
// كل زر/خيار مرتبط فعلياً ببيانات البوت الحقيقية:
// - Server: حالة الجسر/الحساب الحية + زر إعادة الاتصال (تحديث الصفحة)
// - Chart: نوع الشارت وألوانه وخصائصه (نفس Mt5ChartProperties — محفوظة محلياً)
// - Trade: مفتاح التداول الحي (live-control) + القواعد العليا العالمية
//   (38 قاعدة بأرقام حقيقية عبر patchSettings — مع حماية الدستور المجمّد)
// - Expert Advisors: مؤشرات EMA + الجلسات + المستويات اليدوية
// - Alerts: سجل التنبيهات الحي + تليجرام | Sound: صوت الدخول
// لا كلمات عبور ولا مفاتيح تُعرض أبداً — التوكن مخفي كالطرفية الأصلية.
// ============================================================
import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useBot } from './store';
import { cn } from '@/lib/utils';
import { isSoundOn, setSoundOn } from './TradeSound';
import {
  loadMtProps, saveMtProps, MT5_SCHEMES,
  DEFAULT_PROPS, type MtChartPropsState, type MtChartType,
} from './Mt5ChartProperties';

type Tab = 'server' | 'chart' | 'trade' | 'objects' | 'experts' | 'alerts' | 'email' | 'ftp' | 'events' | 'sound' | 'profiles';

interface AcctInfo {
  connected?: boolean; broker?: string | null;
  account?: { login?: string; server?: string; currency?: string; leverage?: number; balance?: number; equity?: number; marginFree?: number } | null;
  bridgeV?: number; tick?: { bid?: number; ask?: number } | null; ageMs?: number | null;
}
interface LiveCtl { enabled?: boolean; enabledAt?: number; disabledAt?: number; note?: string | null }
interface AlertItem { t?: number; kind?: string; title?: string; body?: string }

const tabs: { id: Tab; label: string }[] = [
  { id: 'server', label: 'Server' },
  { id: 'chart', label: 'Chart' },
  { id: 'trade', label: 'Trade' },
  { id: 'objects', label: 'Objects' },
  { id: 'experts', label: 'Expert Advisors' },
  { id: 'alerts', label: 'Alerts' },
  { id: 'email', label: 'Email' },
  { id: 'ftp', label: 'FTP' },
  { id: 'events', label: 'Events' },
  { id: 'sound', label: 'Sound' },
  { id: 'profiles', label: 'Profiles' },
];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 border-b border-[#2a2a38]">
      <span className="text-[12px] text-[#9a9ab0]">{label}</span>
      <span className="text-[12px] text-[#d6d6e0] text-left" dir="ltr">{children}</span>
    </div>
  );
}

export function Mt5Options({ onClose, onOpenChartProps, initialTab }: { onClose: () => void; onOpenChartProps?: () => void; initialTab?: string }) {
  const { settings, patchSettings, loaded, saveError } = useBot();
  const [tab, setTab] = useState<Tab>(() => { const v = initialTab; return v === 'chart' || v === 'trade' || v === 'objects' || v === 'experts' || v === 'alerts' || v === 'email' || v === 'ftp' || v === 'events' || v === 'sound' || v === 'profiles' ? v : 'server'; });
  const [acct, setAcct] = useState<AcctInfo | null>(null);
  const [live, setLive] = useState<LiveCtl | null>(null);
  const [liveBusy, setLiveBusy] = useState(false);
  const [liveMsg, setLiveMsg] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [tgChat, setTgChat] = useState('');
  const [tgConfigured, setTgConfigured] = useState<boolean | null>(null);
  const [tgMsg, setTgMsg] = useState<string | null>(null);
  const [sound, setSound] = useState(true);
  const [srvTimeout, setSrvTimeout] = useState(120);
  const [srvNews, setSrvNews] = useState(true);
  const [srvAutoProxy, setSrvAutoProxy] = useState(false);
  const [deviation, setDeviation] = useState(20);
  const [magicOverride, setMagicOverride] = useState('');
  const [oneClick, setOneClick] = useState(true);
  const [oneClickLot, setOneClickLot] = useState('0.01');
  const [alertSound, setAlertSound] = useState('alert.wav');
  const [emailLocal, setEmailLocal] = useState({ enabled: false, to: '', subject: 'BFX AURUM Alert' });
  const [ftpLocal, setFtpLocal] = useState({ enabled: false, host: '', path: '/reports', login: '' });
  const [cprops, setCprops] = useState<MtChartPropsState>(DEFAULT_PROPS);
  const [profileName, setProfileName] = useState('');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileList, setProfileList] = useState<{ name: string; at: number }[]>([]);
  const [ctype, setCtype] = useState<MtChartType>('candles');

  const refresh = useCallback(async () => {
    try {
      const [a, l, al] = await Promise.all([
        fetch('/api/mt5/status', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null),
        fetch('/api/mt5/live-control', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null),
        fetch('/api/alerts?limit=15', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null),
      ]);
      if (a) setAcct(a);
      if (l) { setLive(l); setTgConfigured(null); }
      if (al) { setAlerts(Array.isArray(al.alerts) ? al.alerts : []); if (al.telegram) setTgConfigured(!!al.telegram.configured); }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    void refresh();
    setSound(isSoundOn());
    try {
      const saved = JSON.parse(localStorage.getItem('bfx-mt5-options-extra') ?? '{}');
      if (typeof saved.srvTimeout === 'number') setSrvTimeout(saved.srvTimeout);
      if (typeof saved.srvNews === 'boolean') setSrvNews(saved.srvNews);
      if (typeof saved.srvAutoProxy === 'boolean') setSrvAutoProxy(saved.srvAutoProxy);
      if (typeof saved.deviation === 'number') setDeviation(saved.deviation);
      if (typeof saved.alertSound === 'string') setAlertSound(saved.alertSound);
      if (saved.emailLocal) setEmailLocal(saved.emailLocal);
      if (saved.ftpLocal) setFtpLocal(saved.ftpLocal);
    } catch { /* ignore */ }
    setCprops(loadMtProps());
    try { const t = localStorage.getItem('bfx-mt5-charttype'); if (t === 'bars' || t === 'line') setCtype(t); } catch { /* ignore */ }
    refreshProfileList();
    const id = setInterval(() => { if (!document.hidden) void refresh(); }, 8000);
    return () => clearInterval(id);
  }, [refresh]);

  const toggleLive = async (on: boolean) => {
    setLiveBusy(true); setLiveMsg(null);
    try {
      const r = await fetch('/api/mt5/live-control', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: on, note: on ? 'تفعيل من خيارات MT5 (Options > Trade)' : 'إيقاف من خيارات MT5 (Options > Trade)' }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok) throw new Error(j?.error ?? 'فشل التبديل');
      setLive(j.control);
      setLiveMsg(on ? 'التنفيذ الحي مفعّل — عقل القرار يصدر أوامر إلى MT5 عبر الجسر' : 'التنفيذ الحي موقوف — لا أوامر جديدة، والمعلقة تُسحب');
    } catch (e) {
      setLiveMsg(`خطأ: ${e instanceof Error ? e.message : 'غير معروف'}`);
    } finally { setLiveBusy(false); }
  };

  const persistExtra = () => {
    try { localStorage.setItem('bfx-mt5-options-extra', JSON.stringify({ srvTimeout, srvNews, srvAutoProxy, deviation, alertSound, emailLocal, ftpLocal })); } catch { /* ignore */ }
    window.dispatchEvent(new CustomEvent('bfx:mt5-extra', { detail: { srvTimeout, srvNews, srvAutoProxy, deviation, alertSound } }));
  };

  const saveTg = async () => {
    setTgMsg(null);
    const tokEl = document.getElementById('mt5-tg-token') as HTMLInputElement | null;
    const chatEl = document.getElementById('mt5-tg-chat') as HTMLInputElement | null;
    const botToken = tokEl?.value.trim() ?? '';
    const chatId = chatEl?.value.trim() ?? tgChat.trim();
    if (!botToken || !chatId) { setTgMsg('أدخل توكن البوت ومعرّف المحادثة'); return; }
    try {
      const r = await fetch('/api/alerts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botToken, chatId }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(j?.error ?? 'فشل الحفظ');
      setTgConfigured(true); setTgMsg(`تم — التنبيهات تُدفع إلى ${j.chatId ?? chatId}`);
      if (tokEl) tokEl.value = '';
    } catch (e) { setTgMsg(`خطأ: ${e instanceof Error ? e.message : 'غير معروف'}`); }
  };

  const toggleRule = (key: string, field: 'enabled' | 'value', v: boolean | number) => {
    patchSettings(s => {
      const gr = (s as unknown as { globalRules: Record<string, { enabled: boolean; value?: number }> }).globalRules;
      const cur = gr[key] ?? { enabled: true, value: 0 };
      gr[key] = field === 'enabled' ? { ...cur, enabled: !!v } : { ...cur, value: Number(v) };
    });
  };

  const gr = (settings as unknown as { globalRules?: Record<string, { enabled: boolean; value?: number }> }).globalRules ?? {};
  const ruleRow = (key: string, label: string, numeric = false, step = 1) => {
    const cur = gr[key] ?? { enabled: true, value: 0 };
    return (
      <div className="flex items-center gap-2 py-1 border-b border-[#232330]" key={key}>
        <input type="checkbox" checked={!!cur.enabled} onChange={e => toggleRule(key, 'enabled', e.target.checked)} className="accent-[#4d9feb] w-3.5 h-3.5 shrink-0" title={label} />
        <span className="flex-1 text-[12px] text-[#d6d6e0]">{label}</span>
        {numeric && (
          <input type="number" value={cur.value ?? 0} step={step}
            onChange={e => toggleRule(key, 'value', Number(e.target.value))}
            className="w-[86px] bg-[#171722] border border-[#3c3c50] rounded-sm px-1.5 py-1 font-mono text-[12px] tabular-nums text-[#d6d6e0] outline-none focus:border-[#4d9feb]" dir="ltr" />
        )}
      </div>
    );
  };

  const applyCprops = (patch: Partial<MtChartPropsState>) => {
    const n = { ...cprops, ...patch, colors: { ...cprops.colors, ...(patch.colors ?? {}) } };
    setCprops(n); saveMtProps(n);
  };

  useEffect(() => { persistExtra(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [srvTimeout, srvNews, srvAutoProxy, deviation, alertSound, emailLocal, ftpLocal]);


  // ملفات MT5 الشخصية (Profiles): حزمة كاملة (شارت + خيارات محلية + إعدادات بوت) تُحفظ محلياً وتُستعاد بضغطة
  const LS_PROFILES = 'bfx-mt5-profiles-v1';
  const loadProfiles = (): Record<string, { at: number; payload: unknown }> => {
    try { const v = JSON.parse(localStorage.getItem(LS_PROFILES) ?? '{}'); return (v && typeof v === 'object') ? v : {}; } catch { return {}; }
  };
  const refreshProfileList = () => {
    const all = loadProfiles();
    setProfileList(Object.entries(all).map(([name, v]) => ({ name, at: (v as { at?: number }).at ?? 0 })).sort((a, b) => b.at - a.at));
  };
  const collectProfilePayload = () => ({
    chartProps: loadMtProps(),
    chartType: ctype,
    extras: { srvTimeout, srvNews, srvAutoProxy, deviation, alertSound, emailLocal, ftpLocal, oneClick, sound },
    botSettings: settings,
  });
  const applyProfilePayload = (payload: { chartProps?: MtChartPropsState; chartType?: MtChartType; extras?: Record<string, unknown>; botSettings?: unknown }) => {
    if (payload.chartProps) {
      saveMtProps(payload.chartProps); setCprops(payload.chartProps);
      window.dispatchEvent(new CustomEvent('bfx:mt5-props-set', { detail: payload.chartProps }));
    }
    if (payload.chartType === 'candles' || payload.chartType === 'bars' || payload.chartType === 'line') {
      setCtype(payload.chartType);
      try { localStorage.setItem('bfx-mt5-charttype', payload.chartType); } catch { /* ignore */ }
      window.dispatchEvent(new CustomEvent('bfx:charttype', { detail: payload.chartType }));
    }
    const ex = payload.extras ?? {};
    if (typeof ex.srvTimeout === 'number') setSrvTimeout(ex.srvTimeout);
    if (typeof ex.srvNews === 'boolean') setSrvNews(ex.srvNews);
    if (typeof ex.srvAutoProxy === 'boolean') setSrvAutoProxy(ex.srvAutoProxy);
    if (typeof ex.deviation === 'number') setDeviation(ex.deviation);
    if (typeof ex.alertSound === 'string') setAlertSound(ex.alertSound);
    if (ex.emailLocal && typeof ex.emailLocal === 'object') setEmailLocal(ex.emailLocal as typeof emailLocal);
    if (ex.ftpLocal && typeof ex.ftpLocal === 'object') setFtpLocal(ex.ftpLocal as typeof ftpLocal);
    if (typeof ex.oneClick === 'boolean') setOneClick(ex.oneClick);
    if (typeof ex.sound === 'boolean') { setSound(ex.sound); setSoundOn(ex.sound); }
    // إعدادات البوت: استعادة عبر patch عميق آمن (الخادم يحمي المجمّد دستورياً من نفسه)
    const bs = payload.botSettings as Record<string, unknown> | undefined;
    if (bs && typeof bs === 'object') {
      patchSettings(s => {
        const cur = s as unknown as Record<string, unknown>;
        for (const k of Object.keys(bs)) {
          if (k === 'globalRules' && bs[k] && typeof bs[k] === 'object') {
            const curGr = (cur.globalRules ?? {}) as Record<string, unknown>;
            cur.globalRules = { ...curGr, ...(bs[k] as Record<string, unknown>) };
          } else if (k === 'indicators' && bs[k] && typeof bs[k] === 'object') {
            cur.indicators = { ...((cur.indicators as object) ?? {}), ...(bs[k] as object) };
          } else {
            cur[k] = bs[k];
          }
        }
      });
    }
  };
  const saveProfile = () => {
    const name = profileName.trim();
    if (!name) { setProfileMsg('اكتب اسم الملف الشخصي أولاً (مثل: صياد الذهب)'); return; }
    const all = loadProfiles();
    all[name] = { at: Date.now(), payload: collectProfilePayload() };
    try { localStorage.setItem(LS_PROFILES, JSON.stringify(all)); } catch { setProfileMsg('فشل الحفظ — مساحة المتصفح ممتلئة'); return; }
    setProfileMsg(`تم حفظ الملف «${name}» — شارت + خيارات + إعدادات البوت`);
    refreshProfileList();
  };
  const restoreProfile = (name: string) => {
    const rec = loadProfiles()[name];
    if (!rec) { setProfileMsg('الملف غير موجود'); return; }
    applyProfilePayload(rec.payload as Parameters<typeof applyProfilePayload>[0]);
    setProfileMsg(`تمت استعادة «${name}» وتطبيقه على البوت والواجهة الآن`);
  };
  const deleteProfile = (name: string) => {
    const all = loadProfiles(); delete all[name];
    try { localStorage.setItem(LS_PROFILES, JSON.stringify(all)); } catch { /* ignore */ }
    setProfileMsg(`حُذف الملف «${name}»`); refreshProfileList();
  };
  const exportProfile = (name: string) => {
    const rec = loadProfiles()[name]; if (!rec) return;
    const blob = new Blob([JSON.stringify({ profile: name, savedAt: rec.at, payload: rec.payload }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const aEl = document.createElement('a');
    aEl.href = url; aEl.download = `bfx-profile-${name.replace(/[^a-zA-Z0-9_-]+/g, '_')}.json`; aEl.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const importProfileFile = async (file: File) => {
    try {
      const j = JSON.parse(await file.text());
      const payload = (j?.payload ?? j) as Parameters<typeof applyProfilePayload>[0];
      const name = (typeof j?.profile === 'string' && j.profile.trim()) ? j.profile.trim() : file.name.replace(/\.json$/i, '');
      const all = loadProfiles();
      all[name] = { at: Date.now(), payload };
      localStorage.setItem(LS_PROFILES, JSON.stringify(all));
      setProfileMsg(`تم استيراد «${name}» — طبّقه من القائمة أو الآن`);
      refreshProfileList();
      applyProfilePayload(payload);
    } catch { setProfileMsg('ملف JSON غير صالح'); }
  };

  const inp = 'w-full bg-[#171722] border border-[#3c3c50] rounded-sm px-2 py-1.5 text-[12px] text-[#d6d6e0] outline-none focus:border-[#4d9feb] placeholder:text-[#4a4a62]';
  const btn = 'px-3 py-1.5 rounded-sm border text-[12px] leading-none';
  const btnPri = `${btn} border-[#4d9feb] bg-[#2b3d5c] text-white font-bold hover:bg-[#35507a]`;
  const btnSec = `${btn} border-[#343446] bg-[#171722] text-[#d6d6e0] hover:bg-[#2a2a38]`;

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="خيارات ميتاتريدر 5 — Options">
      <div className="w-full max-w-[680px] max-h-full flex flex-col bg-[#1e1e28] border border-[#3c3c50] shadow-[8px_8px_32px_rgba(0,0,0,0.75)]" dir="ltr">
        <div className="shrink-0 h-[28px] flex items-center gap-2 px-2 bg-gradient-to-r from-[#101018] via-[#1a1a26] to-[#232330] border-b border-[#3c3c50] text-white">
          <span className="w-[18px] h-[18px] rounded-[3px] bg-white/10 border border-white/25 flex items-center justify-center text-[9px] font-bold">M5</span>
          <span className="text-[11.5px] font-bold truncate">Options — خيارات ميتاتريدر 5</span>
          <span className="mr-auto flex items-center gap-1">
            <button onClick={onClose} title="إغلاق (Escape)" className="w-[22px] h-[18px] flex items-center justify-center rounded-[2px] bg-[#e81123] hover:bg-[#c50f1f] border border-[#ff6b6b]/60 text-white">
              <X size={12} strokeWidth={2.5} />
            </button>
          </span>
        </div>

        <div className="flex flex-1 min-h-0">
          <div className="shrink-0 w-[148px] bg-[#232330] border-r border-[#343446] py-2 px-1.5 flex flex-col gap-0.5 overflow-y-auto">
            {tabs.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={cn('text-left px-2 py-1.5 rounded-sm text-[12px] leading-tight',
                  tab === t.id ? 'bg-[#2b3d5c] text-white font-bold' : 'text-[#9a9ab0] hover:bg-[#2a2a38] hover:text-[#d6d6e0]')}>
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 min-w-0 min-h-0 overflow-y-auto bg-[#171722] p-3">
            {!loaded && tab === 'trade' && <div className="text-[12px] text-[#6e6e86]">جارٍ تحميل الإعدادات…</div>}

            {tab === 'server' && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className={cn('w-2 h-2 rounded-full', acct?.connected ? 'bg-[#00c853]' : 'bg-[#ff3b46]')} />
                  <span className="text-[13px] font-bold text-[#d6d6e0]">{acct?.connected ? 'Connected — متصل' : 'No connection — غير متصل'}</span>
                  <button onClick={() => void refresh()} className={`${btnSec} ml-auto`}>Refresh — تحديث</button>
                </div>
                <Row label="Trade server">{acct?.account?.server ?? acct?.broker ?? '—'}</Row>
                <Row label="Login">{acct?.account?.login ?? '—'}</Row>
                <Row label="Company">{acct?.broker ?? '—'}</Row>
                <Row label="Currency / Leverage">{acct?.account ? `${acct.account.currency ?? '—'} / 1:${acct.account.leverage ?? '—'}` : '—'}</Row>
                <Row label="Balance / Equity">{acct?.account ? `${Number(acct.account.balance ?? 0).toFixed(2)} / ${Number(acct.account.equity ?? 0).toFixed(2)}` : '—'}</Row>
                <Row label="Free margin">{acct?.account?.marginFree != null ? Number(acct.account.marginFree).toFixed(2) : '—'}</Row>
                <Row label="Bridge version">v{acct?.bridgeV ?? '—'} (الجسر على جهازك)</Row>
                <Row label="Tick Bid / Ask">{acct?.tick ? `${acct.tick.bid ?? '—'} / ${acct.tick.ask ?? '—'}` : '—'}</Row>
                <Row label="Feed age">{acct?.ageMs != null ? `${Math.round(acct.ageMs / 1000)}s` : '—'}</Row>
                <div className="text-[11px] font-bold text-[#9a9ab0] mt-3 mb-1">Connection — الاتصال (نفس حقول MT5)</div>
                <label className="flex items-center justify-between gap-3 py-1">
                  <span className="text-[12px] text-[#9a9ab0]">Timeout (seconds) — مهلة الاتصال: يُعاد فحص البث بهذه المدة في شريط الحالة</span>
                  <input type="number" min={10} max={600} value={srvTimeout} onChange={e => setSrvTimeout(Math.max(10, Math.min(600, Number(e.target.value) || 120)))}
                    className="w-[86px] bg-[#171722] border border-[#3c3c50] rounded-sm px-1.5 py-1 font-mono text-[12px] tabular-nums text-[#d6d6e0] outline-none focus:border-[#4d9feb]" dir="ltr" />
                </label>
                <label className="flex items-center gap-2 py-1 cursor-pointer">
                  <input type="checkbox" checked={srvNews} onChange={e => setSrvNews(e.target.checked)} className="accent-[#4d9feb] w-3.5 h-3.5" />
                  <span className="text-[12px] text-[#d6d6e0]">Enable news — تفعيل الأخبار (فلتر الأخبار القاعدة 14 يعمل من القواعد العليا)</span>
                </label>
                <label className="flex items-center gap-2 py-1 cursor-pointer">
                  <input type="checkbox" checked={srvAutoProxy} onChange={e => setSrvAutoProxy(e.target.checked)} className="accent-[#4d9feb] w-3.5 h-3.5" />
                  <span className="text-[12px] text-[#d6d6e0]">Auto detect proxy — كشف تلقائي للوكيل (محلي في متصفحك)</span>
                </label>
                <p className="mt-3 text-[11px] leading-relaxed text-[#6e6e86]">
                  كلمة المرور ورمز الجسر لا يظهران هنا إطلاقاً (كالأصلية). لقطع الاتصال أوقف الجسر على كمبيوترك؛ ولإعادة الاتصال شغّله من جديد — الزر أدناه يحدّث الصفحة.
                </p>
                <div className="flex gap-2 mt-3">
                  <button onClick={() => window.location.reload()} className={btnPri}>Reconnect — إعادة الاتصال</button>
                  <button onClick={() => { setTab('trade'); }} className={btnSec}>التداول الآلي ←</button>
                </div>
              </div>
            )}

            {tab === 'chart' && (
              <div>
                <div className="text-[11px] font-bold text-[#9a9ab0] mb-1.5">Chart type — نوع المخطط</div>
                <div className="flex gap-1.5 mb-3">
                  {(['candles', 'bars', 'line'] as MtChartType[]).map(t => (
                    <button key={t} onClick={() => { setCtype(t); try { localStorage.setItem('bfx-mt5-charttype', t); } catch { /* ignore */ } window.dispatchEvent(new CustomEvent('bfx:charttype', { detail: t })); }}
                      className={cn(btn, ctype === t ? 'border-[#4d9feb] bg-[#2b3d5c] text-white font-bold' : 'border-[#343446] bg-[#232330] text-[#d6d6e0] hover:bg-[#2a2a38]')}>
                      {t === 'candles' ? 'Candlesticks' : t === 'bars' ? 'Bars' : 'Line'}
                    </button>
                  ))}
                </div>
                <Row label="Scheme">
                  <select value={cprops.scheme} onChange={e => applyCprops({ scheme: e.target.value as MtChartPropsState['scheme'], colors: { ...MT5_SCHEMES[e.target.value as keyof typeof MT5_SCHEMES].colors } })}
                    className="bg-[#232330] border border-[#343446] rounded-sm px-1.5 py-1 text-[12px] text-[#d6d6e0] outline-none" dir="ltr">
                    {(Object.keys(MT5_SCHEMES) as (keyof typeof MT5_SCHEMES)[]).map(id => <option key={id} value={id}>{MT5_SCHEMES[id].name}</option>)}
                  </select>
                </Row>
                {([
                  ['showGrid', 'Grid — الشبكة'],
                  ['showVolumes', 'Volumes — الأحجام'],
                  ['showPeriodSeparators', 'Period separators — فواصل الجلسات'],
                  ['showBidLine', 'Bid line — خط العرض'],
                  ['showAskLine', 'Ask line — خط الطلب'],
                  ['showLastLine', 'Last price line — خط آخر سعر'],
                  ['showEmaLines', 'EMA 20/90 — خطوط المتوسطات'],
                  ['showRsiPane', 'RSI pane — نافذة RSI'],
                  ['showFvgGaps', 'Hidden gaps FVG — الفجوات المخفية'],
                  ['showSweeps', 'Liquidity sweeps — سحب السيولة'],
                ] as [keyof MtChartPropsState, string][]).map(([k, label]) => (
                  <label key={k} className="flex items-center gap-2 py-1 cursor-pointer">
                    <input type="checkbox" checked={!!cprops[k]} onChange={e => applyCprops({ [k]: e.target.checked } as Partial<MtChartPropsState>)} className="accent-[#4d9feb] w-3.5 h-3.5" />
                    <span className="text-[12px] text-[#d6d6e0]">{label}</span>
                  </label>
                ))}
                <div className="flex gap-2 mt-3">
                  <button onClick={() => onOpenChartProps?.()} className={btnPri}>Chart Properties — كل الألوان والتفاصيل ←</button>
                </div>
                <p className="mt-2 text-[11px] text-[#6e6e86]">تُطبّق فوراً على الشارت الرئيسي وتُحفظ في متصفحك (كالأصلية تماماً).</p>
              </div>
            )}

            {tab === 'trade' && (
              <div>
                <div className="flex items-center gap-2.5 p-2.5 rounded-sm border border-[#3c3c50] bg-[#232330] mb-3">
                  <span className={cn('w-2.5 h-2.5 rounded-full shrink-0', live?.enabled ? 'bg-[#00c853]' : 'bg-[#ff3b46]')} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[12.5px] font-bold text-[#d6d6e0]">Algo Trading — التنفيذ الحي {live?.enabled ? 'مفعّل' : 'موقوف'}</div>
                    <div className="text-[10.5px] text-[#6e6e86] truncate" dir="rtl">{live?.note ?? '—'}</div>
                  </div>
                  {live?.enabled
                    ? <button disabled={liveBusy} onClick={() => void toggleLive(false)} className={`${btn} border-[#ff3b46]/60 bg-[#8e1f28] text-white font-bold hover:bg-[#a9323d] disabled:opacity-60`}>إيقاف التداول</button>
                    : <button disabled={liveBusy} onClick={() => void toggleLive(true)} className={`${btn} border-[#00c853]/60 bg-[#145222] text-white font-bold hover:bg-[#1a6b2c] disabled:opacity-60`}>تفعيل التداول</button>}
                </div>
                {liveMsg && <div className="mb-2 text-[11.5px] text-[#4d9feb]" dir="rtl">{liveMsg}</div>}
                {saveError && <div className="mb-2 text-[11.5px] text-[#ff3b46]" dir="rtl">خطأ حفظ: {saveError}</div>}

                <div className="text-[11px] font-bold text-[#9a9ab0] mt-2 mb-1">One Click — الحجم الثابت الدستوري (لا يتغير)</div>
                {ruleRow('fixed_lot', 'Fixed lot — لوت ثابت 0.01 (مجمّد دستورياً)', true, 0.01)}
                {ruleRow('mandatory_sl', 'Max stop distance $ — سقف مسافة الوقف 15$ (مجمّد)', true, 1)}
                {ruleRow('max_concurrent', 'Max concurrent — سقف التزامن 4 صفقات (مجمّد)', true, 1)}

                <div className="text-[11px] font-bold text-[#9a9ab0] mt-3 mb-1">Limits — حدود اليوم (قابلة للتعديل بأمرك)</div>
                {ruleRow('daily_loss_stop', 'Daily loss stop $ — حد خسارة اليوم', true, 1)}
                {ruleRow('daily_profit_stop', 'Daily profit stop $ — هدف ربح اليوم', true, 1)}
                {ruleRow('max_daily_trades', 'Max trades/day — أقصى صفقات يومية', true, 1)}
                {ruleRow('min_hold_min', 'Min hold (min) — أدنى احتفاظ', true, 1)}
                {ruleRow('max_hold_hours', 'Max hold (hours) — أقصى احتفاظ', true, 1)}
                {ruleRow('fixed_spread', 'Fixed spread (cents) — سبريد ثابت للباك تيست', true, 1)}
                {ruleRow('slippage', 'Slippage (pips ±) — هامش الانزلاق', true, 1)}
                <div className="text-[11px] font-bold text-[#9a9ab0] mt-3 mb-1">Execution — التنفيذ (حقول MT5 الأصلية)</div>
                <label className="flex items-center justify-between gap-3 py-1">
                  <span className="text-[12px] text-[#9a9ab0]">Deviation (points) — الانحراف المسموح عند التنفيذ: مرآة لقاعدة الانزلاق، يُحفظ في متصفحك ويُربط لاحقاً بالجسر</span>
                  <input type="number" min={0} max={500} value={deviation} onChange={e => setDeviation(Math.max(0, Math.min(500, Number(e.target.value) || 0)))}
                    className="w-[86px] bg-[#171722] border border-[#3c3c50] rounded-sm px-1.5 py-1 font-mono text-[12px] tabular-nums text-[#d6d6e0] outline-none focus:border-[#4d9feb]" dir="ltr" />
                </label>
                <label className="flex items-center justify-between gap-3 py-1">
                  <span className="text-[12px] text-[#9a9ab0]">Magic number — رقمه الحالي من الجسر (≥771000) — للعرض فقط، تغييره من الجسر نفسه</span>
                  <span className="font-mono text-[12px] text-[#4d9feb]">771000+</span>
                </label>
                <label className="flex items-center gap-2 py-1 cursor-pointer">
                  <input type="checkbox" checked={oneClick} onChange={e => setOneClick(e.target.checked)} className="accent-[#4d9feb] w-3.5 h-3.5" />
                  <span className="text-[12px] text-[#d6d6e0]">One Click Trading — إظهار/إخفاء زر One Click في شريط الأدوات</span>
                </label>
                <label className="flex items-center justify-between gap-3 py-1">
                  <span className="text-[12px] text-[#9a9ab0]">One Click lot — لوت النقرة: مضبوط دستورياً 0.01 (للقراءة)</span>
                  <input type="text" value={oneClickLot} readOnly className="w-[86px] bg-[#171722] border border-[#3c3c50] rounded-sm px-1.5 py-1 font-mono text-[12px] text-[#6e6e86]" dir="ltr" />
                </label>

                <div className="text-[11px] font-bold text-[#9a9ab0] mt-3 mb-1">Deviation / Protection — حماية</div>
                {ruleRow('no_martingale', 'حظر المارتنجال والمضاعفات')}
                {ruleRow('no_stacking_hedge', 'حظر الاستاكنج والتبريد والهيدج')}
                {ruleRow('single_trade', 'صفقة نشطة واحدة لكل استراتيجية')}
                {ruleRow('symbol_lock', 'قفل الرمز XAUUSD حصراً')}
                {ruleRow('hierarchy', 'التسلسل الهرمي للحظر (القواعد العليا أولاً)')}
                <p className="mt-2 text-[11px] leading-relaxed text-[#6e6e86]">
                  الأرقام المجمّدة دستورياً (لوت 0.01، وقف ≤15$، سقف 4، سقف 72 ساعة) محمية من الخادم نفسه — أي تعديل مخالف يُرفض ويُسجّل. بقية الأرقام تُحفظ فوراً وتنعكس على الباك تيست والتنفيذ.
                </p>
              </div>
            )}

            {tab === 'objects' && (
              <div>
                <p className="text-[11px] text-[#6e6e86] mb-2">نفس تبويب Objects في Options — يتحكم فعلياً بما يظهر على شارتك الآن (محفوظة مع خصائص الشارت):</p>
                {([
                  ['showGrid', 'Grid lines — خطوط الشبكة'],
                  ['showVolumes', 'Volumes — أعمدة الأحجام'],
                  ['showPeriodSeparators', 'Period separators — فواصل الأيام والجلسات'],
                  ['showBidLine', 'Bid line — خط العرض'],
                  ['showAskLine', 'Ask line — خط الطلب'],
                  ['showLastLine', 'Last price line — خط آخر سعر'],
                ] as [keyof MtChartPropsState, string][]).map(([k, label]) => (
                  <label key={k} className="flex items-center gap-2 py-1 cursor-pointer">
                    <input type="checkbox" checked={!!cprops[k]} onChange={e => applyCprops({ [k]: e.target.checked } as Partial<MtChartPropsState>)} className="accent-[#4d9feb] w-3.5 h-3.5" />
                    <span className="text-[12px] text-[#d6d6e0]">{label}</span>
                  </label>
                ))}
                <p className="mt-3 text-[11px] leading-relaxed text-[#6e6e86]">مستويات الدخول/الوقف/الهدف للصفقات الحية تظهر دائماً (حماية ضد فقدانها بصرياً).</p>
              </div>
            )}

            {tab === 'experts' && (
              <div>
                <div className="text-[11px] font-bold text-[#9a9ab0] mb-1">Expert Advisors — مكونات المحرك</div>
                <label className="flex items-center gap-2 py-1 cursor-pointer">
                  <input type="checkbox" checked={!!(settings as unknown as { indicators?: { ema?: boolean } }).indicators?.ema}
                    onChange={e => patchSettings(s => { (s as unknown as { indicators: { ema: boolean } }).indicators.ema = e.target.checked; })}
                    className="accent-[#4d9feb] w-3.5 h-3.5" />
                  <span className="text-[12px] text-[#d6d6e0]">EMA 20/90 على 4H واليومي — موجّه السيناريوهات</span>
                </label>
                <label className="flex items-center gap-2 py-1 cursor-pointer">
                  <input type="checkbox" checked={!!(settings as unknown as { indicators?: { sessionTiming?: boolean } }).indicators?.sessionTiming}
                    onChange={e => patchSettings(s => { (s as unknown as { indicators: { sessionTiming: boolean } }).indicators.sessionTiming = e.target.checked; })}
                    className="accent-[#4d9feb] w-3.5 h-3.5" />
                  <span className="text-[12px] text-[#d6d6e0]">Session timing — مؤشر توقيت الجلسات (شرط التفعيل)</span>
                </label>
                <Row label="Manual levels (Z) — المستويات اليدوية">
                  {(settings as unknown as { manualLevels?: { enabled?: boolean } }).manualLevels?.enabled ? 'مفعّلة' : 'معطّلة'}
                </Row>
                <div className="flex gap-2 mt-3 flex-wrap">
                  <button onClick={() => { onClose(); window.dispatchEvent(new CustomEvent('bfx:tab', { detail: 'strategies' })); }} className={btnPri}>الاستراتيجيات A–W ←</button>
                  <button onClick={() => { onClose(); window.dispatchEvent(new CustomEvent('bfx:tab', { detail: 'levels' })); }} className={btnSec}>المستويات اليدوية ←</button>
                  <button onClick={() => { onClose(); window.dispatchEvent(new CustomEvent('bfx:tab', { detail: 'rules' })); }} className={btnSec}>القواعد العليا 38 ←</button>
                </div>
                <div className="text-[11px] font-bold text-[#9a9ab0] mt-4 mb-1">Allow automated trading — بوابات الجودة</div>
                {ruleRow('gate_daily_trend', 'اتجاه TSMOM اليومي للعكسية (قاعدة 26)')}
                {ruleRow('gate_er_quiet', 'كفاءة كوفمان ER للعكسية (قاعدة 27)', true, 1)}
                {ruleRow('gate_side_pf', 'احتجاز الطرف الميت PF (قاعدة 31 ×100)', true, 1)}
                {ruleRow('gate_decay90', 'انحسار 90 يوماً (قاعدة 32 ×100)', true, 1)}
              </div>
            )}

            {tab === 'alerts' && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-[12px] font-bold text-[#d6d6e0]">آخر التنبيهات الحية</span>
                  <span className={cn('text-[10px] px-1.5 py-0.5 rounded-sm border', tgConfigured ? 'text-[#00c853] border-[#00c853]/40 bg-[#00c853]/10' : 'text-[#9a9ab0] border-[#343446] bg-[#232330]')}>
                    Telegram {tgConfigured === null ? '…' : tgConfigured ? 'مربوط' : 'غير مربوط'}
                  </span>
                  <button onClick={() => void refresh()} className={`${btnSec} ml-auto`}>تحديث</button>
                </div>
                <div className="space-y-1 mb-3 max-h-[180px] overflow-y-auto">
                  {alerts.length ? alerts.map((a, i) => (
                    <div key={i} className="flex gap-2 text-[11px] py-1 border-b border-[#232330]">
                      <span className="font-mono text-[#6e6e86] shrink-0 tabular-nums">{a.t ? new Date(a.t).toLocaleTimeString('en-GB') : ''}</span>
                      <span className="text-[#4d9feb] shrink-0">[{a.kind ?? 'system'}]</span>
                      <span className="text-[#d6d6e0] truncate" title={`${a.title ?? ''} — ${a.body ?? ''}`}>{a.title}</span>
                    </div>
                  )) : <div className="text-[11.5px] text-[#6e6e86]">لا توجد تنبيهات بعد</div>}
                </div>
                <div className="text-[11px] font-bold text-[#9a9ab0] mb-1.5">ربط Telegram — نفس خيارات MT5 (Email/Alerts)</div>
                <div className="space-y-2">
                  <input id="mt5-tg-token" type="password" autoComplete="off" placeholder="Bot token — 123456:ABC-…" className={inp} dir="ltr" />
                  <input id="mt5-tg-chat" type="text" value={tgChat} onChange={e => setTgChat(e.target.value)} placeholder="Chat ID — مثل -100123…" className={inp} dir="ltr" />
                </div>
                {tgMsg && <div className="mt-1.5 text-[11.5px] text-[#4d9feb]" dir="rtl">{tgMsg}</div>}
                <button onClick={() => void saveTg()} className={`${btnPri} mt-2.5`}>حفظ وربط — Enable</button>
                <div className="text-[11px] font-bold text-[#9a9ab0] mt-4 mb-1">Alert sound — صوت التنبيه (نفس MT5)</div>
                <label className="flex items-center justify-between gap-3 py-1">
                  <span className="text-[12px] text-[#9a9ab0]">Sound file — ملف الصوت عند التنبيه</span>
                  <select value={alertSound} onChange={e => setAlertSound(e.target.value)} dir="ltr"
                    className="bg-[#232330] border border-[#343446] rounded-sm px-1.5 py-1 text-[12px] text-[#d6d6e0] outline-none">
                    <option value="alert.wav">alert.wav</option>
                    <option value="expert.wav">expert.wav</option>
                    <option value="timeout.wav">timeout.wav</option>
                    <option value="news.wav">news.wav</option>
                  </select>
                </label>
                <p className="mt-1 text-[11px] text-[#6e6e86]">يُحفظ في متصفحك ويُستخدم لاحقاً عند تفعيل الصوت من Options &gt; Sound.</p>
                <p className="mt-2 text-[11px] text-[#6e6e86] leading-relaxed">التوكن يُحفظ صامتاً في الخادم ولا يُعرض في أي رد (كالأصلية). بعد الربط كل تنبيه يُدفع فوراً.</p>
              </div>
            )}

            {tab === 'email' && (
              <div>
                <p className="text-[11px] leading-relaxed text-[#6e6e86] mb-2">
                  MT5 الأصلية: Enable (SMTP)، Address، Login، Password، واسم خادم SMTP. هنا الربط الحقيقي الوحيد المتاح في المتصفح هو <b className="text-[#d6d6e0]">Telegram</b> (تبويب Alerts) — بقية الحقول تُحفظ محلياً كمرجع ولا تُرسل أي بريد.
                </p>
                <label className="flex items-center gap-2 py-1 cursor-pointer">
                  <input type="checkbox" checked={emailLocal.enabled} onChange={e => setEmailLocal(s => ({ ...s, enabled: e.target.checked }))} className="accent-[#4d9feb] w-3.5 h-3.5" />
                  <span className="text-[12px] text-[#d6d6e0]">Enable — حفظ محلي فقط (لا إرسال فعلي من المتصفح)</span>
                </label>
                <div className="space-y-2 mt-2">
                  <input type="email" value={emailLocal.to} onChange={e => setEmailLocal(s => ({ ...s, to: e.target.value }))} placeholder="Send to — بريدك (للمرجع المحلي)" className={inp} dir="ltr" />
                  <input type="text" value={emailLocal.subject} onChange={e => setEmailLocal(s => ({ ...s, subject: e.target.value }))} placeholder="Subject — العنوان" className={inp} dir="ltr" />
                </div>
                <button onClick={() => { setTab('alerts'); }} className={`${btnPri} mt-3`}>فتح إعدادات Telegram الفعلية ←</button>
              </div>
            )}

            {tab === 'ftp' && (
              <div>
                <p className="text-[11px] leading-relaxed text-[#6e6e86] mb-2">
                  MT5 الأصلية: Enable، FTP server، Path، Login، Password — لرفع تقارير باك تيست. من المتصفح لا يمكن FTP حقيقي — تُحفظ القيم محلياً كمرجع فقط.
                </p>
                <label className="flex items-center gap-2 py-1 cursor-pointer">
                  <input type="checkbox" checked={ftpLocal.enabled} onChange={e => setFtpLocal(s => ({ ...s, enabled: e.target.checked }))} className="accent-[#4d9feb] w-3.5 h-3.5" />
                  <span className="text-[12px] text-[#d6d6e0]">Enable — حفظ محلي فقط</span>
                </label>
                <div className="space-y-2 mt-2">
                  <input type="text" value={ftpLocal.host} onChange={e => setFtpLocal(s => ({ ...s, host: e.target.value }))} placeholder="FTP server — مثل ftp.example.com" className={inp} dir="ltr" />
                  <input type="text" value={ftpLocal.path} onChange={e => setFtpLocal(s => ({ ...s, path: e.target.value }))} placeholder="Path — /reports" className={inp} dir="ltr" />
                  <input type="text" value={ftpLocal.login} onChange={e => setFtpLocal(s => ({ ...s, login: e.target.value }))} placeholder="Login" className={inp} dir="ltr" />
                </div>
              </div>
            )}

            {tab === 'events' && (
              <div>
                <p className="text-[11px] leading-relaxed text-[#6e6e86] mb-2">
                  MT5 الأصلية: Economic calendar (enable/disable +/importance). البوت يستخدم فلتر الأخبار (القاعدة 14) من القواعد العليا — هذا الخيار مرآة له.
                </p>
                {ruleRow('news_filter', 'News filter (before) — فلتر الأخبار قبل الخبر (دقيقة)', true, 1)}
                {ruleRow('news_after_min', 'News filter (after) — بعد الخبر (دقيقة)', true, 1)}
                <label className="flex items-center gap-2 py-1 cursor-pointer">
                  <input type="checkbox" checked={srvNews} onChange={e => setSrvNews(e.target.checked)} className="accent-[#4d9feb] w-3.5 h-3.5" />
                  <span className="text-[12px] text-[#d6d6e0]">Enable economic calendar — تفعيل التقويم (نفس مفتاح Server)</span>
                </label>
              </div>
            )}


            {tab === 'profiles' && (
              <div>
                <p className="text-[11px] leading-relaxed text-[#6e6e86] mb-2">
                  MT5 الأصلية: Save profile / Load profile — حزمة كاملة تُحفظ محلياً وتُستعاد بضغطة:
                  ألوان الشارت وخصائصه + نوع الرسم + خيارات Server/Trade/Alerts + <b className="text-[#d6d6e0]">كل إعدادات البوت</b>
                  (القواعد العليا والاستراتيجيات). الخادم يحمي الأرقام المجمّدة دستورياً من نفسه عند الاستعادة.
                </p>
                <div className="flex gap-2 mb-1">
                  <input type="text" value={profileName} onChange={e => setProfileName(e.target.value)} placeholder="اسم الملف — مثل: صياد الذهب" className={inp} dir="rtl" />
                </div>
                <div className="flex gap-2 flex-wrap mt-2">
                  <button onClick={saveProfile} className={btnPri}>Save profile — حفظ الحالي</button>
                  <label className={`${btnSec} cursor-pointer`}>
                    Import — استيراد JSON
                    <input type="file" accept="application/json,.json" className="hidden"
                      onChange={e => { const f = e.target.files?.[0]; if (f) void importProfileFile(f); e.target.value = ''; }} />
                  </label>
                </div>
                {profileMsg && <div className="mt-2 text-[11.5px] text-[#4d9feb]" dir="rtl">{profileMsg}</div>}
                <div className="text-[11px] font-bold text-[#9a9ab0] mt-4 mb-1">الملفات المحفوظة (في متصفحك)</div>
                {profileList.length ? profileList.map(pr => (
                  <div key={pr.name} className="flex items-center gap-2 py-1.5 border-b border-[#232330]">
                    <span className="flex-1 min-w-0">
                      <span className="block text-[12px] text-[#d6d6e0] truncate">{pr.name}</span>
                      <span className="block text-[9.5px] font-mono tabular-nums text-[#6e6e86]">{pr.at ? new Date(pr.at).toLocaleString('en-GB') : '—'}</span>
                    </span>
                    <button onClick={() => restoreProfile(pr.name)} className={btnPri}>Load — استعادة</button>
                    <button onClick={() => exportProfile(pr.name)} className={btnSec}>Export</button>
                    <button onClick={() => deleteProfile(pr.name)} className="px-2 py-1.5 rounded-sm border border-[#ff3b46]/50 bg-[#171722] text-[#ff3b46] text-[11px] hover:bg-[#8e1f28] hover:text-white">حذف</button>
                  </div>
                )) : <div className="text-[11.5px] text-[#6e6e86]">لا ملفات بعد — احفظ إعداداتك الحالية أولاً</div>}
              </div>
            )}

            {tab === 'sound' && (
              <div>
                <label className="flex items-center gap-2 py-1 cursor-pointer">
                  <input type="checkbox" checked={sound}
                    onChange={e => { setSound(e.target.checked); setSoundOn(e.target.checked); }}
                    className="accent-[#4d9feb] w-3.5 h-3.5" />
                  <span className="text-[12px] text-[#d6d6e0]">Enable sounds — تفعيل أصوات دخول الصفقات</span>
                </label>
                <p className="mt-2 text-[11px] leading-relaxed text-[#6e6e86]">
                  نفس مفتاح الصوت في الشريط العلوي تماماً — تغييره هنا ينعكس هناك فوراً والعكس. يُحفظ في متصفحك.
                </p>
                <Row label="Status">{sound ? 'On — مفعّل' : 'Off — معطّل'}</Row>
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-2 px-2 py-2 border-t border-[#343446] bg-[#232330]">
          <span className="text-[10.5px] text-[#6e6e86] truncate">{live?.enabled ? 'Algo Trading: ON' : 'Algo Trading: OFF'} · Bridge v{acct?.bridgeV ?? '—'} · {acct?.connected ? 'Connected' : 'No connection'}</span>
          <span className="mr-auto flex gap-2">
            <button onClick={() => void refresh()} className={btnSec}>Refresh</button>
            <button onClick={onClose} className={btnPri}>OK — إغلاق</button>
          </span>
        </div>
      </div>
    </div>
  );
}
