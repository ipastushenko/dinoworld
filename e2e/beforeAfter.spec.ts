import { test } from '@playwright/test';

import { findBiome, landmarks, openGame, skipTime, teleport, type Vec2 } from './helpers';

declare const process: { env: Record<string, string | undefined> };

/**
 * Pictures of the same places, from the same spots, for a "before and after" (on demand:
 * SHOTS_DIR=notes/...): run it once against an older build (E2E_BASE_URL) and once against
 * this one. The spots are worked out from the world, so both builds stand in the same places.
 */
const DIR = process.env.SHOTS_DIR ?? '';

test.describe('before and after', () => {
  test.skip(!DIR, 'on demand: SHOTS_DIR=notes/...');

  test('the same places from the same spots', async ({ page }) => {
    test.setTimeout(20 * 60_000);
    await openGame(page, { quality: 'high' });
    const lm = (await landmarks(page)) as unknown as {
      farm: Vec2;
      dark: Vec2 & { gate: Vec2 };
      camps: Vec2[];
      museum: Vec2 & { d: number; face: Vec2 };
    };
    const w = await page.evaluate(() => {
      const world = window.__dino?.world as {
        camp: { fire: Vec2 };
        digSpots: () => Vec2[];
        mines?: (Vec2 & { angle: number })[];
      };
      return { fire: world.camp.fire, digs: world.digSpots(), mines: world.mines ?? [] };
    });
    const near = <T extends Vec2>(list: T[]) =>
      [...list].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
    const spots: { name: string; at: Vec2; angle: number }[] = [
      { name: 'camp', at: { x: w.fire.x - 3.5, z: w.fire.z - 3.5 }, angle: Math.PI / 4 },
      { name: 'farm', at: { x: lm.farm.x, z: lm.farm.z - 14 }, angle: 0 },
    ];
    for (const biome of [
      'forest',
      'pine',
      'meadow',
      'rocky',
      'lake',
      'desert',
      'swamp',
      'jungle',
      'snow',
      'volcano',
    ]) {
      const p = await findBiome(page, biome);
      if (p) spots.push({ name: biome, at: { x: p.x - 14, z: p.z - 14 }, angle: Math.PI / 4 });
    }
    const camp = near(lm.camps);
    if (camp)
      spots.push({ name: 'poachers-camp', at: { x: camp.x + 2.4, z: camp.z - 8 }, angle: 0 });
    spots.push({
      name: 'dark-town',
      at: { x: lm.dark.gate.x - 24, z: lm.dark.gate.z },
      angle: Math.PI / 2,
    });
    const dig = near(w.digs);
    if (dig)
      spots.push({
        name: 'dig-site',
        at: { x: dig.x + 4, z: dig.z + 4 },
        angle: (-3 * Math.PI) / 4,
      });
    const m = lm.museum;
    spots.push({
      name: 'museum',
      at: { x: m.x + m.face.x * (m.d / 2 + 14), z: m.z + m.face.z * (m.d / 2 + 14) },
      angle: Math.atan2(-m.face.x, -m.face.z),
    });
    const mine = near(w.mines);
    if (mine)
      spots.push({
        name: 'mine',
        at: {
          x: mine.x + 12 * Math.sin(mine.angle),
          z: mine.z + 12 * Math.cos(mine.angle),
        },
        angle: mine.angle + Math.PI,
      });
    for (const s of spots) {
      await teleport(page, s.at.x, s.at.z, s.angle, 5000);
      await page.screenshot({ path: `${DIR}/${s.name}.png` });
    }
    await skipTime(page, 14 * 25);
    await teleport(page, w.fire.x - 3.5, w.fire.z - 3.5, Math.PI / 4, 5000);
    await page.screenshot({ path: `${DIR}/camp-night.png` });
    await teleport(page, lm.farm.x, lm.farm.z - 14, 0, 5000);
    await page.screenshot({ path: `${DIR}/farm-night.png` });
  });
});
