// Uses the official Firebase CLI login already authorized on this computer.
// No service-account private keys are generated or stored.
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const sdk = require('node:module').createRequire(path.resolve(__dirname, 'package.json'));
const { initializeApp } = sdk('firebase-admin/app');
const { getAuth } = sdk('firebase-admin/auth');

async function main() {
  const cli = process.env.FIREBASE_TOOLS_MODULE;
  if (!cli) throw new Error('Define FIREBASE_TOOLS_MODULE con la ruta al módulo firebase-tools autorizado.');
  const { configstore } = require(path.join(cli, 'lib/configstore'));
  const { getAccessToken } = require(path.join(cli, 'lib/auth'));
  const scopes = require(path.join(cli, 'lib/scopes'));
  const refreshToken = configstore.get('tokens')?.refresh_token;
  if (!refreshToken) throw new Error('Inicia sesión con Firebase CLI antes de continuar.');
  const projectId = 'drivers-sst';
  let token;
  async function accessToken() {
    if (!token || token.expires_at < Date.now() + 60000) {
      token = await getAccessToken(refreshToken, [scopes.OPENID, scopes.EMAIL, scopes.FIREBASE_PLATFORM, scopes.CLOUD_PLATFORM, scopes.CLOUD_PROJECTS_READONLY]);
    }
    return token.access_token;
  }
  initializeApp({ projectId, credential: { getAccessToken: async () => ({ access_token: await accessToken(), expires_in: 3000 }) } });
  const auth = getAuth();
  const directory = path.resolve(__dirname, '../.local');
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const file = path.join(directory, 'cuentas-piloto.json');
  const accounts = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [
    { uid: 'sst-admin-inicial', employeeId: 'admin-sst', name: 'Administrador SST', role: 'admin', password: randomBytes(18).toString('base64url') },
    { uid: 'driver-sst-prueba', employeeId: 'sst-prueba', name: 'Chofer de prueba', role: 'driver', password: randomBytes(18).toString('base64url') }
  ];
  if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(accounts, null, 2), { mode: 0o600, flag: 'wx' });
  for (const account of accounts) {
    const email = `${account.employeeId}@drivers.sst.invalid`;
    let user;
    try { user = await auth.getUser(account.uid); }
    catch (e) {
      if (e.code !== 'auth/user-not-found') throw e;
      user = await auth.createUser({ uid: account.uid, email, password: account.password, displayName: account.name });
    }
    if (user.email !== email) throw new Error(`El UID ${account.uid} pertenece a otro usuario; no se modificó.`);
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${account.uid}`;
    const headers = { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' };
    const existing = await fetch(url, { headers });
    if (existing.status === 404) {
      const fields = {
        employeeId: { stringValue: account.employeeId }, name: { stringValue: account.name }, role: { stringValue: account.role }, active: { booleanValue: true }, openShift: { nullValue: null }
      };
      const created = await fetch(`${url}?currentDocument.exists=false`, { method: 'PATCH', headers, body: JSON.stringify({ fields }) });
      if (!created.ok) throw new Error(`No se pudo crear el perfil ${account.employeeId}: HTTP ${created.status}`);
    } else if (!existing.ok) throw new Error(`No se pudo comprobar el perfil: HTTP ${existing.status}`);
    else {
      const profile = (await existing.json()).fields;
      if (profile?.employeeId?.stringValue !== account.employeeId || profile?.role?.stringValue !== account.role) throw new Error('El perfil existente no coincide; no se modificó.');
    }
    if (account.role === 'admin' && user.customClaims?.admin !== true) await auth.setCustomUserClaims(account.uid, { ...user.customClaims, admin: true });
    console.log(`Cuenta de piloto preparada: ${account.employeeId} (${account.role}).`);
  }
  console.log('Claves guardadas únicamente en .local/cuentas-piloto.json, con permisos privados.');
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
