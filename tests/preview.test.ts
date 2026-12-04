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
