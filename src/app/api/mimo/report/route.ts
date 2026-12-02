import { NextRequest, NextResponse } from 'next/server';
import { generateMimoReport } from '@/lib/server/mimo-analyzer';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  try {
    const report = await generateMimoReport();
    return NextResponse.json(report);
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  // إعادة توليد التقرير при طلب صريح من المستخدم
  try {
    const report = await generateMimoReport();
    return NextResponse.json({ ...report, regenerated: true });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}
