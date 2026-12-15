import { NextRequest, NextResponse } from 'next/server';
import { queueManualPlan, queueManualClose, getLiveControl } from "@/lib/server/liveOrders";
import { isMt5Fresh } from "@/lib/server/mt5feed";
import { mt5Feed as feedNow } from '@/lib/server/mt5feed';

export const dynamic = 'force-dynamic';

/** تنفيذ يدوي One Click — نفس قناة الجسر وصمامات الدستور.
 *  POST { dir:'buy'|'sell', slDistance:number(1..15), tpDistance?:number, kind?:'market'|'limit', entry?:number, note?:string }
 *  GET  حالة سريعة (مفعّل/بث/سعر) — للواجهة قبل التأكيد. */
export async function GET() {
  const control = await getLiveControl();
  const feed = feedNow();
  return NextResponse.json({
    ok: true,
    enabled: control.enabled,
    fresh: isMt5Fresh(),
    bid: feed.tick?.bid ?? null,
    ask: feed.tick?.ask ?? null,
    symbol: feed.symbol,
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ ok: false, error: "الصيغة: { dir:'buy'|'sell', slDistance:1..15 } أو { action:'close', ticket? }" }, { status: 400 });
  }
  // إيقاف/إغلاق الصفقات المفتوحة — يُفحص أولاً قبل أي تحقق دخول
  if (body.action === 'close') {
    const closed = await queueManualClose(body.ticket != null ? { ticket: Number(body.ticket) } : {});
    if (!closed.ok) return NextResponse.json({ ok: false, error: closed.error }, { status: 409 });
    return NextResponse.json({ ok: true, closing: closed.tickets });
  }
  if (body.dir !== 'buy' && body.dir !== 'sell') {
    return NextResponse.json({ ok: false, error: "الصيغة: { dir:'buy'|'sell', slDistance:1..15, tpDistance?, kind?, entry?, note? }" }, { status: 400 });
  }
  const slDistance = Number(body.slDistance);
  if (!Number.isFinite(slDistance) || slDistance <= 0 || slDistance > 15) {
    return NextResponse.json({ ok: false, error: 'وقف الخسارة إجباري بمسافة 1..15$ (السقف الدستوري)' }, { status: 400 });
  }
  const res = await queueManualPlan({
    dir: body.dir as 'buy' | 'sell',
    slDistance,
    tpDistance: body.tpDistance != null ? Number(body.tpDistance) : 0,
    kind: body.kind === 'limit' ? 'limit' : 'market',
    entry: body.entry != null ? Number(body.entry) : undefined,
    note: typeof body.note === 'string' ? body.note.slice(0, 60) : undefined,
  });
  if (!res.ok) return NextResponse.json({ ok: false, error: res.error }, { status: 409 });
  return NextResponse.json({ ok: true, planId: res.planId, plan: res.plan });
}
