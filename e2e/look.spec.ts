import { expect, test, type Page } from '@playwright/test';

import {
  findBiome,
  findBuilding,
  measureFps,
  openGame,
  skipTime,
  teleport,
  waitForChunks,
} from './helpers';

declare const process: { env: Record<string, string | undefined> };

/**
 * One look at everything, on "Beautiful", on demand (LOOK=1): every biome, the explorers'
 * camp fire by day and at night, a poachers' camp, a house, a centre and a lab by day and at
 * night, and the gallery of all flora shapes. Pictures go to notes/graphics/look/<LOOK_TAG>/
 * (LOOK_TAG defaults to "now"; e.g. LOOK_TAG=before on an older commit to compare).
 *
 *   docker compose run --rm -e LOOK=1 e2e npx playwright test look
 */
const DIR = `notes/graphics/look/${process.env.LOOK_TAG ?? 'now'}`;

interface P {
  x: number;
  z: number;
}

const BIOMES = [
  'forest',
  'meadow',
  'pine',
  'jungle',
  'swamp',
  'rocky',
  'desert',
  'snow',
  'volcano',
];

const programs = (page: Page) =>
  page.evaluate(
    () =>
      (window.__dino?.graphicsInfo as (() => { programs: number }) | undefined)?.().programs ?? 0,
  );

async function standAndShoot(page: Page, x: number, z: number, angle: number, name: string) {
  await teleport(page, x, z, angle, 500);
  await waitForChunks(page);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${DIR}/${name}.png` });
}

test.describe('the look of the world (pictures)', () => {
  test.skip(!process.env.LOOK, 'only on demand: LOOK=1');

  test('biomes, camps and buildings by day and at night', async ({ page }) => {
    test.setTimeout(900_000);
    const errors = await openGame(page, { quality: 'ultra' });
    await page.waitForTimeout(2000);
    const fps: string[] = [];

    for (const biome of BIOMES) {
      const p = await findBiome(page, biome);
      expect(p, biome).not.toBeNull();
      if (!p) continue;
      await standAndShoot(page, p.x - 14, p.z - 14, Math.atan2(14, 14), `biome-${biome}`);
      fps.push(`${biome} ${(await measureFps(page, 1500)).toFixed(0)}`);
    }

    const { fire, camps } = await page.evaluate(() => {
      const w = window.__dino?.world as { camp: { fire: P }; landmarks: { camps: P[] } };
      return { fire: w.camp.fire, camps: w.landmarks.camps };
    });
    const buildings: { name: string; at: P }[] = [];
    for (const kind of ['house', 'center', 'lab']) {
      const b = (await findBuilding(page, kind))?.building as P | undefined;
      if (b) buildings.push({ name: kind, at: b });
    }
    const camp = camps[0];

    // The same places by day, then at night.
    for (const time of ['day', 'night'] as const) {
      if (time === 'night') await skipTime(page, 13 * 25);
      await standAndShoot(page, fire.x, fire.z - 6, 0, `camp-fire-${time}`);
      if (camp) await standAndShoot(page, camp.x + 2.4, camp.z - 6, 0, `poachers-${time}`);
      for (const b of buildings)
        await standAndShoot(page, b.at.x, b.at.z - 14, 0, `${b.name}-${time}`);
    }

    // Walking off and back to the fire at night builds no new shader.
    const before = await programs(page);
    await teleport(page, fire.x + 200, fire.z, 0, 1500);
    await standAndShoot(page, fire.x - 4, fire.z - 3, 0.9, 'camp-fire-night-close');
    expect(await programs(page)).toBeLessThanOrEqual(before + 1);

    console.log(`fps: ${fps.join(', ')}`);
    expect(errors.filter((e) => /webgl|shader|gl_/i.test(e))).toEqual([]);
  });

  test('the gallery of all shapes', async ({ page }) => {
    for (const cls of ['tree', 'bush', 'rock', 'medium', 'small']) {
      await page.goto(`/?gallery=${cls}`);
      await page.locator('.gallery canvas').waitFor();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${DIR}/gallery-${cls}.png` });
    }
  });
});
