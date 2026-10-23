const { app, BrowserWindow, Menu, Tray, nativeImage, ipcMain, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

if (process.env.NAIGUA_DATA_DIR) app.setPath('userData', path.resolve(process.env.NAIGUA_DATA_DIR));
const defaults = { size: 360, volume: 0.45, muted: false, alwaysOnTop: true };
let settings = { ...defaults };
let petWindow;
let tray;
let drag;
let cursorTimer;
let saveTimer;
let ignoringMouse = false;
let quitting = false;
let settingsPath;

function clean(raw = {}) {
  const numeric = (v, fallback, low, high) => typeof v === 'number' && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : fallback;
  return {
    size: numeric(raw.size, defaults.size, 220, 440),
    volume: numeric(raw.volume, defaults.volume, 0, 1),
    muted: typeof raw.muted === 'boolean' ? raw.muted : defaults.muted,
    alwaysOnTop: typeof raw.alwaysOnTop === 'boolean' ? raw.alwaysOnTop : defaults.alwaysOnTop,
    ...(raw.position && Number.isFinite(raw.position.x) && Number.isFinite(raw.position.y) ? { position: { x: raw.position.x, y: raw.position.y } } : {}),
  };
}

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
      const temp = `${settingsPath}.tmp`;
      fs.writeFileSync(temp, JSON.stringify(settings, null, 2), 'utf8');
      fs.renameSync(temp, settingsPath);
    } catch (error) { console.warn('无法保存奶蛙设置:', error.message); }
  }, 200);
}

function fitPosition(x, y, width, height) {
  const display = screen.getDisplayMatching({ x: Math.round(x), y: Math.round(y), width, height });
  const area = display.workArea;
  return {
    x: Math.round(Math.min(area.x + Math.max(0, area.width - width), Math.max(area.x, x))),
    y: Math.round(Math.min(area.y + Math.max(0, area.height - height), Math.max(area.y, y))),
  };
}

function defaultPosition(width, height) {
  const area = screen.getPrimaryDisplay().workArea;
  return fitPosition(area.x + area.width - width - 35, area.y + area.height - height - 20, width, height);
}

function applySettings(patch = {}, notify = true) {
  settings = clean({ ...settings, ...patch });
  if (petWindow && !petWindow.isDestroyed()) {
    const previous = petWindow.getBounds();
    const width = settings.size + 40;
    const height = settings.size + 90;
    const position = fitPosition(previous.x + previous.width - width, previous.y + previous.height - height, width, height);
    petWindow.setBounds({ ...position, width, height });
    petWindow.setAlwaysOnTop(settings.alwaysOnTop, 'floating');
    settings.position = position;
    if (notify) petWindow.webContents.send('pet:settings', settings);
  }
  save();
  updateTray();
}

function resetPosition() {
  const bounds = petWindow.getBounds();
  const position = defaultPosition(bounds.width, bounds.height);
  petWindow.setPosition(position.x, position.y);
  settings.position = position;
  save();
  showPet();
}

function showPet() {
  petWindow.showInactive();
  ignoringMouse = false;
  petWindow.setIgnoreMouseEvents(false);
}

function menuTemplate() {
  return [
    { label: `奶蛙 v${app.getVersion()} · 桌面的一点快乐`, enabled: false },
    { type: 'separator' },
    { label: '笑一个！', click: () => { showPet(); petWindow.webContents.send('pet:laugh'); } },
    { label: '摸摸头', click: () => { showPet(); petWindow.webContents.send('pet:action', 'pat'); } },
    { label: '喂一瓶奶', click: () => { showPet(); petWindow.webContents.send('pet:action', 'feed'); } },
    { label: '三连戳 · 笑到坐地', click: () => { showPet(); petWindow.webContents.send('pet:action', 'combo'); } },
    { label: '大小', submenu: [
      { label: '小只 · 260 px', type: 'radio', checked: settings.size <= 280, click: () => applySettings({ size: 260 }) },
      { label: '刚刚好 · 360 px', type: 'radio', checked: settings.size > 280 && settings.size < 420, click: () => applySettings({ size: 360 }) },
      { label: '大只 · 440 px', type: 'radio', checked: settings.size >= 420, click: () => applySettings({ size: 440 }) },
    ] },
    { label: '大笑音效', type: 'checkbox', checked: !settings.muted, click: item => applySettings({ muted: !item.checked }) },
    { label: '音量', submenu: [25, 45, 75, 100].map(volume => ({ label: `${volume}%`, type: 'radio', checked: Math.round(settings.volume * 100) === volume, click: () => applySettings({ volume: volume / 100 }) })) },
    { label: '始终置顶', type: 'checkbox', checked: settings.alwaysOnTop, click: item => applySettings({ alwaysOnTop: item.checked }) },
    { type: 'separator' },
    { label: '找回奶蛙 / 重置位置', click: resetPosition },
    { label: petWindow?.isVisible() ? '让奶蛙休息一下' : '叫醒奶蛙', click: () => { petWindow.isVisible() ? petWindow.hide() : showPet(); updateTray(); } },
    { type: 'separator' },
    { label: '退出奶蛙', click: () => { quitting = true; app.quit(); } },
  ];
}

function updateTray() {
  if (tray && petWindow) tray.setContextMenu(Menu.buildFromTemplate(menuTemplate()));
}

function openMenu() {
  if (!petWindow) return;
  petWindow.setIgnoreMouseEvents(false);
  ignoringMouse = false;
  Menu.buildFromTemplate(menuTemplate()).popup({ window: petWindow });
}

function endDrag() {
  if (!drag || !petWindow) return;
  drag = null;
  const bounds = petWindow.getBounds();
  const position = fitPosition(bounds.x, bounds.y, bounds.width, bounds.height);
  petWindow.setPosition(position.x, position.y);
  settings.position = position;
  save();
}

function trusted(event) { return petWindow && !petWindow.isDestroyed() && event.sender === petWindow.webContents; }

function createPet() {
  settingsPath = path.join(app.getPath('userData'), 'settings.json');
  try { settings = clean(JSON.parse(fs.readFileSync(settingsPath, 'utf8'))); } catch { /* First run or invalid settings. */ }
  const width = settings.size + 40;
  const height = settings.size + 90;
  const position = settings.position ? fitPosition(settings.position.x, settings.position.y, width, height) : defaultPosition(width, height);
  petWindow = new BrowserWindow({
    ...position, width, height, title: '奶蛙 Naigua', frame: false, transparent: true,
    backgroundColor: '#00000000', hasShadow: false, resizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, alwaysOnTop: settings.alwaysOnTop, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  petWindow.setMenu(null);
  petWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  petWindow.webContents.on('will-navigate', event => event.preventDefault());
  petWindow.webContents.session.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  petWindow.once('ready-to-show', () => { showPet(); console.log('NAIGUA_READY'); });
  petWindow.on('close', event => { if (!quitting) { event.preventDefault(); petWindow.hide(); updateTray(); } });
  if (process.env.NAIGUA_DEV_URL) {
    const url = new URL(process.env.NAIGUA_DEV_URL);
    if (!['127.0.0.1', 'localhost'].includes(url.hostname) || url.protocol !== 'http:') throw new Error('开发地址只允许本机 HTTP');
    petWindow.loadURL(url.href);
  } else petWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  const image = nativeImage.createFromPath(path.join(__dirname, '..', 'dist', 'assets', 'naigua-atlas.png'));
  if (!image.isEmpty()) {
    const { width: imageWidth, height: imageHeight } = image.getSize();
    const head = image.crop({ x: Math.round(imageWidth / 3 * 0.3), y: Math.round(imageHeight / 2 * 0.02), width: Math.round(imageWidth / 3 * 0.4), height: Math.round(imageHeight / 2 * 0.4) }).resize({ width: 24, height: 24 });
    tray = new Tray(head);
    tray.setToolTip('奶蛙 · 点一下，笑一个');
    tray.on('click', showPet);
    updateTray();
  }

  cursorTimer = setInterval(() => {
    if (!petWindow || petWindow.isDestroyed() || !petWindow.isVisible()) return;
    const point = screen.getCursorScreenPoint();
    if (drag) {
      petWindow.setPosition(Math.round(drag.bounds.x + point.x - drag.start.x), Math.round(drag.bounds.y + point.y - drag.start.y));
      return;
    }
    const bounds = petWindow.getBounds();
    petWindow.webContents.send('pet:cursor', { x: point.x - bounds.x, y: point.y - bounds.y });
  }, 32);

  ipcMain.handle('pet:get-settings', event => trusted(event) ? settings : defaults);
  ipcMain.on('pet:update-settings', (event, patch) => { if (trusted(event) && patch && typeof patch === 'object') applySettings(patch); });
  ipcMain.on('pet:begin-drag', (event, start) => {
    if (!trusted(event) || !start || !Number.isFinite(start.x) || !Number.isFinite(start.y)) return;
    drag = { bounds: petWindow.getBounds(), start };
    petWindow.setIgnoreMouseEvents(false);
    ignoringMouse = false;
  });
  ipcMain.on('pet:end-drag', event => { if (trusted(event)) endDrag(); });
  ipcMain.on('pet:ignore-mouse', (event, ignore) => {
    if (!trusted(event) || drag || typeof ignore !== 'boolean' || ignore === ignoringMouse) return;
    ignoringMouse = ignore;
    petWindow.setIgnoreMouseEvents(ignore, { forward: true });
  });
  ipcMain.on('pet:open-menu', event => { if (trusted(event)) openMenu(); });
  screen.on('display-removed', resetPosition);
  screen.on('display-metrics-changed', () => {
    if (!drag) { const bounds = petWindow.getBounds(); const next = fitPosition(bounds.x, bounds.y, bounds.width, bounds.height); petWindow.setPosition(next.x, next.y); }
  });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (petWindow) showPet(); });
  app.whenReady().then(createPet);
  app.on('activate', () => { if (petWindow) showPet(); });
  app.on('before-quit', () => {
    quitting = true;
    clearInterval(cursorTimer);
    clearTimeout(saveTimer);
    if (settingsPath) {
      try { fs.mkdirSync(path.dirname(settingsPath), { recursive: true }); fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2)); } catch { /* Best-effort final save. */ }
    }
    tray?.destroy();
  });
  app.on('window-all-closed', () => app.quit());
}
