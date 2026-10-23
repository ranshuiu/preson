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
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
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

    await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.send('pet:action', 'pat'));
    await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'pat');
    await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'idle');
    console.log('PASS: desktop menu action reaches the head-pat animation');

    await page.locator('#milk-bottle').focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'drink');
    await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'milk-happy');
    await page.screenshot({ path: path.join(root, 'test-results', 'naigua-desktop-milk.png'), omitBackground: true });
    await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'idle');
    assert.equal(await page.locator('#pet').getAttribute('data-milk-count'), '1');
    assert.equal(await page.locator('#pet-slot').getAttribute('data-moustache'), 'true');
    console.log('PASS: desktop milk bottle, drinking, burping and persistent moustache');

    await page.locator('#pet').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'sit-laugh');
    assert.equal(await page.locator('#pet').getAttribute('data-atlas'), 'play');
    await page.screenshot({ path: path.join(root, 'test-results', 'naigua-desktop-sitting.png'), omitBackground: true });
    await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'idle');
    console.log('PASS: desktop three-poke seated laugh and recovery');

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
      await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'idle');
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

      await nativePointer('click', moved.x + nextRect.x + nextRect.width * .48, moved.y + nextRect.y + nextRect.height * .15);
      await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'pat');
      await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'idle');
      console.log('PASS: real native head click produces affection');

      const bottle = await page.locator('#milk-bottle').boundingBox();
      const bottleX = moved.x + bottle.x + bottle.width / 2;
      const bottleY = moved.y + bottle.y + bottle.height / 2;
      const targetX = moved.x + nextRect.x + nextRect.width * .5;
      const targetY = moved.y + nextRect.y + nextRect.height * .45;
      await nativePointer('drag', bottleX, bottleY, Math.round(targetX - bottleX), Math.round(targetY - bottleY));
      await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'drink');
      await page.waitForFunction(() => document.querySelector('#pet').dataset.state === 'idle');
      assert.equal(await page.locator('#pet').getAttribute('data-milk-count'), '2');
      const afterFeeding = await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
      assert.equal(afterFeeding.x, moved.x);
      assert.equal(afterFeeding.y, moved.y);
      console.log('PASS: real native milk drag feeds the pet without moving its window');

      const displayWidth = await application.evaluate(({ screen }) => screen.getPrimaryDisplay().bounds.width);
      await nativePointer('move', 1, 1);
      const leftGaze = await page.locator('#eye-pupil').getAttribute('transform');
      await nativePointer('move', displayWidth - 1, 1);
      const rightGaze = await page.locator('#eye-pupil').getAttribute('transform');
      assert.notEqual(leftGaze, rightGaze);
      console.log('PASS: pupils follow the real OS cursor outside the desktop window');
    }

    const savedMilkCount = await page.locator('#pet').getAttribute('data-milk-count');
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
    assert.equal(await restored.locator('#pet').getAttribute('data-milk-count'), savedMilkCount);
    console.log('PASS: desktop preferences and position survive restart');
  } finally { await application.close(); }
}

main().catch(error => {
  console.error(error);
  if (process.env.GITHUB_ACTIONS) {
    const message = String(error.message).replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
    console.error(`::error title=Desktop smoke test::${message}`);
  }
  process.exitCode = 1;
});
