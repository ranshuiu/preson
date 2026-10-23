import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-assets', 'ready');
});

test('pupils actually follow the cursor in opposite directions', async ({ page }) => {
  const rect = await page.locator('#pet').boundingBox();
  await page.mouse.move(rect.x - 100, rect.y + 130);
  const left = await page.locator('#eye-pupil').getAttribute('transform');
  await page.mouse.move(rect.x + rect.width + 100, rect.y + 130);
  const right = await page.locator('#eye-pupil').getAttribute('transform');
  const x = transform => Number(transform.match(/translate\(([-\d.]+)/)[1]);
  expect(x(left)).toBeLessThan(0);
  expect(x(right)).toBeGreaterThan(0);
});

test('a fast approach startles the pet, then it pretends to be calm and recovers', async ({ page }) => {
  const rect = await page.locator('#pet').boundingBox();
  await page.mouse.move(2, 2);
  await page.waitForTimeout(80);
  await page.mouse.move(rect.x + rect.width * .48, rect.y + rect.height * .15);
  await expect(page.locator('#pet')).toHaveAttribute('data-state', 'startled');
  await expect(page.locator('#pet')).toHaveAttribute('data-atlas', 'play');
  await expect(page.locator('#pet')).toHaveAttribute('data-state', 'pretend');
  await expect(page.locator('#pet-bubble')).toContainText('没有被吓到');
  await expect(page.locator('#pet')).toHaveAttribute('data-state', 'idle');
});

test('head taps and gentle strokes produce affection rather than a belly laugh', async ({ page }) => {
  const pet = page.locator('#pet');
  const rect = await pet.boundingBox();
  await pet.click({ position: { x: rect.width * .48, y: rect.height * .15 } });
  await expect(pet).toHaveAttribute('data-state', 'pat');
  await expect(page.locator('#pat-count')).toHaveText('1');
  await expect(pet).toHaveAttribute('data-laugh-count', '0');
  await page.screenshot({ path: 'test-results/naigua-head-pat.png', fullPage: true });
  await expect(pet).toHaveAttribute('data-state', 'idle');
  await page.mouse.move(rect.x + rect.width * .46, rect.y + rect.height * .15);
  await page.mouse.move(rect.x + rect.width * .54, rect.y + rect.height * .15, { steps: 4 });
  await page.mouse.move(rect.x + rect.width * .46, rect.y + rect.height * .15, { steps: 4 });
  await expect(pet).toHaveAttribute('data-state', 'pat');
  await expect(page.locator('#pat-count')).toHaveText('2');
});

test('lifting alternates kicking poses, landing restores idle without a laugh', async ({ page }) => {
  const pet = page.locator('#pet');
  const rect = await pet.boundingBox();
  await page.mouse.move(rect.x + rect.width * .5, rect.y + rect.height * .6);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * .5 + 40, rect.y + rect.height * .6 - 20, { steps: 4 });
  await expect(pet).toHaveAttribute('data-state', 'carry');
  await expect(pet).toHaveAttribute('data-atlas', 'play');
  const frame = await pet.getAttribute('data-frame');
  await expect.poll(() => pet.getAttribute('data-frame')).not.toBe(frame);
  await page.mouse.up();
  await expect(pet).toHaveAttribute('data-state', 'landing');
  await expect(pet).toHaveAttribute('data-state', 'idle');
  await expect(pet).toHaveAttribute('data-laugh-count', '0');
});

test('three quick belly pokes upgrade a single laugh into a seated laugh', async ({ page }) => {
  const pet = page.locator('#pet');
  const rect = await pet.boundingBox();
  await page.mouse.click(rect.x + rect.width * .5, rect.y + rect.height * .6, { clickCount: 3, delay: 60 });
  await expect(pet).toHaveAttribute('data-state', 'sit-laugh');
  await expect(pet).toHaveAttribute('data-atlas', 'play');
  await expect(pet).toHaveAttribute('data-combo', '3');
  await expect(pet).toHaveAttribute('data-laugh-count', '1');
  await expect(page.locator('#combo-guide')).toContainText('三连戳成功');
  await page.screenshot({ path: 'test-results/naigua-sitting-laugh.png', fullPage: true });
  await expect(pet).toHaveAttribute('data-state', 'idle', { timeout: 6000 });
});

test('dragging milk onto the pet drinks, burps, leaves a moustache and records a feed', async ({ page }) => {
  const pet = page.locator('#pet');
  const bottle = await page.locator('#milk-bottle').boundingBox();
  const rect = await pet.boundingBox();
  await page.mouse.move(bottle.x + bottle.width / 2, bottle.y + bottle.height / 2);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * .5, rect.y + rect.height * .45, { steps: 15 });
  await expect(page.locator('#milk-ghost')).toBeVisible();
  await page.mouse.up();
  await expect(pet).toHaveAttribute('data-state', 'drink');
  await expect(page.locator('#milk-bottle')).toBeDisabled();
  await page.screenshot({ path: 'test-results/naigua-drinking.png', fullPage: true });
  await expect(pet).toHaveAttribute('data-state', 'burp');
  await expect(page.locator('#milk-count')).toHaveText('1');
  await expect(pet).toHaveAttribute('data-state', 'idle', { timeout: 6000 });
  await expect(page.locator('#pet-slot')).toHaveAttribute('data-moustache', 'true');
  await expect(page.locator('#milk-bottle')).toBeEnabled();
  await expect(pet).toHaveAttribute('data-laugh-count', '0');
  await page.reload();
  await expect(page.locator('#milk-count')).toHaveText('1');
});

test('dropping milk elsewhere does not feed, and the bottle returns to its dock', async ({ page }) => {
  const bottle = await page.locator('#milk-bottle').boundingBox();
  const stage = await page.locator('#stage').boundingBox();
  await page.mouse.move(bottle.x + bottle.width / 2, bottle.y + bottle.height / 2);
  await page.mouse.down();
  await page.mouse.move(stage.x + 15, stage.y + 15, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator('#milk-ghost')).toBeHidden();
  await expect(page.locator('#pet')).toHaveAttribute('data-state', 'idle');
  await expect(page.locator('#milk-count')).toHaveText('0');
  await expect(page.locator('#milk-bottle')).toBeEnabled();
});

test('it occasionally asks for a refill with an empty bottle and can be fed by keyboard', async ({ page }) => {
  await page.clock.install();
  await page.clock.fastForward(95000);
  await expect(page.locator('#pet')).toHaveAttribute('data-state', 'request-milk');
  await expect(page.locator('#pet')).toHaveAttribute('data-frame', '8');
  await expect(page.locator('#pet-bubble')).toContainText('续杯');
  await page.locator('#milk-bottle').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#pet')).toHaveAttribute('data-state', 'drink');
  await page.clock.fastForward(4000);
  await expect(page.locator('#milk-count')).toHaveText('1');
  await expect(page.locator('#pet')).toHaveAttribute('data-state', 'idle');
  await page.clock.fastForward(160000);
  await expect(page.locator('#pet')).toHaveAttribute('data-state', 'request-milk');
});

test('dragging interrupts a feed cleanly without awarding unfinished milk', async ({ page }) => {
  await page.locator('#feed-button').click();
  const pet = page.locator('#pet');
  await expect(pet).toHaveAttribute('data-state', 'drink');
  const rect = await pet.boundingBox();
  await page.mouse.move(rect.x + rect.width * .5, rect.y + rect.height * .6);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * .5 + 35, rect.y + rect.height * .6, { steps: 5 });
  await expect(pet).toHaveAttribute('data-state', 'carry');
  await page.mouse.up();
  await expect(pet).toHaveAttribute('data-state', 'idle');
  await expect(page.locator('#milk-count')).toHaveText('0');
  await expect(page.locator('#milk-bottle')).toBeEnabled();
});
