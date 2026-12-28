import { expect, test } from '@playwright/test';

import { openGame, shot, SHOTS } from './helpers';

test(
  'our emoji font draws 🪙 🪵 🪤 🪺 🪖 🦤 🦫 🪏 🪨 🪶 🪰 on any computer',
  { tag: '@critical' },
  async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page);
    await page.waitForFunction(
      () =>
        [...document.fonts].some((f) => f.family.includes('Dino Emoji') && f.status === 'loaded'),
      null,
      { timeout: 60_000 },
    );
    const ok = await page.evaluate(() =>
      [
        '\u{1FA99}',
        '\u{1FAB5}',
        '\u{1FAA4}',
        '\u{1FABA}',
        '\u{1FA96}',
        '\u{1F9A4}',
        '\u{1F9AB}',
        '\u{1FA8F}',
        '\u{1FAA8}',
        '\u{1FAB6}',
        '\u{1FAB0}',
        '🇬🇧',
        '🇷🇺',
        '🇷🇸',
      ].every((c) => document.fonts.check('24px "Dino Emoji"', c)),
    );
    expect(ok).toBe(true);
    await expect(page.locator('.hud-top')).toContainText('🪙');
    await shot(page, 'emoji-01-inventory');

    // The pachycephalosaurus' 🪖, the gallimimus' 🦤, the beaver and the dig's shovel, rock,
    // feather and fly are drawn, not empty boxes.
    await page.evaluate(() => {
      const big = document.createElement('div');
      big.id = 'emoji-sample';
      big.textContent = '🪖 🦤 🪙 🪵 🪤 🪺 🦫 🪏 🪨 🪶 🪰';
      Object.assign(big.style, {
        position: 'fixed',
        top: '40%',
        left: '30%',
        fontSize: '64px',
        zIndex: '99',
      });
      document.body.append(big);
    });
    await expect(page.locator('#emoji-sample')).toBeVisible();
    await page.locator('#emoji-sample').screenshot({ path: `${SHOTS}/emoji-03-new.png` });
    await page.evaluate(() => document.getElementById('emoji-sample')?.remove());

    await page.evaluate(() => {
      const d = window.__dino?.dispatch as (x: unknown) => void;
      d({ type: 'enterCity' });
      d({ type: 'cityTab', tab: 'shop' });
    });
    await expect(page.locator('.city')).toContainText('🪙');
    await shot(page, 'emoji-02-shop');
    expect(errors).toEqual([]);
  },
);
