import { expect, test } from '@playwright/test';

import {
  findDecor,
  openGame,
  shot,
  skipTime,
  teleport,
  waitForChunks,
  type DebugWorld,
} from './helpers';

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

interface Ruin {
  x: number;
  z: number;
  door: number;
  side: number;
  style: string;
}

/** The three ways an old house falls apart, from the side of its broken corner, day and night. */
test('old houses go wild, half fall in, or are left as a ruin with a tree inside', async ({
  page,
}) => {
  test.setTimeout(600_000);
  const errors = await openGame(page, { quality: 'high' });
  const found: Record<string, Ruin[]> = await page.evaluate(() => {
    const w = window.__dino?.world as {
      chunk: (
        cx: number,
        cz: number,
      ) => {
        buildings: {
          kind: string;
          decay: string;
          style: string;
          x: number;
          z: number;
          w: number;
          doorSide: number;
          id: string;
        }[];
      };
    };
    const out: Record<string, Ruin[]> = { wild: [], half: [], ruin: [] };
    for (let r = 0; r < 14; r++) {
      for (let cx = -r; cx <= r; cx++) {
        for (let cz = -r; cz <= r; cz++) {
          if (Math.max(Math.abs(cx), Math.abs(cz)) !== r) continue;
          for (const h of w.chunk(cx, cz).buildings) {
            const list = out[h.decay];
            if (h.kind !== 'house' || !list || list.length >= 3) continue;
            if (list.some((o) => o.style === h.style)) continue;
            let k = 211;
            for (let i = 0; i < h.id.length; i++) k = (k * 31 + h.id.charCodeAt(i)) % 1000003;
            list.push({
              x: h.x,
              z: h.z,
              door: h.doorSide,
              side: (k % 1000) / 1000 < 0.5 ? -1 : 1,
              style: h.style,
            });
          }
        }
      }
    }
    return out;
  });
  for (const decay of ['wild', 'half', 'ruin']) {
    const list = found[decay] ?? [];
    expect(list.length, decay).toBeGreaterThan(0);
    for (const b of list) {
      // In front, on the side of the broken corner, looking at it.
      const x = b.x + b.side * 7;
      const z = b.z + b.door * 9;
      await teleport(page, x, z, Math.atan2(b.x - x, b.z - z), 2500);
      await waitForChunks(page);
      await page.waitForTimeout(1200);
      await shot(page, `decay-${decay}-${b.style}`);
    }
  }
  // A ruin at night.
  const ruin = found.ruin?.[0];
  if (ruin) {
    await skipTime(page, 375);
    const x = ruin.x + ruin.side * 7;
    const z = ruin.z + ruin.door * 9;
    await teleport(page, x, z, Math.atan2(ruin.x - x, ruin.z - z), 3000);
    await shot(page, 'decay-ruin-night');
  }
  expect(errors).toEqual([]);
});

/** Item 14: ruins of the same biome differ. Three of each style, a little farther back. */
test('varied ruins: three of every style, each put together in its own way', async ({ page }) => {
  test.setTimeout(900_000);
  const errors = await openGame(page, { quality: 'high' });
  const found: Record<string, { x: number; z: number; door: number }[]> = await page.evaluate(
    (styles) => {
      const w = window.__dino?.world as DebugWorld;
      const out: Record<string, { x: number; z: number; door: number }[]> = {};
      for (const s of styles) out[s] = [];
      for (let r = 0; r < 40; r++) {
        for (let cx = -r; cx <= r; cx++) {
          for (let cz = -r; cz <= r; cz++) {
            if (Math.max(Math.abs(cx), Math.abs(cz)) !== r) continue;
            for (const h of w.chunk(cx, cz).buildings) {
              const list = out[h.style];
              if (h.kind !== 'house' || !list || list.length >= 3) continue;
              list.push({ x: h.x, z: h.z, door: h.doorSide });
            }
          }
        }
        if (styles.every((s) => (out[s]?.length ?? 0) >= 3)) break;
      }
      return out;
    },
    STYLES,
  );
  for (const style of STYLES) {
    const list = found[style] ?? [];
    expect(list.length, style).toBeGreaterThan(0);
    for (const [i, b] of list.entries()) {
      // In front, off to one side, far enough to see what stands around it.
      const x = b.x + (i % 2 === 0 ? 8 : -8);
      const z = b.z + b.door * 13;
      await teleport(page, x, z, Math.atan2(b.x - x, b.z - z), 1500);
      await waitForChunks(page);
      await page.waitForTimeout(1200);
      await shot(page, `ruin-varied-${style}-${i + 1}`);
    }
  }
  expect(errors).toEqual([]);
});
