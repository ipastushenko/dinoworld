import { expect, test, type Page } from '@playwright/test';

import {
  findBiome,
  landmarks,
  openGame,
  shot,
  skipTime,
  state,
  teleport,
  type Vec2,
} from './helpers';

/**
 * Nothing should blind: the ticket booth and the lab windows at night, the sun on a lake.
 * Pictures only (a visual detail): e2e/screenshots/glare-*.png.
 */

interface GlareGame {
  farm: { stars: number; buildings: unknown[] };
}
interface Plot {
  rect: { minX: number; minZ: number; maxX: number; maxZ: number };
}

const CELL = 2;
const game = (page: Page) => state(page) as unknown as Promise<GlareGame>;
const give = (page: Page, patch: object) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: object) => void)(p);
  }, patch);
const dispatch = (page: Page, action: object) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: object) => void)(a);
  }, action);
const simTime = (page: Page) =>
  page.evaluate(() => (window.__dino?.sim as () => { time: number })().time);

/** Same as dayLight in src/game/world3d/dayNight.ts: where the sun is at a game time. */
function sunAt(time: number): { x: number; z: number } {
  const hour = (8 + (time / 600) * 24) % 24;
  const dayPart = (hour - 6) / 14;
  const isDay = dayPart >= 0 && dayPart <= 1;
  const angle = isDay ? dayPart * Math.PI : (((hour + 4) % 24) / 10) * Math.PI;
  const len = Math.hypot(Math.cos(angle) * 0.9, 0.35);
  return { x: (Math.cos(angle) * 0.9) / len, z: 0.35 / len };
}

/** Skips forward until the clock shows `hour`. */
async function skipTo(page: Page, hour: number) {
  const t = await simTime(page);
  const now = (8 + (t / 600) * 24) % 24;
  await skipTime(page, (((hour - now + 24) % 24) / 24) * 600);
}

for (const quality of ['low', 'high', 'ultra'] as const) {
  test(`no glare: ticket booth and lab at night, sun and moon on a lake (${quality})`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = await openGame(page, { quality });
    const plot = ((await landmarks(page)) as unknown as { farm: Plot }).farm;

    await give(page, {
      coins: 999,
      planks: 999,
      metal: 999,
      farm: { ...(await game(page)).farm, stars: 3 },
    });
    await dispatch(page, { type: 'build', kind: 'kassa', i: 3, j: 3, rot: 0 });
    await dispatch(page, { type: 'build', kind: 'lab', i: 7, j: 3, rot: 0 });
    await expect.poll(async () => (await game(page)).farm.buildings.length).toBe(2);

    // Stand in front of both, a little back, and look at them at night.
    const at = (i: number, j: number): Vec2 => ({
      x: plot.rect.minX + i * CELL,
      z: plot.rect.minZ + j * CELL,
    });
    const mid = at(6, 4.5);
    const stand = { x: mid.x, z: mid.z + 12 };
    await skipTo(page, 23);
    await teleport(page, stand.x, stand.z, Math.PI, 3000);
    await shot(page, `glare-farm-night-${quality}`);

    // A lost lab at night: its flask glows green, softly.
    const lab = await page.evaluate(
      () => (window.__dino?.world as { labs: () => { x: number; z: number }[] }).labs()[0],
    );
    if (lab) {
      await teleport(page, lab.x, lab.z + 12, Math.PI, 3000);
      await shot(page, `glare-lostlab-night-${quality}`);
    }

    // A lake with the low sun behind it, then the moon.
    const lake = await findBiome(page, 'lake');
    expect(lake).not.toBeNull();
    if (!lake) return;
    for (const [hour, name] of [
      [17.5, 'day'],
      [1, 'night'],
    ] as const) {
      await skipTo(page, hour);
      const sun = sunAt(await simTime(page));
      // Back away from the water, against the sun, until the hero stands on the shore.
      const shore = await page.evaluate(
        ([lx, lz, sx, sz]) => {
          const w = window.__dino?.world as { height: (x: number, z: number) => number };
          for (let d = 8; d < 120; d += 2) {
            if (w.height(lx - sx * d, lz - sz * d) > 0.4) return d + 3;
          }
          return 30;
        },
        [lake.x, lake.z, sun.x, sun.z] as const,
      );
      await teleport(
        page,
        lake.x - sun.x * shore,
        lake.z - sun.z * shore,
        Math.atan2(sun.x, sun.z),
        3000,
      );
      await shot(page, `glare-lake-${name}-${quality}`);
    }
    expect(errors).toEqual([]);
  });
}
