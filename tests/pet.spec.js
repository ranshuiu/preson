import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-assets', 'ready');
});

test('loads the character, plays a complete laugh and prevents overlapping laughs', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await expect(page.getByRole('heading', { level: 1 })).toContainText('奶黄色快乐');
  await page.locator('#pet').click({ position: { x: 180, y: 210 } });
  await expect(page.locator('#pet')).toHaveAttribute('data-state', 'laugh');
  await expect(page.locator('#laugh-button')).toBeDisabled();
  await page.locator('#pet').click({ position: { x: 180, y: 210 } });
  await expect(page.locator('#pet')).toHaveAttribute('data-state', 'idle', { timeout: 6000 });
  await expect(page.locator('#laugh-caption')).toContainText('1 次');
  await expect(page.locator('#laugh-button')).toBeEnabled();
  expect(errors).toEqual([]);
});

test('dragging moves the pet without triggering a laugh, and reset restores position', async ({ page }) => {
  const pet = page.locator('#pet');
  const before = await pet.boundingBox();
  await page.mouse.move(before.x + before.width / 2, before.y + before.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(before.x + before.width / 2 + 90, before.y + before.height * 0.6 + 25, { steps: 12 });
  await page.mouse.up();
  const after = await pet.boundingBox();
  expect(after.x - before.x).toBeGreaterThan(30);
  await expect(pet).toHaveAttribute('data-state', 'idle');
  await expect(page.locator('#laugh-caption')).toContainText('从这一戳开始');
  await page.getByRole('button', { name: '重置奶蛙位置' }).click();
  const reset = await pet.boundingBox();
  expect(Math.abs(reset.x - before.x)).toBeLessThan(2);
});

test('mute, volume, size and pin preferences persist across reload', async ({ page }) => {
  await page.locator('#sound-toggle').click();
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('#volume')).toBeDisabled();
  await page.locator('#pin-toggle').click();
  await page.locator('#size').fill('280');
  await page.reload();
  await expect(page.locator('#size')).toHaveValue('280');
  await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-checked', 'false');
  await expect(page.locator('#pin-toggle')).toHaveAttribute('aria-checked', 'false');
  await page.locator('#sound-toggle').click();
  await page.locator('#volume').fill('20');
  await page.reload();
  await expect(page.locator('#volume')).toHaveValue('20');
  await expect(page.locator('#volume-output')).toHaveText('20%');
});

test('supports keyboard interaction and the desktop instructions dialog', async ({ page }) => {
  await page.locator('#pet').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#pet')).toHaveAttribute('data-state', 'laugh');
  await page.locator('#desktop-help').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('Naigua.exe');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});

test('mobile layout fits the viewport and keeps the pet usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('#laugh-button').click();
  await expect(page.locator('#pet')).toHaveAttribute('data-state', 'laugh');
});

test('captures the complete desktop preview', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.screenshot({ path: 'test-results/naigua-preview.png', fullPage: true });
});
