import { expect, test } from '@playwright/test';

import { findBiome, openGame, shot, teleport, waitForChunks } from './helpers';

/** The five new biomes far from home: desert, swamp, jungle, snow, volcano. */
test('new biomes look right', async ({ page }) => {
  test.setTimeout(400_000);
  const errors = await openGame(page);
  for (const biome of ['desert', 'swamp', 'jungle', 'snow', 'volcano']) {
    const p = await findBiome(page, biome);
    expect(p, biome).not.toBeNull();
    if (!p) continue;
    // Stand a little before it, looking at it (north-east, like the other tours).
    await teleport(page, p.x - 14, p.z - 14, Math.atan2(14, 14), 2500);
    await waitForChunks(page);
    await page.waitForTimeout(1500);
    await shot(page, `biome-${biome}`);
  }
  expect(errors).toEqual([]);
});
