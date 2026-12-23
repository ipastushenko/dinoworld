import { expect, test, type Page } from '@playwright/test';

import { openGame, shot, sim } from './helpers';

declare global {
  interface Window {
    __pad?: { buttons: number[]; axes: number[] };
  }
}

/** A pretend gamepad: the test sets which buttons are down and where the stick points. */
async function fakePad(page: Page) {
  await page.addInitScript(() => {
    window.__pad = { buttons: [], axes: [0, 0, 0, 0] };
    const read = () => {
      const p = window.__pad ?? { buttons: [], axes: [0, 0, 0, 0] };
      return {
        id: 'Test pad',
        index: 0,
        connected: true,
        mapping: 'standard',
        timestamp: performance.now(),
        axes: p.axes,
        buttons: Array.from({ length: 17 }, (_, b) => {
          const down = p.buttons.includes(b);
          return { pressed: down, touched: down, value: down ? 1 : 0 };
        }),
      };
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [read()] });
  });
}

const setPad = (page: Page, buttons: number[], axes: number[] = [0, 0, 0, 0]) =>
  page.evaluate(
    ([b, a]) => {
      window.__pad = { buttons: b, axes: a };
    },
    [buttons, axes] as const,
  );

/** Presses a button and lets it go, slowly enough for a slow test browser to see it. */
async function tap(page: Page, button: number) {
  await setPad(page, [button]);
  await page.waitForTimeout(1200);
  await setPad(page, []);
  await page.waitForTimeout(800);
}

test('gamepad: walk, build mode, the town menu', async ({ page }) => {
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
  await tap(page, 15);
  await tap(page, 15);
  await tap(page, 15);
  const focused = await page.evaluate(() => document.activeElement?.textContent ?? '');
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
