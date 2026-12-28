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
const ONLY = process.env.JUNGLE_ONLY ?? '';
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
  { name: '02-clearing', x: 22, z: 12, yaw: toward(22, 12, -12, -10), pitch: 0.12 },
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

    for (const s of SPOTS) if (!ONLY || s.name.includes(ONLY)) await shoot(page, s);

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
});
