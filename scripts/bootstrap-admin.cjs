// Run from functions with Application Default Credentials. Never bundle service credentials in the APK.
const sdk = require('node:module').createRequire(require('node:path').resolve(__dirname, 'package.json'));
const { initializeApp } = sdk('firebase-admin/app');
const { getAuth } = sdk('firebase-admin/auth');
const { getFirestore } = sdk('firebase-admin/firestore');
async function main() {
  const [uid, employeeId, name] = process.argv.slice(2);
  if (!uid || !/^[a-z0-9-]{3,30}$/.test(employeeId || '') || !name) throw new Error('Uso: node scripts/bootstrap-admin.cjs UID admin-001 "Nombre"');
  initializeApp();
  const auth = getAuth();
  const user = await auth.getUser(uid);
  if (user.email !== `${employeeId}@drivers.sst.invalid`) throw new Error('El email del usuario no coincide con el identificador.');
  const ref = getFirestore().doc(`users/${uid}`);
  if ((await ref.get()).exists) throw new Error('El perfil ya existe. No se modificó.');
  await ref.create({ employeeId, name, active: true, role: 'admin', openShift: null });
  await auth.setCustomUserClaims(uid, { ...user.customClaims, admin: true });
  console.log('Administrador configurado. Cierra sesión y vuelve a entrar.');
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
