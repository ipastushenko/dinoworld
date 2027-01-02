import { expect, test } from '@playwright/test';

import { openGame, shot, sim, state, teleport, waitForChunks } from './helpers';

/** Planks from a tree cut with the axe, metal from a mine's vein dug with a pickaxe. */

interface Tree {
  id: string;
  x: number;
  z: number;
  r: number;
  kind: string;
}
interface Mine {
  id: number;
  x: number;
  z: number;
  angle: number;
}

const toWorld = (m: Mine, lx: number, lz: number) => ({
  x: m.x + lx * Math.cos(m.angle) + lz * Math.sin(m.angle),
  z: m.z - lx * Math.sin(m.angle) + lz * Math.cos(m.angle),
});

test('a tree gives planks, a mine gives metal', { tag: '@critical' }, async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await openGame(page);

  // A tree near home: E cuts it, planks come, the tree is gone (a stump) and does not block.
  const tree = await page.evaluate(() => {
    const w = window.__dino?.world as {
      chunksNear: (p: { x: number; z: number }, r: number) => { trees: Tree[] }[];
      landmarks: { home: { x: number; z: number } };
    };
    const h = w.landmarks.home;
    const all = w.chunksNear({ x: h.x + 60, z: h.z + 40 }, 50).flatMap((c) => c.trees);
    return all.find((t) => t.kind === 'leafy' || t.kind === 'pine') ?? null;
  });
  expect(tree).not.toBeNull();
  if (!tree) return;
  await teleport(page, tree.x + tree.r + 0.7, tree.z, -Math.PI / 2, 1500);
  await waitForChunks(page);
  const before = await state(page);
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).planks).toBe(before.planks + 3);
  expect(((await sim(page)) as { cut?: Record<string, number> }).cut?.[tree.id]).toBeDefined();
  await page.waitForTimeout(3500);
  await shot(page, 'gather-01-stump');

  // A mine: without a pickaxe the vein says so; with one it gives metal and is gone a day.
  const mine = await page.evaluate(() => (window.__dino?.world as { mines: Mine[] }).mines[0]);
  expect(mine).toBeDefined();
  if (!mine) return;
  const out = toWorld(mine, 0, 14);
  await teleport(page, out.x, out.z, mine.angle + Math.PI, 2000);
  await waitForChunks(page);
  await page.waitForTimeout(1000);
  await shot(page, 'gather-02-mine');
  // The hall's first vein: on the wall 3.2 m before the way's end (see mines.ts).
  const vein = await page.evaluate(() => {
    const v = (
      window.__dino?.mineVeins as { x: number; z: number; out: { x: number; z: number } }[]
    )[0];
    return v;
  });
  expect(vein).toBeDefined();
  if (!vein) return;
  const stand = toWorld(mine, vein.x + vein.out.x * 1.1, vein.z + vein.out.z * 1.1);
  await teleport(page, stand.x, stand.z, mine.angle + Math.atan2(-vein.out.x, -vein.out.z), 1500);
  await expect(page.locator('.hud-prompt')).toContainText('⛏️', { timeout: 10_000 });
  await page.keyboard.press('KeyE');
  await expect(page.locator('.hud-message')).toContainText('pickaxe', { timeout: 10_000 });
  await page.evaluate(() => {
    (window.__dino?.give as (p: object) => void)({ pickaxe: true });
  });
  const metal = (await state(page)).metal;
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await state(page)).metal).toBe(metal + 2);
  await page.waitForTimeout(500);
  await shot(page, 'gather-03-dig');

  expect(errors).toEqual([]);
});
