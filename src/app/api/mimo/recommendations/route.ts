import { NextRequest, NextResponse } from 'next/server';
import { generateMimoReport } from '@/lib/server/mimo-analyzer';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const report = await generateMimoReport();
    return NextResponse.json({
      recommendations: report.recommendations,
      ruleViolations: report.ruleViolations,
      healthScore: report.healthScore,
      generatedAt: report.generatedAt,
    });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { area, action } = body;
    if (!area || !action) {
      return NextResponse.json({ error: 'يجب إرسال area و action' }, { status: 400 });
    }
    const result = await generateMimoReport();
    return NextResponse.json({
      message: 'تم استلام التوصية — يتم تطبيقها يدوياً من قبل المستخدم',
      applied: false,
      recommendation: result.recommendations.find(r => r.area === area && r.action === action) ?? null,
    });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}
