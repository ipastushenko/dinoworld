import { expect, test, type Page } from '@playwright/test';

import { findBiome, landmarks, openGame, shot, skipTime, teleport, type Vec2 } from './helpers';

interface SoundInfo {
  running: boolean;
  settings: { volume: number; muted: boolean; ambience: number };
  mix: Record<string, number>;
  total: number;
  where: { biome: string; nearFarm: number } | null;
}
const sound = (page: Page) => page.evaluate(() => (window.__dino?.sound as () => SoundInfo)());

/** Sounds of the land: on after the first press, quiet on the farm, "no sound" is kept. */
test('sound starts with the first press, is hushed on the farm, and "no sound" is kept', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = await openGame(page);
  await page.keyboard.press('KeyW');
  await expect.poll(async () => (await sound(page)).running).toBe(true);

  // At noon: on the farm everything is soft; in a forest the wild is loud.
  await skipTime(page, 100);
  const farm = ((await landmarks(page)) as unknown as { farm: Vec2 }).farm;
  await teleport(page, farm.x, farm.z, 0, 1500);
  await expect.poll(async () => (await sound(page)).where?.nearFarm ?? 0).toBe(1);
  const quiet = (await sound(page)).total;
  const forest = await findBiome(page, 'forest');
  expect(forest).not.toBeNull();
  if (forest) await teleport(page, forest.x, forest.z, 0, 1500);
  await expect.poll(async () => (await sound(page)).where?.nearFarm ?? 1).toBe(0);
  const wild = (await sound(page)).total;
  expect((await sound(page)).where?.biome).toBe('forest');
  expect(wild).toBeGreaterThan(quiet * 2.5);
  // The leaves of the forest rustle.
  expect((await sound(page)).mix.leaves ?? 0).toBeGreaterThan(0.1);

  // ⚙️ → "No sound", and it stays after a reload.
  await page.locator('.settings-button').click();
  await shot(page, 'sound-settings');
  // The sounds of the land have their own slider.
  await page.locator('.sound-ambience').fill('40');
  await expect.poll(async () => (await sound(page)).settings.ambience).toBeCloseTo(0.4);
  await page.locator('.sound-toggle').click();
  await expect.poll(async () => (await sound(page)).settings.muted).toBe(true);
  await page.reload();
  await page.waitForFunction(() => typeof window.__dino?.sound === 'function');
  expect((await sound(page)).settings.muted).toBe(true);
  expect((await sound(page)).settings.ambience).toBeCloseTo(0.4);
  expect(errors).toEqual([]);
});
