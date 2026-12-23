import { createRemoteJWKSet, jwtVerify, importPKCS8, SignJWT } from 'jose';

const PROJECT = 'drivers-sst';
const issuer = `https://securetoken.google.com/${PROJECT}`;
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
let serviceToken, serviceTokenUntil = 0;
class ApiError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}
const check = (condition, status, code) => { if (!condition) throw new ApiError(status, code); };
async function verifyFirebaseToken(token) {
  try {
    const { payload } = await jwtVerify(token, keys, { issuer, audience: PROJECT, algorithms: ['RS256'], requiredClaims: ['sub','iat','exp','auth_time'], clockTolerance: 5 });
    return payload;
  } catch { throw new ApiError(401, 'invalid-session'); }
}
async function googleAccessToken(env, fetcher, now) {
  if (serviceToken && serviceTokenUntil > now + 60) return serviceToken;
  check(Boolean(env.FIREBASE_SERVICE_ACCOUNT), 503, 'service-not-configured');
  let account;
  try { account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT); } catch { throw new ApiError(503, 'service-not-configured'); }
  check(account.project_id === PROJECT && account.client_email?.endsWith(`@${PROJECT}.iam.gserviceaccount.com`), 503, 'service-not-configured');
  const key = await importPKCS8(account.private_key, 'RS256');
  const assertion = await new SignJWT({ scope: 'https://www.googleapis.com/auth/identitytoolkit' })
    .setProtectedHeader({ alg: 'RS256' }).setIssuer(account.client_email)
    .setAudience('https://oauth2.googleapis.com/token').setIssuedAt(now).setExpirationTime(now + 3600).sign(key);
  const response = await fetcher('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }), signal: AbortSignal.timeout(10000)
  });
  check(response.ok, 502, 'identity-service-unavailable');
  const result = await response.json();
  check(typeof result.access_token === 'string', 502, 'identity-service-unavailable');
  serviceToken = result.access_token; serviceTokenUntil = now + Math.min(Number(result.expires_in) || 3600, 3600);
  return serviceToken;
}
function claims(user) { try { return JSON.parse(user?.customAttributes || '{}'); } catch { return {}; } }
function plainProfile(document) {
  const fields = document?.fields || {};
  return { role: fields.role?.stringValue, active: fields.active?.booleanValue,
    deleted: Boolean(fields.deletedAt?.timestampValue), employeeId: fields.employeeId?.stringValue };
}
async function limitedBody(request) {
  check(Number(request.headers.get('Content-Length') || 0) <= 4096, 413, 'request-too-large');
  const reader = request.body?.getReader();
  check(reader, 400, 'invalid-request');
  let length = 0, text = '';
  const decoder = new TextDecoder();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 4096) { await reader.cancel(); throw new ApiError(413, 'request-too-large'); }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}
export function createHandler(dependencies = {}) {
  const fetcher = dependencies.fetch || globalThis.fetch;
  const verify = dependencies.verifyToken || verifyFirebaseToken;
  const getServiceToken = dependencies.getAccessToken || googleAccessToken;
  const clock = dependencies.now || (() => Math.floor(Date.now() / 1000));
  return async (request, env) => {
    const origin = request.headers.get('Origin');
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Vary': 'Origin' };
    if (origin && allowed.includes(origin)) Object.assign(headers, { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST,GET,OPTIONS', 'Access-Control-Allow-Headers': 'Authorization,Content-Type', 'Access-Control-Max-Age': '600' });
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });
    try {
      check(!origin || allowed.includes(origin), 403, 'origin-not-allowed');
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
      const url = new URL(request.url);
      if (request.method === 'GET' && url.pathname === '/health') return json({ service: 'SST Administration', version: '1.4.0', ready: Boolean(env.FIREBASE_SERVICE_ACCOUNT) });
      const match = /^\/api\/v1\/drivers\/([^/]+)\/password$/.exec(url.pathname);
      check(match, 404, 'not-found');
      check(request.method === 'POST', 405, 'method-not-allowed');
      check(request.headers.get('Content-Type')?.split(';')[0].trim() === 'application/json', 415, 'json-required');
      const bearer = /^Bearer ([^\s]+)$/.exec(request.headers.get('Authorization') || '');
      check(bearer, 401, 'sign-in-required');
      const actor = await verify(bearer[1]);
      const now = clock();
      check(actor.admin === true && typeof actor.sub === 'string' && actor.sub.length > 0 && actor.sub.length <= 128, 403, 'admin-only');
      check(Number.isFinite(actor.auth_time) && actor.auth_time >= now - 300 && actor.auth_time <= now + 5, 401, 'recent-login-required');
      const uid = decodeURIComponent(match[1]);
      check(uid.length > 0 && uid.length <= 128 && !['.','..'].includes(uid) && !uid.includes('/') && uid !== actor.sub, 403, 'driver-only');
      const text = await limitedBody(request);
      let body;
      try { body = JSON.parse(text); } catch { throw new ApiError(400, 'invalid-request'); }
      check(body && Object.keys(body).every(k => ['password','requestId'].includes(k)), 400, 'invalid-request');
      check(typeof body.password === 'string' && body.password.length >= 8 && body.password.length <= 128, 400, 'invalid-password');
      check(typeof body.requestId === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.requestId), 400, 'invalid-request');
      const base = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
      const actorHeaders = { Authorization: `Bearer ${bearer[1]}` };
      async function readDocument(path) {
        const response = await fetcher(`${base}/${path}`, { headers: actorHeaders, signal: AbortSignal.timeout(10000) });
        if (response.status === 404) return null;
        check(response.ok, response.status === 403 ? 403 : 502, response.status === 403 ? 'admin-only' : 'data-service-unavailable');
        return response.json();
      }
      const profile = plainProfile(await readDocument(`users/${encodeURIComponent(actor.sub)}`));
      check(profile.role === 'admin' && profile.active === true, 403, 'admin-only');
      const target = plainProfile(await readDocument(`users/${encodeURIComponent(uid)}`));
      check(target.role === 'driver' && !target.deleted, 403, 'driver-only');
      const auditPath = `users/${encodeURIComponent(uid)}/adminActions/${body.requestId}`;
      const prior = await readDocument(auditPath);
      if (prior) {
        check(prior.fields?.actorUid?.stringValue === actor.sub && prior.fields?.action?.stringValue === 'PASSWORD_RESET', 409, 'request-conflict');
        return json({ updated: true, auditConfirmed: true, requestId: body.requestId });
      }
      const service = await getServiceToken(env, fetcher, now);
      const serviceHeaders = { Authorization: `Bearer ${service}`, 'Content-Type': 'application/json' };
      const identityBase = `https://identitytoolkit.googleapis.com/v1/projects/${PROJECT}`;
      const lookup = await fetcher(`${identityBase}/accounts:lookup`, { method: 'POST', headers: serviceHeaders, body: JSON.stringify({ localId: [actor.sub, uid] }), signal: AbortSignal.timeout(10000) });
      check(lookup.ok, 502, 'identity-service-unavailable');
      const users = (await lookup.json()).users || [];
      const administrator = users.find(user => user.localId === actor.sub), driver = users.find(user => user.localId === uid);
      check(administrator && administrator.disabled !== true && claims(administrator).admin === true, 403, 'admin-only');
      check(Number(administrator.validSince || 0) <= actor.auth_time, 401, 'recent-login-required');
      check(driver && claims(driver).admin !== true, 403, 'driver-only');
      const saved = await fetcher(`${identityBase}/accounts:update`, {
        method: 'POST', headers: serviceHeaders,
        body: JSON.stringify({ localId: uid, password: body.password, validSince: String(now), returnSecureToken: false }), signal: AbortSignal.timeout(10000)
      });
      check(saved.ok, 502, 'password-update-failed');
      const fields = { action: { stringValue: 'PASSWORD_RESET' }, actorUid: { stringValue: actor.sub }, targetUid: { stringValue: uid } };
      let auditConfirmed = false;
      try {
        const audit = await fetcher(`${base}:commit`, {
          method: 'POST', headers: { ...actorHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify({ writes: [{ update: { name: `projects/${PROJECT}/databases/(default)/documents/${auditPath}`, fields }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] }),
          signal: AbortSignal.timeout(10000)
        });
        auditConfirmed = audit.ok;
        if (!auditConfirmed) {
          const stored = await readDocument(auditPath);
          auditConfirmed = stored?.fields?.actorUid?.stringValue === actor.sub && stored?.fields?.action?.stringValue === 'PASSWORD_RESET';
        }
      } catch { /* password changed: report the partial audit result without retrying the password write */ }
      return json({ updated: true, auditConfirmed, requestId: body.requestId }, auditConfirmed ? 200 : 202);
    } catch (error) {
      return json({ error: error instanceof ApiError ? error.code : 'service-unavailable' }, error instanceof ApiError ? error.status : 502);
    }
  };
}
export default { fetch: createHandler() };
