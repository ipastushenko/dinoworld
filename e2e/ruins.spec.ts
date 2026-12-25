import { expect, test } from '@playwright/test';

import { findDecor, openGame, shot, teleport, waitForChunks, type DebugWorld } from './helpers';

const STYLES = ['forester', 'ranger', 'stilt', 'adobe', 'log', 'cave', 'fieldLab', 'hangar'];

/** Every look of the old expedition buildings, and the wrecks of a jeep and a helicopter. */
test('old expedition buildings look like their biome', async ({ page }) => {
  test.setTimeout(600_000);
  const errors = await openGame(page);
  for (const style of STYLES) {
    const b = await page.evaluate((want) => {
      const w = window.__dino?.world as DebugWorld;
      for (let r = 0; r < 30; r++) {
        for (let cx = -r; cx <= r; cx++) {
          for (let cz = -r; cz <= r; cz++) {
            if (Math.max(Math.abs(cx), Math.abs(cz)) !== r) continue;
            const found = w
              .chunk(cx, cz)
              .buildings.find((h) => h.kind === 'house' && h.style === want);
            if (found) return { x: found.x, z: found.z, door: found.doorSide };
          }
        }
      }
      return null;
    }, style);
    expect(b, style).not.toBeNull();
    if (!b) continue;
    // In front of the door, a little to the side, looking at the house.
    const x = b.x + 5;
    const z = b.z + b.door * 10;
    await teleport(page, x, z, Math.atan2(b.x - x, b.z - z), 2500);
    await waitForChunks(page);
    await page.waitForTimeout(1500);
    await shot(page, `ruin-${style}`);
  }
  for (const kind of ['jeep', 'wreck']) {
    const p = await findDecor(page, kind);
    expect(p, kind).not.toBeNull();
    if (!p) continue;
    await teleport(page, p.x - 6, p.z - 6, Math.PI / 4, 2500);
    await waitForChunks(page);
    await page.waitForTimeout(1500);
    await shot(page, `ruin-${kind}`);
  }
  expect(errors).toEqual([]);
});
