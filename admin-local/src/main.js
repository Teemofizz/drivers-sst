import './style.css';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, administrator, login, getDrivers, createDriver, updateDriver, resetDriverPassword, getSites, saveSite, getReport, serverNow, getDriverRate, saveDriverRate, getMonthlyDriverReport } from './firebase.js';
import { messages } from './i18n.js';
import { escapeHtml as esc, dayKey, dayBounds, duration, zone, siteIds } from './domain.js';
import { calendarMonth, changeMonth, shiftDay } from './calendar.js';
import { currencies, parseHourlyRate, csvText } from './monthly.js';

const root = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const state = {
  lang: localStorage.getItem('sst-admin-language') === 'es' ? 'es' : 'en', profile: null,
  checking: true, busy: false, page: 'drivers', drivers: [], sites: [], search: '', showRemoved: false,
  day: '', now: Date.now(), report: { rows: [], realMinutes: 0, demoMinutes: 0 }, notice: null,
  monthly: null
};
let generation = 0, unsubscribeProfile;
const t = key => messages[state.lang][key] ?? key;
const siteName = (id, recordedName) => {
  const label = { 'sst-office': 'office', airport: 'airport', plantation: 'plantation' }[id];
  return label ? t(label) : (recordedName ?? '');
};
const logo = (className = '') => `<img class="company-logo ${className}" src="/sst-symbol.png" alt="${esc(t('companyLogo'))}">`;
const formatDate = ms => ms == null ? t('stillOpen') : new Intl.DateTimeFormat(state.lang, { timeZone: zone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));
const language = () => `<label class="language"><span aria-hidden="true">◎</span><select id="language" aria-label="Language / Idioma"><option value="en" ${state.lang === 'en' ? 'selected' : ''}>English</option><option value="es" ${state.lang === 'es' ? 'selected' : ''}>Español</option></select></label>`;
const plus = '<span aria-hidden="true">＋</span>';
function errorMessage(error) {
  const code = error.code ?? error.message;
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-email', 'auth/too-many-requests'].includes(code)) return t('invalidLogin');
  return t({ 'admin-only': 'restricted', 'permission-denied': 'denied', 'unavailable': 'connection', 'auth/network-request-failed': 'connection',
    'resource-exhausted': 'quota', 'auth/email-already-in-use': 'duplicate', 'duplicate-id': 'duplicate',
    'invalid-account': 'invalidAccount', 'open-shift': 'openShiftError', 'driver-unavailable': 'driverUnavailable',
    'invalid-driver': 'invalidDriver', 'invalid-site': 'invalidSite', 'invalid-date': 'invalidDate', 'profile-unconfirmed': 'unconfirmed',
    'invalid-month': 'invalidMonth', 'invalid-rate': 'invalidRate'
    , 'cloud-not-configured': 'cloudNotConfigured', 'recent-login-required': 'recentLogin', 'invalid-session': 'recentLogin',
    'invalid-password': 'invalidNewPassword', 'driver-only': 'driverUnavailable', 'password-update-failed': 'passwordFailed',
    'service-unavailable': 'passwordFailed', 'identity-service-unavailable': 'passwordFailed'
  }[code] ?? 'genericError');
}
function notify(message = null, error = false) {
  state.notice = message ? { message, error } : null;
  for (const target of [document.querySelector('#notice'), dialog.open ? dialog.querySelector('#dialog-notice') : null]) {
    if (!target) continue;
    target.hidden = !message; target.className = `notice ${error ? 'error' : 'success'}`; target.textContent = message ?? '';
  }
}
function controlsBusy(value) {
  state.busy = value;
  for (const el of document.querySelectorAll('button,input,select')) {
    if (value) { el.dataset.wasDisabled = el.disabled ? 'true' : 'false'; el.disabled = true; }
    else if ('wasDisabled' in el.dataset) { el.disabled = el.dataset.wasDisabled === 'true'; delete el.dataset.wasDisabled; }
  }
  root.setAttribute('aria-busy', String(value));
}
async function run(action, success) {
  if (state.busy) return;
  notify(); controlsBusy(true);
  let complete = false;
  try { await action(); complete = true; }
  catch (error) { notify(errorMessage(error), true); }
  finally { controlsBusy(false); }
  if (complete) { render(); if (success) notify(t(success)); }
}
function closeDialog() { dialog.close(); dialog.replaceChildren(); }
function openDialog(contents) {
  dialog.innerHTML = `${contents}<div id="dialog-notice" role="alert" class="notice" hidden></div>`;
  dialog.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', closeDialog));
  dialog.showModal();
}
dialog.addEventListener('cancel', event => { if (state.busy) event.preventDefault(); });
function field(label, name, value = '', attributes = '') {
  return `<label class="field"><span>${esc(label)}</span><input name="${name}" value="${esc(value)}" ${attributes}></label>`;
}
function bindLanguage() {
  document.querySelector('#language')?.addEventListener('change', event => {
    state.lang = event.target.value; localStorage.setItem('sst-admin-language', state.lang); state.notice = null; render();
  });
}
function render() {
  document.documentElement.lang = state.lang;
  document.title = `SST · ${t('administration')}`;
  if (state.checking) {
    root.innerHTML = `<main class="session-check">${logo()}<h1>SST</h1><p>${esc(t('checking'))}</p></main>`;
    return;
  }
  if (!state.profile) {
    root.innerHTML = `<main class="login-layout"><section class="login-brand"><div class="login-logo">${logo()}</div><div><p class="eyebrow">ST MAARTEN SIGHTSEEING TOURS</p><h1>${esc(t('welcome'))}</h1><p class="intro">${esc(t('intro'))}</p></div><p class="brand-footer">${esc(t('footer'))}</p></section><section class="login-panel"><div class="login-top">${language()}</div><div class="login-form-wrap"><span class="tag">${esc(t(window.sstDesktop?.enabled ? 'desktop' : 'local'))}</span><h2>${esc(t('administration'))}</h2><p class="muted">${esc(t('loginHelp'))}</p><div id="notice" role="alert" hidden></div><form id="login-form">${field(t('employeeId'), 'employeeId', '', 'required autocomplete="username" maxlength="30" autocapitalize="none" spellcheck="false"')}${field(t('password'), 'password', '', 'type="password" required autocomplete="current-password"')}<button class="primary wide" type="submit">${esc(t('signIn'))}<span aria-hidden="true">→</span></button></form><p class="fine-print">${esc(t('restricted'))}</p></div></section></main>`;
    bindLanguage();
    document.querySelector('#login-form').addEventListener('submit', event => {
      event.preventDefault(); const data = new FormData(event.target);
      run(() => login(data.get('employeeId'), data.get('password')));
    });
    if (state.notice) notify(state.notice.message, state.notice.error);
    return;
  }
  root.innerHTML = `<div class="workspace"><aside class="sidebar"><div class="sidebar-brand">${logo()}<div><strong>SST</strong><span>${esc(t('administration'))}</span></div></div><p class="sidebar-label">${esc(t(window.sstDesktop?.enabled ? 'desktop' : 'local'))}</p><nav aria-label="${esc(t('administration'))}">${[['drivers','◉'],['reports','◷'],['monthlyReports','▤'],['sites','⌖']].map(([page, icon]) => `<button data-page="${page}" class="nav-item ${state.page === page ? 'selected' : ''}" ${state.page === page ? 'aria-current="page"' : ''}><span aria-hidden="true">${icon}</span>${esc(t(page))}<span class="nav-arrow" aria-hidden="true">›</span></button>`).join('')}</nav><div class="sidebar-bottom"><div class="profile-mark">${esc(state.profile.name.slice(0, 1))}</div><div><small>${esc(t('adminLabel'))}</small><strong>${esc(state.profile.name)}</strong><span>${esc(state.profile.employeeId)}</span></div><button id="sign-out" class="sign-out">${esc(t('signOut'))} ↗</button></div></aside><main class="main"><header class="topbar"><div><span class="eyebrow">${esc(t('company'))}</span><p>${esc(new Intl.DateTimeFormat(state.lang, { timeZone: zone, dateStyle: 'full' }).format(new Date(state.now)))}</p></div><div class="topbar-actions"><span class="connection ${navigator.onLine ? '' : 'offline'}"><i></i>${esc(t(navigator.onLine ? 'online' : 'offline'))}</span>${language()}</div></header><div class="content"><div id="notice" role="alert" hidden></div><div id="page"></div></div><footer class="workspace-footer">SST · ${esc(t('footer'))}</footer></main></div>`;
  bindLanguage();
  document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => run(async () => {
    const page = button.dataset.page;
    if (page === 'drivers') state.drivers = await getDrivers();
    if (page === 'sites') state.sites = await getSites();
    if (page === 'monthlyReports') { state.drivers = await getDrivers(); state.monthly = null; }
    if (page === 'reports') state.report = await getReport(state.day);
    state.page = page;
  })));
  document.querySelector('#sign-out').addEventListener('click', () => run(() => signOut(auth)));
  if (state.page === 'drivers') renderDrivers();
  if (state.page === 'reports') renderReport();
  if (state.page === 'monthlyReports') renderMonthlyReport();
  if (state.page === 'sites') renderSites();
  if (state.notice) notify(state.notice.message, state.notice.error);
}
function renderDrivers() {
  const current = state.drivers.filter(d => !d.deletedAt);
  document.querySelector('#page').innerHTML = `<section class="page-heading"><div><p class="eyebrow">${esc(t('drivers'))}</p><h1>${esc(t('driversTitle'))}</h1><p class="muted">${esc(t('driversHelp'))}</p></div><button id="add-driver" class="primary">${plus}${esc(t('addDriver'))}</button></section><section class="stat-grid"><article class="stat"><span>${esc(t('activeDrivers'))}</span><strong>${current.filter(d => d.active).length}</strong><i class="stat-line mint"></i></article><article class="stat"><span>${esc(t('openShifts'))}</span><strong>${current.filter(d => d.openShift).length}</strong><i class="stat-line cyan"></i></article><article class="stat"><span>${esc(t('suspendedDrivers'))}</span><strong>${current.filter(d => !d.active).length}</strong><i class="stat-line orange"></i></article></section><section class="panel"><div class="table-toolbar"><label class="search"><span aria-hidden="true">⌕</span><input id="driver-search" aria-label="${esc(t('search'))}" placeholder="${esc(t('search'))}" value="${esc(state.search)}"></label><div class="toolbar-actions"><label class="check"><input id="show-removed" type="checkbox" ${state.showRemoved ? 'checked' : ''}>${esc(t('showRemoved'))}</label><button id="refresh-drivers" class="secondary">↻ ${esc(t('refresh'))}</button></div></div><div id="driver-table" class="table-scroll"></div></section>`;
  renderDriverTable();
  document.querySelector('#driver-search').addEventListener('input', event => { state.search = event.target.value; renderDriverTable(); });
  document.querySelector('#show-removed').addEventListener('change', event => { state.showRemoved = event.target.checked; renderDriverTable(); });
  document.querySelector('#refresh-drivers').addEventListener('click', () => run(async () => { state.drivers = await getDrivers(); }));
  document.querySelector('#add-driver').addEventListener('click', addDriverDialog);
}
function renderDriverTable() {
  const rows = state.drivers.filter(d => (state.showRemoved || !d.deletedAt) && `${d.name} ${d.employeeId}`.toLowerCase().includes(state.search.toLowerCase().trim()));
  document.querySelector('#driver-table').innerHTML = rows.length ? `<table><thead><tr><th>${esc(t('drivers'))}</th><th>${esc(t('status'))}</th><th>${esc(t('shift'))}</th><th class="align-right">${esc(t('actions'))}</th></tr></thead><tbody>${rows.map(driver => `<tr><td><div class="driver-cell"><div class="avatar">${esc(driver.name.slice(0, 1))}</div><div><strong>${esc(driver.name)}</strong><small>${esc(driver.employeeId)}</small></div></div></td><td><span class="badge ${driver.deletedAt ? 'removed' : driver.active ? 'active' : 'suspended'}">${esc(t(driver.deletedAt ? 'removed' : driver.active ? 'active' : 'suspended'))}</span></td><td><span class="shift-label ${driver.openShift ? 'working' : ''}">${esc(t(driver.openShift ? 'onDuty' : 'offDuty'))}</span></td><td class="align-right">${!driver.deletedAt ? `<div class="row-actions"><button class="text-button" data-edit="${esc(driver.uid)}">${esc(t('editDriver'))}</button><button class="text-button" data-rate="${esc(driver.uid)}">${esc(t('hourlyRate'))}</button><button class="text-button" data-password="${esc(driver.uid)}">${esc(t('changePassword'))}</button><button class="text-button danger-text" data-remove="${esc(driver.uid)}" ${driver.openShift ? `disabled title="${esc(t('openShiftError'))}"` : ''}>${esc(t('removeDriver'))}</button></div>` : '—'}</td></tr>`).join('')}</tbody></table>` : `<div class="empty-state">${esc(t('noDrivers'))}</div>`;
  document.querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', () => editDriverDialog(state.drivers.find(d => d.uid === button.dataset.edit))));
  document.querySelectorAll('[data-remove]').forEach(button => button.addEventListener('click', () => removeDriverDialog(state.drivers.find(d => d.uid === button.dataset.remove))));
  document.querySelectorAll('[data-rate]').forEach(button => button.addEventListener('click', () => openRateDialog(state.drivers.find(driver => driver.uid === button.dataset.rate))));
  document.querySelectorAll('[data-password]').forEach(button => button.addEventListener('click', () => passwordDialog(state.drivers.find(d => d.uid === button.dataset.password))));
}
function passwordDialog(driver) {
  openDialog(`<header class="dialog-heading"><h2 id="dialog-title">${esc(t('changePassword'))}</h2><strong>${esc(driver.name)}</strong><small>${esc(driver.employeeId)}</small></header><p class="field-help">${esc(t('passwordPrivacy'))}</p><form id="password-form">${field(t('newPassword'), 'newPassword', '', 'type="password" required minlength="8" maxlength="128" autocomplete="new-password"')}<div class="password-tools"><label class="check"><input id="show-new-password" type="checkbox">${esc(t('showNewPassword'))}</label><button id="generate-password" class="text-button" type="button">${esc(t('generatePassword'))}</button></div>${field(t('adminPassword'), 'adminPassword', '', 'type="password" required autocomplete="current-password"')}<div class="dialog-actions"><button type="button" class="secondary" data-close>${esc(t('cancel'))}</button><button class="primary" type="submit">${esc(t('changePassword'))}</button></div></form>`);
  const passwordInput = dialog.querySelector('[name="newPassword"]');
  dialog.querySelector('#show-new-password').addEventListener('change', event => { passwordInput.type = event.target.checked ? 'text' : 'password'; });
  dialog.querySelector('#generate-password').addEventListener('click', () => { passwordInput.value = crypto.randomUUID().replaceAll('-', '').slice(0, 20); });
  let lastPassword, requestId;
  dialog.querySelector('#password-form').addEventListener('submit', async event => {
    event.preventDefault(); const values = new FormData(event.target), selected = values.get('newPassword');
    if (selected !== lastPassword) { requestId = crypto.randomUUID(); lastPassword = selected; }
    let result;
    await run(async () => {
      result = await resetDriverPassword(driver.uid, selected, values.get('adminPassword'), requestId);
      closeDialog();
    });
    if (result?.updated) passwordReceipt(driver, selected, result.auditConfirmed);
  });
}
function passwordReceipt(driver, password, auditConfirmed) {
  openDialog(`<header class="dialog-heading"><h2 id="dialog-title">${esc(t('passwordSaved'))}</h2><strong>${esc(driver.name)}</strong><small>${esc(driver.employeeId)}</small></header>${field(t('newPassword'), 'passwordReceipt', password, 'type="password" readonly autocomplete="off"')}<label class="check"><input id="show-password-receipt" type="checkbox">${esc(t('showNewPassword'))}</label><p class="inline-note">${esc(t('passwordReceiptHelp'))}</p>${!auditConfirmed ? `<p class="notice error">${esc(t('passwordAuditPending'))}</p>` : ''}<div class="dialog-actions"><button class="secondary" id="copy-password">${esc(t('copyPassword'))}</button><button class="primary" data-close>${esc(t('close'))}</button></div>`);
  dialog.querySelector('#show-password-receipt').addEventListener('change', event => { dialog.querySelector('[name="passwordReceipt"]').type = event.target.checked ? 'text' : 'password'; });
  dialog.querySelector('#copy-password').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(password); notify(t('passwordCopied')); } catch { notify(t('passwordCopyFailed'), true); }
  });
}
function addDriverDialog() {
  openDialog(`<header class="dialog-heading"><span class="tag">SST</span><h2 id="dialog-title">${esc(t('addDriver'))}</h2></header><form id="driver-form">${field(t('name'), 'name', '', 'required minlength="2" maxlength="100" autocomplete="name"')}${field(t('employeeId'), 'employeeId', '', 'required pattern="[a-z0-9-]{3,30}" minlength="3" maxlength="30" autocapitalize="none" autocomplete="off"')}<p class="field-help">${esc(t('driverIdHelp'))}</p>${field(t('password'), 'password', '', 'type="password" required minlength="8" maxlength="128" autocomplete="new-password"')}<p class="field-help">${esc(t('passwordHelp'))}</p><div class="dialog-actions"><button type="button" class="secondary" data-close>${esc(t('cancel'))}</button><button type="submit" class="primary">${esc(t('addDriver'))}</button></div></form>`);
  dialog.querySelector('#driver-form').addEventListener('submit', event => {
    event.preventDefault(); const values = new FormData(event.target);
    run(async () => { await createDriver(values.get('employeeId'), values.get('name'), values.get('password')); state.drivers = await getDrivers(); closeDialog(); }, 'driverCreated');
  });
}
function editDriverDialog(driver) {
  openDialog(`<header class="dialog-heading"><h2 id="dialog-title">${esc(t('editDriver'))}</h2><span class="muted">${esc(driver.employeeId)}</span></header><form id="edit-form">${field(t('name'), 'name', driver.name, 'required minlength="2" maxlength="100"')}<label class="switch-row"><span>${esc(t('enabled'))}</span><input name="active" type="checkbox" ${driver.active ? 'checked' : ''} ${driver.openShift ? 'disabled' : ''}></label><p class="field-help">${esc(t('fixedId'))}</p>${driver.openShift ? `<p class="inline-note">${esc(t('openShiftError'))}</p>` : ''}<div class="dialog-actions"><button type="button" class="secondary" data-close>${esc(t('cancel'))}</button><button type="submit" class="primary">${esc(t('save'))}</button></div></form>`);
  dialog.querySelector('#edit-form').addEventListener('submit', event => {
    event.preventDefault(); const values = new FormData(event.target);
    const active = driver.openShift ? driver.active : values.has('active');
    run(async () => { await updateDriver(driver.uid, { name: values.get('name'), active }); state.drivers = await getDrivers(); closeDialog(); }, 'saved');
  });
}
function removeDriverDialog(driver) {
  openDialog(`<header class="dialog-heading"><span class="danger-kicker">${esc(t('removeDriver'))}</span><h2 id="dialog-title">${esc(t('removeTitle'))}</h2></header><div class="remove-target"><strong>${esc(driver.name)}</strong><span>${esc(driver.employeeId)}</span></div><p class="muted">${esc(t('removeBody'))}</p><div class="dialog-actions"><button class="secondary" data-close>${esc(t('cancel'))}</button><button id="confirm-remove" class="danger">${esc(t('removeConfirm'))}</button></div>`);
  dialog.querySelector('#confirm-remove').addEventListener('click', () => run(async () => { await updateDriver(driver.uid, { remove: true }); state.drivers = await getDrivers(); closeDialog(); }, 'driverRemoved'));
}

async function openRateDialog(driver) {
  const session = generation;
  let rate;
  await run(async () => { rate = await getDriverRate(driver.uid); });
  if (rate === undefined || session !== generation) return;
  const amount = rate ? (rate.hourlyRateCents / 100).toFixed(2) : '';
  openDialog(`
    <header class="dialog-heading"><h2 id="dialog-title">${esc(t('hourlyRate'))}</h2><p>${esc(driver.name)}</p></header>
    <form id="pay-form">
      ${field(t('optionalRate'), 'rate', amount, 'inputmode="decimal" maxlength="10"')}
      <label class="field"><span>${esc(t('currency'))}</span><select name="currency" aria-label="${esc(t('currency'))}">
        ${currencies.map(code => `<option ${code === (rate?.currency ?? 'USD') ? 'selected' : ''}>${code}</option>`).join('')}
      </select></label>
      <p class="field-help">${esc(t('rateHelp'))}</p>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-close>${esc(t('cancel'))}</button>
        <button type="submit" class="primary">${esc(t('save'))}</button>
      </div>
    </form>`);
  dialog.querySelector('#pay-form').addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(event.target);
    run(async () => {
      await saveDriverRate(driver.uid, parseHourlyRate(values.get('rate'), values.get('currency')));
      state.monthly = null;
      closeDialog();
    }, 'saved');
  });
}

function renderMonthlyReport() {
  const report = state.monthly;
  const period = report?.month ?? dayKey(state.now).slice(0, 7);
  const [year, month] = period.split('-');
  const monthFormat = new Intl.DateTimeFormat(state.lang, { month: 'long', timeZone: 'UTC' });
  const options = Array.from({ length: 12 }, (_, index) => {
    const value = String(index + 1).padStart(2, '0');
    const label = monthFormat.format(new Date(Date.UTC(2024, index, 1)));
    return `<option value="${value}" ${value === month ? 'selected' : ''}>${esc(label)}</option>`;
  }).join('');
  document.querySelector('#page').innerHTML = `
    <section class="page-heading"><div><h1>${esc(t('monthlyReports'))}</h1><p class="muted">${esc(t('monthlyHelp'))}</p></div></section>
    <form id="monthly-form" class="date-toolbar">
      <label class="date-label"><span>${esc(t('driver'))}</span><select name="uid" aria-label="${esc(t('driver'))}" required>
        <option value="">${esc(t('chooseDriver'))}</option>
        ${state.drivers.map(driver => `<option value="${esc(driver.uid)}" ${driver.uid === report?.uid ? 'selected' : ''}>${esc(driver.name)} · ${esc(driver.employeeId)}${driver.deletedAt ? ` (${esc(t('removed'))})` : ''}</option>`).join('')}
      </select></label>
      <label class="date-label"><span>${esc(t('month'))}</span><select name="month" aria-label="${esc(t('month'))}">${options}</select></label>
      <label class="date-label"><span>${esc(t('year'))}</span><input name="year" type="number" min="2000" max="9998" step="1" value="${year}" required></label>
      <button type="submit" class="primary">${esc(t('viewReport'))}</button>
    </form>
    <div id="monthly-results"></div>`;
  const form = document.querySelector('#monthly-form');
  const results = document.querySelector('#monthly-results');
  if (report) renderMonthlyResults(results, report);
  form.addEventListener('input', () => {
    state.monthly = null;
    results.replaceChildren();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(form);
    const session = generation;
    run(async () => {
      const selected = await getMonthlyDriverReport(values.get('uid'), `${values.get('year')}-${values.get('month')}`);
      if (session === generation) state.monthly = selected;
    });
  });
}

function renderMonthlyResults(container, report) {
  const { rate, payCents, minutes, openShifts, rows } = report;
  const money = cents => new Intl.NumberFormat(state.lang, { style: 'currency', currency: rate.currency, currencyDisplay: 'code' }).format(cents / 100);
  container.innerHTML = `
    <section class="panel monthly-summary">
      <div class="section-header"><div><h2>${esc(report.name)}</h2><p class="muted">${esc(report.employeeId)} · ${report.month}</p></div>
        <button id="monthly-download" type="button" class="primary">${esc(t('downloadCsv'))}</button>
      </div>
      <dl class="monthly-totals">
        <div><dt>${esc(t('workTime'))}</dt><dd>${duration(minutes)}</dd></div>
        <div><dt>${esc(t('hourlyRate'))}</dt><dd>${esc(rate ? money(rate.hourlyRateCents) : t('noRate'))}</dd></div>
        <div><dt>${esc(t('estimatedPay'))}</dt><dd>${esc(rate ? money(payCents) : '—')}</dd></div>
      </dl>
      <p class="muted">${esc(t('monthlyPayNote'))}</p>
      ${openShifts ? `<p class="inline-note">${esc(t('excludedOpen'))} ${openShifts}</p>` : ''}
    </section>
    <section class="panel"><div class="section-header"><h2>${esc(t('records'))}</h2></div>
      ${rows.length ? `<div class="table-scroll"><table><thead><tr>
        ${['workDate', 'periodStart', 'periodEnd', 'workTime'].map(key => `<th scope="col">${esc(t(key))}</th>`).join('')}
      </tr></thead><tbody>${rows.map(row => `<tr><td>${row.day}</td><td>${esc(formatDate(row.checkIn))}</td><td>${esc(formatDate(row.checkOut))}</td><td>${duration(row.minutes)}</td></tr>`).join('')}</tbody></table></div>`
        : `<div class="empty-state">${esc(t('noMonthlyShifts'))}</div>`}
    </section>`;
  container.querySelector('#monthly-download').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try { if (await downloadMonthlyReport(report)) notify(t('reportSaved')); }
    catch { notify(t('reportSaveFailed'), true); }
    finally { button.disabled = false; }
  });
}

async function downloadMonthlyReport(report) {
  const { rate, payCents, minutes, openShifts, rows } = report;
  const summary = [
    [t('driver'), report.name], [t('employeeId'), report.employeeId], [t('month'), report.month],
    [t('totalMinutes'), minutes], [t('totalHours'), (minutes / 60).toFixed(2)],
    [t('currency'), rate?.currency], [t('hourlyRate'), rate ? (rate.hourlyRateCents / 100).toFixed(2) : ''],
    [t('estimatedPay'), payCents === null ? '' : (payCents / 100).toFixed(2)],
    [t('excludedOpen'), openShifts], [t('notes'), t('monthlyPayNote')]
  ].map(row => [...row, '', '']);
  const content = csvText([
    ...summary, ['', '', '', ''],
    [t('workDate'), t('periodStart'), t('periodEnd'), t('totalMinutes')],
    ...rows.map(row => [row.day, formatDate(row.checkIn), formatDate(row.checkOut), row.minutes])
  ]);
  const filename = `SST-${report.employeeId.replace(/[^a-z0-9-]/gi, '-')}-${report.month}.csv`;
  if (window.sstDesktop?.saveMonthlyCsv) return window.sstDesktop.saveMonthlyCsv(filename, content);
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return false;
}

function renderReport() {
  const { rows, realMinutes, demoMinutes } = state.report;
  const groups = new Map();
  rows.filter(r => !r.demo).forEach(row => { const group = groups.get(row.uid) ?? { name: row.name, employeeId: row.employeeId, minutes: 0 }; group.minutes += row.minutes; groups.set(row.uid, group); });
  document.querySelector('#page').innerHTML = `<section class="page-heading"><div><p class="eyebrow">${esc(t('reports'))}</p><h1>${esc(t('reportTitle'))}</h1><p class="muted">${esc(t('reportHelp'))}</p></div></section><form id="date-form" class="date-toolbar"><label class="date-label"><span>${esc(t('viewDate'))}</span><input name="day" type="text" inputmode="numeric" placeholder="YYYY-MM-DD" pattern="[0-9]{4}-[0-9]{2}-[0-9]{2}" value="${esc(state.day)}" required></label><button id="open-calendar" class="secondary" type="button" aria-haspopup="dialog">${esc(t('chooseDate'))}</button><button id="previous-day" class="secondary" type="button" aria-label="${esc(t('previousDay'))}">‹</button><button id="next-day" class="secondary" type="button" aria-label="${esc(t('nextDay'))}">›</button><button class="primary" type="submit">${esc(t('viewDate'))}</button><button id="today" class="secondary" type="button">${esc(t('today'))}</button><button id="yesterday" class="secondary" type="button">${esc(t('yesterday'))}</button><button id="refresh-report" class="text-button" type="button">↻ ${esc(t('refresh'))}</button></form><section class="report-stats"><article class="work-total"><span>${esc(t('teamTotal'))}</span><strong>${duration(realMinutes)}</strong><p>${esc(t('reportNote'))}</p></article>${rows.some(r => r.demo) ? `<article class="demo-total"><span class="tag orange-tag">${esc(t('demo'))}</span><h3>${esc(t('demoTotal'))}</h3><strong>${duration(demoMinutes)}</strong><p>${esc(t('demoNote'))}</p></article>` : ''}</section>${groups.size ? `<section class="panel report-groups"><h2>${esc(t('perDriver'))}</h2>${[...groups.values()].map(g => `<div class="group-row"><div><strong>${esc(g.name)}</strong><small>${esc(g.employeeId)}</small></div><strong>${duration(g.minutes)}</strong></div>`).join('')}</section>` : ''}<section class="panel"><div class="section-header"><h2>${esc(t('records'))}</h2><span class="muted">${rows.length}</span></div><div class="table-scroll">${rows.length ? `<table><thead><tr><th>${esc(t('drivers'))}</th><th>${esc(t('checkIn'))}</th><th>${esc(t('checkOut'))}</th><th>${esc(t('workTime'))}</th></tr></thead><tbody>${rows.map(row => `<tr><td><strong>${esc(row.name)}</strong><small>${esc(row.employeeId)}</small>${row.demo ? `<span class="badge demo">${esc(t('demo'))}</span>` : ''}</td><td>${esc(formatDate(row.startedAt))}<small>${esc(siteName(row.entrySiteId, row.entrySite))}</small></td><td>${esc(formatDate(row.endedAt))}${row.exitSiteId ? `<small>${esc(siteName(row.exitSiteId, row.exitSite))}</small>` : ''}</td><td class="hours-cell">${duration(row.minutes)}</td></tr>`).join('')}</tbody></table>` : `<div class="empty-state">${esc(t('noShifts'))}</div>`}</div></section>`;
  const showDay = day => run(async () => { const report = await getReport(day); state.day = day; state.report = report; });
  document.querySelector('#open-calendar').addEventListener('click', () => openReportCalendar(showDay));
  for (const [id, offset] of [['previous-day', -1], ['next-day', 1]]) document.querySelector(`#${id}`).addEventListener('click', () => {
    try { showDay(shiftDay(document.querySelector('#date-form [name="day"]').value, offset)); } catch { notify(t('invalidDate'), true); }
  });
  document.querySelector('#date-form').addEventListener('submit', event => { event.preventDefault(); showDay(new FormData(event.target).get('day')); });
  document.querySelector('#today').addEventListener('click', () => run(async () => { state.now = await serverNow(); const day = dayKey(state.now); state.report = await getReport(day); state.day = day; }));
  document.querySelector('#yesterday').addEventListener('click', () => run(async () => { state.now = await serverNow(); const day = dayKey(dayBounds(dayKey(state.now))[0] - 86400000); state.report = await getReport(day); state.day = day; }));
  document.querySelector('#refresh-report').addEventListener('click', () => showDay(state.day));
}
function openReportCalendar(onSelect) {
  let selected = document.querySelector('#date-form [name="day"]').value;
  try { dayBounds(selected); } catch { selected = state.day; }
  let [year, month] = selected.split('-').map(Number);
  openDialog(`<header class="dialog-heading"><h2 id="dialog-title">${esc(t('chooseDate'))}</h2><p class="muted calendar-help">${esc(t('calendarHelp'))}</p></header><div id="report-calendar"></div><div class="dialog-actions"><button class="secondary" data-close>${esc(t('cancel'))}</button></div>`);
  function draw(focusId) {
    const cells = calendarMonth(year, month), previous = changeMonth(year, month, -1), next = changeMonth(year, month, 1);
    const monthNames = Array.from({ length: 12 }, (_, index) => new Intl.DateTimeFormat(state.lang, { timeZone: 'UTC', month: 'long' }).format(new Date(Date.UTC(2024, index, 1))));
    const weekDays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(state.lang, { timeZone: 'UTC', weekday: 'short' }).format(new Date(Date.UTC(2024, 0, index + 1))));
    const fullDate = new Intl.DateTimeFormat(state.lang, { timeZone: 'UTC', dateStyle: 'full' });
    const title = new Intl.DateTimeFormat(state.lang, { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(cells.find(c => c.inMonth).timestamp));
    const container = dialog.querySelector('#report-calendar');
    container.innerHTML = `<div class="calendar-navigation"><button id="calendar-previous-month" class="secondary" type="button" aria-label="${esc(t('previousMonth'))}" ${previous ? '' : 'disabled'}>‹</button><h3 id="calendar-heading">${esc(title)}</h3><button id="calendar-next-month" class="secondary" type="button" aria-label="${esc(t('nextMonth'))}" ${next ? '' : 'disabled'}>›</button></div><div class="calendar-jump"><label>${esc(t('month'))}<select id="calendar-month" aria-label="${esc(t('month'))}">${monthNames.map((label,index) => `<option value="${index+1}" ${index+1===month?'selected':''}>${esc(label)}</option>`).join('')}</select></label><label>${esc(t('year'))}<input id="calendar-year" aria-label="${esc(t('year'))}" type="number" min="1" max="9999" step="1" value="${year}"></label></div><table class="calendar-grid" role="grid" aria-labelledby="calendar-heading"><thead><tr>${weekDays.map(day => `<th scope="col">${esc(day)}</th>`).join('')}</tr></thead><tbody>${Array.from({length:6},(_,week) => `<tr>${cells.slice(week*7,week*7+7).map(cell => `<td><button type="button" class="calendar-day ${cell.inMonth?'':'adjacent'} ${cell.day===selected?'is-selected':''}" data-calendar-date="${cell.day}" aria-label="${esc(fullDate.format(new Date(cell.timestamp)))}" ${cell.day===dayKey(state.now)?'aria-current="date"':''} ${cell.selectable?'':'disabled'}>${cell.number}</button></td>`).join('')}</tr>`).join('')}</tbody></table>`;
    container.querySelector('#calendar-previous-month').addEventListener('click', () => { if (previous) { year=previous.year; month=previous.month; draw('calendar-previous-month'); } });
    container.querySelector('#calendar-next-month').addEventListener('click', () => { if (next) { year=next.year; month=next.month; draw('calendar-next-month'); } });
    container.querySelector('#calendar-month').addEventListener('change', event => { month=Number(event.target.value); draw('calendar-month'); });
    container.querySelector('#calendar-year').addEventListener('change', event => {
      const value = Number(event.target.value);
      if (Number.isInteger(value) && value>=1 && value<=9999) { year=value; draw('calendar-year'); }
      else notify(t('invalidDate'),true);
    });
    container.querySelectorAll('[data-calendar-date]').forEach(button => button.addEventListener('click', () => { closeDialog(); onSelect(button.dataset.calendarDate); }));
    if (focusId) container.querySelector(`#${focusId}`)?.focus();
  }
  draw();
}
function renderSites() {
  document.querySelector('#page').innerHTML = `<section class="page-heading"><div><p class="eyebrow">${esc(t('sites'))}</p><h1>${esc(t('sitesTitle'))}</h1><p class="muted">${esc(t('sitesHelp'))}</p></div><button id="refresh-sites" class="secondary">↻ ${esc(t('refresh'))}</button></section><div class="site-grid">${siteIds.map((id, index) => {
    const site = state.sites.find(s => s.id === id); if (!site) return '';
    return `<article class="panel site-card"><div class="site-top"><span class="site-number">0${index + 1}</span><span class="badge ${site.enabled ? 'active' : 'suspended'}">${esc(t(site.enabled ? 'active' : 'suspended'))}</span></div><h2>${esc(siteName(id, site.name))}</h2><a class="map-link" href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(`${site.latitude},${site.longitude}`)}" target="_blank" rel="noopener noreferrer">${esc(t('openMap'))} ↗</a><form data-site="${id}">${field(t('latitude'), 'latitude', site.latitude, 'type="number" required step="any" min="-90" max="90"')}${field(t('longitude'), 'longitude', site.longitude, 'type="number" required step="any" min="-180" max="180"')}${field(t('radius'), 'radiusMeters', site.radiusMeters, 'type="number" required min="50" max="500" step="any"')}<label class="switch-row"><span>${esc(t('siteEnabled'))}</span><input name="enabled" type="checkbox" ${site.enabled ? 'checked' : ''}></label><button class="primary wide" type="submit">${esc(t('save'))}</button></form></article>`;
  }).join('')}</div>`;
  document.querySelector('#refresh-sites').addEventListener('click', () => run(async () => { state.sites = await getSites(); }));
  document.querySelectorAll('[data-site]').forEach(form => form.addEventListener('submit', event => {
    event.preventDefault(); const values = new FormData(event.target);
    run(async () => { await saveSite(form.dataset.site, { latitude: Number(values.get('latitude')), longitude: Number(values.get('longitude')), radiusMeters: Number(values.get('radiusMeters')), enabled: values.has('enabled') }); state.sites = await getSites(); }, 'saved');
  }));
}
onAuthStateChanged(auth, async user => {
  const current = ++generation;
  unsubscribeProfile?.(); unsubscribeProfile = null;
  if (dialog.open) closeDialog();
  state.monthly = null; state.profile = null; state.drivers = []; state.sites = []; state.report = { rows: [], realMinutes: 0, demoMinutes: 0 }; state.checking = Boolean(user);
  render();
  if (!user) return;
  try {
    const profile = await administrator(user);
    const [drivers, sites, now] = await Promise.all([getDrivers(), getSites(), serverNow()]);
    if (current !== generation) return;
    Object.assign(state, { profile, drivers, sites, now, day: dayKey(now), page: 'drivers', checking: false, search: '', showRemoved: false });
    render();
    unsubscribeProfile = onSnapshot(doc(db, 'users', user.uid), snapshot => {
      const p = snapshot.data();
      if (p?.active !== true || p?.role !== 'admin') { signOut(auth); }
    }, error => notify(errorMessage(error), true));
  } catch (error) {
    if (current !== generation) return;
    const message = errorMessage(error);
    await signOut(auth); state.checking = false; render(); notify(message, true);
  }
});
window.addEventListener('offline', () => notify(t('offline'), true));
window.addEventListener('online', () => { if (!state.busy && !dialog.open) render(); });
render();
