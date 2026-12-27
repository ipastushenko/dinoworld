import { expect, test, type Page } from '@playwright/test';

import {
  facing,
  findBuilding,
  landmarks,
  openGame,
  shot,
  skipTime,
  teleport,
  waitForChunks,
  type Vec2,
} from './helpers';

interface Wild extends Vec2 {
  id: string;
  species: string;
  mode: string;
  guard?: number;
  raid?: number;
}

interface PoachSim {
  hero: Vec2 & { angle: number };
  hunt: { wild: Wild[] };
}

interface Board {
  kind: string;
  size: number;
  tiles: number[];
  lock: { code: number[]; open: boolean };
}

interface PoachGame {
  coins: number;
  darts: number;
  dinos: { species: string }[];
  upgrades: { range: boolean };
  farm: { stars: number; buildings: { kind: string }[] };
  poachers: {
    camps: { freed: boolean; captives: unknown[] }[];
    raid: { id: number } | null;
    won: boolean;
    finale: boolean;
    dark: string;
  };
  field: { puzzle: { board: Board; solved: boolean } } | null;
  message: { key: string } | null;
}

const poachSim = (page: Page) => page.evaluate(() => (window.__dino?.sim as () => PoachSim)());
const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => PoachGame)());
const give = (page: Page, patch: object) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: object) => void)(p);
  }, patch);
const dispatch = (page: Page, action: object) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: object) => void)(a);
  }, action);
/** Size of one farm cell in metres (src/game/farm/layout.ts). */
const CELL = 2;
const focusWorld = (page: Page) => page.locator('.world-canvas canvas').click();

/** Shoots darts at a wild dinosaur until it sleeps, keeping `back` metres away. */
async function sleepDino(page: Page, id: string, back = 9) {
  for (let i = 0; i < 30; i++) {
    const s = await poachSim(page);
    const d = s.hunt.wild.find((w) => w.id === id);
    if (!d || d.mode === 'sleep') return;
    const angle = facing(s.hero, d);
    if (Math.hypot(d.x - s.hero.x, d.z - s.hero.z) > back + 3 || i === 0) {
      await teleport(page, d.x - Math.sin(angle) * back, d.z - Math.cos(angle) * back, angle, 300);
    }
    await page.keyboard.press('Space');
    await page.waitForTimeout(700);
  }
}

const turn = (m: number) => ((m << 1) | (m >> 3)) & 15;

/** How many presses each wire tile needs so the current reaches the door. */
function wireTurns(board: Board): number[] | null {
  const { size, tiles } = board;
  const last = size * size - 1;
  const sides: [number, number, number, number][] = [
    [1, 4, 0, -1],
    [2, 8, 1, 0],
    [4, 1, 0, 1],
    [8, 2, -1, 0],
  ];
  const turns = tiles.map(() => 0);
  const used = new Set<number>();
  const walk = (cell: number, from: number): boolean => {
    used.add(cell);
    let m = tiles[cell] ?? 0;
    for (let r = 0; r < 4; r++, m = turn(m)) {
      if ((m & from) === 0) continue;
      turns[cell] = r;
      if (cell === last && (m & 2) !== 0) return true;
      for (const [bit, back, dx, dz] of sides) {
        if ((m & bit) === 0 || bit === from) continue;
        const x = (cell % size) + dx;
        const z = Math.floor(cell / size) + dz;
        if (x < 0 || z < 0 || x >= size || z >= size) continue;
        const next = z * size + x;
        if (!used.has(next) && walk(next, back)) return true;
      }
    }
    used.delete(cell);
    turns[cell] = 0;
    return false;
  };
  return walk(0, 8) ? turns : null;
}

/** Types the code of the open lock on its buttons; one wrong try first when asked. */
async function openLock(page: Page, wrongFirst: boolean, shotName?: string) {
  const board = (await game(page)).field?.puzzle.board;
  expect(board?.kind).toBe('lock');
  if (!board) return;
  const keys = page.locator('.lock-keys button');
  if (wrongFirst) {
    // The code backwards: the right symbols, mostly in the wrong places.
    for (const s of [...board.lock.code].reverse()) await keys.nth(s).click();
    await expect(page.locator('.lock-tries li')).toHaveCount(1);
    if (shotName) await shot(page, shotName);
  }
  for (const s of board.lock.code) await keys.nth(s).click();
  await page.waitForFunction(() => {
    const s = (window.__dino?.state as () => PoachGame)();
    // Solved, or already closed by itself (a field closes only once it is solved).
    return s.field ? s.field.puzzle.solved : true;
  });
}

test('poachers: camps, guards, the cage lock, "Fix the power", night raids, tower, Dark Town, finale', async ({
  page,
}) => {
  test.setTimeout(900_000);
  const errors = await openGame(page);
  await give(page, { darts: 80 });
  const marks = await landmarks(page);

  // --- A camp with a collared guard and dinosaurs in cages.
  const camp = marks.camps[0];
  expect(camp).toBeTruthy();
  if (!camp) return;
  const look = { x: camp.x + 13, z: camp.z + 9 };
  await teleport(page, look.x, look.z, facing(look, camp), 600);
  await waitForChunks(page);
  await page.waitForFunction(() =>
    (window.__dino?.sim as () => PoachSim)().hunt.wild.some((d) => d.guard === 0),
  );
  await page.waitForTimeout(1500);
  await shot(page, 'poachers-01-camp');

  // E at the cage while the guard is awake: not yet.
  await teleport(page, camp.x + 1.5, camp.z, facing({ x: camp.x + 1.5, z: camp.z }, camp), 300);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(
    () => (window.__dino?.state as () => PoachGame)().message?.key === 'msg.camp.guards',
  );
  await shot(page, 'poachers-02-guards-awake');

  // Put the guard to sleep with darts.
  const guard = (await poachSim(page)).hunt.wild.find((d) => d.guard === 0);
  expect(guard).toBeTruthy();
  if (!guard) return;
  await sleepDino(page, guard.id);
  expect((await poachSim(page)).hunt.wild.find((d) => d.id === guard.id)?.mode).toBe('sleep');
  await page.waitForTimeout(800);
  await shot(page, 'poachers-03-guard-asleep');

  // Now E opens the lock: one wrong try, then the right code.
  const before = await game(page);
  await teleport(page, camp.x + 1.5, camp.z, facing({ x: camp.x + 1.5, z: camp.z }, camp), 300);
  await expect(async () => {
    await page.keyboard.press('KeyE');
    await expect(page.locator('.field-puzzle .lock')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await shot(page, 'poachers-04-lock');
  await openLock(page, true, 'poachers-05-lock-try');
  const freed = await game(page);
  expect(freed.poachers.camps[0]?.freed).toBe(true);
  expect(freed.dinos.length).toBe(
    before.dinos.length + (before.poachers.camps[0]?.captives.length ?? 0),
  );
  expect(freed.coins).toBeGreaterThan(before.coins);
  await shot(page, 'poachers-06-lock-open');
  await closeSolvedField(page);
  await focusWorld(page);
  await teleport(page, look.x, look.z, facing(look, camp), 300);
  await page.waitForTimeout(400);
  await shot(page, 'poachers-07-camp-freed');

  // --- A golden crate whose power is off: "Fix the power" by turning the wires.
  const centre = await findBuilding(page, 'center');
  const crate = (centre?.boxes as (Vec2 & { id: string; gold?: boolean })[] | undefined)?.find(
    (b) => b.gold,
  );
  expect(crate).toBeTruthy();
  if (!centre || !crate) return;
  const b = centre.building;
  const mid = { x: (b.x + crate.x) / 2, z: (b.z + crate.z) / 2 };
  const toCrate = facing(mid, crate);
  const near = Math.hypot(crate.x - mid.x, crate.z - mid.z) > 1.6;
  await teleport(
    page,
    near ? crate.x - Math.sin(toCrate) * 1.4 : mid.x,
    near ? crate.z - Math.cos(toCrate) * 1.4 : mid.z,
    toCrate,
    500,
  );
  await waitForChunks(page);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.field-puzzle .wire-cell').first()).toBeVisible();
  await shot(page, 'poachers-08-wires');
  const wires = (await game(page)).field?.puzzle.board;
  const turns = wires ? wireTurns(wires) : null;
  expect(turns).toBeTruthy();
  const cells = page.locator('.wire-cell');
  for (const [i, n] of (turns ?? []).entries())
    for (let k = 0; k < n; k++) await cells.nth(i).click();
  expect((await game(page)).field?.puzzle.solved).toBe(true);
  await shot(page, 'poachers-09-wires-on');
  await closeSolvedField(page);
  await focusWorld(page);
  await page.keyboard.press('KeyE');
  await page.waitForFunction(() => (window.__dino?.state as () => PoachGame)().upgrades.range);

  // --- A watchtower at three stars.
  const s0 = await game(page);
  await give(page, {
    coins: 999,
    planks: 999,
    metal: 999,
    farm: { ...s0.farm, stars: 3 },
  });
  let built = false;
  for (let i = 1; i < 20 && !built; i += 3) {
    for (let j = 1; j < 20 && !built; j += 3) {
      await dispatch(page, { type: 'build', kind: 'tower', i, j, rot: 0 });
      built = (await game(page)).farm.buildings.some((x) => x.kind === 'tower');
    }
  }
  expect(built).toBe(true);
  const farm = marks as unknown as {
    farm: Vec2 & { entrance: Vec2; rect: { minX: number; minZ: number } };
  };
  const tower = (await game(page)).farm.buildings.find((x) => x.kind === 'tower') as unknown as {
    i: number;
    j: number;
  };
  // The tower is 2×2 cells; look at it from inside the farm.
  const towerAt = {
    x: farm.farm.rect.minX + (tower.i + 1) * CELL,
    z: farm.farm.rect.minZ + (tower.j + 1) * CELL,
  };
  const len = Math.hypot(farm.farm.x - towerAt.x, farm.farm.z - towerAt.z) || 1;
  const view = {
    x: towerAt.x + ((farm.farm.x - towerAt.x) / len) * 11,
    z: towerAt.z + ((farm.farm.z - towerAt.z) / len) * 11,
  };
  await teleport(page, view.x, view.z, facing(view, towerAt), 800);
  await waitForChunks(page);
  await page.waitForTimeout(1200);
  await shot(page, 'poachers-10-tower');

  // --- A night raid: a poacher leads a collared raptor to the farm.
  const s1 = await game(page);
  await give(page, {
    poachers: { ...s1.poachers, raid: { id: 99_000, species: 'raptor', camp: 1 } },
  });
  await page.waitForFunction(() =>
    (window.__dino?.sim as () => PoachSim)().hunt.wild.some((d) => d.raid === 99_000),
  );
  const raider = (await poachSim(page)).hunt.wild.find((d) => d.raid === 99_000);
  if (!raider) return;
  const side = { x: raider.x + 7, z: raider.z + 7 };
  await teleport(page, side.x, side.z, facing(side, raider), 300);
  await expect(page.locator('.hud-right .raid')).toBeVisible();
  await page.waitForTimeout(500);
  await shot(page, 'poachers-11-raid');
  await sleepDino(page, raider.id);
  await page.waitForFunction(() => {
    const s = (window.__dino?.state as () => PoachGame)();
    return s.poachers.raid === null && s.message?.key === 'msg.raid.stopped';
  });
  await expect(page.locator('.hud-right .raid')).toHaveCount(0);
  await expect(page.locator('.hud-message')).toContainText('poacher');
  const sleeper = (await poachSim(page)).hunt.wild.find((d) => d.id === raider.id);
  if (sleeper) {
    const by = { x: sleeper.x + 6, z: sleeper.z + 4 };
    await teleport(page, by.x, by.z, facing(by, sleeper), 300);
  }
  await shot(page, 'poachers-12-raid-stopped');

  // --- Five stars open the Dark Town: the gate (wires), the yard (guards from the smallest to
  // the biggest), the chief's tower (a big lock), the legend and the finale.
  const s2 = await game(page);
  await give(page, { farm: { ...s2.farm, stars: 5 }, darts: 80 });
  const dark = marks.dark.gate;
  // The gate faces west; the yard guards stand in front of it.
  const outside = { x: dark.x - 20, z: dark.z };
  await teleport(page, outside.x, outside.z, facing(outside, dark), 800);
  await waitForChunks(page);
  // No guards before the gate opens.
  expect((await poachSim(page)).hunt.wild.filter((d) => d.guard === 3)).toHaveLength(0);
  await dispatch(page, { type: 'campVisit', camp: 3, guards: 0 });
  await expect(page.locator('.field-puzzle .wire-cell').first()).toBeVisible();
  await shot(page, 'poachers-13-dark-gate');
  const gateWires = (await game(page)).field?.puzzle.board;
  const gateTurns = gateWires ? wireTurns(gateWires) : null;
  expect(gateTurns).toBeTruthy();
  const gateCells = page.locator('.wire-cell');
  for (const [i, n] of (gateTurns ?? []).entries())
    for (let k = 0; k < n; k++) await gateCells.nth(i).click();
  expect((await game(page)).poachers.dark).toBe('yard');
  expect((await game(page)).message?.key).toBe('msg.dark.gateOpen');
  await closeSolvedField(page);
  await focusWorld(page);
  await page.waitForFunction(
    () =>
      (window.__dino?.sim as () => PoachSim)().hunt.wild.filter((d) => d.guard === 3).length === 4,
  );
  // The four guards in a row, a little apart, so each dart finds the one it is meant for.
  const yardIds = ['raptor', 'dilopho', 'carno', 'trex'];
  const yardAt = (i: number) => ({ x: dark.x - 30, z: dark.z - 24 + i * 16 });
  const placeYard = () =>
    page.evaluate(
      ({ ids, spots }) => {
        const d = window.__dino;
        ids.forEach((species, i) => {
          const at = spots[i]!;
          (d?.placeDino as (spot: unknown, extra: unknown) => void)(
            { id: `guard/3/${i}`, species, color: 'normal', baby: false, x: at.x, z: at.z },
            { guard: 3 },
          );
        });
      },
      { ids: yardIds, spots: yardIds.map((_, i) => yardAt(i)) },
    );
  // Calm down first, away from the yard (a heart comes back every 25 s with nobody near):
  // the guards come close on the way in, and a frightened hero faints before the dart flies.
  await teleport(page, dark.x - 160, dark.z, 0, 300);
  for (let k = 0; k < 5; k++) {
    await skipTime(page, 26);
    await page.waitForTimeout(250);
  }
  await placeYard();
  await teleport(page, dark.x - 50, dark.z, facing({ x: dark.x - 50, z: dark.z }, dark), 600);
  await shot(page, 'poachers-14-dark-yard');
  // The wrong order: a dart at the T-rex while the smaller guards are awake wakes them all.
  // From the west, then a little from the south and the north: a rock or a trunk of the
  // land may stand in the way of one of them.
  const seen = new Set<string>();
  const shootOnce = async (id: string, side = 0) => {
    const s = await poachSim(page);
    const d = s.hunt.wild.find((w) => w.id === id);
    if (!d) return;
    const angle = Math.PI / 2 + [0, 0.7, -0.7][side % 3]!;
    await teleport(page, d.x - Math.sin(angle) * 6, d.z - Math.cos(angle) * 6, angle, 300);
    await page.keyboard.press('Space');
    // The T-rex comes at the hero at once: its fright may soon cover the message, so every
    // message of the next second is noted.
    for (let t = 0; t < 25; t++) {
      const key = (await game(page)).message?.key;
      if (key) seen.add(key);
      await page.waitForTimeout(40);
    }
  };
  // A slow computer may miss once (the T-rex keeps moving): try again a couple of times.
  // The guards come for the hero meanwhile: each try starts from the row again.
  for (let k = 0; k < 3 && !seen.has('msg.dark.wake'); k++) {
    await placeYard();
    await shootOnce('guard/3/3', k);
    await page.waitForTimeout(1500);
  }
  expect([...seen]).toContain('msg.dark.wake');
  await shot(page, 'poachers-15-yard-wake');
  // The right order: from the smallest to the biggest.
  await placeYard();
  for (let i = 0; i < 4; i++) await sleepDino(page, `guard/3/${i}`, 5);
  const yard = (await poachSim(page)).hunt.wild.filter((d) => d.guard === 3);
  expect(yard.every((d) => d.mode === 'sleep')).toBe(true);
  // The whole yard sleeps: first the chief's door, with the guards' notes that tell its code.
  await dispatch(page, { type: 'campVisit', camp: 3, guards: 0 });
  expect((await game(page)).poachers.dark).toBe('door');
  await expect(page.locator('.field-puzzle .lock-clues li').first()).toBeVisible();
  await expect(page.locator('.field-puzzle .lock-slot')).toHaveCount(3);
  await shot(page, 'poachers-16-door-notes');
  await openLock(page, false);
  await closeSolvedField(page);
  expect((await game(page)).poachers.dark).toBe('tower');
  expect((await game(page)).message?.key).toBe('msg.dark.doorOpen');
  // Then the chief's tower: a four-symbol lock.
  await dispatch(page, { type: 'campVisit', camp: 3, guards: 0 });
  await expect(page.locator('.field-puzzle .lock-slot')).toHaveCount(4);
  expect((await game(page)).poachers.dark).toBe('tower');
  await shot(page, 'poachers-16b-tower');
  await openLock(page, false);
  await expect(page.locator('.finale')).toBeVisible();
  await expect(page.locator('.finale .trophies')).toBeVisible();
  await shot(page, 'poachers-17-finale');
  const won = await game(page);
  expect(won.poachers.won).toBe(true);
  await page.locator('.finale button').click();
  await expect(page.locator('.finale')).toHaveCount(0);
  await expect(page.locator('.field-puzzle')).toHaveCount(0);
  await focusWorld(page);
  await page.waitForTimeout(800);
  await shot(page, 'poachers-18-after');
  expect(won.dinos.some((d) => d.species === 'tyrannotitan')).toBe(true);

  expect(errors).toEqual([]);
});

/** A solved field puzzle closes by itself after a few seconds; "Done" closes it at once. */
async function closeSolvedField(page: Page) {
  // The button may appear a moment after the last move (or the window may already be gone).
  const done = page.getByRole('button', { name: /Done/ });
  await done.waitFor({ state: 'visible', timeout: 5000 }).catch(() => undefined);
  await done.click({ timeout: 2000 }).catch(() => undefined);
  await expect(page.locator('.field-overlay')).toBeHidden({ timeout: 20_000 });
}
