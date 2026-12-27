import { expect, test, type Page } from '@playwright/test';

import { openGame } from './helpers';

/** The level the world is drawn at now. */
const quality = (page: Page) => page.evaluate(() => (window.__dino?.quality as () => string)());

/** A browser that draws with the processor only (no graphics card at all). */
test.use({
  launchOptions: {
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
});

test.describe('a computer without a graphics card', () => {
  test('"auto" starts on "Fast", no note', async ({ page }) => {
    test.setTimeout(300_000);
    await openGame(page, { quality: 'auto' });
    expect(await quality(page)).toBe('low');
    await expect(page.locator('.gpu-note')).toHaveCount(0);
    await page.keyboard.press('F1');
    await expect(page.locator('.gfx-gpu')).toHaveAttribute('data-kind', 'none');
  });

  test('a level picked by hand: "Fast" is offered, "keep" keeps it', async ({ page }) => {
    test.setTimeout(300_000);
    await openGame(page, { quality: 'high' });
    const note = page.locator('.gpu-note');
    await expect(note).toHaveAttribute('data-kind', 'none');
    await page.screenshot({ path: 'e2e/screenshots/gpu-note-none.png' });
    await note.locator('.gpu-note-keep').click();
    await expect(note).toHaveCount(0);
    expect(await quality(page)).toBe('high');
  });
});
