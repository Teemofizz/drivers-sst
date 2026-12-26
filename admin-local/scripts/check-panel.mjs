// Explicit live acceptance test: creates and removes ONE dedicated test driver; never edits a real driver.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { chromium, _electron, expect } from '@playwright/test';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, getDocsFromServer, collection, query, where, updateDoc, serverTimestamp, terminate } from 'firebase/firestore';
import { dayKey } from '../src/domain.js';

if (process.env.SST_LIVE_ADMIN_TEST !== '1') throw new Error('Set SST_LIVE_ADMIN_TEST=1 to authorise the live test fixture.');
const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const accounts = JSON.parse(fs.readFileSync(path.join(project, '.local/cuentas-piloto.json'), 'utf8'));
const admin = accounts.find(a => a.employeeId === 'admin-sst');
const pilot = accounts.find(a => a.employeeId === 'sst-prueba');
const config = JSON.parse(fs.readFileSync(path.join(project, 'admin-local/src/firebase-config.json'), 'utf8'));
const testId = `sst-ui-${Date.now().toString(36)}`, password = randomBytes(18).toString('base64url'), replacementPassword = randomBytes(18).toString('base64url');
const adminApp = initializeApp(config, 'panel-verification-admin');
const driverApp = initializeApp(config, 'panel-verification-driver');
const adminAuth = getAuth(adminApp), driverAuth = getAuth(driverApp);
const adminDb = getFirestore(adminApp), driverDb = getFirestore(driverApp);
const output = path.join(project, 'docs/screenshots');
fs.mkdirSync(output, { recursive: true });
const desktop = process.env.SST_TEST_DESKTOP === '1';
const electron = desktop ? await _electron.launch({ executablePath: path.join(project, 'desktop/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'), args: [path.join(project, 'desktop')] }) : null;
const browser = desktop ? null : await chromium.launch({ headless: true });
const page = desktop ? await electron.firstWindow() : await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.setDefaultTimeout(30000);
const runtimeErrors = [];
page.on('pageerror', e => runtimeErrors.push(e.message));
let fixtureUid;
async function loginThroughForm(account) {
  await page.getByLabel('Employee ID', { exact: true }).fill(account.employeeId);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}
function row() { return page.locator('tbody tr').filter({ hasText: testId }); }
async function checkDriverData(allowed) {
  if (allowed) assert.equal((await getDocsFromServer(collection(driverDb, 'sites'))).size, 3);
  else await assert.rejects(getDocsFromServer(collection(driverDb, 'sites')), e => e.code === 'permission-denied');
}
try {
  await signInWithEmailAndPassword(adminAuth, `${admin.employeeId}@drivers.sst.invalid`, admin.password);
  const history = await getDocsFromServer(query(collection(adminDb, 'shifts'), where('uid', '==', pilot.uid)));
  const demo = history.docs.filter(d => d.data().demo).sort((a, b) => b.data().startedAt.toMillis() - a.data().startedAt.toMillis())[0];
  assert.ok(demo, 'Pilot demo history is required.');
  if (!desktop) await page.goto('http://127.0.0.1:4173/');
  else assert.ok(page.url().startsWith('sst://admin/'), 'The desktop app must load its bundled interface without localhost.');
  await expect(page.getByRole('heading', { name: 'Administration', exact: true })).toBeVisible();
  await page.screenshot({ path: path.join(output, 'admin-local-login.png'), fullPage: true });
  await loginThroughForm(pilot);
  await expect(page.getByRole('alert')).toContainText('This workspace is for SST administrators only.');
  await expect(page.getByRole('heading', { name: 'Administration', exact: true })).toBeVisible();
  console.log('Chofer rechazado en el panel administrativo.');
  await loginThroughForm(admin);
  await expect(page.getByRole('heading', { name: 'Your drivers', exact: true })).toBeVisible();
  assert.equal(await page.locator('.sidebar-brand img').evaluate(img => img.complete && img.naturalWidth > 0 && img.src.endsWith('/sst-symbol.png')), true);
  await expect(page.getByRole('button', { name: 'Add driver', exact: true })).toBeEnabled();
  await page.screenshot({ path: path.join(output, 'admin-local-drivers.png'), fullPage: true });
  await page.getByRole('button', { name: 'Add driver', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Full name', { exact: true }).fill('SST panel verification');
  await page.getByRole('dialog').getByLabel('Employee ID', { exact: true }).fill(testId);
  await page.getByRole('dialog').getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('dialog').getByRole('button', { name: 'Add driver', exact: true }).click();
  await expect(row()).toContainText('SST panel verification');
  await expect(page.locator('.sidebar-bottom')).toContainText(admin.employeeId);
  const signedIn = await signInWithEmailAndPassword(driverAuth, `${testId}@drivers.sst.invalid`, password);
  fixtureUid = signedIn.user.uid;
  fs.writeFileSync(path.join(project, '.local/ultima-prueba-panel.json'), JSON.stringify({ employeeId: testId, uid: fixtureUid }, null, 2), { mode: 0o600 });
  await checkDriverData(true);
  if (process.env.SST_TEST_CLOUD_PASSWORD === '1') {
    await row().getByRole('button', { name: 'Change password', exact: true }).click();
    await page.getByRole('dialog').getByLabel('New driver password', { exact: true }).fill(replacementPassword);
    await page.getByRole('dialog').getByLabel('Show new password', { exact: true }).check();
    await expect(page.getByRole('dialog').getByLabel('New driver password', { exact: true })).toHaveAttribute('type', 'text');
    await page.getByRole('dialog').getByLabel('Show new password', { exact: true }).uncheck();
    await page.getByRole('dialog').getByLabel('Your administrator password', { exact: true }).fill(admin.password);
    await page.getByRole('dialog').getByRole('button', { name: 'Change password', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Password changed', exact: true })).toBeVisible({ timeout: 60000 });
    await expect(page.getByRole('dialog').getByLabel('New driver password', { exact: true })).toHaveValue(replacementPassword);
    await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click();
    await assert.rejects(signInWithEmailAndPassword(driverAuth, `${testId}@drivers.sst.invalid`, password), e => ['auth/invalid-credential','auth/wrong-password'].includes(e.code));
    await signInWithEmailAndPassword(driverAuth, `${testId}@drivers.sst.invalid`, replacementPassword);
    await checkDriverData(true);
    const audit = await getDocsFromServer(collection(adminDb, 'users', fixtureUid, 'adminActions'));
    assert.ok(audit.size >= 1);
    for (const item of audit.docs) { assert.equal(item.data().action, 'PASSWORD_RESET'); assert.equal('password' in item.data(), false); }
    console.log('Cambio real mediante Cloudflare verificado: contraseña anterior rechazada, nueva aceptada y auditoría sin contraseñas.');
  }
  await row().getByRole('button', { name: 'Edit driver', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Full name', { exact: true }).fill('SST verification updated');
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(row()).toContainText('SST verification updated');
  await row().getByRole('button', { name: 'Edit driver', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Allow SST access', { exact: true }).uncheck();
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(row()).toContainText('Suspended');
  await checkDriverData(false);
  await row().getByRole('button', { name: 'Edit driver', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Allow SST access', { exact: true }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(row()).toContainText('Access enabled');
  await checkDriverData(true);
  await row().getByRole('button', { name: 'Remove driver', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Work history is retained.');
  await page.getByRole('dialog').getByRole('button', { name: 'Remove driver', exact: true }).click();
  await expect(row()).toHaveCount(0);
  await checkDriverData(false);
  const removed = (await getDocFromServer(doc(adminDb, 'users', fixtureUid))).data();
  assert.equal(removed.active, false); assert.ok(removed.deletedAt); assert.equal(removed.deletedBy, adminAuth.currentUser.uid);
  await page.getByLabel('Show removed drivers', { exact: true }).check();
  await expect(row()).toContainText('Removed');
  await expect(row().getByRole('button', { name: 'Edit driver' })).toHaveCount(0);
  console.log('Alta, edición, suspensión, reactivación y eliminación verificadas desde la interfaz. Bloqueo de datos comprobado en Firebase.');
  await page.getByRole('button', { name: 'Hours & shifts', exact: true }).click();
  await expect(page.getByLabel('View date', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'View date', exact: true })).toBeEnabled();
  await page.getByLabel('View date', { exact: true }).fill(dayKey(demo.data().startedAt.toMillis()));
  await page.getByRole('button', { name: 'View date', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Demo hours', exact: true })).toBeVisible();
  await expect(page.getByText('8 h 0 min', { exact: true }).first()).toBeVisible();
  await expect(page.locator('.work-total strong')).toHaveText('0 h 0 min');
  await page.screenshot({ path: path.join(output, 'admin-local-report.png'), fullPage: true });
  await page.getByRole('button', { name: 'Attendance locations', exact: true }).click();
  await expect(page.locator('form[data-site]')).toHaveCount(3);
  for (const id of ['sst-office', 'airport', 'plantation']) await expect(page.locator(`[data-site="${id}"] input[name="radiusMeters"]`)).toHaveValue(id === 'plantation' ? '350' : '150');
  await page.screenshot({ path: path.join(output, 'admin-local-sites.png'), fullPage: true });
  await page.getByLabel('Language / Idioma').selectOption('es');
  await expect(page.getByRole('heading', { name: 'Áreas de asistencia autorizadas', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tus choferes', exact: true })).toBeVisible();
  if (!desktop) {
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('button', { name: 'Cerrar sesión', exact: false })).toBeVisible();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await page.screenshot({ path: path.join(output, 'admin-local-mobile-es.png'), fullPage: true });
  }
  await page.getByRole('button', { name: 'Cerrar sesión', exact: false }).click();
  await expect(page.getByRole('heading', { name: 'Administración', exact: true })).toBeVisible();
  assert.deepEqual(runtimeErrors, []);
  console.log('Informes demo separados, tres sitios, logo, EN/ES persistente, vista estrecha y cierre de sesión correctos.');
  console.log('Prueba completa del panel local aprobada. El chofer creado para verificar quedó eliminado del listado operativo.');
} catch (error) {
  let message = error.stack || error.message;
  for (const secret of [admin.password, pilot.password, password, replacementPassword]) message = message.replaceAll(secret, '[REDACTED]');
  console.error(message); process.exitCode = 1;
} finally {
  if (fixtureUid) {
    try {
      const ref = doc(adminDb, 'users', fixtureUid), profile = (await getDocFromServer(ref)).data();
      if (profile?.employeeId === testId && !profile.deletedAt && !profile.openShift) await updateDoc(ref, { active: false, deletedAt: serverTimestamp(), deletedBy: adminAuth.currentUser.uid, updatedAt: serverTimestamp(), updatedBy: adminAuth.currentUser.uid });
    } catch { console.error('Revisar la cuenta temporal de prueba indicada en .local/ultima-prueba-panel.json.'); }
  }
  if (electron) await electron.close(); else await browser.close();
  await Promise.all([terminate(adminDb), terminate(driverDb)]);
  await Promise.all([deleteApp(adminApp), deleteApp(driverApp)]);
}
