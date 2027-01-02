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
 *   docker compose run --rm -e LOOK=1 [-e LOOK_ONLY=fire] e2e npx playwright test e2e/look.spec.ts
 */
const DIR = `notes/graphics/look/${process.env.LOOK_TAG ?? 'now'}`;
/** LOOK_ONLY=fire takes only the pictures whose names hold that word (quick tries). */
const ONLY = process.env.LOOK_ONLY ?? '';
const wanted = (name: string) => !ONLY || name.includes(ONLY);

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
  if (!wanted(name)) return;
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
      if (!wanted(`biome-${biome}`)) continue;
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
      // From the side and a little away: the hero does not stand in front of the fire.
      await standAndShoot(page, fire.x - 3.5, fire.z - 3.5, Math.PI / 4, `camp-fire-${time}`);
      if (camp) await standAndShoot(page, camp.x + 2.4, camp.z - 6, 0, `poachers-${time}`);
      for (const b of buildings)
        await standAndShoot(page, b.at.x, b.at.z - 14, 0, `${b.name}-${time}`);
    }

    // Walking off and back to the fire at night builds no new shader.
    const before = await programs(page);
    await teleport(page, fire.x + 200, fire.z, 0, 1500);
    await standAndShoot(page, fire.x - 4, fire.z - 3, 0.9, 'camp-fire-night-close');
    const after = await programs(page);
    expect(after, `shader programs ${before} -> ${after}`).toBeLessThanOrEqual(before + 1);

    console.log(`fps: ${fps.join(', ')}`);
    expect(errors.filter((e) => /webgl|shader|gl_/i.test(e))).toEqual([]);
  });

  test('ruins of every land and the crates, full and empty', async ({ page }) => {
    test.setTimeout(900_000);
    test.skip(!wanted('ruin') && !wanted('crate'), 'not in LOOK_ONLY');
    const errors = await openGame(page, { quality: 'ultra' });
    await page.waitForTimeout(2000);
    interface B extends P {
      id: string;
      kind: string;
      style: string;
      d: number;
      doorSide: number;
    }
    // One ruin of each style, nearest to the middle of the world.
    const ruins = await page.evaluate(() => {
      const w = window.__dino?.world as {
        chunk: (cx: number, cz: number) => { buildings: B[] };
      };
      const found = new Map<string, B>();
      for (let r = 0; r < 26; r++)
        for (let cx = -r; cx <= r; cx++)
          for (let cz = -r; cz <= r; cz++) {
            if (Math.max(Math.abs(cx), Math.abs(cz)) !== r) continue;
            for (const b of w.chunk(cx, cz).buildings)
              if (b.kind === 'house' && !found.has(b.style)) found.set(b.style, b);
          }
      return [...found.values()];
    });
    expect(ruins.length).toBeGreaterThan(3);
    const front = (b: B, away: number) => {
      const z = b.z + b.doorSide * (b.d / 2 + away);
      return { x: b.x + 3, z, angle: Math.atan2(-3, b.z - z) };
    };
    for (const time of ['day', 'night'] as const) {
      if (time === 'night') await skipTime(page, 13 * 25);
      for (const b of ruins) {
        const at = front(b, 9);
        await standAndShoot(page, at.x, at.z, at.angle, `ruin-${b.style}-${time}`);
      }
    }
    await skipTime(page, 11 * 25);

    // Crates: a centre (wooden crates, cases and the golden chest) and a ruin (stone caskets).
    for (const kind of ['center', 'lab', 'house']) {
      const found = await findBuilding(page, kind);
      if (!found) continue;
      const b = found.building as B;
      for (const [i, box] of (found.boxes as (P & { gold?: boolean })[]).entries()) {
        if (i > 2) break;
        const name = `crate-${kind}-${i}${box.gold ? '-gold' : ''}`;
        // Inside, a little towards the door, looking at it (the roof fades, the camera is high).
        const at = { x: box.x + 1.6, z: box.z + b.doorSide * 3.2 };
        const look = Math.atan2(box.x - at.x, box.z - at.z);
        await standAndShoot(page, at.x, at.z, look, `${name}-full`);
        // Step up to it and open it (E), then back off and look again.
        await teleport(page, box.x, box.z + b.doorSide, look, 1500);
        await page.keyboard.press('KeyE');
        await page.waitForTimeout(800);
        await standAndShoot(page, at.x, at.z, look, `${name}-empty`);
      }
    }
    expect(errors.filter((e) => /webgl|shader|gl_/i.test(e))).toEqual([]);
  });

  test('atmosphere: morning mist, cloud shadows, glowing mushrooms, dust', async ({ page }) => {
    test.skip(!wanted('atmo'), 'not in LOOK_ONLY');
    test.setTimeout(600_000);
    const errors = await openGame(page, { quality: 'ultra' });
    await page.waitForTimeout(1500);
    const hold = (input: object | null) =>
      page.evaluate((i) => {
        (window.__dino?.hold as (x: object | null) => void)(i);
      }, input);
    // Noon: shadows of clouds on a meadow, seen from a little hill of the camera.
    const meadow = await findBiome(page, 'meadow');
    if (meadow) {
      await skipTime(page, 4 * 25);
      await standAndShoot(page, meadow.x, meadow.z, 0.6, 'atmo-clouds-noon');
    }
    // Running in the desert kicks up dust.
    const desert = await findBiome(page, 'desert');
    if (desert) {
      await teleport(page, desert.x, desert.z, 0, 500);
      await waitForChunks(page);
      await hold({ forward: 1, run: true });
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `${DIR}/atmo-dust.png` });
      await hold(null);
    }
    // Night in the jungle: glowing mushrooms and fireflies.
    const jungle = await findBiome(page, 'jungle');
    await skipTime(page, 10 * 25);
    if (jungle) await standAndShoot(page, jungle.x, jungle.z, 0.3, 'atmo-jungle-night');
    // Dawn by a lake: the mist lies low over the water and the hollows.
    const lake = await findBiome(page, 'lake');
    await skipTime(page, 8 * 25);
    if (lake) await standAndShoot(page, lake.x - 30, lake.z - 30, Math.PI / 4, 'atmo-mist-dawn');
    expect(errors.filter((e) => /webgl|shader|gl_/i.test(e))).toEqual([]);
  });

  test('the volcano: at rest and erupting, by day and at night', async ({ page }) => {
    test.skip(!wanted('volcano'), 'not in LOOK_ONLY');
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const shots: [string, string][] = [
      ['rest-day', ''],
      ['erupt-day', '&erupt'],
      ['rest-night', '&night'],
      ['erupt-night', '&night&erupt'],
    ];
    for (const [name, query] of shots) {
      await page.goto(`/?gallery=volcano${query}`);
      await page.locator('.gallery canvas').waitFor();
      await page.waitForTimeout(query.includes('erupt') ? 9000 : 2500);
      await page.screenshot({ path: `${DIR}/volcano-${name}.png` });
    }
    expect(errors.filter((e) => /webgl|shader|gl_/i.test(e))).toEqual([]);
  });

  test('the land: every biome, a river with a bridge and home, by day and at night', async ({
    page,
  }) => {
    test.skip(!wanted('land'), 'not in LOOK_ONLY');
    test.setTimeout(600_000);
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto('/?gallery=land');
    await page.locator('.gallery canvas').waitFor();
    await page.waitForFunction(() => window.__land !== undefined);
    const names = await page.evaluate(() => window.__land?.spots().map((s) => s.name) ?? []);
    for (const hour of [11, 19.2, 22]) {
      await page.evaluate((h) => window.__land?.hour(h), hour);
      for (let i = 0; i < names.length; i++) {
        // The sunset only on foot, in each place.
        if (hour === 19.2 && !names[i]?.startsWith('walk-')) continue;
        await page.evaluate((k) => window.__land?.go(k), i);
        await page.waitForTimeout(300);
        await page.waitForFunction(() => window.__land?.settled(), null, { timeout: 60_000 });
        await page.waitForTimeout(600);
        await page.screenshot({
          path: `${DIR}/land-${names[i]}-${hour < 18 ? 'day' : hour < 21 ? 'sunset' : 'night'}.png`,
        });
      }
    }
    expect(errors.filter((e) => /webgl|shader|gl_|error/i.test(e))).toEqual([]);
  });

  test('the air: rain, a storm, fog and a rainbow over the places', async ({ page }) => {
    test.skip(!wanted('air'), 'not in LOOK_ONLY');
    test.setTimeout(300_000);
    for (const weather of ['rain', 'storm', 'fog', 'cloudy', 'rainbow']) {
      const link = weather === 'rainbow' ? 'rainbow' : `weather=${weather}`;
      await page.goto(`/?gallery=land&hour=${weather === 'rainbow' ? 16 : 11}&${link}`);
      await page.locator('.gallery canvas').waitFor();
      await page.waitForFunction(() => window.__land !== undefined);
      const names = await page.evaluate(() => window.__land?.spots().map((s) => s.name) ?? []);
      for (const place of ['walk-forest', 'walk-meadow', 'biome-snow']) {
        const i = names.indexOf(place);
        if (i < 0) continue;
        await page.evaluate((k) => window.__land?.go(k), i);
        await page.waitForTimeout(300);
        await page.waitForFunction(() => window.__land?.settled(), null, { timeout: 60_000 });
        await page.waitForTimeout(800);
        await page.screenshot({ path: `${DIR}/air-${weather}-${place}.png` });
      }
    }
  });

  test('the dig sites: easy, middle and hard', async ({ page }) => {
    test.skip(!wanted('digs'), 'not in LOOK_ONLY');
    await page.goto('/?gallery=digs');
    await page.locator('.gallery canvas').waitFor();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${DIR}/digs-gallery.png` });
  });

  test('the museum: the rotunda and the halls, closed and repaired', async ({ page }) => {
    test.skip(!wanted('museum'), 'not in LOOK_ONLY');
    test.setTimeout(600_000);
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const shots: [string, string][] = [
      ['entrance', 'at=entrance'],
      ['entrance-repaired', 'at=entrance&open'],
      ['rotunda', 'at=rotunda'],
      ['rotunda-repaired', 'at=rotunda&open'],
      ['predators-closed', 'at=predators'],
      ...(
        [
          'predators',
          'longnecks',
          'horned',
          'duckbills',
          'small',
          'sky',
          'sea',
          'neighbours',
          'fossils',
          'expedition',
        ] as const
      ).map((h): [string, string] => [h, `at=${h}&open`]),
      ...(
        [
          'predators',
          'longnecks',
          'horned',
          'duckbills',
          'small',
          'sky',
          'sea',
          'neighbours',
          'fossils',
          'expedition',
        ] as const
      ).map((h): [string, string] => [`${h}-deep`, `at=${h}&open&deep=7`]),
      ['figures-predators', 'at=predators&open&deep=7&bones=all'],
      ['figures-longnecks', 'at=longnecks&open&deep=5&bones=all'],
      ['figures-horned', 'at=horned&open&deep=4&bones=all'],
      ['figures-small', 'at=small&open&deep=4&bones=all'],
      ['figures-sky', 'at=sky&open&deep=5&bones=all'],
      ['figures-sea', 'at=sea&open&deep=4&bones=all'],
      ['figures-rising', 'at=duckbills&open&deep=4&grow'],
      ['rotunda-up', 'at=dome&pitch=0.9'],
      ['rotunda-repaired-up', 'at=dome&open&pitch=0.9'],
      ['rotunda-high', 'at=rotunda&open&quality=high'],
      ['rotunda-low', 'at=rotunda&open&quality=low'],
    ];
    for (const [name, query] of shots) {
      await page.goto(`/?gallery=museum&${query}`);
      await page.locator('.gallery canvas').waitFor();
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${DIR}/museum-${name}.png` });
    }
    expect(errors.filter((e) => /webgl|shader|gl_|error/i.test(e))).toEqual([]);
  });

  test('the torches: their fire up close from the sides, and a row of moments', async ({
    page,
  }) => {
    test.skip(!wanted('torch') && !wanted('museum'), 'not in LOOK_ONLY');
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const shots: [string, string][] = [
      ['front', 'view=front'],
      ['side', 'view=side'],
      ['up', 'view=up'],
      ['far', 'view=far'],
      ['low', 'view=front&quality=low'],
      // The same fire a moment after another, to see it move.
      ...[0.0, 0.15, 0.3, 0.45, 0.6, 0.75].map((t): [string, string] => [
        `t${t.toFixed(2)}`,
        `view=front&t=${String(12 + t)}`,
      ]),
    ];
    for (const [name, query] of shots) {
      await page.goto(`/?gallery=torch&${query}`);
      await page.locator('.gallery canvas').waitFor();
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `${DIR}/torch-${name}.png` });
    }
    expect(errors.filter((e) => /webgl|shader|gl_|error/i.test(e))).toEqual([]);
  });

  test('the museum in the valley: its broken front from afar and at the door', async ({ page }) => {
    test.skip(!wanted('facade'), 'not in LOOK_ONLY');
    test.setTimeout(180_000);
    const errors = await openGame(page, { quality: 'ultra' });
    const m = await page.evaluate(
      () =>
        (
          window.__dino?.world as {
            landmarks: { museum: { x: number; z: number; face: P; door: P } };
          }
        ).landmarks.museum,
    );
    for (const [name, back, side] of [
      ['facade-far', 45, 14],
      ['facade-door', 14, 4],
    ] as const) {
      const at = {
        x: m.door.x + m.face.x * back + m.face.z * side,
        z: m.door.z + m.face.z * back + m.face.x * side,
      };
      await standAndShoot(page, at.x, at.z, Math.atan2(m.x - at.x, m.z - at.z), name);
    }
    expect(errors.filter((e) => /webgl|shader|gl_/i.test(e))).toEqual([]);
  });

  test('the volcano in the game: from afar and erupting near by', async ({ page }) => {
    test.skip(!wanted('volcano'), 'not in LOOK_ONLY');
    test.setTimeout(300_000);
    const errors = await openGame(page, { quality: 'ultra' });
    await page.waitForTimeout(1500);
    const volcanoes = await page.evaluate(() =>
      (window.__dino?.volcanoes as () => { x: number; z: number; y: number }[])(),
    );
    const v = volcanoes.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
    expect(v).toBeDefined();
    if (!v) return;
    // About 900 m away, looking at it: the smoke column over the land.
    const far = { x: v.x - 640, z: v.z - 640 };
    const look = Math.atan2(v.x - far.x, v.z - far.z);
    await page.evaluate(() => {
      (window.__dino?.erupt as () => void)();
    });
    await standAndShoot(page, far.x, far.z, look, 'volcano-far');
    // On its foot, erupting.
    const near = { x: v.x - 215, z: v.z - 215 };
    await teleport(page, near.x, near.z, look, 2000);
    await waitForChunks(page);
    await page.evaluate(() => {
      if (window.__dino) window.__dino.lookUp = 3.5;
    });
    await page.evaluate(() => {
      (window.__dino?.erupt as () => void)();
    });
    await page.waitForTimeout(12_000);
    await page.screenshot({ path: `${DIR}/volcano-near.png` });
    await skipTime(page, 12 * 25);
    await page.evaluate(() => {
      (window.__dino?.erupt as () => void)();
    });
    await page.waitForTimeout(12_000);
    await page.screenshot({ path: `${DIR}/volcano-near-night.png` });
    await expect(page.locator('.hud-message')).toContainText('🌋');
    expect(errors.filter((e) => /webgl|shader|gl_/i.test(e))).toEqual([]);
  });

  test("the towns in the game: a farm with every building, the Dark Town, a poachers' camp", async ({
    page,
  }) => {
    test.skip(!wanted('towns'), 'not in LOOK_ONLY');
    test.setTimeout(400_000);
    const errors = await openGame(page, { quality: 'ultra' });
    const marks = await page.evaluate(
      () =>
        (
          window.__dino?.world as {
            landmarks: {
              farm: { rect: { minX: number; maxX: number; minZ: number; maxZ: number } };
              dark: { x: number; z: number; half: number; gate: P };
              camps: P[];
            };
          }
        ).landmarks,
    );
    const farm = await page.evaluate(() => (window.__dino?.state as () => { farm: object })().farm);
    await page.evaluate((f) => {
      (window.__dino?.give as (x: unknown) => void)({
        coins: 99999,
        planks: 9999,
        metal: 9999,
        veg: 99,
        food: 99,
        farm: { ...f, stars: 7 },
      });
    }, farm);
    const all: [string, number, number][] = [
      ['penPlants', 1, 1],
      ['penMeat', 7, 1],
      ['penPool', 13, 1],
      ['garden', 1, 8],
      ['trough', 5, 8],
      ['incubator', 7, 8],
      ['pond', 10, 8],
      ['tree', 15, 8],
      ['flowers', 16, 8],
      ['lantern', 17, 8],
      ['path', 18, 8],
      ['playground', 1, 12],
      ['kassa', 4, 12],
      ['fountain', 7, 12],
      ['statue', 10, 12],
      ['arch', 13, 12],
      ['dinoFountain', 1, 15],
      ['tower', 5, 15],
      ['lab', 8, 15],
      ['pump', 12, 15],
      ['autoFeeder', 15, 15],
    ];
    for (const [kind, i, j] of all)
      await page.evaluate(
        (a) => {
          (window.__dino?.dispatch as (x: unknown) => void)(a);
        },
        { type: 'build', kind, i, j, rot: 0 },
      );
    const r = marks.farm.rect;
    const cx = (r.minX + r.maxX) / 2;
    await standAndShoot(page, cx, r.maxZ + 6, Math.PI, 'towns-farm-front');
    await standAndShoot(page, cx, (r.minZ + r.maxZ) / 2 + 6, Math.PI, 'towns-farm-inside');
    await skipTime(page, 12 * 25);
    await standAndShoot(page, cx, r.maxZ + 6, Math.PI, 'towns-farm-night');
    await skipTime(page, 12 * 25);
    const d = marks.dark;
    const out = { x: d.gate.x + (d.gate.x - d.x) * 0.8, z: d.gate.z + (d.gate.z - d.z) * 0.8 };
    await standAndShoot(page, out.x, out.z, Math.atan2(d.x - out.x, d.z - out.z), 'towns-dark');
    const c = marks.camps[0];
    if (c) await standAndShoot(page, c.x + 9, c.z + 9, Math.atan2(-9, -9), 'towns-poachers');
    expect(errors.filter((e) => /webgl|shader|gl_/i.test(e))).toEqual([]);
  });

  test('the gallery of all shapes', async ({ page }) => {
    test.skip(!wanted('gallery'), 'not in LOOK_ONLY');
    for (const cls of ['tree', 'bush', 'rock', 'medium', 'small', 'crates', 'rooms', 'town']) {
      await page.goto(`/?gallery=${cls}`);
      await page.locator('.gallery canvas').waitFor();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${DIR}/gallery-${cls}.png` });
    }
  });
});
