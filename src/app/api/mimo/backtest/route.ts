import { NextRequest, NextResponse } from 'next/server';
import { runMimoBacktest } from '@/lib/server/mimo-analyzer';
import { loadBotSettings } from '@/lib/server/backtestRunner';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const bt = await runMimoBacktest();
    const settings = await loadBotSettings();
    return NextResponse.json({
      ...bt,
      settingsLoaded: !!settings,
      source: 'mt5-real',
    });
  } catch (e) {
    return NextResponse.json({ error: String(e).slice(0, 200) }, { status: 500 });
  }
}
