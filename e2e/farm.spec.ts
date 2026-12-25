import { expect, test, type Page } from '@playwright/test';

import { openGame, shot, skipTime, teleport, waitForChunks, type Vec2 } from './helpers';

interface Plot extends Vec2 {
  half: number;
  rect: { minX: number; maxX: number; minZ: number; maxZ: number };
  entrance: Vec2;
}

interface FarmGame {
  coins: number;
  veg: number;
  food: number;
  message: string;
  dinos: { id: number; species: string; pen: number | null; fullness: number }[];
  farm: { stars: number; buildings: { id: number; kind: string; stock: number }[] };
}

const CELL = 2;
/** Footprints in cells, as in the game's catalogue. */
const SIZE: Record<string, [number, number]> = {
  penPlants: [5, 5],
  penMeat: [5, 5],
  garden: [3, 2],
  trough: [1, 2],
  tree: [1, 1],
  flowers: [1, 1],
  playground: [2, 2],
  incubator: [2, 2],
  lantern: [1, 1],
  pond: [4, 3],
  fountain: [2, 2],
};

const plotOf = (page: Page) =>
  page.evaluate(() => (window.__dino?.world as { landmarks: { farm: Plot } }).landmarks.farm);

const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => FarmGame)());

const give = (page: Page, patch: Record<string, unknown>) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: unknown) => void)(p);
  }, patch);

const dispatch = (page: Page, action: Record<string, unknown>) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: unknown) => void)(a);
  }, action);

/** Middle of a footprint at cell (i, j), not turned. */
function middle(plot: Plot, kind: string, i: number, j: number): Vec2 {
  const [w, d] = SIZE[kind] ?? [1, 1];
  return { x: plot.rect.minX + (i + w / 2) * CELL, z: plot.rect.minZ + (j + d / 2) * CELL };
}

/** Where the hero stands (looking at +z) so that the preview lands on cell (i, j). */
function standFor(plot: Plot, kind: string, i: number, j: number): Vec2 {
  const [, d] = SIZE[kind] ?? [1, 1];
  // Facing north (+z), the building is held its half depth plus 1.9 m ahead (spotAhead).
  const reach = (d * CELL) / 2 + 1.9;
  const c = middle(plot, kind, i, j);
  return { x: c.x, z: c.z - reach };
}

async function buildWith(page: Page, kind: string, i: number, j: number) {
  await dispatch(page, { type: 'build', kind, i, j, rot: 0 });
}

test(
  'farm: build mode, pens, dinosaurs moving in, feeding, gardens, stars, night',
  { tag: '@critical' },
  async ({ page }) => {
    test.setTimeout(900_000);
    const errors = await openGame(page);
    const plot = await plotOf(page);
    await give(page, { coins: 400, planks: 400, metal: 400, veg: 12, food: 12 });

    // The empty farm next to home.
    const inside = {
      x: plot.entrance.x + (plot.x - plot.entrance.x) * 0.35,
      z: plot.entrance.z + (plot.z - plot.entrance.z) * 0.35,
    };
    await teleport(page, inside.x, inside.z, Math.atan2(plot.x - inside.x, plot.z - inside.z), 500);
    await waitForChunks(page);
    await page.waitForTimeout(1500);
    await shot(page, 'farm-01-empty');

    // B opens build mode; the preview follows the hero; E builds.
    const p1 = standFor(plot, 'penPlants', 2, 2);
    await teleport(page, p1.x, p1.z, 0, 800);
    await page.keyboard.press('KeyB');
    await expect(page.locator('.build-bar')).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(page.locator('.build-status')).toContainText('build', { timeout: 30_000 });
    await shot(page, 'farm-02-preview');
    await page.keyboard.press('KeyE');
    await page.waitForFunction(
      () => (window.__dino?.state as () => FarmGame)().farm.buildings.length === 1,
      null,
      { timeout: 60_000 },
    );
    // A red preview where it does not fit (right on top of the new pen).
    await page.waitForTimeout(1200);

    await expect(page.locator('.build-status')).not.toContainText('E — build', {
      timeout: 30_000,
    });
    await shot(page, 'farm-03-pen-built');

    // The garden bed, chosen with its keys: Tab to the "food and care" tab, then 1.
    await page.keyboard.press('Tab');
    await expect(page.locator('.build-tab[data-group="care"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.keyboard.press('Digit1');
    await expect(page.locator('.build-item[aria-pressed="true"]')).toHaveAttribute(
      'data-kind',
      'garden',
    );
    const g = standFor(plot, 'garden', 2, 10);
    await teleport(page, g.x, g.z, 0, 1000);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(
      () => (window.__dino?.state as () => FarmGame)().farm.buildings.length === 2,
      null,
      { timeout: 60_000 },
    );
    await page.keyboard.press('KeyB');
    await expect(page.locator('.build-bar')).toBeHidden();

    // A triceratops moves in: the first star.
    await dispatch(page, { type: 'caught', species: 'triceratops', color: 'normal', baby: false });
    let state = await game(page);
    expect(state.dinos[0]?.pen).not.toBeNull();
    expect(state.farm.stars).toBe(1);

    // Fill the farm.
    for (const [kind, i, j] of [
      ['trough', 3, 3],
      ['playground', 5, 3],
      ['penMeat', 9, 2],
      ['trough', 10, 3],
      ['incubator', 16, 7],
      ['tree', 7, 3],
      ['flowers', 8, 4],
      ['lantern', 7, 6],
      ['flowers', 8, 1],
      ['tree', 14, 3],
    ] as const) {
      await buildWith(page, kind, i, j);
    }
    for (const [species, color, baby] of [
      ['longneck', 'normal', false],
      ['longneck', 'gold', false],
      ['raptor', 'normal', false],
      ['raptor', 'striped', true],
    ] as const) {
      await dispatch(page, { type: 'caught', species, color, baby });
    }
    state = await game(page);
    expect(state.dinos.filter((d) => d.pen !== null)).toHaveLength(5);

    // Feeding: E at the gate of the plant-eaters' pen.
    const pen1 = middle(plot, 'penPlants', 2, 2);
    await teleport(page, pen1.x, pen1.z + 5 + 1.3, Math.PI, 800);
    await expect(page.locator('.hud-prompt')).toContainText('feeder', { timeout: 30_000 });
    await shot(page, 'farm-04-feed-prompt');
    await page.keyboard.press('KeyE');
    await page.waitForFunction(
      () => (window.__dino?.state as () => FarmGame)().farm.buildings[0]!.stock > 0,
      null,
      { timeout: 60_000 },
    );
    const pen2 = middle(plot, 'penMeat', 9, 2);
    await teleport(page, pen2.x, pen2.z + 5 + 1.3, Math.PI, 800);
    await page.keyboard.press('KeyE');
    await page.waitForFunction(
      () =>
        (window.__dino?.state as () => FarmGame)().farm.buildings.some(
          (b) => b.kind === 'penMeat' && b.stock > 0,
        ),
      null,
      { timeout: 60_000 },
    );

    // Time passes on the farm: dinosaurs eat, carrots grow, the second star comes.
    for (let k = 0; k < 6; k++) await dispatch(page, { type: 'farmTick', seconds: 30 });
    state = await game(page);
    expect(state.farm.stars).toBeGreaterThanOrEqual(2);
    console.log('stars', state.farm.stars, state.message);

    // Now the pond and the fountain are open.
    await buildWith(page, 'pond', 16, 1);
    await buildWith(page, 'fountain', 6, 10);
    expect((await game(page)).farm.buildings.some((b) => b.kind === 'pond')).toBe(true);

    // Harvest the carrots.
    const bed = middle(plot, 'garden', 2, 10);
    await teleport(page, bed.x, bed.z - 3, 0, 800);
    await expect(page.locator('.hud-prompt')).toContainText('carrots', { timeout: 30_000 });
    const veg = (await game(page)).veg;
    await page.keyboard.press('KeyE');
    await page.waitForFunction((v) => (window.__dino?.state as () => FarmGame)().veg > v, veg, {
      timeout: 60_000,
    });

    // The whole farm, from its corner, by day.
    const corner = { x: plot.rect.minX + 30, z: plot.rect.minZ + 28 };
    await teleport(
      page,
      corner.x,
      corner.z,
      Math.atan2(pen1.x + 6 - corner.x, pen1.z - corner.z),
      800,
    );
    await page.waitForTimeout(2500);
    await shot(page, 'farm-05-overview');
    await teleport(page, pen1.x + 1, pen1.z + 9, Math.PI, 800);
    await page.waitForTimeout(2500);
    await shot(page, 'farm-06-dinos-in-pen');

    // Taking a tree away gives back what it cost.
    const count = (await game(page)).farm.buildings.length;
    const coins = (await game(page)).coins;
    const tree = middle(plot, 'tree', 14, 3);
    await teleport(page, tree.x, tree.z - 2.2, 0, 800);
    await page.keyboard.press('KeyB');
    await page.keyboard.press('KeyX');
    await page.waitForTimeout(1200);
    await expect(page.locator('.build-status')).toContainText('remove', { timeout: 30_000 });
    await shot(page, 'farm-07-remove');
    await page.keyboard.press('KeyE');
    await page.waitForFunction(
      (n) => (window.__dino?.state as () => FarmGame)().farm.buildings.length === n - 1,
      count,
      { timeout: 60_000 },
    );
    expect((await game(page)).coins).toBe(coins + 2);
    await page.keyboard.press('Escape');

    // At night the lantern and the incubator window glow.
    await teleport(
      page,
      corner.x,
      corner.z,
      Math.atan2(pen1.x + 6 - corner.x, pen1.z - corner.z),
      500,
    );
    await skipTime(page, 330);
    await page.waitForTimeout(3000);
    await shot(page, 'farm-08-night');

    // The farm board: stars, goals and every dinosaur's mood.
    await dispatch(page, { type: 'farmMenu', menu: { kind: 'board' } });
    await expect(page.locator('.farm-panel')).toBeVisible();
    await expect(page.locator('.farm-panel')).toContainText('Longneck');
    await shot(page, 'farm-09-panel');

    expect(errors).toEqual([]);
  },
);
