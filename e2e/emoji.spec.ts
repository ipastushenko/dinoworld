import { expect, test } from '@playwright/test';

import { openGame, shot } from './helpers';

test('our emoji font draws 🪙 🪵 🪤 🪺 on any computer', { tag: '@critical' }, async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await openGame(page);
  await page.waitForFunction(
    () => [...document.fonts].some((f) => f.family.includes('Dino Emoji') && f.status === 'loaded'),
    null,
    { timeout: 60_000 },
  );
  const ok = await page.evaluate(() =>
    ['\u{1FA99}', '\u{1FAB5}', '\u{1FAA4}', '\u{1FABA}', '🇬🇧', '🇷🇺', '🇷🇸'].every((c) =>
      document.fonts.check('24px "Dino Emoji"', c),
    ),
  );
  expect(ok).toBe(true);
  await expect(page.locator('.hud-top')).toContainText('🪙');
  await shot(page, 'emoji-01-inventory');

  await page.evaluate(() => {
    const d = window.__dino?.dispatch as (x: unknown) => void;
    d({ type: 'enterCity' });
    d({ type: 'cityTab', tab: 'shop' });
  });
  await expect(page.locator('.city')).toContainText('🪙');
  await shot(page, 'emoji-02-shop');
  expect(errors).toEqual([]);
});
