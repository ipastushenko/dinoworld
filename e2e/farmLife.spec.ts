import { expect, test, type Page } from '@playwright/test';

import { openGame, shot, teleport, waitForChunks, type Vec2 } from './helpers';

interface Plot extends Vec2 {
  half: number;
  rect: { minX: number; maxX: number; minZ: number; maxZ: number };
  entrance: Vec2;
}

interface LifeGame {
  coins: number;
  veg: number;
  food: number;
  message: string;
  riding: number | null;
  eggs: { species: string; color: string }[];
  dinos: { id: number; species: string; pen: number | null; made: number; meals: number }[];
  quests: { id: number; kind: string }[];
  farm: {
    stars: number;
    /** Cells the farm has grown on every side: building cells count from the new corner. */
    grow: number;
    visitors: number;
    buildings: { id: number; kind: string; stock: number; i: number; j: number }[];
  };
}

const CELL = 2;

const plotOf = (page: Page) =>
  page.evaluate(() => (window.__dino?.world as { landmarks: { farm: Plot } }).landmarks.farm);

const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => LifeGame)());

const give = (page: Page, patch: Record<string, unknown>) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: unknown) => void)(p);
  }, patch);

const dispatch = (page: Page, action: Record<string, unknown>) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: unknown) => void)(a);
  }, action);

const cell = (plot: Plot, i: number, j: number, w = 1, d = 1): Vec2 => ({
  x: plot.rect.minX + (i + w / 2) * CELL,
  z: plot.rect.minZ + (j + d / 2) * CELL,
});

/** Lets the farm live for a while, a couple of seconds at a time (as the game does). */
async function farmTime(page: Page, seconds: number) {
  await page.evaluate((s) => {
    const d = window.__dino?.dispatch as (x: unknown) => void;
    for (let t = 0; t < s; t += 2) d({ type: 'farmTick', seconds: 2 });
  }, seconds);
}

async function fillFeeders(page: Page) {
  await give(page, { veg: 40, food: 40 });
  for (const b of (await game(page)).farm.buildings) {
    if (b.kind === 'penPlants' || b.kind === 'penMeat') {
      await dispatch(page, { type: 'farmUse', id: b.id });
    }
  }
}

test('farm life: jobs, babies, visitors, the ticket booth, quests and riding', async ({ page }) => {
  test.setTimeout(900_000);
  const errors = await openGame(page);
  const plot = await plotOf(page);
  await give(page, { coins: 500, planks: 500, metal: 500 });

  // A farm with two happy pens and decorations (the meat pen opens with the first star).
  await dispatch(page, { type: 'build', kind: 'penPlants', i: 2, j: 2, rot: 0 });
  await dispatch(page, { type: 'caught', species: 'longneck', color: 'normal', baby: false });
  for (const [kind, i, j] of [
    ['trough', 3, 3],
    ['playground', 5, 3],
    ['penMeat', 9, 2],
    ['trough', 10, 3],
    ['playground', 12, 3],
    ['flowers', 8, 8],
    ['tree', 1, 9],
  ] as const) {
    await dispatch(page, { type: 'build', kind, i, j, rot: 0 });
  }
  for (const species of ['longneck', 'triceratops', 'raptor', 'raptor', 'trex']) {
    await dispatch(page, { type: 'caught', species, color: 'normal', baby: false });
  }
  let state = await game(page);
  expect(state.dinos.filter((d) => d.pen !== null)).toHaveLength(6);
  expect(state.farm.stars).toBeGreaterThanOrEqual(2);

  // The ticket booth, a fountain and a path from the pens to the booth.
  await dispatch(page, { type: 'build', kind: 'kassa', i: 16, j: 11, rot: 0 });
  await dispatch(page, { type: 'build', kind: 'fountain', i: 10, j: 11, rot: 0 });
  for (let i = 4; i <= 17; i++)
    await dispatch(page, { type: 'build', kind: 'path', i, j: 9, rot: 0 });
  state = await game(page);
  const kassa = state.farm.buildings.find((b) => b.kind === 'kassa');
  expect(kassa).toBeDefined();
  expect(state.farm.buildings.filter((b) => b.kind === 'path').length).toBeGreaterThan(8);
  await fillFeeders(page);

  // Jobs: a while later the longnecks bring carrots and the raptor finds an egg.
  await farmTime(page, 44);
  await fillFeeders(page);
  await farmTime(page, 4);
  state = await game(page);
  expect(state.dinos.find((d) => d.species === 'longneck')?.made).toBeGreaterThan(0);

  // Look at the plant pen right when the job signs pop up.
  const pen1 = cell(plot, 2, 2, 5, 5);
  await teleport(page, pen1.x + 1, pen1.z + 10, Math.PI, 1500);
  await waitForChunks(page);
  await give(page, {
    dinos: (await game(page)).dinos.map((d) => ({ ...d, work: d.species === 'longneck' ? 44 : 0 })),
  });
  await farmTime(page, 2);
  await page.waitForTimeout(1200);
  await shot(page, 'life-01-job-pop');

  // Visitors walk in, look at the dinosaurs and pay at the booth.
  for (let k = 0; k < 4; k++) {
    await farmTime(page, 40);
    await page.waitForTimeout(1500);
  }
  state = await game(page);
  expect(state.farm.visitors).toBeGreaterThan(3);
  const till = state.farm.buildings.find((b) => b.kind === 'kassa')?.stock ?? 0;
  expect(till).toBeGreaterThan(0);
  // From just outside the entrance, looking in: visitors walk in towards the ticket booth.
  const gate = plot.entrance;
  await teleport(page, gate.x - 4, gate.z + 9, Math.PI - 0.25, 1500);
  for (let k = 0; k < 3; k++) {
    await farmTime(page, 30);
    await page.waitForTimeout(6000);
  }
  await shot(page, 'life-02-visitors');

  // E at the ticket booth takes the coins.
  // The farm may have grown with its stars: the booth's cells count from the new corner.
  const atBooth = await game(page);
  const booth0 = atBooth.farm.buildings.find((b) => b.kind === 'kassa');
  const g0 = atBooth.farm.grow;
  const booth = cell(plot, (booth0?.i ?? 16) - g0, (booth0?.j ?? 11) - g0, 2, 2);
  await teleport(page, booth.x, booth.z + 3.2, Math.PI, 1200);
  await expect(page.locator('.hud-prompt')).toContainText('take the money', { timeout: 30_000 });
  await shot(page, 'life-03-kassa');
  const coins = (await game(page)).coins;
  await page.keyboard.press('KeyE');
  await page.waitForFunction((c) => (window.__dino?.state as () => LifeGame)().coins > c, coins, {
    timeout: 60_000,
  });

  // Two happy longnecks in one pen lay an egg 💕.
  // (The nest holds 6 eggs at most: empty it first. A pen holds 3: the triceratops moves out
  // to leave room for the baby.)
  await give(page, {
    eggs: [],
    dinos: (await game(page)).dinos.filter((d) => d.species !== 'triceratops'),
  });
  await fillFeeders(page);
  const eggs = 0;
  // Up to 6 rounds: the herding raptor may bring an egg of another kind first.
  for (let k = 0; k < 6; k++) {
    await farmTime(page, 40);
    await fillFeeders(page);
    if ((await game(page)).eggs.some((e) => e.species === 'longneck')) break;
  }
  state = await game(page);
  expect(state.eggs.length).toBeGreaterThan(eggs);
  expect(state.eggs.some((e) => e.species === 'longneck')).toBe(true);

  // Riding: R climbs on the raptor; it runs much faster.
  const open = {
    x: plot.entrance.x + (plot.entrance.x - plot.x) * 0.6,
    z: plot.entrance.z + (plot.entrance.z - plot.z) * 0.6,
  };
  await teleport(page, open.x, open.z, Math.atan2(open.x - plot.x, open.z - plot.z), 1500);
  await waitForChunks(page);
  await page.keyboard.press('KeyR');
  await expect(page.locator('.riding')).toBeVisible({ timeout: 30_000 });
  state = await game(page);
  expect(state.dinos.find((d) => d.id === state.riding)?.species).toBe('raptor');
  await page.waitForTimeout(2500);
  await shot(page, 'life-04-riding-raptor');
  // The longneck: higher up.
  const longneck = state.dinos.find((d) => d.species === 'longneck');
  await give(page, { riding: longneck?.id ?? null });
  await page.waitForTimeout(3000);
  await shot(page, 'life-05-riding-longneck');
  await page.keyboard.press('KeyR');
  await expect(page.locator('.riding')).toBeHidden({ timeout: 30_000 });

  // The quest board in town: one quest is ready.
  state = await game(page);
  const ready = {
    id: 9999,
    kind: 'veg',
    from: 'zoya',
    species: null,
    building: null,
    amount: 3,
    start: 0,
    reward: { coins: 12, planks: 3, metal: 0, darts: 0, egg: true },
  };
  await give(page, { veg: 5, quests: [ready, ...state.quests.slice(1)] });
  await dispatch(page, { type: 'enterCity' });
  await dispatch(page, { type: 'cityTab', tab: 'quests' });
  await expect(page.locator('.quest-card')).toHaveCount(3);
  await shot(page, 'life-06-quests');
  const coinsBefore = (await game(page)).coins;
  await page.locator('.quest-card.done button').first().click();
  await page.waitForFunction(
    (c) => (window.__dino?.state as () => LifeGame)().coins > c,
    coinsBefore,
    {
      timeout: 30_000,
    },
  );
  state = await game(page);
  expect(state.quests).toHaveLength(3);
  expect(state.quests.some((q) => q.id === 9999)).toBe(false);
  await shot(page, 'life-07-quest-done');

  // The farm board shows every dinosaur's job.
  await dispatch(page, { type: 'leaveCity' });
  await dispatch(page, { type: 'farmMenu', menu: { kind: 'board' } });
  await expect(page.locator('.farm-panel')).toContainText('fruit picker');
  await expect(page.locator('.farm-panel')).toContainText('Visitors');
  await shot(page, 'life-08-farm-panel');

  await dispatch(page, { type: 'farmMenu', menu: null });
  // Babies take at most two places in a pen: a third one waits, and the farm board says why.
  const now = await game(page);
  const babies = [1, 2, 3, 4].map((k) => ({
    id: 90_000 + k,
    species: 'longneck',
    meals: 0,
    color: 'normal',
    pen: null,
    fullness: 1,
    work: 0,
    made: 0,
  }));
  await give(page, { dinos: [...now.dinos, ...babies] });
  await dispatch(page, { type: 'farmTick', seconds: 1 });
  await dispatch(page, { type: 'farmMenu', menu: { kind: 'board' } });
  const housed = await game(page);
  for (const pen of new Set(housed.dinos.map((d) => d.pen))) {
    if (pen === null) continue;
    const inside = housed.dinos.filter((d) => d.pen === pen);
    expect(inside.filter((d) => d.meals < 3).length).toBeLessThanOrEqual(2);
  }
  await expect(page.locator('.farm-panel')).toContainText('at most 2 babies');
  await page.locator('.farm-panel .waiting').scrollIntoViewIfNeeded();
  await shot(page, 'life-09-baby-waits');

  expect(errors).toEqual([]);
});
