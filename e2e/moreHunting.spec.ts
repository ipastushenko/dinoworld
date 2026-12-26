import { expect, test, type Page } from '@playwright/test';

import { facing, openGame, shot, teleport, type Vec2 } from './helpers';

interface Plot extends Vec2 {
  rect: { minX: number; minZ: number };
}
interface Trail extends Vec2 {
  id: string;
  species: string;
  to: Vec2;
  steps: Vec2[];
}
interface HuntGame {
  veg: number;
  track: { species: string } | null;
  message: string;
  farm: { stars: number; buildings: { id: number; kind: string; stock: number }[] };
}

const CELL = 2;
const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => HuntGame)());
const dispatch = (page: Page, action: Record<string, unknown>) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: unknown) => void)(a);
  }, action);
const give = (page: Page, patch: Record<string, unknown>) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: unknown) => void)(p);
  }, patch);

test('less farm work: the water pump and the auto-feeder; tracks lead to a herd', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors = await openGame(page);
  const plot = await page.evaluate(
    () => (window.__dino?.world as { landmarks: { farm: Plot } }).landmarks.farm,
  );
  await give(page, { coins: 900, planks: 500, metal: 500, veg: 30, food: 30 });
  await dispatch(page, { type: 'build', kind: 'penPlants', i: 2, j: 2, rot: 0 });
  for (const species of ['longneck', 'triceratops', 'raptor', 'trex', 'longneck', 'raptor'])
    await dispatch(page, { type: 'caught', species, color: 'normal', baby: false });
  await dispatch(page, { type: 'build', kind: 'penMeat', i: 9, j: 2, rot: 0 });
  await give(page, { farm: { ...(await game(page)).farm, stars: 3 } });
  await dispatch(page, { type: 'build', kind: 'pump', i: 7, j: 9, rot: 0 });
  await dispatch(page, { type: 'build', kind: 'autoFeeder', i: 10, j: 9, rot: 0 });
  await dispatch(page, { type: 'farmTick', seconds: 2 });
  const farm = (await game(page)).farm;
  expect(farm.buildings.some((b) => b.kind === 'pump')).toBe(true);
  expect(farm.buildings.some((b) => b.kind === 'autoFeeder')).toBe(true);
  // The feeder filled the pens' feeders from the barn by itself.
  for (const pen of farm.buildings.filter((b) => b.kind.startsWith('pen')))
    expect(pen.stock).toBeGreaterThan(0);
  const look = { x: plot.rect.minX + 9 * CELL, z: plot.rect.minZ + 18 * CELL };
  await teleport(
    page,
    look.x,
    look.z,
    facing(look, { x: look.x, z: plot.rect.minZ + 9 * CELL }),
    2500,
  );
  await shot(page, 'hunting-1-pump-feeder');

  // Tracks: the nearest line of footprints, its 🐾 sign, and E there.
  const trail = await page.evaluate(() => {
    const w = window.__dino?.world as { chunk: (x: number, z: number) => { trails: Trail[] } };
    const all: Trail[] = [];
    for (let cx = -6; cx <= 6; cx++)
      for (let cz = -6; cz <= 6; cz++) all.push(...w.chunk(cx, cz).trails);
    return all.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0] ?? null;
  });
  if (!trail) throw new Error('no tracks');
  const mid = trail.steps[Math.floor(trail.steps.length / 3)] ?? trail;
  const side = { x: mid.x + 4, z: mid.z - 4 };
  await teleport(page, side.x, side.z, facing(side, trail.to), 2500);
  await shot(page, 'hunting-2-tracks');
  const at = {
    x: trail.x - Math.sin(facing(trail, trail.to)) * 1,
    z: trail.z - Math.cos(facing(trail, trail.to)) * 1,
  };
  await teleport(page, at.x, at.z, facing(at, trail.to), 1500);
  await expect(page.locator('.hud-prompt')).toContainText('🐾');
  await page.locator('.world-canvas canvas').click();
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await game(page)).track?.species).toBe(trail.species);
  await page.waitForTimeout(800);
  await shot(page, 'hunting-3-studied');
  expect(errors).toEqual([]);
});
