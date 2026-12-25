import { expect, test } from '@playwright/test';

import { fakePad, openGame, setPad, shot, sim, tap } from './helpers';

test('gamepad: walk, build mode, the town menu', { tag: '@critical' }, async ({ page }) => {
  test.setTimeout(300_000);
  await fakePad(page);
  const errors = await openGame(page);
  await expect(page.locator('.hud-help')).toContainText('🎮', { timeout: 30_000 });

  // The stick walks forward.
  const before = (await sim(page)).hero;
  await setPad(page, [], [0, -1, 0, 0]);
  await page.waitForTimeout(4000);
  await setPad(page, []);
  const after = (await sim(page)).hero;
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(1);
  await shot(page, 'pad-01-walk');

  // R3 changes the camera view; the right stick brings it farther.
  const view = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('dinoworld.camera') ?? '{}') as {
          mode?: string;
          zoom?: number;
        },
    );
  /** R3 until this view is on (a busy test browser now and then misses a press). */
  const viewTo = async (want: string) => {
    for (let k = 0; k < 6 && (await view()).mode !== want; k++) await tap(page, 11);
    expect((await view()).mode).toBe(want);
  };
  await viewTo('close');
  await setPad(page, [], [0, 0, 0, 1]);
  await page.waitForTimeout(1500);
  await setPad(page, []);
  expect((await view()).zoom ?? 1).toBeGreaterThan(1.2);
  await shot(page, 'pad-01b-camera');
  await viewTo('normal');

  // Start opens build mode, RB flips to the next building, B closes it.
  await tap(page, 9);
  await expect(page.locator('.build-bar')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.build-keys')).toContainText('LB/RB');
  await tap(page, 5);
  await expect(page.locator('.build-item[aria-pressed="true"]')).toContainText('Garden bed', {
    timeout: 30_000,
  });
  await shot(page, 'pad-02-build');
  await tap(page, 1);
  await expect(page.locator('.build-bar')).toBeHidden({ timeout: 30_000 });

  // In town the cross moves between buttons, A presses, B goes back to the forest.
  await page.evaluate(() => {
    (window.__dino?.dispatch as (x: unknown) => void)({ type: 'enterCity' });
  });
  await expect(page.locator('.city')).toBeVisible();
  // Move along until the focus is on another tent (not the open one, not "Back outside").
  let focused = '';
  for (let i = 0; i < 8 && !focused; i++) {
    await tap(page, 15);
    focused = await page.evaluate(() => {
      const el = document.activeElement;
      const tent = el?.closest('.tabs button');
      return tent && tent.getAttribute('aria-pressed') !== 'true' ? (el?.textContent ?? '') : '';
    });
  }
  expect(focused.length).toBeGreaterThan(0);
  await shot(page, 'pad-03-town-focus');
  await tap(page, 0);
  await expect(page.locator('.tabs button[aria-pressed="true"]')).toHaveText(focused, {
    timeout: 30_000,
  });
  await tap(page, 1);
  await expect(page.locator('.city')).toBeHidden({ timeout: 30_000 });

  expect(errors).toEqual([]);
});
