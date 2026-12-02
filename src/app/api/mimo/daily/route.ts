import { NextRequest, NextResponse } from 'next/server';
import { generateDailyReport, dailyReportSummary } from '@/lib/server/mimo-daily-report';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET() {
  try {
    const report = await generateDailyReport();
    return NextResponse.json({ ...report, summary: dailyReportSummary(report) });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const report = await generateDailyReport();
    return NextResponse.json({ ...report, regenerated: true, summary: dailyReportSummary(report) });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}
