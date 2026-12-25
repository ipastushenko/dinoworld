import { expect, test } from '@playwright/test';

import {
  approach,
  chunkCount,
  facing,
  findBiome,
  findBuilding,
  landmarks,
  measureFps,
  openGame,
  shot,
  sim,
  skipTime,
  state,
  teleport,
  waitForChunks,
} from './helpers';

const DAY = 600;

test(
  'huge world: streaming chunks, roofs, salvage, biomes, night, save',
  { tag: '@critical' },
  async ({ page }) => {
    test.setTimeout(900_000);
    const errors = await openGame(page);
    await page.waitForTimeout(1500);
    await shot(page, '01-start');

    const fps = await measureFps(page);
    console.log(`FPS (software WebGL): ${fps.toFixed(1)}`);
    // Only "it draws at all": software WebGL in the test container gives 0.2–0.6 on a good day.
    expect(fps).toBeGreaterThan(0.1);

    // Walking and running.
    // Speeds are measured in game time: in the software renderer one frame can take seconds.
    const road = (await landmarks(page)).roads[0] ?? [];
    const [ra, rb] = [road[2], road[3]];
    expect(ra && rb).toBeTruthy();
    if (!ra || !rb) return;
    const speed = async (keys: string[]) => {
      await teleport(page, ra.x, ra.z, facing(ra, rb), 500);
      const a = await sim(page);
      for (const k of keys) await page.keyboard.down(k);
      // Hold the keys until the hero has gone a few metres (frames can be very slow here).
      await page.waitForFunction(
        ([x, z]) => {
          const s = (window.__dino?.sim as () => { hero: { x: number; z: number } })();
          return Math.hypot(s.hero.x - x, s.hero.z - z) > 6;
        },
        [a.hero.x, a.hero.z] as const,
        { timeout: 60_000 },
      );
      for (const k of keys) await page.keyboard.up(k);
      const b = await sim(page);
      return Math.hypot(b.hero.x - a.hero.x, b.hero.z - a.hero.z) / (b.time - a.time);
    };
    const walkSpeed = await speed(['KeyW']);
    await shot(page, '02-walked');
    const runSpeed = await speed(['ShiftLeft', 'KeyW']);
    console.log(`walk ${walkSpeed.toFixed(1)} m/s, run ${runSpeed.toFixed(1)} m/s`);
    expect(walkSpeed).toBeGreaterThan(1.5);
    expect(runSpeed).toBeGreaterThan(walkSpeed * 1.4);

    // An abandoned house with a roof, from outside.
    const house = await findBuilding(page, 'house');
    expect(house).not.toBeNull();
    if (!house) return;
    const b = house.building;
    const outside = { x: b.x + 3, z: b.z + b.doorSide * (b.d / 2 + 7) };
    await teleport(page, outside.x, outside.z, facing(outside, b), 3000);
    await waitForChunks(page);
    await shot(page, '03-house-roof');

    // Inside: the roof fades, the camera looks from above. Open a box, take debris.
    const box = house.boxes[0];
    const pile = house.debris[0];
    expect(box && pile).toBeTruthy();
    if (!box || !pile) return;
    const before = await state(page);
    const atBox = { x: box.x, z: box.z + b.doorSide * 1 };
    await teleport(page, atBox.x, atBox.z, facing(atBox, box), 2500);
    await shot(page, '04-inside-box');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(500);
    expect((await state(page)).darts).toBe(before.darts + box.darts);
    const atPile = { x: pile.x, z: pile.z + b.doorSide * 1 };
    await teleport(page, atPile.x, atPile.z, facing(atPile, pile), 800);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(500);
    const afterPile = await state(page);
    expect(afterPile.planks).toBe(before.planks + pile.planks);
    await shot(page, '05-debris-taken');

    // An abandoned centre.
    const center = await findBuilding(page, 'center');
    expect(center).not.toBeNull();
    if (!center) return;
    const c = center.building;
    const centerView = { x: c.x - c.w / 4, z: c.z + c.doorSide * (c.d / 2 + 9) };
    await teleport(page, centerView.x, centerView.z, facing(centerView, c), 2500);
    await waitForChunks(page);
    await shot(page, '06-center');

    // Biomes.
    let n = 7;
    for (const biome of ['lake', 'pine', 'meadow', 'rocky']) {
      const p = await findBiome(page, biome);
      expect(p, biome).not.toBeNull();
      if (!p) continue;
      const from = { x: p.x - 14, z: p.z - 14 };
      await teleport(page, from.x, from.z, facing(from, p), 2000);
      await waitForChunks(page);
      await page.waitForTimeout(1000);
      await shot(page, `${String(n++).padStart(2, '0')}-${biome}`);
    }

    // A long trip: 1.2 km away, chunks keep streaming and old ones are dropped.
    const counts: number[] = [];
    for (let x = 100; x <= 1200; x += 100) {
      await teleport(page, x, 40, Math.PI / 2, 300);
      counts.push(await chunkCount(page));
    }
    await waitForChunks(page);
    await page.waitForTimeout(1500);
    console.log(`chunks while travelling: ${counts.join(', ')}`);
    expect(Math.max(...counts)).toBeLessThan(60);
    await shot(page, '11-far-away');

    // Places: a poachers' camp and the dark city.
    const marks = await landmarks(page);
    const camp = marks.camps[0];
    expect(camp).toBeDefined();
    if (!camp) return;
    const campView = approach(marks.home, camp, 12);
    await teleport(page, campView.x, campView.z, facing(campView, camp), 2500);
    await waitForChunks(page);
    await shot(page, '12-camp');
    const darkView = approach(marks.home, marks.dark, 30);
    await teleport(page, darkView.x, darkView.z, facing(darkView, marks.dark), 2500);
    await waitForChunks(page);
    await shot(page, '13-dark-city');

    // Evening and night.
    const time = (await sim(page)).time;
    const toHour = (h: number) => (((h - 8 + 24) % 24) * DAY) / 24 - (time % DAY);
    const forest = await findBiome(page, 'forest');
    if (forest) await teleport(page, forest.x, forest.z, 0.6, 500);
    await skipTime(page, ((toHour(19) % DAY) + DAY) % DAY);
    await waitForChunks(page);
    await page.waitForTimeout(1500);
    await shot(page, '14-evening');
    await skipTime(page, DAY / 8);
    await page.waitForTimeout(1500);
    await shot(page, '15-night');
    await skipTime(page, DAY / 2);

    // Save and reload: the hero is where they were, the bag is the same.
    const here = (await sim(page)).hero;
    await page.evaluate(() => {
      (window.__dino?.save as () => void)();
    });
    await page.reload();
    await page.waitForFunction(() => typeof window.__dino?.sim === 'function');
    await waitForChunks(page);
    const restored = (await sim(page)).hero;
    expect(Math.hypot(restored.x - here.x, restored.z - here.z)).toBeLessThan(1);
    expect((await state(page)).planks).toBe(afterPile.planks);
    await page.waitForTimeout(1500);
    await shot(page, '16-after-reload');

    // Enter the home city.
    const gate = marks.home.gate;
    await teleport(page, gate.x + 1.5, gate.z, -Math.PI / 2, 800);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(800);
    expect((await state(page)).screen).toBe('city');
    await shot(page, '17-city');
    await page.keyboard.press('Escape');
    await expect(page.locator('.city')).toBeHidden();

    // ---------- The research camp: walk in through the gate, E at a tent opens it ----------
    const home = (await landmarks(page)).home;
    const campOut = { x: home.gate.x + 4, z: home.gate.z };
    await teleport(page, campOut.x, campOut.z, facing(campOut, home), 1500);
    await shot(page, '20-camp-gate');
    const startX = (await sim(page)).hero.x;
    await page.keyboard.down('KeyW');
    await page.waitForFunction(
      (x) => (window.__dino?.sim as () => { hero: { x: number } })().hero.x < x,
      home.x + home.half - 2,
      { timeout: 60_000 },
    );
    await page.keyboard.up('KeyW');
    expect((await sim(page)).hero.x).toBeLessThan(startX - 5);
    await shot(page, '21-camp-inside');
    const tents = await page.evaluate(
      () =>
        (
          window.__dino?.world as {
            camp: {
              tents: { tab: string; x: number; z: number; front: { x: number; z: number } }[];
            };
          }
        ).camp.tents,
    );
    const shop = tents.find((t) => t.tab === 'shop');
    expect(shop).toBeTruthy();
    if (!shop) return;
    await teleport(page, shop.front.x, shop.front.z, facing(shop.front, shop), 1200);
    await expect(page.locator('.hud-prompt')).toContainText('shop tent', { timeout: 30_000 });
    await page.keyboard.press('KeyE');
    await expect(page.locator('.city .tents button[aria-pressed="true"]')).toContainText('Shop', {
      timeout: 30_000,
    });
    await shot(page, '22-camp-shop-tent');
    await page.keyboard.press('Escape');
    await expect(page.locator('.city')).toBeHidden();
    // The gate opens the quest tent.
    await teleport(page, home.gate.x + 1, home.gate.z, Math.PI * 1.5, 1000);
    await page.keyboard.press('KeyE');
    await expect(page.locator('.city .tents button[aria-pressed="true"]')).toContainText('Quests', {
      timeout: 30_000,
    });
    await page.keyboard.press('Escape');

    expect(errors).toEqual([]);
  },
);
