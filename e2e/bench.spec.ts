import { expect, test } from '@playwright/test';

/**
 * The in-game speed bench (src/dev/bench.ts) in the test browser — only on demand:
 *   docker compose run --rm -e BENCH=1 -e E2E_BASE_URL=http://web:4173 e2e npx playwright test bench
 * (a site build with VITE_DEBUG_API=1 served by `vite preview`). The page measures itself and
 * the server writes notes/bench/. BENCH=quick measures less. The same page opened in any
 * browser does the same: /?quality=ultra&seed=7919&nocheck&bench&name=<who>.
 */

declare const process: { env: Record<string, string | undefined> };

test.use({
  viewport: { width: 2560, height: 1240 },
  deviceScaleFactor: 1.5,
  launchOptions: {
    args: [
      '--use-gl=angle',
      '--use-angle=gl-egl',
      '--ignore-gpu-blocklist',
      '--enable-gpu',
      '--disable-gpu-vsync',
      '--disable-frame-rate-limit',
    ],
  },
});

test('speed bench inside the game', async ({ page }) => {
  test.skip(!process.env.BENCH, 'only on demand: BENCH=1');
  test.setTimeout(900_000);
  const mode = process.env.BENCH === 'quick' ? 'quick' : '';
  await page.goto(`/?quality=ultra&seed=7919&nocheck&bench=${mode}&name=wsl-chromium`);
  await page.locator('.world-canvas canvas').click();
  await page.waitForFunction(() => window.__dino?.benchResult !== undefined, null, {
    timeout: 880_000,
    polling: 2000,
  });
  const r = (await page.evaluate(() => window.__dino?.benchResult)) as { rows: unknown[] };
  expect(r.rows.length).toBeGreaterThan(3);
});
