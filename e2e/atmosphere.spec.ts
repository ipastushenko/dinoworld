import { expect, test, type Page } from '@playwright/test';

import { findBiome, openGame, shot, skipTime, teleport } from './helpers';

/**
 * The mood of the land, in pictures (a visual detail, not tagged): weather, the night sky,
 * little life around, and how the snow and the desert feel. e2e/screenshots/atmo-*.png.
 */

const simTime = (page: Page) =>
  page.evaluate(() => (window.__dino?.sim as () => { time: number })().time);

async function skipTo(page: Page, hour: number) {
  const t = await simTime(page);
  const now = (8 + (t / 600) * 24) % 24;
  await skipTime(page, (((hour - now + 24) % 24) / 24) * 600);
}

const forceWeather = (page: Page, w: object | null) =>
  page.evaluate((x) => {
    const api = window.__dino as Record<string, unknown>;
    if (x) api.forceWeather = x;
    else delete api.forceWeather;
  }, w);

/** Where the sun is at the moment (as in dayNight.ts), flat on the ground. */
async function sunFlat(page: Page) {
  const t = await simTime(page);
  const hour = (8 + (t / 600) * 24) % 24;
  const dayPart = (hour - 6) / 14;
  const isDay = dayPart >= 0 && dayPart <= 1;
  const angle = isDay ? dayPart * Math.PI : (((hour + 4) % 24) / 10) * Math.PI;
  return { x: Math.cos(angle) * 0.9, z: 0.35 };
}

test('weather: rain, a storm, a rainbow after it and morning fog', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await openGame(page, { quality: 'high' });
  const meadow = (await findBiome(page, 'meadow')) ?? { x: 60, z: 60 };
  await teleport(page, meadow.x, meadow.z, 0.6, 2500);

  await skipTo(page, 11);
  await forceWeather(page, { kind: 'rain', strength: 1, rainbow: 0 });
  await page.waitForTimeout(2500);
  await shot(page, 'atmo-rain');
  await expect(page.locator('.clock')).toContainText('🌧️');

  await forceWeather(page, { kind: 'storm', strength: 1, rainbow: 0 });
  await page.waitForTimeout(2500);
  await shot(page, 'atmo-storm');

  // A rainbow in the afternoon, with the sun behind the hero.
  await skipTo(page, 16);
  await forceWeather(page, { kind: 'clear', strength: 0, rainbow: 1 });
  const sun = await sunFlat(page);
  await teleport(page, meadow.x, meadow.z, Math.atan2(-sun.x, -sun.z), 2500);
  await shot(page, 'atmo-rainbow');

  await skipTo(page, 6.5);
  await forceWeather(page, { kind: 'fog', strength: 1, rainbow: 0 });
  await page.waitForTimeout(3000);
  await shot(page, 'atmo-fog');
  await forceWeather(page, null);
  expect(errors).toEqual([]);
});
