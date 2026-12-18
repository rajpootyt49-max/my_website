import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dir = mkdtempSync(path.join(tmpdir(), 'noorgrid-test-'));
process.env.DATA_DIR = dir;
process.env.ADMIN_KEY = 'test-key';

const { default: app } = await import('../server/app.js');
const { calculateQuote } = await import('../server/quote.js');

let server, base;
before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

const post = (url, body) =>
  fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('quote: sizes system and saves money for a typical bill', () => {
  const q = calculateQuote({ bill: 35000, tariff: 62, plan: 'smart' });
  assert.equal(q.ok, true);
  assert.equal(q.upfront, 0);
  assert.ok(q.systemKw >= 3 && q.systemKw <= 25);
  assert.ok(q.monthlySaving > 0, `expected saving, got ${q.monthlySaving}`);
  assert.equal(q.newTotal, q.subscription + q.remainingGridBill);
});

test('quote: rejects missing usage', () => {
  const q = calculateQuote({});
  assert.equal(q.ok, false);
});

test('GET /api/health', async () => {
  const r = await fetch(base + '/api/health');
  assert.equal(r.status, 200);
  assert.equal((await r.json()).ok, true);
});

test('POST /api/quote validates input', async () => {
  assert.equal((await post('/api/quote', { bill: 20000 })).status, 200);
  assert.equal((await post('/api/quote', { units: 99999 })).status, 400);
});

test('POST /api/leads validates and stores, admin can read', async () => {
  const bad = await post('/api/leads', { name: 'A', phone: '123', area: 'Mars' });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).errors.length, 3);

  const good = await post('/api/leads', { name: 'Ali Khan', phone: '0300 1234567', area: 'DHA', plan: 'max', monthlyBill: '40000' });
  assert.equal(good.status, 201);

  const denied = await fetch(base + '/api/admin/leads', { headers: { 'x-admin-key': 'wrong' } });
  assert.equal(denied.status, 401);

  const list = await (await fetch(base + '/api/admin/leads', { headers: { 'x-admin-key': 'test-key' } })).json();
  assert.equal(list.count, 1);
  assert.equal(list.leads[0].phone, '03001234567');
  assert.equal(list.leads[0].monthlyBill, 40000);
});

test('honeypot is silently ignored', async () => {
  const r = await post('/api/leads', { name: 'Bot', phone: '03001234567', area: 'DHA', company: 'spam' });
  assert.equal(r.status, 200);
});

test('unknown API route returns JSON 404', async () => {
  const r = await fetch(base + '/api/nope');
  assert.equal(r.status, 404);
});
