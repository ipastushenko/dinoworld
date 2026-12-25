import { expect, test } from '@playwright/test';

import {
  findBiome,
  findDecor,
  measureFps,
  openGame,
  shot,
  teleport,
  waitForChunks,
  type DebugWorld,
} from './helpers';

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

/** Biome marks: reeds, snowdrifts and snowfall, a smoking vent, an old skeleton with a crate. */
test('biome marks and weather', async ({ page }) => {
  test.setTimeout(400_000);
  const errors = await openGame(page);
  for (const kind of ['reed', 'drift', 'vent', 'skeleton', 'dune', 'puddle']) {
    const p = await findDecor(page, kind);
    expect(p, kind).not.toBeNull();
    if (!p) continue;
    const from = await page.evaluate((at) => {
      const w = window.__dino?.world as DebugWorld;
      const h = w.height(at.x, at.z);
      // Stand on gentle dry ground next to the mark, looking at it.
      for (let a = 0; a < 6.28; a += 0.4) {
        const x = at.x - Math.sin(a) * 8;
        const z = at.z - Math.cos(a) * 8;
        const back = w.height(x, z);
        if (back > 0.5 && Math.abs(back - h) < 1.5) return { x, z, a };
      }
      return { x: at.x - 6, z: at.z - 6, a: Math.PI / 4 };
    }, p);
    await teleport(page, from.x, from.z, from.a, 2500);
    await waitForChunks(page);
    await page.waitForTimeout(1500);
    await shot(page, `biome-mark-${kind}`);
    if (kind === 'drift') {
      const fps = await measureFps(page);
      console.log(`fps in the snowfall: ${fps.toFixed(1)}`);
      expect(fps).toBeGreaterThan(0.1);
    }
  }
  expect(errors).toEqual([]);
});
