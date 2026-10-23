const { _electron } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const { promisify } = require('node:util');
const execFile = promisify(require('node:child_process').execFile);

async function main() {
  const root = path.resolve(__dirname, '..');
  const data = path.join(root, '.local', 'desktop-test-data');
  await fs.rm(data, { recursive: true, force: true });
  const errors = [];
  const launch = () => _electron.launch({
    args: [...(process.env.NAIGUA_TEST_NO_SANDBOX === '1' ? ['--no-sandbox'] : []), root],
    env: { ...process.env, NAIGUA_DATA_DIR: data, XDG_CACHE_HOME: path.join(root, '.local', 'xdg-cache') },
    timeout: 20000,
  });
  let application = await launch();
  try {
    const page = await application.firstWindow();
    page.on('pageerror', error => errors.push(error.message));
    await page.waitForFunction(() => document.documentElement.dataset.assets === 'ready');
    assert.equal(await page.locator('html').getAttribute('class'), 'desktop');
    const windowState = await application.evaluate(async ({ BrowserWindow }) => {
      const window = BrowserWindow.getAllWindows()[0];
      const preferences = window.webContents.getLastWebPreferences();
      const capture = await window.capturePage();
      const bitmap = capture.toBitmap();
      let visiblePixels = 0;
      for (let i = 3; i < bitmap.length; i += 4) if (bitmap[i] > 200) visiblePixels++;
      return { cornerAlpha: bitmap[3], visiblePixels, resizable: window.isResizable(), top: window.isAlwaysOnTop(), contextIsolation: preferences.contextIsolation, sandbox: preferences.sandbox, nodeIntegration: preferences.nodeIntegration, bounds: window.getBounds() };
    });
    assert.equal(windowState.cornerAlpha, 0);
    assert.ok(windowState.visiblePixels > 10000, 'The native capture must contain the pet as well as transparency');
    assert.equal(windowState.resizable, false);
    assert.equal(windowState.top, true);
    assert.equal(windowState.contextIsolation, true);
    assert.equal(windowState.sandbox, true);
    assert.equal(windowState.nodeIntegration, false);
    assert.equal(windowState.bounds.width, 400);
    console.log('PASS: production file:// launch, transparent window, correct size and isolated renderer');

    await page.evaluate(() => window.petAPI.setIgnoreMouse(false));
    // Keyboard input tests the same renderer state machine without relying on the OS cursor.
    await page.locator('#pet').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'laugh');
    await page.screenshot({ path: path.join(root, 'test-results', 'naigua-desktop-laugh.png'), omitBackground: true });
    await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'idle');
    await page.screenshot({ path: path.join(root, 'test-results', 'naigua-desktop.png'), omitBackground: true });
    console.log('PASS: full laugh and recovery in the desktop app');

    if (process.env.NAIGUA_TEST_NATIVE_POINTER === '1') {
      const nativePointer = (action, x, y, ...rest) => execFile('python3', [path.join(__dirname, 'native-pointer.py'), action, String(x), String(y), ...rest.map(String)], { env: process.env });
      const bounds = await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
      const rect = await page.locator('#pet').boundingBox();
      const x = bounds.x + rect.x + rect.width / 2;
      const y = bounds.y + rect.y + rect.height * 0.6;
      await nativePointer('drag', x, y, -80, -30);
      const moved = await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
      assert.ok(Math.abs(moved.x - bounds.x + 80) < 5, `Drag x: ${moved.x - bounds.x}`);
      assert.ok(Math.abs(moved.y - bounds.y + 30) < 5, `Drag y: ${moved.y - bounds.y}`);
      assert.equal(await page.locator('#pet').getAttribute('data-state'), 'idle');
      console.log('PASS: real native mouse drags the desktop window without triggering laughter');

      const receiverId = await application.evaluate(async ({ BrowserWindow }) => {
        const pet = BrowserWindow.getAllWindows()[0];
        const behind = new BrowserWindow({ ...pet.getBounds(), frame: false, show: false, webPreferences: { contextIsolation: true, nodeIntegration: false } });
        await behind.loadURL('data:text/html,' + encodeURIComponent('<title>NAIGUA_RECEIVER</title><body style="margin:0;width:100vw;height:100vh"><script>window.clicks=0;document.addEventListener("click",()=>window.clicks++)</script></body>'));
        behind.showInactive();
        pet.moveTop();
        return behind.id;
      });
      await nativePointer('click', moved.x + 5, moved.y + 5);
      const clicks = await application.evaluate(({ BrowserWindow }, id) => BrowserWindow.fromId(id).webContents.executeJavaScript('window.clicks'), receiverId);
      assert.equal(clicks, 1, 'A click in the transparent corner should reach the window underneath');
      await application.evaluate(({ BrowserWindow }, id) => BrowserWindow.fromId(id).destroy(), receiverId);
      console.log('PASS: transparent pixels pass real mouse clicks to a different native window');

      const nextRect = await page.locator('#pet').boundingBox();
      await nativePointer('click', moved.x + nextRect.x + nextRect.width / 2, moved.y + nextRect.y + nextRect.height * 0.6);
      await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'laugh');
      await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'idle');
      console.log('PASS: real native mouse click triggers a complete laugh');
    }

    await page.evaluate(() => window.petAPI.updateSettings({ size: 260, muted: true, volume: 0.25, alwaysOnTop: false }));
    await page.waitForFunction(async () => (await window.petAPI.getSettings()).size === 260);
    const changed = await application.evaluate(({ BrowserWindow }) => { const window = BrowserWindow.getAllWindows()[0]; return { top: window.isAlwaysOnTop(), width: window.getBounds().width }; });
    assert.equal(changed.top, false);
    assert.equal(changed.width, 300);
    assert.deepEqual(errors, []);
    console.log('PASS: desktop IPC changes window size, volume, mute and always-on-top');
    await application.close();
    application = await launch();
    const restored = await application.firstWindow();
    await restored.waitForFunction(() => document.documentElement.dataset.assets === 'ready');
    const preferences = await restored.evaluate(() => window.petAPI.getSettings());
    assert.equal(preferences.size, 260);
    assert.equal(preferences.muted, true);
    assert.equal(preferences.volume, 0.25);
    assert.equal(preferences.alwaysOnTop, false);
    assert.equal(typeof preferences.position.x, 'number');
    console.log('PASS: desktop preferences and position survive restart');
  } finally { await application.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
