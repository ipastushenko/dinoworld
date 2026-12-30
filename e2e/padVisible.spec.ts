import { expect, test, type Page } from '@playwright/test';

import { fakePad, openGame, openHelp, shot, tap } from './helpers';

const note = (page: Page, key: string) =>
  page.evaluate((k) => {
    (window.__dino?.dispatch as (x: unknown) => void)({ type: 'note', message: { key: k } });
  }, key);

test('the gamepad is easy to see: a note, a 🎮 sign and real buttons in hints', async ({
  page,
}) => {
  test.setTimeout(300_000);
  await fakePad(page);
  const errors = await openGame(page);

  // Plugged in: a note, the 🎮 sign in the top bar, coloured buttons in the help line.
  await expect(page.locator('.pad-note')).toContainText('Gamepad connected', { timeout: 30_000 });
  await expect(page.locator('.hud-top .pad-badge')).toBeVisible();
  await openHelp(page);
  await expect(page.locator('.hud-help kbd.btn-a')).toHaveText('A');
  await expect(page.locator('.hud-help kbd.btn-x')).toHaveText('X');
  await expect(page.locator('.hud-help kbd.btn-y')).toHaveText('Y');
  await expect(page.locator('.hud-help kbd.btn-pill').first()).toBeVisible();
  await page.keyboard.press('KeyH');
  // A hint with a key in it shows the button, not the letter E.
  await note(page, 'prompt.box');
  await expect(page.locator('.hud-message')).toContainText('📦', { timeout: 30_000 });
  await expect(page.locator('.hud-message kbd.btn-a')).toHaveText('A', { timeout: 30_000 });
  await shot(page, 'padvis-01-connected');

  // Build mode: its line has the buttons too.
  await tap(page, 9);
  await expect(page.locator('.build-keys kbd.btn-a')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.build-keys kbd.btn-b')).toBeVisible();
  await shot(page, 'padvis-02-build');
  await tap(page, 1);
  await expect(page.locator('.build-bar')).toBeHidden({ timeout: 30_000 });

  // The farm board: the empty farm says "Start", and the chosen button has a bright frame.
  await page.evaluate(() => {
    (window.__dino?.dispatch as (x: unknown) => void)({
      type: 'farmMenu',
      menu: { kind: 'board' },
    });
  });
  await expect(page.locator('.farm-menu .empty kbd.btn-pill')).toHaveText('Start', {
    timeout: 30_000,
  });
  await tap(page, 15);
  await expect(page.locator('main.pad-mode .overlay button:focus')).toHaveCount(1);
  await shot(page, 'padvis-03-town');
  await tap(page, 1);
  await expect(page.locator('.farm-menu')).toBeHidden({ timeout: 30_000 });

  // Unplugged: a note, no 🎮 sign, keyboard keys again.
  await page.evaluate(() => {
    window.__pad = null;
  });
  await expect(page.locator('.pad-note')).toContainText('disconnected', { timeout: 30_000 });
  await expect(page.locator('.hud-top .pad-badge')).toHaveCount(0);
  await openHelp(page);
  await expect(page.locator('.hud-help kbd.key').first()).toHaveText('WASD');
  await page.keyboard.press('KeyH');
  await note(page, 'prompt.debris');
  await expect(page.locator('.hud-message')).toContainText('🪵', { timeout: 30_000 });
  await expect(page.locator('.hud-message kbd.key')).toHaveText('E', { timeout: 30_000 });
  await shot(page, 'padvis-04-keys');

  expect(errors).toEqual([]);
});
