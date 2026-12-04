import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SECURITY_VIEWS } from '../src/lib/security-views';

const origin = process.env.HFME_TEST_URL || 'http://localhost:3000';
const email = process.env.HFME_TEST_EMAIL;
const password = process.env.HFME_TEST_PASSWORD;

function request(path: string, options?: RequestInit) {
  return fetch(new URL(path, origin), { redirect: 'manual', signal: AbortSignal.timeout(15000), ...options });
}

function login(accountPassword: string) {
  return request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: accountPassword }),
  });
}

function sessionCookie(response: Response) {
  const cookie = response.headers.get('set-cookie')?.split(';', 1)[0];
  assert(cookie?.startsWith('hfme_session='));
  return cookie!;
}

test('guest navigation redirects to the matching sign-in and protects IoT APIs', async () => {
  for (const { href } of SECURITY_VIEWS) {
    const response = await request(href);
    assert.equal(response.status, 307, href);
    const destination = new URL(response.headers.get('location')!, origin);
    assert.equal(destination.pathname, '/iot-login');
    assert.equal(destination.searchParams.get('next'), href);
  }
  assert.equal((await request('/api/iot/snapshot')).status, 401);
  assert.equal((await request('/api/iot/reset', { method: 'POST' })).status, 401);
});

test('real sign-in opens all security routes and sign-out preserves another session’s IoT record', async () => {
  assert(email && password, 'Set HFME_TEST_EMAIL and HFME_TEST_PASSWORD for an isolated test deployment.');
  assert.equal((await login(password + '-incorrect')).status, 401);
  const first = await login(password);
  assert.equal(first.status, 200);
  const firstHeaders = { Cookie: sessionCookie(first) };

  for (const { title, href } of SECURITY_VIEWS) {
    const response = await request(href, { headers: firstHeaders });
    assert.equal(response.status, 200, href);
    const html = await response.text();
    assert(html.includes(`>${title}</h1>`), href);
    assert(Array.from(html.matchAll(/<a\b[^>]*>/g), ([tag]) => tag).some((tag) =>
      tag.includes(`href="${href}"`) && tag.includes('aria-current="page"')), href);
    assert.match(html, /<header[^>]+bg-white/);
  }

  const before = await request('/api/iot/snapshot', { headers: firstHeaders });
  assert.equal(before.status, 200);
  const device = (await before.json()).devices[0];
  assert(device?.device_id);
  const inserted = await request('/api/iot/events', {
    method: 'POST',
    headers: { ...firstHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ device_id: device.device_id, event_type: 'normal telemetry', source: 'regression-test' }),
  });
  assert.equal(inserted.status, 200);
  const event = await inserted.json();
  assert(event.event_id);
  const expected = event.technical_threat_score * 0.70 + event.human_friction_score * 0.30;
  assert(Math.abs(event.combined_risk_score - expected) <= 0.005 + 1e-12);

  const second = await login(password);
  assert.equal(second.status, 200);
  const secondHeaders = { Cookie: sessionCookie(second) };
  const logout = await request('/api/auth/logout', { method: 'POST', headers: firstHeaders });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie') ?? '', /Max-Age=0/i);
  assert.equal((await request('/api/auth/session', { headers: { Cookie: sessionCookie(logout) } })).status, 401);
  assert.equal((await request('/api/auth/session', { headers: secondHeaders })).status, 200);

  const after = await request('/api/iot/snapshot', { headers: secondHeaders });
  assert.equal(after.status, 200);
  assert((await after.json()).events.some((record: { event_id: string }) => record.event_id === event.event_id));
});

test('demo can open all seven security pages but cannot access private data or actions', async () => {
  const demoEmail = process.env.HFME_TEST_DEMO_EMAIL;
  const demoPassword = process.env.HFME_TEST_DEMO_PASSWORD;
  assert(demoEmail && demoPassword, 'Set HFME_TEST_DEMO_EMAIL and HFME_TEST_DEMO_PASSWORD.');
  assert(email && password, 'Set private test credentials.');

  const demo = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: demoEmail, password: demoPassword }),
  });
  assert.equal(demo.status, 200);
  assert.equal((await demo.json()).user.role, 'demo');
  const headers = { Cookie: sessionCookie(demo) };
  assert.equal((await login(demoPassword)).status, 401);
  const admin = await login(password);
  assert.equal(admin.status, 200);
  assert.equal((await admin.json()).user.role, 'admin');
  const adminHeaders = { Cookie: sessionCookie(admin) };
  const adminOverview = await request('/iot-security', { headers: adminHeaders });
  assert.equal(adminOverview.status, 200);
  assert((await adminOverview.text()).includes('>Reset events</button>'));
  assert.equal((await request('/admin', { headers: adminHeaders })).status, 200);
  assert.equal((await request('/api/ai/config', { headers: adminHeaders })).status, 200);

  for (const { title, href } of SECURITY_VIEWS) {
    const page = await request(href, { headers });
    assert.equal(page.status, 200, href);
    const html = await page.text();
    assert(html.includes(`>${title}</h1>`), href);
    assert(!html.includes('>Reset events</button>'), href);
  }

  for (const path of ['/admin', '/workflows', '/workflows/private-record', '/']) {
    const response = await request(path, { headers });
    assert.equal(response.status, 307, path);
    assert.equal(new URL(response.headers.get('location')!, origin).pathname, '/iot-security');
  }

  const blocked = [
    ['/api/ai/config', 'GET'], ['/api/ai/config', 'PUT'], ['/api/ai/retrain', 'POST'],
    ['/api/ai/live', 'GET'], ['/api/ai/stream', 'GET'], ['/api/ai/status', 'GET'],
    ['/api/ai/insights', 'POST'], ['/api/workflows', 'GET'], ['/api/workflows', 'POST'],
    ['/api/workflows/private-record/metrics', 'GET'], ['/api/iot/events', 'POST'], ['/api/iot/reset', 'POST'],
  ];
  for (const [path, method] of blocked) {
    assert.equal((await request(path, { headers, method })).status, 403, `${method} ${path}`);
  }

  const generated = await request('/api/iot/simulate', { headers, method: 'POST' });
  assert.equal(generated.status, 200);
  const event = await generated.json();
  assert.equal(event.source, 'demo');
  const demoSnapshot = await (await request('/api/iot/snapshot', { headers })).json();
  const adminSnapshot = await (await request('/api/iot/snapshot', { headers: adminHeaders })).json();
  assert.equal(demoSnapshot.prototype_mode, 'demo_only');
  assert(demoSnapshot.events.some((row: { event_id: string }) => row.event_id === event.event_id));
  assert(!adminSnapshot.events.some((row: { event_id: string }) => row.event_id === event.event_id));
  assert(adminSnapshot.events.length > 0);
  assert(!demoSnapshot.events.some((row: { event_id: string }) => row.event_id === adminSnapshot.events[0].event_id));
});

test('portable inference separates roles, evidence and missing workflow scores', async () => {
  assert(email && password);
  const flow = { duration: 1, src_bytes: 12, dst_bytes: 0, missed_bytes: 0, src_pkts: 1, src_ip_bytes: 52, dst_pkts: 0, dst_ip_bytes: 0, proto: 'tcp', service: '-', conn_state: 'S0' };
  const path = '/api/iot/ml/predict';
  const post = (body: unknown, cookie?: string) => request(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
  assert.equal((await post({ flow })).status, 401);
  const demo = await request('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: process.env.HFME_TEST_DEMO_EMAIL, password: process.env.HFME_TEST_DEMO_PASSWORD }) });
  assert.equal((await post({ flow }, sessionCookie(demo))).status, 403);
  const cookie = sessionCookie(await login(password));
  assert.equal((await post({ flow: {} }, cookie)).status, 422);
  const response = await post({ flow }, cookie);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.model, 'ton_logistic_v1');
  assert.equal(result.ml_prediction, result.technical_ml_score >= 50 ? 'attack' : 'benign');
  assert.equal(result.hfs_source, 'not_available');
  assert.equal(result.hfs, null);
  assert.equal(result.combined_experimental_risk, null);
  assert.equal(Object.keys(result.logit_contributions).length, 11);
  const paired = await post({ flow, workflow: { avgTime: 75, retries: 2, idleTime: 12, backNav: 1, dropOffRate: 0.1 }, expected_time: 60, workflow_source: 'simulated' }, cookie);
  assert.equal(paired.status, 200);
  const scored = await paired.json();
  assert.equal(scored.hfs, 19.25);
  assert.equal(scored.hfs_source, 'simulated');
  assert(Math.abs(scored.combined_experimental_risk - (0.7 * result.technical_ml_score + 0.3 * scored.hfs)) <= 0.005001);
});
