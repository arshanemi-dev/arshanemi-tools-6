import { NextResponse } from 'next/server'
import { isFreeHub } from '@/lib/research/hubMode'

export const runtime = 'nodejs'

// GET → { free } — is this app on the free hub (no coins, entries are just
// saved) or the paid one (lib/research/hubMode.js)? Public, so the pages can
// say it right before anyone logs in. Signed-in pages get the same `free`
// with GET /api/research/entries.
export async function GET() {
  return NextResponse.json({ free: await isFreeHub() }, { headers: { 'Cache-Control': 'no-store' } })
}
