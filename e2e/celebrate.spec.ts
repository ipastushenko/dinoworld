import { expect, test } from '@playwright/test';

import { openGame, shot, teleport } from './helpers';

/**
 * Celebrations (a visual detail, not tagged): the big card for a kind seen for the first time
 * with the little one hopping in front of the hero, and the show over the freed Dark Town
 * before the trophy screen.
 */
test('a new kind: its big card, and it hops in front of the hero', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await openGame(page, { shows: true });
  await page.evaluate(() => {
    (window.__dino?.dispatch as (a: unknown) => void)({
      type: 'caught',
      species: 'beelzebufo',
      color: 'normal',
      baby: true,
    });
  });
  const card = page.locator('.new-kind');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Beelzebufo');
  await expect(card).toContainText('Not a dinosaur');
  await page.waitForTimeout(600);
  await shot(page, 'celebrate-new-kind-card');
  await page.keyboard.press('Enter');
  await expect(card).toHaveCount(0);
  await page.waitForTimeout(500);
  await shot(page, 'celebrate-new-kind-hop');
  expect(errors).toEqual([]);
});

test('the Dark Town freed: a show with fireworks, then the trophies', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await openGame(page, { shows: true });
  // Where the hero is when the town is freed: at its gate.
  const gate = await page.evaluate(
    () =>
      (window.__dino?.world as { landmarks: { dark: { gate: { x: number; z: number } } } })
        .landmarks.dark.gate,
  );
  await teleport(page, gate.x + 6, gate.z, -Math.PI / 2, 6000);
  await page.evaluate(() => {
    const d = window.__dino;
    const s = (d?.state as () => { poachers: Record<string, unknown> })();
    (d?.give as (p: unknown) => void)({ poachers: { ...s.poachers, won: true, finale: true } });
  });
  await expect(page.locator('.finale-show')).toBeVisible();
  await expect(page.locator('.overlay.finale')).toHaveCount(0);
  await page.waitForTimeout(2500);
  await shot(page, 'celebrate-finale-show-1');
  await page.waitForTimeout(3000);
  await shot(page, 'celebrate-finale-show-2');
  await expect(page.locator('.overlay.finale')).toBeVisible({ timeout: 10_000 });
  await shot(page, 'celebrate-finale-trophies');
  expect(errors).toEqual([]);
});
