import { expect, test, type Page } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

interface Fs {
  mkdirSync: (path: string, options: { recursive: boolean }) => void;
  writeFileSync: (path: string, text: string) => void;
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;

/**
 * The jungle scene (?scene=jungle), one round of pictures and speed, on demand (JUNGLE=1):
 * fixed spots on "Beautiful" at the parent's screen (2560×1240 at 1.5), then a walk along the
 * path and a flight (circles at 18 and 40 m, a dash to the volcano, landing) with frame times.
 * Pictures and numbers go to notes/jungle/<JUNGLE_ROUND>/ (default "dev").
 *
 *   docker compose run --rm -e JUNGLE=1 -e JUNGLE_ROUND=round-1 e2e npx playwright test jungleLook
 *
 * JUNGLE_ONLY=water takes only the pictures whose names hold that word; JUNGLE_PERF=0 skips
 * the measuring.
 */
const DIR = `notes/jungle/${process.env.JUNGLE_ROUND ?? 'dev'}`;
const ONLY = new RegExp(process.env.JUNGLE_ONLY ?? '');
const QUALITY = process.env.JUNGLE_QUALITY ?? 'ultra';

interface Spot {
  name: string;
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  mode?: 'walk' | 'fly' | 'free';
  y?: number;
  flyHeight?: number;
  time?: 'day' | 'sunset' | 'night';
}

/** Yaw that looks from one point to another (the scene looks along -z at yaw 0). */
const toward = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));

const SPOTS: Spot[] = [
  { name: '01-path', x: -4, z: 58, yaw: toward(-4, 58, 8, 0), pitch: -0.04 },
  { name: '02-clearing', x: 13, z: 7, yaw: toward(13, 7, -12, -10), pitch: 0.1 },
  { name: '03-water', x: -12, z: 44, yaw: toward(-12, 44, -26, 30), pitch: -0.12 },
  {
    name: '04-height-18',
    x: 40,
    z: 80,
    yaw: toward(40, 80, 0, 0),
    pitch: -0.38,
    mode: 'fly',
    flyHeight: 18,
  },
  { name: '05-sunset', x: 12, z: 8, yaw: toward(12, 8, -26, 30), pitch: 0.02, time: 'sunset' },
  { name: '06-night', x: -4, z: 58, yaw: toward(-4, 58, 8, 0), pitch: 0.02, time: 'night' },
  { name: '07-arch-from-river', x: 150, z: 60, yaw: toward(150, 60, 270, -110), pitch: 0.12 },
  {
    name: '08-volcano-from-air',
    x: 60,
    z: 60,
    yaw: toward(60, 60, -330, -330),
    pitch: -0.15,
    mode: 'fly',
    flyHeight: 40,
  },
  {
    name: '09-arch-close',
    x: 200,
    z: -40,
    yaw: toward(200, -40, 270, -110),
    pitch: 0.25,
    mode: 'free',
    y: 30,
  },
  {
    name: '10-arch-air',
    x: 270,
    z: 20,
    yaw: toward(270, 20, 270, -110),
    pitch: -0.3,
    mode: 'free',
    y: 90,
  },
  { name: '11-giant-tree', x: 16, z: 8, yaw: toward(16, 8, -12, -10), pitch: 0.32 },
  { name: '12-in-forest', x: -60, z: 70, yaw: toward(-60, 70, -120, 20), pitch: 0.02 },
  {
    name: '13-canopy-air',
    x: 0,
    z: 120,
    yaw: toward(0, 120, 100, -150),
    pitch: -0.3,
    mode: 'fly',
    flyHeight: 18,
  },
];

/**
 * Pictures of the dinosaurs where they are just then: the eye `dist` metres off, at `az`
 * round from the animal's front (0 face on), `up` metres over its ground, looking at a point
 * `aim` metres over its ground.
 */
interface DinoShot {
  name: string;
  dino: string;
  dist: number;
  az: number;
  up: number;
  aim: number;
  wait?: number;
  time?: 'day' | 'sunset' | 'night';
  perch?: boolean;
  /** Let the animals move while the picture is set up (a roar, a take-off). */
  live?: boolean;
}

const DINO_SHOTS: DinoShot[] = [
  // Along the trails (kept free of plants), so nothing stands between.
  { name: '14-rex-stream', dino: 'rex-stream', dist: 24, az: 0.25, up: 3, aim: 3 },
  {
    name: '15-rex-roar',
    dino: 'rex-stream',
    dist: 15,
    az: 0,
    up: 2.5,
    aim: 4,
    wait: 2600,
    live: true,
  },
  { name: '16-diplodocus', dino: 'diplodocus', dist: 38, az: 1.1, up: 3, aim: 6 },
  // The herd: three grown ones and two young in between, one behind another.
  { name: '16d-herd', dino: 'diplodocus-3', dist: 16, az: Math.PI - 0.25, up: 5, aim: 5 },
  { name: '16e-diplo-young', dino: 'diplodocus-young-1', dist: 13, az: 0.9, up: 1.5, aim: 2.5 },
  // The long-neck's feeding tree, from the side of its low bough.
  { name: '16b-feed-tree', dino: 'feed-tree-0', dist: 17, az: 0.7, up: 2, aim: 8 },
  { name: '16c-feed-bough', dino: 'feed-tree-0', dist: 9, az: 1.3, up: 1.5, aim: 10 },
  { name: '14b-rex-young', dino: 'rex-young', dist: 11, az: 0.2, up: 2, aim: 2 },
  { name: '17-rex-volcano', dino: 'rex-volcano', dist: 15, az: 0, up: 3, aim: 4 },
  { name: '18-pteros-sky', dino: 'ptero-0', dist: 5, az: Math.PI + 0.4, up: -2.5, aim: 0 },
  { name: '19-prints-above', dino: 'rex-stream', dist: 16, az: Math.PI, up: 16, aim: 0 },
  { name: '20-pteros-arch', dino: 'ptero-1', dist: 7, az: 0.6, up: 1.5, aim: 0.3, perch: true },
  // The second flock on the giant tree's branches.
  { name: '20b-pteros-tree', dino: 'ptero-5', dist: 9, az: 1.6, up: -1.5, aim: 0.3, perch: true },
  { name: '20c-giant-flock', dino: 'ptero-4', dist: 30, az: 0.4, up: -22, aim: 0, perch: true },
  {
    name: '21-pteros-takeoff',
    dino: 'ptero-1',
    dist: 14,
    az: 0.6,
    up: 2,
    aim: 2,
    wait: 1200,
    live: true,
  },
  {
    name: '22-diplodocus-sunset',
    dino: 'diplodocus',
    dist: 45,
    az: -1.2,
    up: 4,
    aim: 7,
    time: 'sunset',
  },
  { name: '23-rex-night', dino: 'rex-stream', dist: 22, az: 0.3, up: 3, aim: 3, time: 'night' },
];

async function shootDino(page: Page, s: DinoShot) {
  if (s.perch) {
    await page.evaluate(() => window.__jungle?.perchFlock());
    // The rig stands on its seat at its next frame.
    await page.waitForTimeout(500);
  }
  await page.evaluate((on) => window.__jungle?.pauseDinos(on), !s.live);
  await page.evaluate((shot) => {
    const j = window.__jungle;
    const d = j?.dinos().find((a) => a.name === shot.dino);
    if (!j || !d) return;
    const a = d.heading + shot.az;
    const x = d.x + Math.sin(a) * shot.dist;
    const z = d.z + Math.cos(a) * shot.dist;
    j.setTime(shot.time ?? 'day', true);
    j.setView({
      x,
      z,
      y: d.y + shot.up,
      yaw: Math.atan2(-(d.x - x), -(d.z - z)),
      pitch: Math.atan2(shot.aim - shot.up, shot.dist),
      mode: 'free',
      air: 0,
    });
  }, s);
  await page.waitForTimeout(800);
  await settle(page);
  await page.waitForTimeout(s.wait ?? 1200);
  await page.screenshot({ path: `${DIR}/${s.name}.png` });
  await page.evaluate(() => window.__jungle?.pauseDinos(false));
}

interface Recorded {
  frames: number;
  avg: number;
  p95: number;
  max: number;
  fps: number;
  calls: number;
  callsMax: number;
  triangles: number;
  trianglesMax: number;
}

const api = (page: Page) => page.evaluate(() => Boolean(window.__jungle?.ready()));

async function settle(page: Page) {
  await page.waitForFunction(() => window.__jungle?.settled() === true, null, { timeout: 30_000 });
}

async function shoot(page: Page, s: Spot) {
  await page.evaluate((spot) => {
    const j = window.__jungle;
    if (!j) return;
    j.setTime(spot.time ?? 'day', true);
    j.setView({
      x: spot.x,
      z: spot.z,
      yaw: spot.yaw,
      pitch: spot.pitch,
      mode: spot.mode ?? 'walk',
      air: spot.mode === 'fly' ? 1 : 0,
      flyHeight: spot.flyHeight ?? 18,
      ...(spot.y !== undefined ? { y: spot.y } : { y: spot.mode === 'fly' ? 40 : 3 }),
    });
  }, s);
  await page.waitForTimeout(800);
  await settle(page);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${DIR}/${s.name}.png` });
}

async function measureTour(page: Page, name: string, seconds: number): Promise<Recorded> {
  await page.evaluate((n) => {
    const j = window.__jungle;
    j?.setTime('day', true);
    j?.tour(n);
  }, name);
  // The jump to the trip's start builds new land; measuring starts once it is there.
  await page.waitForTimeout(500);
  await settle(page);
  await page.evaluate(() => window.__jungle?.startRecording());
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    await page.waitForTimeout(1000);
    if (!(await page.evaluate(() => window.__jungle?.touring() ?? false))) break;
  }
  console.log(name, JSON.stringify(await page.evaluate(() => window.__jungle?.info())));
  return page.evaluate(() => {
    const j = window.__jungle;
    j?.stopTour();
    return j?.stopRecording() as Recorded;
  });
}

test.describe('the jungle scene (pictures and speed)', () => {
  test.skip(!process.env.JUNGLE, 'only on demand: JUNGLE=1');
  test.use({ viewport: { width: 1707, height: 827 }, deviceScaleFactor: 1.5 });

  test('one round', async ({ page }) => {
    test.setTimeout(600_000);
    const fs = await nodeFs();
    fs.mkdirSync(DIR, { recursive: true });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/?scene=jungle&quality=${QUALITY}${process.env.JUNGLE_URL ?? ''}`);
    await expect.poll(() => api(page), { timeout: 120_000 }).toBe(true);

    for (const s of SPOTS) if (ONLY.test(s.name)) await shoot(page, s);
    for (const s of DINO_SHOTS) if (ONLY.test(s.name)) await shootDino(page, s);
    console.log(JSON.stringify(await page.evaluate(() => window.__jungle?.dinos())));

    if (process.env.JUNGLE_PERF !== '0') {
      const walk = await measureTour(page, 'walk', 30);
      const fly = await measureTour(page, 'fly', 60);
      const line = (n: string, r: Recorded) =>
        `| ${n} | ${r.fps.toFixed(1)} | ${r.avg.toFixed(2)} | ${r.p95.toFixed(2)} | ${r.max.toFixed(1)} | ${r.calls.toFixed(0)} (max ${r.callsMax}) | ${(r.trianglesMax / 1e6).toFixed(2)} M |`;
      const report = [
        `# Jungle speed (${QUALITY}, 2560×1240 at 1.5)`,
        '',
        '| trip | fps | avg ms | p95 ms | max ms | draws | tris max |',
        '|---|---|---|---|---|---|---|',
        line('walk', walk),
        line('flight', fly),
        '',
        'Needed: avg ≤ 16.7 ms, p95 ≤ 17 ms, max ≤ 25 ms.',
        '',
      ].join('\n');
      fs.writeFileSync(`${DIR}/speed.md`, report);
      console.log(report);
    }
    expect(errors).toEqual([]);
  });

  // Plants coming into range, walking the path and flying (TRAVEL=1): nothing should grow.
  test('travel', async ({ browser }) => {
    test.skip(!process.env.TRAVEL, 'only with TRAVEL=1');
    test.setTimeout(600_000);
    const fs = await nodeFs();
    fs.mkdirSync(DIR, { recursive: true });
    const size = { width: 1280, height: 720 };
    const ctx = await browser.newContext({
      baseURL: test.info().project.use.baseURL ?? '',
      viewport: size,
      recordVideo: { dir: `${DIR}/video-tmp`, size },
    });
    const page = await ctx.newPage();
    await page.goto(`/?scene=jungle&quality=${QUALITY}`);
    await expect.poll(() => api(page), { timeout: 120_000 }).toBe(true);
    for (const [name, seconds] of [
      ['walk', 22],
      ['fly', 30],
    ] as const) {
      await page.evaluate((n) => {
        const j = window.__jungle;
        j?.setTime('day', true);
        j?.tour(n);
      }, name);
      await page.waitForTimeout(500);
      await settle(page);
      await page.waitForTimeout(seconds * 1000);
      await page.evaluate(() => window.__jungle?.stopTour());
    }
    await ctx.close();
    await page.video()?.saveAs(`${DIR}/travel.webm`);
  });

  test('video', async ({ browser }) => {
    test.skip(!process.env.VIDEO, 'only with VIDEO=1');
    test.setTimeout(600_000);
    const fs = await nodeFs();
    fs.mkdirSync(DIR, { recursive: true });
    const size = { width: 1280, height: 720 };
    const ctx = await browser.newContext({
      baseURL: test.info().project.use.baseURL ?? '',
      viewport: size,
      recordVideo: { dir: `${DIR}/video-tmp`, size },
    });
    const page = await ctx.newPage();
    await page.goto(`/?scene=jungle&quality=${QUALITY}`);
    await expect.poll(() => api(page), { timeout: 120_000 }).toBe(true);
    const at = async (s: DinoShot, seconds: number) => {
      await page.evaluate((shot) => {
        const j = window.__jungle;
        const d = j?.dinos().find((a) => a.name === shot.dino);
        if (!j || !d) return;
        const a = d.heading + shot.az;
        const x = d.x + Math.sin(a) * shot.dist;
        const z = d.z + Math.cos(a) * shot.dist;
        j.setTime(shot.time ?? 'day', true);
        j.setView({
          x,
          z,
          y: d.y + shot.up,
          yaw: Math.atan2(-(d.x - x), -(d.z - z)),
          pitch: Math.atan2(shot.aim - shot.up, shot.dist),
          mode: 'free',
          air: 0,
        });
      }, s);
      await settle(page);
      await page.waitForTimeout(seconds * 1000);
    };
    // The long-neck eating or walking by the pond; the T-rex coming along the stream and
    // roaring; the grey-orange one on the volcano.
    await at({ name: 'v1', dino: 'diplodocus', dist: 36, az: 1.2, up: 3, aim: 6 }, 8);
    await at({ name: 'v2', dino: 'rex-stream', dist: 30, az: 0.1, up: 2.5, aim: 3 }, 3);
    await at({ name: 'v3', dino: 'rex-stream', dist: 16, az: 0, up: 2.5, aim: 4 }, 7);
    await at({ name: 'v4', dino: 'rex-volcano', dist: 24, az: 0.3, up: 5, aim: 4 }, 6);
    // The flock circling: the camera flies along behind one of them.
    await page.evaluate(
      () =>
        new Promise<void>((done) => {
          const j = window.__jungle;
          if (!j) {
            done();
            return;
          }
          const start = performance.now();
          let px = 0;
          let pz = 0;
          let dir = 0;
          const tick = () => {
            const d = j.dinos().find((a) => a.name === 'ptero-0');
            if (!d || performance.now() - start > 8000) {
              done();
              return;
            }
            if (px || pz) {
              const want = Math.atan2(d.x - px, d.z - pz);
              dir += Math.atan2(Math.sin(want - dir), Math.cos(want - dir)) * 0.08;
            } else dir = d.heading;
            px = d.x;
            pz = d.z;
            // Behind and a bit to the side and above, looking at it.
            const a = dir + Math.PI - 0.5;
            const x = d.x + Math.sin(a) * 9;
            const z = d.z + Math.cos(a) * 9;
            j.setView({
              x,
              z,
              y: d.y + 2.5,
              yaw: Math.atan2(-(d.x - x), -(d.z - z)),
              pitch: Math.atan2(-2.5, 9),
              mode: 'free',
              air: 0,
            });
            requestAnimationFrame(tick);
          };
          tick();
        }),
    );
    // Crowns in the wind from above.
    await page.evaluate(() => {
      window.__jungle?.setView({
        x: 0,
        z: 120,
        y: 30,
        yaw: 2.6,
        pitch: -0.35,
        mode: 'free',
        air: 0,
      });
    });
    await settle(page);
    await page.waitForTimeout(6000);
    // The flock on the arch, and coming near: they take off.
    await page.evaluate(() => window.__jungle?.perchFlock());
    await page.waitForTimeout(400);
    await at({ name: 'v5', dino: 'ptero-1', dist: 30, az: 0.6, up: 1.5, aim: 0.5 }, 3);
    await at({ name: 'v6', dino: 'ptero-1', dist: 16, az: 0.6, up: 2, aim: 1 }, 6);
    await ctx.close();
    await page.video()?.saveAs(`${DIR}/jungle.webm`);
  });
});
