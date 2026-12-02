import { NextRequest, NextResponse } from 'next/server';
import { setLiveControl, generateMimoReport } from '@/lib/server/mimo-analyzer';
import { getLiveControl } from '@/lib/server/liveOrders';
import { isMt5Fresh } from '@/lib/server/mt5feed';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** GET – حالة التحكم الحالية (liveControl + طزاجة البث) */
export async function GET() {
  try {
    const control = await getLiveControl();
    const fresh = isMt5Fresh();
    return NextResponse.json({
      liveEnabled: control.enabled,
      note: control.note ?? null,
      enabledAt: control.enabledAt ?? null,
      disabledAt: control.disabledAt ?? null,
      feedFresh: fresh,
      canTrade: control.enabled && fresh,
    });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}

/** POST – طلب تشغيل/إيقاف البوت: { "enabled": true|false, "note": "سبب" } */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({} as Record<string, unknown>));
    const enabled = body.enabled;
    const note = typeof body.note === 'string' ? body.note.slice(0, 200) : undefined;
    if (typeof enabled !== 'boolean') {
      return NextResponse.json({ error: 'يجب إرسال حقل enabled من النوع boolean (true للتشغيل / false للإيقاف)' }, { status: 400 });
    }
    const result = await setLiveControl(enabled, note);
    if (enabled && !isMt5Fresh()) {
      return NextResponse.json({
        changed: result,
        warning: 'البوت مُفعّل لكن بث MT5 غير طازج — لن تصدر صفقات جديدة حتى عودة البث (صمام الأمان يعمل)',
      }, { status: 200 });
    }
    return NextResponse.json({
      changed: result,
      status: enabled ? '✅ البوت الآن ينفّذ الصفقات وفق القواعد' : '🛑 البوت متوقف — لا أوامر جديدة (الصفقات المفتوحة تبقى محكومة بوقفها وهدفها)',
    });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}
