import { test } from '@playwright/test';

import { openGame, skipTime, teleport, waitForChunks } from './helpers';

declare const process: { env: Record<string, string | undefined> };

/** On demand (CALLS=1): the draw calls of one frame by group and pass, at the start and the Dark Town. */
test('draw calls by group', async ({ page }) => {
  test.skip(!process.env.CALLS, 'only on demand: CALLS=1');
  test.setTimeout(180_000);
  await openGame(page, { quality: (process.env.CALLS_QUALITY ?? 'ultra') as 'ultra' });
  await page.waitForTimeout(3000);
  const lm = (await page.evaluate(
    () => (window.__dino?.world as { landmarks: unknown }).landmarks,
  )) as {
    home: { x: number; z: number };
    dark: { x: number; z: number };
    farm: { x: number; z: number };
  };
  for (const [name, p] of [
    ['start', { x: lm.home.x, z: lm.home.z - 4 }],
    ['dark', { x: lm.dark.x, z: lm.dark.z - 30 }],
    ['farm at night', { x: lm.farm.x, z: lm.farm.z - 10 }],
  ] as const) {
    if (name === 'farm at night') await skipTime(page, 13 * 25);
    await teleport(page, p.x, p.z, 0, 500);
    await waitForChunks(page);
    await page.waitForTimeout(3000);
    const by = await page.evaluate(
      (deep) =>
        (window.__dino?.callsBy as (d: boolean | string) => Promise<Record<string, number>>)(deep),
      process.env.CALLS_DEEP === 'all' ? 'all' : Boolean(process.env.CALLS_DEEP),
    );
    const total = Object.values(by).reduce((a, b) => a + b, 0);
    console.log(name, total, JSON.stringify(Object.entries(by).sort((a, b) => b[1] - a[1])));
  }
});
