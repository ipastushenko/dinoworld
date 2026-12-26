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

const lookUp = (page: Page, metres: number) =>
  page.evaluate((m) => {
    (window.__dino as Record<string, unknown>).lookUp = m;
  }, metres);

const skyNow = (page: Page) =>
  page.evaluate(() =>
    (
      window.__dino?.sky as () => {
        volcano: number;
        volcanoDir: [number, number];
        snow: number;
        jungle: boolean;
      }
    )(),
  );

/** A point deeper in the biome: the first one found, then further out from home. */
async function deepIn(page: Page, biome: string) {
  const p = await findBiome(page, biome);
  if (!p) return null;
  return page.evaluate(
    ({ p, biome }) => {
      const w = window.__dino?.world as { biome: (x: number, z: number) => string };
      const r = Math.hypot(p.x, p.z);
      let best = p;
      for (let k = 1; k <= 12; k++) {
        const q = { x: (p.x / r) * (r + k * 20), z: (p.z / r) * (r + k * 20) };
        if (w.biome(q.x, q.z) !== biome) break;
        best = q;
      }
      return best;
    },
    { p, biome },
  );
}

test('the sky: golden hour, the moon and the Milky Way, the aurora over the snow, the volcano glow, jungle rays', async ({
  page,
}) => {
  test.setTimeout(360_000);
  const errors = await openGame(page, { quality: 'high' });
  await forceWeather(page, { kind: 'clear', strength: 0, rainbow: 0 });
  const meadow = (await findBiome(page, 'meadow')) ?? { x: 60, z: 60 };

  // Golden hour: the low evening sun, straight ahead.
  await skipTo(page, 19.2);
  const sun = await sunFlat(page);
  await teleport(page, meadow.x, meadow.z, Math.atan2(sun.x, sun.z), 2500);
  await shot(page, 'atmo-golden');

  // Night: looking up at the moon and the Milky Way.
  await skipTo(page, 21.6);
  const moon = await sunFlat(page);
  await teleport(page, meadow.x, meadow.z, Math.atan2(moon.x, moon.z), 2000);
  await lookUp(page, 5);
  await page.waitForTimeout(1500);
  await shot(page, 'atmo-night-sky');
  await skipTo(page, 1);
  await lookUp(page, 9);
  await teleport(page, meadow.x, meadow.z, Math.atan2(-moon.x, -moon.z), 1500);
  await shot(page, 'atmo-milky-way');

  // The aurora over the snow.
  const snow = await deepIn(page, 'snow');
  expect(snow).not.toBeNull();
  if (snow) {
    await teleport(page, snow.x, snow.z, Math.PI, 2500);
    await page.waitForTimeout(6000);
    expect((await skyNow(page)).snow).toBeGreaterThan(0.4);
    await lookUp(page, 6);
    await page.waitForTimeout(500);
    await shot(page, 'atmo-aurora');
  }

  // The red glow over a volcano, seen from its edge.
  await lookUp(page, 2);
  const volcano = await findBiome(page, 'volcano');
  expect(volcano).not.toBeNull();
  if (volcano) {
    await teleport(page, volcano.x - 14, volcano.z - 14, 0, 2500);
    const sky = await skyNow(page);
    expect(sky.volcano).toBeGreaterThan(0.2);
    await teleport(
      page,
      volcano.x - 14,
      volcano.z - 14,
      Math.atan2(sky.volcanoDir[0], sky.volcanoDir[1]),
      6000,
    );
    await shot(page, 'atmo-volcano-glow');
  }
  await lookUp(page, 0);
  await forceWeather(page, null);
  expect(errors).toEqual([]);
});

test('beams of sunlight through the jungle on "Very pretty"', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await openGame(page, { quality: 'ultra' });
  await forceWeather(page, { kind: 'clear', strength: 0, rainbow: 0 });
  const jungle = await deepIn(page, 'jungle');
  expect(jungle).not.toBeNull();
  if (jungle) {
    await skipTo(page, 10.5);
    const sun = await sunFlat(page);
    await teleport(page, jungle.x, jungle.z, Math.atan2(sun.x, sun.z) + 1.2, 6000);
    expect((await skyNow(page)).jungle).toBe(true);
    await lookUp(page, 3);
    await page.waitForTimeout(1500);
    await shot(page, 'atmo-jungle-rays');
    await lookUp(page, 0);
  }
  await forceWeather(page, null);
  expect(errors).toEqual([]);
});

const walk = (page: Page, input: object | null) =>
  page.evaluate((i) => {
    (window.__dino?.hold as (x: object | null) => void)(i);
  }, input);

test('little life: birds and far pterosaurs, butterflies, dragonflies and fish, falling leaves, footprints', async ({
  page,
}) => {
  test.setTimeout(360_000);
  const errors = await openGame(page, { quality: 'high' });
  await forceWeather(page, { kind: 'clear', strength: 0, rainbow: 0 });
  await skipTo(page, 12);

  const meadow = (await deepIn(page, 'meadow')) ?? { x: 60, z: 60 };
  await teleport(page, meadow.x, meadow.z, 0.4, 2000);
  const flock = await page.evaluate(() =>
    (window.__dino?.flock as () => { x: number; y: number; z: number })(),
  );
  // Stand 45 m from the flock and look up at it.
  const fd = Math.hypot(flock.x - meadow.x, flock.z - meadow.z) || 1;
  const bx = flock.x - ((flock.x - meadow.x) / fd) * 45;
  const bz = flock.z - ((flock.z - meadow.z) / fd) * 45;
  await teleport(page, bx, bz, Math.atan2(flock.x - bx, flock.z - bz), 2500);
  await lookUp(page, 6);
  await page.waitForTimeout(800);
  await shot(page, 'atmo-birds');
  // Butterflies: back in the middle of the meadow, looking a little down and far.
  await lookUp(page, -0.6);
  await teleport(page, meadow.x, meadow.z, 0.4, 2000);
  await shot(page, 'atmo-butterflies');
  await lookUp(page, 0);

  const lake = await findBiome(page, 'lake');
  if (lake) {
    await teleport(page, lake.x - 14, lake.z - 14, Math.atan2(14, 14), 3000);
    for (let i = 0; i < 3; i++) {
      await page.waitForTimeout(1800);
      await shot(page, `atmo-water-life-${i}`);
    }
  }

  const forest = (await deepIn(page, 'forest')) ?? meadow;
  await teleport(page, forest.x, forest.z, 1, 4000);
  await shot(page, 'atmo-leaves');

  // Footprints: walk a little in the snow and look back at them.
  const snow = await deepIn(page, 'snow');
  if (snow) {
    await teleport(page, snow.x, snow.z, 0, 3000);
    const before = await page.evaluate(
      () => (window.__dino?.sim as () => { hero: { x: number; z: number } })().hero,
    );
    await walk(page, { forward: 1, turn: 0.15 });
    await page.waitForTimeout(3500);
    await walk(page, null);
    const prints = await page.evaluate(() => (window.__dino?.footprints as () => number)());
    const hero = await page.evaluate(
      () => (window.__dino?.sim as () => { hero: { x: number; z: number; angle: number } })().hero,
    );
    console.log('walked', Math.hypot(hero.x - before.x, hero.z - before.z), 'prints', prints);
    expect(prints).toBeGreaterThan(4);
    await teleport(page, hero.x, hero.z, hero.angle + Math.PI, 1500);
    await lookUp(page, -1);
    await page.waitForTimeout(300);
    await shot(page, 'atmo-footprints');
    await lookUp(page, 0);
  }
  await forceWeather(page, null);
  expect(errors).toEqual([]);
});

test('mystery places: giant bones, standing stones, an abandoned camp, old nests', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors = await openGame(page, { quality: 'high' });
  await forceWeather(page, { kind: 'clear', strength: 0, rainbow: 0 });
  await skipTo(page, 10);
  const sites = await page.evaluate(() =>
    (
      window.__dino?.world as {
        mysteries: () => { id: string; kind: string; x: number; z: number; angle: number }[];
      }
    )
      .mysteries()
      .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)),
  );
  const icons: Record<string, string> = { bones: '🦴', stones: '🗿', camp: '🎒', nest: '🪺' };
  for (const kind of ['bones', 'stones', 'camp', 'nest']) {
    const m = sites.find((s) => s.kind === kind);
    expect(m, kind).toBeDefined();
    if (!m) continue;
    // Stand 11 m away, looking at it.
    const a = m.angle + 0.8;
    const from = { x: m.x + Math.sin(a) * 11, z: m.z + Math.cos(a) * 11 };
    await teleport(page, from.x, from.z, Math.atan2(m.x - from.x, m.z - from.z), 300);
    // No wild predator may frighten the hero and cover the message.
    await page.evaluate(() => {
      (window.__dino?.clearWild as () => void)();
    });
    await page.waitForTimeout(3200);
    await expect(page.locator('.hud-message')).toContainText(icons[kind] ?? '?', {
      timeout: 10_000,
    });
    await shot(page, `atmo-mystery-${kind}`);
  }
  await forceWeather(page, null);
  expect(errors).toEqual([]);
});

test('how it feels: breath and frost in the snow, heat haze in the desert, raindrops on the screen', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors = await openGame(page, { quality: 'high' });
  await forceWeather(page, { kind: 'clear', strength: 0, rainbow: 0 });

  // Night in the snow: the breath clouds and frost at the edges.
  const snow = await deepIn(page, 'snow');
  expect(snow).not.toBeNull();
  if (snow) {
    await skipTo(page, 22.5);
    await teleport(page, snow.x, snow.z, 0.5, 9000);
    await expect(page.locator('.screen-frost')).toHaveAttribute('data-on', '1', {
      timeout: 15_000,
    });
    await page.waitForTimeout(2500);
    await shot(page, 'atmo-frost');
  }

  // Midday in the desert: the air shimmers (and no frost).
  const desert = await deepIn(page, 'desert');
  expect(desert).not.toBeNull();
  if (desert) {
    await skipTo(page, 13);
    await teleport(page, desert.x, desert.z, 0.5, 6000);
    await expect(page.locator('.screen-frost')).toHaveAttribute('data-on', '0', {
      timeout: 30_000,
    });
    await shot(page, 'atmo-heat-haze');
  }

  // Rain on a meadow: drops on the edges of the screen.
  const meadow = (await findBiome(page, 'meadow')) ?? { x: 60, z: 60 };
  await teleport(page, meadow.x, meadow.z, 0.5, 2000);
  await forceWeather(page, { kind: 'rain', strength: 1, rainbow: 0 });
  await expect(page.locator('.screen-rain')).toHaveAttribute('data-on', '1', { timeout: 10_000 });
  await page.waitForTimeout(3000);
  await shot(page, 'atmo-raindrops');
  await forceWeather(page, null);
  expect(errors).toEqual([]);
});
