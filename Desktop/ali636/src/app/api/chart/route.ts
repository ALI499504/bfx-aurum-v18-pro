import { NextRequest, NextResponse } from 'next/server';
import { getLiveCandles, getClockSkewMs, isMt5Fresh, mt5Feed, MT5_CHART_FRESH_MS } from '@/lib/server/mt5feed';
import { TF_MS, TF } from '@/lib/engine/types';
import { emaSeries, rsiSeries, hasFVG, isImpulsive, atr } from '@/lib/engine/indicators';

export const dynamic = 'force-dynamic';

/** شموع الشارت + مؤشرات العرض (EMA) — يدعم نطاقاً زمنياً (from/to) لشارت الصفقة
 *  شموع XAUUSD الحقيقية من طرفية MT5 فقط — لا بيانات محاكاة.
 *  إصلاح «تجميد الشارت عند إغلاق شمعة 5m» (2026-11-17):
 *  كان هذا الملف يستدعي getEngineData() — وهي تهدم كاش المحرك (تحليل الهيكل +
 *  29 كاشفاً + الإشارات) عند كل شمعة جديدة، فيُعاد بناؤه 4–8 ثوانٍ متزامنة
 *  على instance واحد. القياس على الإنتاج: الشارت توقّف 40 ثانية لحظة إغلاق
 *  شمعة (02:06:06) بينما كل قياس آخر 0.6–0.8s.
 *  الشارت لا يحتاج محرك القرارات إطلاقاً — يعتمد getLiveCandles فقط.
 * ملاحظة (واجهة MT5 الرئيسية): لا نستدعي getEngineData هنا أبداً. */
export async function GET(req: NextRequest) {
  const tf = (req.nextUrl.searchParams.get('tf') ?? '15m') as TF;
  const limit = Math.min(800, Number(req.nextUrl.searchParams.get('limit') ?? 350));
  const from = Number(req.nextUrl.searchParams.get('from') ?? 0);
  const to = Number(req.nextUrl.searchParams.get('to') ?? 0);

  // الشموع الحية من مخزن البث فقط — بلا محرك، بلا انتظار بناء كاش
  // إصلاح 2026-12-15: سماحية عرض 30 دقيقة (MT5_CHART_FRESH_MS) كي تبقى
  // الشموع الحقيقية من اللقطة مرئية عند صمت الجسر دقائق، بدل فراغ الشارت
  // الكامل. حقل fresh يبقى صادقاً (بث حي خلال دقيقتين) وحقل stale يُعلم
  // الواجهة أن المعروض تاريخي من اللقطة لا لحظي.
  const live = getLiveCandles(tf, 10, MT5_CHART_FRESH_MS);
  if (!live || !live.length) {
    return NextResponse.json(
      { error: 'no_real_data', message: 'بانتظار الشموع الحقيقية من طرفية MT5 — شغّل أمر التشغيل على جهازك', tf },
      { status: 503 },
    );
  }

  const arr = live;

  // وضع النطاق: شموع حول فترة الصفقة (لفتح تفاصيل صفقة معينة)
  const slice = from && to
    ? arr.filter(c => c.t >= from - 30 * TF_MS[tf] && c.t <= to + 12 * TF_MS[tf]).slice(-180)
    : arr.slice(-limit);

  const emaFast = emaSeries(slice, 20);
  const emaSlow = emaSeries(slice, 90);
  const rsi = rsiSeries(slice, 14);
  // فجوات FVG حقيقية (ثلاث شموع — لا لمس) على الشريحة الكاملة: حدّان + زمنا البدء/الإغلاق
  const atrArr = atr(slice, 14);
  type Fvg = { dir: 'up' | 'down'; top: number; bot: number; t0: number; t1: number; filled: boolean };
  const fvgAll: Fvg[] = [];
  for (let i = 2; i < slice.length; i++) {
    const c1 = slice[i - 2], c2 = slice[i - 1], c3 = slice[i];
    if (hasFVG(c1, c2, c3, 'up')) {
      const top = c3.l, bot = c1.h;
      let filled = false, t1 = slice[slice.length - 1].t;
      for (let j = i + 1; j < slice.length; j++) { if (slice[j].l <= bot) { filled = true; t1 = slice[j].t; break; } }
      fvgAll.push({ dir: 'up', top, bot, t0: c1.t, t1, filled });
    } else if (hasFVG(c1, c2, c3, 'down')) {
      const top = c1.l, bot = c3.h;
      let filled = false, t1 = slice[slice.length - 1].t;
      for (let j = i + 1; j < slice.length; j++) { if (slice[j].h >= top) { filled = true; t1 = slice[j].t; break; } }
      fvgAll.push({ dir: 'down', top, bot, t0: c1.t, t1, filled });
    }
  }
  // سحب سيولة ظاهر: اختراق قمة/قاع سابق ثم إغلاق عكسي (نفس تعريف المحرك liquidity_sweep)
  type Sweep = { dir: 'up' | 'down'; level: number; t: number };
  const sweeps: Sweep[] = [];
  for (let i = 2; i < slice.length; i++) {
    const win = slice.slice(Math.max(0, i - 40), i);
    const hiLvl = Math.max(...win.map(c => c.h));
    const loLvl = Math.min(...win.map(c => c.l));
    if (slice[i].h > hiLvl && slice[i].c < hiLvl) sweeps.push({ dir: 'down', level: hiLvl, t: slice[i].t });
    else if (slice[i].l < loLvl && slice[i].c > loLvl) sweeps.push({ dir: 'up', level: loLvl, t: slice[i].t });
  }
  void isImpulsive; void atrArr;

  return NextResponse.json({
    tf,
    source: 'mt5-real',
    symbol: mt5Feed().symbol,
    broker: mt5Feed().broker,
    fresh: isMt5Fresh(),
    stale: !isMt5Fresh(),
    feedAgeMs: mt5Feed().updatedAt ? Date.now() - mt5Feed().updatedAt : null,
    skewMs: getClockSkewMs(),
    candles: slice,
    emaFast: emaFast.map((v, i) => ({ t: slice[i].t, v: Number.isFinite(v) ? v : null })),
    emaSlow: emaSlow.map((v, i) => ({ t: slice[i].t, v: Number.isFinite(v) ? v : null })),
    rsi: rsi.map((v, i) => ({ t: slice[i].t, v: Number.isFinite(v) ? v : null })),
    gaps: fvgAll.slice(-40),
    sweeps: sweeps.slice(-40),
    lastT: arr[arr.length - 1].t,
  });
}
