import { NextResponse } from 'next/server'
import { isFreeHub } from '@/lib/research/hubMode'
import { guestUserId } from '@/lib/research/guest'

export const runtime = 'nodejs'

// GET → { free, guest } — is this app on the free hub (no coins, entries are
// just saved) or the paid one (lib/research/hubMode.js)? `guest` = the shared
// user everyone works as when no login is needed (lib/research/guest.js,
// e.g. "freelax_1"), else null. Public, so the pages know before anyone
// logs in. Signed-in pages get the same `free` with GET /api/research/entries.
export async function GET() {
  const free = await isFreeHub()
  return NextResponse.json({ free, guest: free ? guestUserId() : null }, { headers: { 'Cache-Control': 'no-store' } })
}
