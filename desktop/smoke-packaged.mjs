import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { homedir } from 'node:os';
const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(project, 'admin-local/package.json'));
const { _electron, expect } = require('@playwright/test');
const account = JSON.parse(fs.readFileSync(path.join(project, '.local/cuentas-piloto.json'), 'utf8')).find(a => a.employeeId === 'admin-sst');
const installed = path.join(homedir(), 'Applications/SST Administration.app/Contents/MacOS/SST Administration');
const executablePath = process.env.SST_APP_EXECUTABLE || installed;
const app = await _electron.launch({ executablePath });
try {
  const page = await app.firstWindow(); page.setDefaultTimeout(30000);
  const localRequests = [], errors = [];
  page.on('request', request => { const url = new URL(request.url()); if (['localhost','127.0.0.1'].includes(url.hostname)) localRequests.push(url.origin); });
  page.on('pageerror', error => errors.push(error.message));
  await expect(page.getByLabel('Language / Idioma')).toBeVisible({ timeout: 30000 });
  await page.getByLabel('Language / Idioma').selectOption('en');
  await expect(page.getByRole('heading', { name: 'Administration', exact: true })).toBeVisible({ timeout: 30000 });
  assert.ok(page.url().startsWith('sst://admin/'));
  await page.getByLabel('Employee ID', { exact: true }).fill(account.employeeId);
  await page.getByLabel('Password', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your drivers', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add driver', exact: true })).toBeEnabled();
  await page.screenshot({ path: path.join(project, 'docs/screenshots/desktop-packaged-mac.png') });
  await page.getByRole('button', { name: 'Hours & shifts', exact: true }).click();
  await expect(page.getByLabel('View date', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Attendance locations', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Monthly reports', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Monthly reports', exact: true })).toBeVisible();
  assert.deepEqual(localRequests, []); assert.deepEqual(errors, []);
  console.log('Aplicación Mac empaquetada: inicio de sesión, choferes e informes diarios y mensuales verificados.');
  console.log('Interfaz cargada desde sst://admin con el servidor del puerto 4173 detenido. Sin peticiones a localhost.');
} catch (error) {
  console.error(String(error.stack || error).replaceAll(account.password, '[REDACTED]')); process.exitCode = 1;
} finally { await app.close(); }
