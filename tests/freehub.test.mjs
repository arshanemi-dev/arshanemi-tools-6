import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// The free hub — the tools dashboard (testing-pannels/arshanemi-tools-dashboard,
// e.g. freelax.in). Its GET /api/hub/info says { billing: 'free' }, so
// entries are just saved: no coin calls, no months, no renewals
// (lib/research/hubMode.js). The same app on the admin panel (no
// /api/hub/info → 404) uses coins — tests/billing.test.mjs.
process.chdir(mkdtempSync(path.join(tmpdir(), 'pr-freehub-')));
process.env.JWT_SECRET = 'test-secret';
process.env.TOOLS_NAME = 'freehub-test';
process.env.NEXT_PUBLIC_IS_PAID = 'true';
process.env.NEXT_PUBLIC_IS_CONNECT = 'true';
process.env.NEXT_PUBLIC_ADMIN_API_URL = 'http://hub.test';
delete process.env.BLOB_READ_WRITE_TOKEN;

const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
// `info` = how /api/hub/info answers: { status, body } or 'down'.
const hub = { info: { status: 200, body: { hub: 'arshanemi-tools-dashboard', billing: 'free' } }, calls: [] };
globalThis.fetch = async (url) => {
  hub.calls.push(url);
  if (url !== 'http://hub.test/api/hub/info') throw new Error(`the free hub needs no other call, got ${url}`);
  if (hub.info === 'down') throw new TypeError('fetch failed');
  return json(hub.info.status, hub.info.body);
};

const { isFreeHub, forgetHubMode } = await import('../lib/research/hubMode.js');
const { entryStatus } = await import('../lib/research/plans.js');
const { coinsPerMonth } = await import('../lib/research/price.js');
const subs = await import('../lib/research/subscriptions.js');
const entries = await import('../lib/research/entries.js');

const req = { headers: new Headers({ Authorization: 'Bearer user-token' }), cookies: { get: () => undefined } };
const user = { userId: 'u1', role: 'user' };
const ALL = ['a', 'b', 'c'];
const infoCalls = () => hub.calls.filter((u) => u.endsWith('/api/hub/info')).length;

test('the free dashboard says so — asked once, then kept', async () => {
  assert.equal(await isFreeHub(), true);
  assert.equal(await isFreeHub(), true);
  assert.equal(infoCalls(), 1);
});

test('adding on the free hub: just saved — no coins, no plan', async () => {
  const out = await subs.addEntries(req, user, ['a', 'b', 'gone'], { requestId: 'click-1', existing: ALL });
  assert.deepEqual(out.added, ['a', 'b']);
  assert.deepEqual(out.charged, { coins: 0, entries: [], remainingCoins: null });
  const doc = await entries.readUserDoc('u1');
  assert.deepEqual(doc.myEntries, ['a', 'b']);
  assert.deepEqual(doc.plans, {});
});

test('status on the free hub: on my list = active, else none — never expired', () => {
  const ranOut = { paidUntil: '2026-01-01T00:00:00.000Z', autoRenew: true };
  assert.equal(entryStatus(ranOut, { free: true, saved: true }), 'active');
  assert.equal(entryStatus(undefined, { free: true, saved: false }), 'none');
  assert.equal(entryStatus(ranOut, { free: false, saved: true }), 'expired'); // the paid hub, as before
});

test('nothing to renew and nothing to pay on the free hub', async () => {
  assert.deepEqual((await subs.renewEntries(req, user)).renewed, []);
  assert.deepEqual((await subs.renewEntries(req, user, ['a'])).renewed, []);
  assert.equal(await coinsPerMonth(req), 0);
  assert.equal(hub.calls.length, infoCalls()); // no wallet / price calls at all
});

test('remove takes it off the list; adding it back is free', async () => {
  assert.deepEqual((await subs.removeEntries('u1', ['a'])).myEntries, ['b']);
  const back = await subs.addEntries(req, user, ['a'], { requestId: 'click-2', existing: ALL });
  assert.equal(back.charged.coins, 0);
  assert.deepEqual((await entries.readUserDoc('u1')).myEntries, ['b', 'a']);
});

test('the admin panel has no /api/hub/info — a 404 means coins', async () => {
  forgetHubMode();
  hub.info = { status: 404, body: { error: 'Not found' } };
  assert.equal(await isFreeHub(), false);
});

test('a hub in trouble is not an answer: the last answer is kept, with none it counts as coins', async () => {
  forgetHubMode();
  hub.info = { status: 200, body: { billing: 'free' } };
  assert.equal(await isFreeHub(), true);
  globalThis.__prHubMode.at = 0; // the kept answer is old now
  hub.info = 'down';
  assert.equal(await isFreeHub(), true); // still the last answer
  forgetHubMode();
  hub.info = { status: 503, body: {} };
  assert.equal(await isFreeHub(), false); // nothing known yet → coins …
  hub.info = { status: 200, body: { billing: 'free' } };
  assert.equal(await isFreeHub(), true); // … and asked again next time
});

test('billing off (NEXT_PUBLIC_IS_PAID ≠ true) is free without asking the hub', async () => {
  forgetHubMode();
  hub.info = 'down';
  process.env.NEXT_PUBLIC_IS_PAID = 'false';
  try {
    const before = hub.calls.length;
    assert.equal(await isFreeHub(), true);
    assert.equal(hub.calls.length, before);
  } finally {
    process.env.NEXT_PUBLIC_IS_PAID = 'true';
  }
});
