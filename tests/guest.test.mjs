import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// No-login mode (lib/research/guest.js): on the free hub everyone but the
// master admin is one shared user — "freelax_1" unless GUEST_USER_ID says
// otherwise, "off" = login required. Never on the paid hub.
process.chdir(mkdtempSync(path.join(tmpdir(), 'pr-guest-')));
process.env.JWT_SECRET = 'test-secret';
process.env.TOOLS_NAME = 'guest-test';
process.env.NEXT_PUBLIC_IS_PAID = 'true';
process.env.NEXT_PUBLIC_IS_CONNECT = 'true';
process.env.NEXT_PUBLIC_ADMIN_API_URL = 'http://hub.test';
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.GUEST_USER_ID;

let billing = 'free';
globalThis.fetch = async (url) => {
  assert.equal(url, 'http://hub.test/api/hub/info');
  return billing === 'free'
    ? new Response(JSON.stringify({ billing: 'free' }), { status: 200, headers: { 'content-type': 'application/json' } })
    : new Response('not found', { status: 404 });
};

const { guestUserId, guestPayload } = await import('../lib/research/guest.js');
const { forgetHubMode } = await import('../lib/research/hubMode.js');
const subs = await import('../lib/research/subscriptions.js');
const entries = await import('../lib/research/entries.js');

test('the shared user: freelax_1 by default, GUEST_USER_ID to change it, "off" to need a login', () => {
  assert.equal(guestUserId(), 'freelax_1');
  process.env.GUEST_USER_ID = ' team_a ';
  assert.equal(guestUserId(), 'team_a');
  process.env.GUEST_USER_ID = 'OFF';
  assert.equal(guestUserId(), null);
  delete process.env.GUEST_USER_ID;
});

test('free hub → everyone is freelax_1, a plain user (never the admin)', async () => {
  assert.deepEqual(await guestPayload(), { userId: 'freelax_1', role: 'user', guest: true });
});

test('what the shared user adds is saved under research/users/freelax_1 — no coins', async () => {
  const guest = await guestPayload();
  const out = await subs.addEntries({ headers: new Headers(), cookies: { get: () => undefined } }, guest, ['a', 'b'], { requestId: 'c', existing: ['a', 'b'] });
  assert.equal(out.charged.coins, 0);
  assert.deepEqual((await entries.readUserDoc('freelax_1')).myEntries, ['a', 'b']);
});

test('paid hub (the admin panel) → no shared user: login required', async () => {
  forgetHubMode();
  billing = 'coins';
  assert.equal(await guestPayload(), null);
});

test('"off" → no shared user even on the free hub', async () => {
  forgetHubMode();
  billing = 'free';
  process.env.GUEST_USER_ID = 'off';
  try {
    assert.equal(await guestPayload(), null);
  } finally {
    delete process.env.GUEST_USER_ID;
  }
});
