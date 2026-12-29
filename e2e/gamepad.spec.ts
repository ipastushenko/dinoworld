import { expect, test } from '@playwright/test';

import { fakePad, openGame, openHelp, setPad, shot, sim, tap } from './helpers';

test('gamepad: walk, build mode, the town menu', { tag: '@critical' }, async ({ page }) => {
  test.setTimeout(300_000);
  await fakePad(page);
  const errors = await openGame(page);
  await openHelp(page);
  await expect(page.locator('.hud-help')).toContainText('🎮', { timeout: 30_000 });
  await page.keyboard.press('KeyH');

  // The stick walks forward.
  const before = (await sim(page)).hero;
  await setPad(page, [], [0, -1, 0, 0]);
  await page.waitForTimeout(4000);
  await setPad(page, []);
  const after = (await sim(page)).hero;
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(1);
  await shot(page, 'pad-01-walk');

  // R3 changes the camera view; LT + the right stick brings it farther.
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
  // LT + the right stick: nearer or farther (the right stick alone looks around).
  await setPad(page, [6], [0, 0, 0, 1]);
  await page.waitForTimeout(1500);
  await setPad(page, []);
  expect((await view()).zoom ?? 1).toBeGreaterThan(1.2);
  await shot(page, 'pad-01b-camera');
  await viewTo('normal');

  // The right stick alone looks around and up; walking brings the view back behind the hero.
  const pitch = () =>
    page.evaluate(
      () => ((window.__dino as Record<string, unknown>).look as { pitch: number }).pitch,
    );
  await setPad(page, [], [0, 0, 0, -1]);
  await expect.poll(pitch).toBeGreaterThan(0.5);
  await setPad(page, []);
  await page.waitForTimeout(800);
  expect(await pitch()).toBeGreaterThan(0.5);
  await shot(page, 'pad-01c-look-up');
  await setPad(page, [], [0, -1, 0, 0]);
  await expect.poll(pitch).toBeLessThan(0.02);
  await setPad(page, []);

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
  // The cross moves by direction: down from the top row to the tents, then along them.
  const where = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      const tent = el?.closest('.tabs button');
      if (!tent) return { inTents: false, text: '' };
      return {
        inTents: true,
        text: tent.getAttribute('aria-pressed') === 'true' ? '' : (el?.textContent ?? ''),
      };
    });
  let focused = '';
  let step = 15;
  for (let i = 0; i < 12 && !focused; i++) {
    const now = await where();
    if (now.text) {
      focused = now.text;
      break;
    }
    if (!now.inTents) await tap(page, 13);
    else {
      await tap(page, step);
      // At the end of the row, go the other way.
      if (!(await where()).text && i > 6) step = 14;
    }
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
