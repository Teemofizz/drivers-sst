import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../src/index.js';
const now = 1800000000;
const requestId = 'abde1234-1234-4123-8123-123456789abc';
const env = { ALLOWED_ORIGINS: 'sst://admin,http://127.0.0.1:4173', FIREBASE_SERVICE_ACCOUNT: 'test-only-config' };
function request(body = { password: 'New-Driver-Password', requestId }, overrides = {}) {
  const { headers, ...options } = overrides;
  return new Request('https://sst.example/api/v1/drivers/driver-one/password', { method: 'POST', headers: { Origin: 'sst://admin', Authorization: 'Bearer test-token', 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), ...options });
}
function fixture(options = {}) {
  const calls = [];
  const actor = { sub: 'admin-one', admin: true, auth_time: now, ...options.actor };
  const profile = role => ({ fields: { role: { stringValue: role }, active: { booleanValue: true } } });
  const fetcher = async (url, init = {}) => {
    calls.push({ url, init });
    if (url.endsWith('/users/admin-one')) return Response.json(options.adminProfile ?? profile('admin'));
    if (url.endsWith('/users/driver-one')) return Response.json(options.targetProfile ?? profile('driver'));
    if (url.includes('/adminActions/')) return options.prior ? Response.json(options.prior) : new Response(null, { status: 404 });
    if (url.endsWith('/accounts:lookup')) return Response.json({ users: options.authUsers ?? [
      { localId: 'admin-one', customAttributes: '{"admin":true}', validSince: '0' }, { localId: 'driver-one' }
    ] });
    if (url.endsWith('/accounts:update')) return options.updateFails ? new Response(null, { status: 500 }) : Response.json({ localId: 'driver-one' });
    if (url.endsWith('/documents:commit')) return options.auditFails ? new Response(null, { status: 503 }) : Response.json({ writeResults: [{}] });
    throw new Error('Unexpected outbound request');
  };
  return { calls, handler: createHandler({ fetch: fetcher, now: () => now, verifyToken: async () => { if (options.invalidToken) throw new Error('invalid'); return actor; }, getAccessToken: async () => 'service-test-token' }) };
}
test('active administrator can reset a driver password with an audit containing no password', async () => {
  const { handler, calls } = fixture();
  const response = await handler(request(), env);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.updated, true); assert.equal(result.auditConfirmed, true);
  assert.equal(JSON.stringify(result).includes('New-Driver-Password'), false);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'sst://admin');
  const change = JSON.parse(calls.find(c => c.url.endsWith('/accounts:update')).init.body);
  assert.equal(change.localId, 'driver-one'); assert.equal(change.password, 'New-Driver-Password'); assert.equal(change.returnSecureToken, false);
  const audit = JSON.parse(calls.find(c => c.url.endsWith('/documents:commit')).init.body);
  assert.equal(JSON.stringify(audit).includes('New-Driver-Password'), false);
  assert.equal(audit.writes[0].update.fields.actorUid.stringValue, 'admin-one');
  assert.equal(audit.writes[0].updateTransforms[0].setToServerValue, 'REQUEST_TIME');
});
test('no bearer token is rejected before any external call', async () => {
  const { handler, calls } = fixture(); const r = await handler(request(undefined, { headers: { Authorization: '' } }), env);
  assert.equal(r.status, 401); assert.equal(calls.length, 0);
});
test('a driver token and an inactive administrator profile cannot reset passwords', async () => {
  let f = fixture({ actor: { admin: false } }); assert.equal((await f.handler(request(), env)).status, 403); assert.equal(f.calls.length, 0);
  f = fixture({ adminProfile: { fields: { role: { stringValue: 'admin' }, active: { booleanValue: false } } } });
  assert.equal((await f.handler(request(), env)).status, 403); assert.equal(f.calls.some(c => c.url.endsWith('/accounts:update')), false);
});
test('old administrator authentication requires confirmation again', async () => {
  const f = fixture({ actor: { auth_time: now - 301 } }); const r = await f.handler(request(), env);
  assert.equal(r.status, 401); assert.equal((await r.json()).error, 'recent-login-required'); assert.equal(f.calls.length, 0);
});
test('administrator and removed targets are protected', async () => {
  for (const fields of [{ role: { stringValue: 'admin' } }, { role: { stringValue: 'driver' }, deletedAt: { timestampValue: '2026-12-01T00:00:00Z' } }]) {
    const f = fixture({ targetProfile: { fields } }); assert.equal((await f.handler(request(), env)).status, 403);
    assert.equal(f.calls.some(c => c.url.endsWith('/accounts:update')), false);
  }
});
test('current Authentication privileges and token revocation are checked in addition to Firestore', async () => {
  for (const actor of [
    { localId: 'admin-one', customAttributes: '{"admin":true}', disabled: true },
    { localId: 'admin-one', customAttributes: '{}' },
    { localId: 'admin-one', customAttributes: '{"admin":true}', validSince: String(now + 1) }
  ]) {
    const f = fixture({ authUsers: [actor, { localId: 'driver-one' }] }); const r = await f.handler(request(), env);
    assert.ok([401, 403].includes(r.status)); assert.equal(f.calls.some(c => c.url.endsWith('/accounts:update')), false);
  }
  const f = fixture({ authUsers: [{ localId: 'admin-one', customAttributes: '{"admin":true}' }, { localId: 'driver-one', customAttributes: '{"admin":true}' }] });
  assert.equal((await f.handler(request(), env)).status, 403);
});
test('unapproved browser origin is rejected without reflecting permissive CORS', async () => {
  const f = fixture(); const r = await f.handler(request(undefined, { headers: { Origin: 'https://untrusted.example' } }), env);
  assert.equal(r.status, 403); assert.equal(r.headers.get('Access-Control-Allow-Origin'), null); assert.equal(f.calls.length, 0);
});
test('native clients do not need a browser Origin but still need administrator identity', async () => {
  const f = fixture(), r = request(); r.headers.delete('Origin');
  assert.equal((await f.handler(r, env)).status, 200);
});
test('short password extra fields invalid ID and overlarge body are rejected', async () => {
  for (const body of [{ password: 'short', requestId }, { password: 'Good-Password', requestId, role: 'admin' }, { password: 'Good-Password', requestId: 'bad' }]) {
    const f = fixture(); assert.equal((await f.handler(request(body), env)).status, 400); assert.equal(f.calls.length, 0);
  }
  const f = fixture(); assert.equal((await f.handler(request({ password: 'x'.repeat(5000), requestId }), env)).status, 413);
});
test('a confirmed retry returns its receipt without updating the password again', async () => {
  const f = fixture({ prior: { fields: { action: { stringValue: 'PASSWORD_RESET' }, actorUid: { stringValue: 'admin-one' } } } });
  assert.equal((await f.handler(request(), env)).status, 200); assert.equal(f.calls.some(c => c.url.endsWith('/accounts:update')), false);
});
test('audit outage reports that password changed without pretending the old password still works', async () => {
  const f = fixture({ auditFails: true }); const r = await f.handler(request(), env);
  assert.equal(r.status, 202); assert.deepEqual(await r.json(), { updated: true, auditConfirmed: false, requestId });
});
test('identity update failure never reports success or writes a success audit', async () => {
  const f = fixture({ updateFails: true }); const r = await f.handler(request(), env);
  assert.equal(r.status, 502); assert.equal((await r.json()).error, 'password-update-failed'); assert.equal(f.calls.some(c => c.url.endsWith('/documents:commit')), false);
});
