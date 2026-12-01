// Free or coins — what kind of hub this app works with. Server-only.
//
// The same Product Research app runs against either hub
// (NEXT_PUBLIC_ADMIN_API_URL):
//   the admin panel (arshanemi-admin-pannels) — it has the coin wallet: each
//     entry is paid a month at a time (data/billing.js).
//   the free tools dashboard (testing-pannels/arshanemi-tools-dashboard, e.g.
//     freelax.in) — no wallet: entries are free. A user just saves the ones
//     they want on My Entries and sees them — no months, no renewals.
// The hub is asked which one it is: GET /api/hub/info answers
// { billing: 'free' } on the free dashboard. The admin panel has no such
// route — its 404 means coins. So pointing NEXT_PUBLIC_ADMIN_API_URL at
// either hub is all it takes; nothing else changes.
//
// Always free, without asking: NEXT_PUBLIC_IS_PAID ≠ 'true' (billing off), or
// NEXT_PUBLIC_IS_CONNECT ≠ 'true' (this app's own logins — no wallet at all).
//
// The answer is kept 10 minutes. A hub that doesn't answer keeps the last
// answer; with none yet it counts as coins (nothing is given away) and is
// asked again on the next request. Even then nothing breaks on the free
// dashboard: its /api/wallet/deduct lets every charge through at 0 coins.

import { IS_CONNECT, proxyAdminCall } from '@/lib/connect';

const KEEP_MS = 10 * 60_000;
const memo = (globalThis.__prHubMode ??= { at: 0, free: null });

export async function isFreeHub() {
  if (process.env.NEXT_PUBLIC_IS_PAID !== 'true' || !IS_CONNECT) return true;
  if (memo.free !== null && Date.now() - memo.at < KEEP_MS) return memo.free;
  try {
    const { status, data } = await proxyAdminCall('/api/hub/info', { signal: AbortSignal.timeout(4000) });
    // A 5xx is the hub having trouble, not an answer.
    if (status < 500) {
      memo.free = data?.billing === 'free';
      memo.at = Date.now();
      return memo.free;
    }
  } catch {
    // the hub didn't answer — fall back below
  }
  return memo.free ?? false;
}

// For the tests: forget the kept answer.
export function forgetHubMode() {
  memo.free = null;
  memo.at = 0;
}
