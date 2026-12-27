import { expect, test, type Page } from '@playwright/test';

import { openGame } from './helpers';

/** The level the world is drawn at now. */
const quality = (page: Page) => page.evaluate(() => (window.__dino?.quality as () => string)());

test.describe('the game checks the graphics card', () => {
  test('a real graphics card: no note, F1 tells its name', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = await openGame(page, { quality: 'high' });
    // The frames are checked a few seconds after the world appears.
    await page.waitForFunction(
      () => (window.__dino?.gpu as () => { checked: boolean })().checked,
      null,
      { timeout: 30_000 },
    );
    await expect(page.locator('.gpu-note')).toHaveCount(0);
    await page.keyboard.press('F1');
    const line = page.locator('.gfx-gpu');
    await expect(line).toHaveAttribute('data-kind', /discrete|integrated|unknown/);
    await expect(line).toHaveAttribute('data-lost', '0');
    await expect(page.locator('.graphics-info')).toContainText('×');
    await page.keyboard.press('F1');
    expect(errors).toEqual([]);
  });

  test('the browser lost its card: a note to restart it, and "Fast" offered', async ({ page }) => {
    test.setTimeout(180_000);
    await openGame(page, { quality: 'high', url: '&gpu=capped' });
    const note = page.locator('.gpu-note');
    await expect(note).toHaveAttribute('data-kind', 'lost');
    await page.screenshot({ path: 'e2e/screenshots/gpu-note-lost.png' });
    await note.locator('.gpu-note-fast').click();
    await expect(note).toHaveCount(0);
    await expect.poll(() => quality(page)).toBe('low');
  });

  test('the browser lost its card and "auto": straight to "Fast"', async ({ page }) => {
    test.setTimeout(180_000);
    await openGame(page, { quality: 'auto', url: '&gpu=capped' });
    expect(await quality(page)).toBe('low');
    const note = page.locator('.gpu-note');
    await expect(note).toHaveAttribute('data-kind', 'lost');
    await note.locator('.gpu-note-ok').click();
    await expect(note).toHaveCount(0);
  });
});
