import { expect, test, type Page } from '@playwright/test';

import { measureFps, openGame, setLanguage, skipTime, TEST_SEED, waitForChunks } from './helpers';

/**
 * The graphics levels — only on demand (the usual tests run on "Fast"):
 *   docker compose run --rm -e GRAPHICS=1 e2e npx playwright test graphics
 * Each level: smooth enough on the GPU, no WebGL errors, the same places by day and by night
 * (pictures in notes/graphics/). Then "auto" steps up and down, and a choice in ⚙️ is kept.
 */

declare const process: { env: Record<string, string | undefined> };

const OUT = 'notes/graphics';
/** Frames per second each level must keep on the GPU (none for "Fast": it is the fallback). */
const MIN_FPS = { ultra: 50, high: 40, low: 0 } as const;

const quality = (page: Page) =>
  page.evaluate(() => (window.__dino?.quality as (() => string) | undefined)?.() ?? '');

test.describe('graphics levels', () => {
  test.skip(!process.env.GRAPHICS, 'only on demand: GRAPHICS=1');

  for (const level of ['ultra', 'high', 'low'] as const) {
    test(`${level}: smooth, no errors, day and night`, async ({ page }) => {
      test.setTimeout(240_000);
      const errors = await openGame(page, { quality: level });
      expect(await quality(page)).toBe(level);
      await page.waitForTimeout(3000);
      const fps = await measureFps(page, 3000);
      console.log(`${level}: ${fps.toFixed(1)} fps`);
      expect(fps).toBeGreaterThanOrEqual(MIN_FPS[level]);
      await page.screenshot({ path: `${OUT}/${level}-day.png` });
      // Evening, then the night (a game hour is 25 s).
      await skipTime(page, 11 * 25);
      await page.waitForTimeout(2000);
      await page.screenshot({ path: `${OUT}/${level}-evening.png` });
      await skipTime(page, 3 * 25);
      await page.waitForTimeout(2000);
      await page.screenshot({ path: `${OUT}/${level}-night.png` });
      expect(errors.filter((e) => /webgl|shader|gl_/i.test(e))).toEqual([]);
      expect(errors).toEqual([]);
    });
  }

  test('auto: a slow computer gets "Fast", a fast one "Beautiful"', async ({ page }) => {
    test.setTimeout(240_000);
    await openGame(page, { quality: 'auto' });
    expect(await quality(page)).toBe('high');
    await page.evaluate(() => {
      if (window.__dino) window.__dino.fakeFps = 15;
    });
    await expect.poll(() => quality(page), { timeout: 30_000 }).toBe('low');

    await page.goto(`/?quality=auto&seed=${TEST_SEED}`);
    await page.waitForFunction(() => typeof window.__dino?.quality === 'function');
    await page.evaluate(() => {
      if (window.__dino) window.__dino.fakeFps = 60;
    });
    // (after a reload the whole world and the museum get ready first: about 35 s in dev)
    await expect.poll(() => quality(page), { timeout: 60_000 }).toBe('ultra');
  });

  test('a choice in ⚙️ is kept after a reload', async ({ page }) => {
    test.setTimeout(240_000);
    await openGame(page, { quality: 'auto' });
    await page.locator('.settings-button').click();
    await page.locator('.quality-choices [data-quality="ultra"]').click();
    await expect.poll(() => quality(page)).toBe('ultra');
    await page.keyboard.press('Escape');
    // Without a level in the address, the saved choice wins.
    await page.goto(`/?seed=${TEST_SEED}`);
    await page.waitForFunction(() => typeof window.__dino?.quality === 'function');
    await waitForChunks(page);
    expect(await quality(page)).toBe('ultra');
  });

  test('F1 shows how the graphics go right now, in three languages', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page, { quality: 'auto' });
    const panel = page.locator('.graphics-info');
    await expect(panel).toHaveCount(0);
    await page.keyboard.press('F1');
    await expect(panel).toBeVisible();
    // The countdown of "auto", then its result.
    await expect(panel.locator('.gfx-measure')).toBeVisible();
    await expect(panel).toHaveAttribute('data-level', await quality(page));
    await expect.poll(async () => Number(await panel.getAttribute('data-fps'))).toBeGreaterThan(0);
    const info = () =>
      page.evaluate(() =>
        (window.__dino?.graphicsInfo as () => { triangles: number; history: number[] })(),
      );
    expect((await info()).triangles).toBeGreaterThan(0);
    await page.waitForTimeout(12_000);
    expect((await info()).history.length).toBeGreaterThan(10);
    await expect(panel).toHaveAttribute('data-level', await quality(page));
    for (const [label, name] of [
      ['English', 'en'],
      ['Русский', 'ru'],
      ['Srpski', 'sr'],
    ] as const) {
      await setLanguage(page, label);
      await panel.screenshot({ path: `${OUT}/info-${name}.png` });
    }
    await page.screenshot({ path: `${OUT}/info-whole.png` });
    // Kept after a reload, hidden by F1 again.
    await page.reload();
    await page.waitForFunction(() => typeof window.__dino?.quality === 'function');
    await expect(panel).toBeVisible();
    await page.keyboard.press('F1');
    await expect(panel).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
