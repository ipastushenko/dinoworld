import { expect, test, type Page } from '@playwright/test';

import {
  landmarks,
  openGame,
  shot,
  skipTime,
  state,
  teleport,
  waitForChunks,
  type Vec2,
} from './helpers';

interface FlyGame {
  riding: number | null;
  dinos: { id: number; species: string; pen: number | null }[];
  farm: { stars: number; buildings: unknown[] };
}
interface FlySim {
  hero: Vec2 & { alt?: number; angle: number };
}

const game = (page: Page) => state(page) as unknown as Promise<FlyGame>;
const hero = (page: Page) => page.evaluate(() => (window.__dino?.sim as () => FlySim)().hero);
const give = (page: Page, patch: object) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: object) => void)(p);
  }, patch);
const dispatch = (page: Page, action: object) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: object) => void)(a);
  }, action);
const hold = (page: Page, input: object | null) =>
  page.evaluate((i) => {
    (window.__dino?.hold as (x: object | null) => void)(i);
  }, input);

test(
  'flying on a quetzalcoatlus: take off with forward, fly over the land, land by itself',
  {
    tag: '@critical',
  },
  async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await openGame(page);
    const plot = (
      (await landmarks(page)) as unknown as {
        farm: Vec2 & { rect: { minX: number; minZ: number; maxX: number; maxZ: number } };
      }
    ).farm;

    // A meat-eaters' pen (a quetzalcoatlus eats fish) and a grown-up quetzalcoatlus in it.
    await give(page, {
      coins: 999,
      planks: 999,
      metal: 999,
      farm: { ...(await game(page)).farm, stars: 2 },
    });
    await dispatch(page, { type: 'build', kind: 'penMeat', i: 2, j: 2, rot: 0 });
    await expect.poll(async () => (await game(page)).farm.buildings.length).toBeGreaterThan(0);
    await dispatch(page, { type: 'caught', species: 'quetzal', color: 'normal', baby: false });
    await expect.poll(async () => (await game(page)).dinos[0]?.pen ?? null).not.toBeNull();

    // R: on its back, standing on the ground.
    const open = { x: plot.x, z: plot.rect.maxZ + 14 };
    await teleport(page, open.x, open.z, 0, 1200);
    await waitForChunks(page);
    await page.keyboard.press('KeyR');
    await expect(page.locator('.riding')).toBeVisible();
    await expect(page.locator('.hud-message')).toContainText('W');
    await page.waitForTimeout(800);
    await shot(page, 'fly-01-on-the-ground');

    // W: up into the sky.
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(2500);
    await shot(page, 'fly-02-take-off');
    await page.waitForTimeout(3000);
    await page.keyboard.up('KeyW');
    const high = await hero(page);
    expect(high.alt ?? 0).toBeGreaterThan(10);
    // Keep flying (held by the test, so the screenshot does not stop it).
    await hold(page, { forward: 1 });
    await page.waitForTimeout(3000);
    await shot(page, 'fly-03-in-the-sky');
    await hold(page, { forward: 1, run: true });
    await page.waitForTimeout(3000);
    expect((await hero(page)).alt ?? 0).toBeGreaterThan(22);
    await shot(page, 'fly-04-higher');

    // At night the farm lights are far below.
    await skipTime(page, 13 * 25);
    await page.waitForTimeout(1500);
    await shot(page, 'fly-05-night');

    // Let go: it lands by itself (over dry land: the lakes are big, and over water it keeps
    // low and waits for the shore, see below).
    await teleport(page, open.x, open.z, 0, 300);
    await hold(page, null);
    await expect.poll(async () => (await hero(page)).alt ?? 0, { timeout: 20_000 }).toBe(0);
    await page.waitForTimeout(800);
    await shot(page, 'fly-06-landed');
    await page.keyboard.press('KeyR');
    await expect(page.locator('.riding')).toBeHidden();

    // A pterodactyl flies too (chosen from its card).
    await skipTime(page, 12 * 25);
    await dispatch(page, { type: 'caught', species: 'ptero', color: 'normal', baby: false });
    const ptero = (await game(page)).dinos.find((d) => d.species === 'ptero');
    expect(ptero?.pen).not.toBeNull();
    await dispatch(page, { type: 'ride', id: ptero?.id });
    await expect(page.locator('.riding')).toBeVisible();
    await hold(page, { forward: 1 });
    await page.waitForTimeout(4000);
    expect((await hero(page)).alt ?? 0).toBeGreaterThan(10);
    await shot(page, 'fly-07-ptero');
    await hold(page, null);
    expect(errors).toEqual([]);
  },
);

test('over a lake the flyer does not fall into the water: it keeps low and says to fly to the shore', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = await openGame(page);
  const plot = ((await landmarks(page)) as unknown as { farm: Vec2 & { rect: { maxZ: number } } })
    .farm;
  await give(page, {
    coins: 999,
    planks: 999,
    metal: 999,
    farm: { ...(await game(page)).farm, stars: 2 },
  });
  await dispatch(page, { type: 'build', kind: 'penMeat', i: 2, j: 2, rot: 0 });
  await expect.poll(async () => (await game(page)).farm.buildings.length).toBeGreaterThan(0);
  await dispatch(page, { type: 'caught', species: 'quetzal', color: 'normal', baby: false });
  await expect.poll(async () => (await game(page)).dinos[0]?.pen ?? null).not.toBeNull();
  await teleport(page, plot.x, plot.rect.maxZ + 14, 0, 1200);
  await waitForChunks(page);
  await page.keyboard.press('KeyR');
  await expect(page.locator('.riding')).toBeVisible();
  await hold(page, { forward: 1 });
  await page.waitForTimeout(4000);

  // The deepest lake around (water 30 m all around: not a river): fly over it and let go.
  const lake = await page.evaluate(() => {
    const w = window.__dino?.world as { height: (x: number, z: number) => number };
    const h = (window.__dino?.sim as () => { hero: { x: number; z: number } })().hero;
    const wet = (x: number, z: number) =>
      [0, 1, 2, 3, 4, 5, 6, 7].every(
        (k) => w.height(x + Math.sin(k * 0.785) * 30, z + Math.cos(k * 0.785) * 30) < -0.5,
      );
    let best = { x: 0, z: 0, h: Infinity };
    for (let x = h.x - 900; x <= h.x + 900; x += 8)
      for (let z = h.z - 900; z <= h.z + 900; z += 8) {
        const y = w.height(x, z);
        if (y < best.h && wet(x, z)) best = { x, z, h: y };
      }
    return best;
  });
  expect(lake.h).toBeLessThan(0);
  await teleport(page, lake.x, lake.z, 0, 300);
  await waitForChunks(page);
  await hold(page, null);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.hud-message')).toContainText('🏝️');
  await page.waitForTimeout(4000);
  const low = await hero(page);
  expect(low.alt ?? 0).toBeGreaterThan(1.5);
  expect(low.alt ?? 0).toBeLessThan(5);
  await shot(page, 'fly-08-over-the-lake');
  expect(errors).toEqual([]);
});
