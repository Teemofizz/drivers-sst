const { app, BrowserWindow, dialog, ipcMain, protocol, net, session, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');

const origin = 'sst://admin';
if (!app.isPackaged && process.env.SST_TEST_USER_DATA_DIR) app.setPath('userData', path.resolve(process.env.SST_TEST_USER_DATA_DIR));
protocol.registerSchemesAsPrivileged([{ scheme: 'sst', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
app.setAppUserModelId('com.sst.administration');
const single = app.requestSingleInstanceLock();
if (!single) app.quit();
let window;
function trusted(url) { try { const parsed = new URL(url); return parsed.protocol === 'sst:' && parsed.host === 'admin'; } catch { return false; } }
ipcMain.handle('sst:save-monthly-csv', async (event, filename, content) => {
  if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame || !trusted(event.senderFrame?.url)) {
    throw new Error('Invalid report request');
  }
  if (typeof filename !== 'string' || !/^SST-[a-z0-9-]{1,30}-\d{4}-\d{2}\.csv$/i.test(filename)
      || typeof content !== 'string' || Buffer.byteLength(content, 'utf8') > 10_000_000) {
    throw new Error('Invalid report data');
  }
  const result = await dialog.showSaveDialog(window, {
    defaultPath: path.join(app.getPath('downloads'), filename),
    filters: [{ name: 'CSV', extensions: ['csv'] }]
  });
  if (result.canceled || !result.filePath) return false;
  await fs.writeFile(result.filePath, content, 'utf8');
  return true;
});
function openExternal(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' && ((parsed.hostname === 'www.google.com' && parsed.pathname.startsWith('/maps/')) || parsed.hostname === 'maps.app.goo.gl')) shell.openExternal(url);
  } catch { /* ignore unsupported external targets */ }
}
app.on('second-instance', () => { if (window) { if (window.isMinimized()) window.restore(); window.focus(); } });
app.whenReady().then(() => {
  const ui = path.join(__dirname, 'ui');
  const csp = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://*.googleapis.com https://*.workers.dev; base-uri 'none'; form-action 'self'; frame-src 'none'; object-src 'none'";
  protocol.handle('sst', async request => {
    if (!trusted(request.url)) return new Response('Not found', { status: 404 });
    if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405 });
    try {
      const pathname = decodeURIComponent(new URL(request.url).pathname);
      const file = path.resolve(ui, `.${pathname === '/' ? '/index.html' : pathname}`);
      if (!file.startsWith(`${ui}${path.sep}`)) return new Response('Forbidden', { status: 403 });
      if (!(await fs.stat(file)).isFile()) return new Response('Not found', { status: 404 });
      const response = await net.fetch(pathToFileURL(file).toString());
      const headers = new Headers(response.headers);
      headers.set('Content-Security-Policy', csp); headers.set('X-Content-Type-Options', 'nosniff'); headers.set('Cache-Control', 'no-store');
      return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, headers });
    } catch { return new Response('Not found', { status: 404 }); }
  });
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => callback(trusted(webContents.getURL()) && permission === 'clipboard-sanitized-write'));
  session.defaultSession.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => trusted(requestingOrigin) && permission === 'clipboard-sanitized-write');
  function createWindow() {
    window = new BrowserWindow({
      title: 'SST Administration', width: 1400, height: 950, minWidth: 900, minHeight: 650,
      backgroundColor: '#112d3c', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true,
      webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, allowRunningInsecureContent: false, devTools: !app.isPackaged }
    });
    window.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
    window.webContents.on('will-navigate', (event, url) => { if (!trusted(url)) { event.preventDefault(); openExternal(url); } });
    window.webContents.on('will-attach-webview', event => event.preventDefault());
    window.on('closed', () => { window = null; });
    window.loadURL(`${origin}/index.html`);
  }
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
