// Who may do what in Product Research. Server-only — every route asks here,
// so a page hidden in the browser is never the only guard.
import { NextResponse } from 'next/server';
import { getAuthPayload } from '@/lib/auth';
import { guestPayload } from './guest';
import { entryStatus } from './plans';
import { isAdmin } from './roles';

export { isAdmin };

// → { payload } for the user, else { res } (401) to return as is.
// No-login mode (lib/research/guest.js — the free hub, for now): everyone
// but the master admin is the one shared user (freelax_1), logged in or not.
export async function signedIn(req) {
  const payload = await getAuthPayload(req);
  if (isAdmin(payload)) return { payload };
  const guest = await guestPayload();
  if (guest) return { payload: guest };
  if (!payload?.userId) return { res: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  return { payload };
}

// → { payload } for the master admin, else { res } (401 / 403). Always a
// real login — no-login mode never makes anyone the admin.
export async function adminOnly(req) {
  const payload = await getAuthPayload(req);
  if (!payload?.userId) return { res: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (!isAdmin(payload)) return { res: NextResponse.json({ error: 'Only the master admin can do this' }, { status: 403 }) };
  return { payload };
}

// Can this user see this entry's data? The master admin always. Others: on
// the paid hub while its month is paid; on the free hub while it's on their
// list (lib/research/hubMode.js). `doc` = the user's file ({ myEntries,
// plans } — lib/research/entries.js readUserDoc).
export const canSee = (payload, entry, doc, free = false) => isAdmin(payload)
  || entryStatus(doc?.plans?.[entry.id], { free, saved: (doc?.myEntries || []).includes(entry.id) }) === 'active';
