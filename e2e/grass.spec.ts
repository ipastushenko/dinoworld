import { expect, test } from '@playwright/test';

import {
  facing,
  findBiome,
  landmarks,
  measureFps,
  openGame,
  shot,
  teleport,
  waitForChunks,
} from './helpers';

declare const process: { env: Record<string, string | undefined> };

/** Set GRASS_TAG=before to take the "before" pictures for comparing. */
const TAG = process.env.GRASS_TAG ?? 'after';

test('grass reaches far without a visible edge, and the game stays smooth', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await openGame(page);
  const marks = await landmarks(page);

  // The same view as the poachers' camp screenshot.
  const camp = marks.camps[0];
  expect(camp).toBeTruthy();
  if (!camp) return;
  const look = { x: camp.x + 13, z: camp.z + 9 };
  await teleport(page, look.x, look.z, facing(look, camp), 600);
  await waitForChunks(page);
  await page.waitForTimeout(2500);
  await shot(page, `grass-${TAG}-1-camp`);

  // An open meadow, looking across it.
  const meadow = await findBiome(page, 'meadow');
  expect(meadow).toBeTruthy();
  if (!meadow) return;
  await teleport(page, meadow.x - 14, meadow.z - 14, Math.PI / 4, 600);
  await waitForChunks(page);
  await page.waitForTimeout(2500);
  await shot(page, `grass-${TAG}-2-meadow`);
  const fps = await measureFps(page, 4000);
  console.log(`grass ${TAG}: FPS ${fps.toFixed(1)}`);

  // Walking across the meadow: pictures one after another, the grass must not grow in.
  for (let i = 0; i < 6; i++) {
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(1200);
    await page.keyboard.up('KeyW');
    await page.waitForTimeout(600);
    await shot(page, `grass-${TAG}-walk-${i + 1}`);
  }

  // Running across the meadow: the grass keeps up.
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(3000);
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ShiftLeft');
  await page.waitForTimeout(1500);
  await shot(page, `grass-${TAG}-3-after-run`);

  // The farm next to home.
  const farm = (
    marks as unknown as { farm: { x: number; z: number; entrance: { x: number; z: number } } }
  ).farm;
  const out = {
    x: farm.entrance.x + (farm.entrance.x - farm.x) * 0.4,
    z: farm.entrance.z + (farm.entrance.z - farm.z) * 0.4,
  };
  await teleport(page, out.x, out.z, facing(out, farm), 600);
  await waitForChunks(page);
  await page.waitForTimeout(2500);
  await shot(page, `grass-${TAG}-4-farm`);

  expect(errors).toEqual([]);
});
