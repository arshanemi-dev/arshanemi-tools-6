// No-login mode — for now. Server-only.
//
// On the free hub (lib/research/hubMode.js — freelax: no coins) nobody has to
// log in: every visitor who isn't the master admin works as ONE shared user,
// GUEST_USER_ID (default "freelax_1"). Their My Entries list is saved under
// research/users/freelax_1 — everyone sees and changes the same list.
//
//   GUEST_USER_ID unset      → "freelax_1"
//   GUEST_USER_ID=<id>       → that id
//   GUEST_USER_ID=off        → login required again (each user their own list)
//
// Never on the paid hub (the admin panel): coins need a real account. The
// master admin still logs in for New Search (lib/research/access.js adminOnly).

import { isFreeHub } from './hubMode';

export function guestUserId() {
  const v = String(process.env.GUEST_USER_ID || 'freelax_1').trim();
  return !v || v.toLowerCase() === 'off' ? null : v;
}

// → the shared user's payload when no-login mode is on now, else null.
export async function guestPayload() {
  const userId = guestUserId();
  if (!userId || !(await isFreeHub())) return null;
  return { userId, role: 'user', guest: true };
}
