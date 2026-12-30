import { expect, test, type Page } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

interface Fs {
  mkdirSync: (path: string, options: { recursive: boolean }) => void;
  writeFileSync: (path: string, text: string) => void;
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;

/**
 * The biome scenes (?scene=forest …), on demand (BIOME=forest,taiga or BIOME=1 for all made):
 * each biome's spots by day, the first two at sunset and at night, the three dinosaurs, then a
 * walk and a flight with frame times at the parent's screen (2560×1240 at 1.5).
 * Pictures and numbers go to notes/biomes/<biome>/.
 *
 *   docker compose run --rm -e BIOME=forest e2e npx playwright test biomeLook
 *
 * BIOME_PERF=0 skips the measuring; BIOME_QUALITY=high|low changes the graphics level.
 */
const ALL = ['forest', 'taiga', 'meadow', 'swamp', 'lake', 'desert', 'rocks', 'snow', 'volcano'];
const WANT = process.env.BIOME === '1' ? ALL : (process.env.BIOME ?? '').split(',').filter(Boolean);
const QUALITY = process.env.BIOME_QUALITY ?? 'ultra';

interface Recorded {
  fps: number;
  avg: number;
  p95: number;
  max: number;
  calls: number;
  callsMax: number;
  trianglesMax: number;
}

async function settle(page: Page) {
  await page.waitForFunction(() => window.__biome?.settled() === true, null, { timeout: 30_000 });
}

async function look(
  page: Page,
  dir: string,
  name: string,
  spot: {
    x: number;
    z: number;
    at: readonly [number, number];
    up?: number;
    aim?: number;
    eyeY?: number;
    aimY?: number;
  },
  time: 'day' | 'sunset' | 'night',
) {
  await page.evaluate(
    ({ s, time }) => {
      const b = window.__biome;
      if (!b) return;
      const up = s.up ?? 1.7;
      const y = s.eyeY ?? b.heightAt(s.x, s.z) + up;
      const ty = s.aimY ?? b.heightAt(s.at[0], s.at[1]) + (s.aim ?? 1.7);
      const dx = s.at[0] - s.x;
      const dz = s.at[1] - s.z;
      b.setTime(time, true);
      b.setView({
        x: s.x,
        z: s.z,
        y,
        yaw: Math.atan2(-dx, -dz),
        pitch: Math.atan2(ty - y, Math.hypot(dx, dz)),
        mode: 'free',
        air: s.up && s.up > 10 ? 1 : 0,
      });
    },
    { s: spot, time },
  );
  await page.waitForTimeout(800);
  await settle(page);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${dir}/${name}.png` });
}

async function dino(
  page: Page,
  dir: string,
  name: string,
  who: string,
  dist: number,
  up: number,
  aim: number,
) {
  const d = await page.evaluate((n) => window.__biome?.dinos().find((a) => a.name === n), who);
  if (!d) return;
  await page.evaluate(() => window.__biome?.pauseDinos(true));
  // Ahead of it along its way, a little to the side: the way is kept open of trees.
  const a = d.heading + 0.3;
  const x = d.x + Math.sin(a) * dist;
  const z = d.z + Math.cos(a) * dist;
  await look(page, dir, name, { x, z, at: [d.x, d.z], eyeY: d.y + up, aimY: d.y + aim }, 'day');
  await page.evaluate(() => window.__biome?.pauseDinos(false));
}

async function measure(page: Page, name: string, seconds: number): Promise<Recorded> {
  await page.evaluate((n) => {
    const b = window.__biome;
    b?.setTime('day', true);
    b?.setView({ mode: 'walk', air: 0 });
    b?.tour(n);
  }, name);
  await page.waitForTimeout(500);
  await settle(page);
  await page.evaluate(() => window.__biome?.startRecording());
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    await page.waitForTimeout(1000);
    if (!(await page.evaluate(() => window.__biome?.touring() ?? false))) break;
  }
  return page.evaluate(() => {
    const b = window.__biome;
    b?.stopTour();
    return b?.stopRecording() as Recorded;
  });
}

test.describe('the biome scenes (pictures and speed)', () => {
  test.skip(WANT.length === 0, 'only on demand: BIOME=forest (or BIOME=1)');
  test.use({ viewport: { width: 1707, height: 827 }, deviceScaleFactor: 1.5 });

  for (const id of WANT) {
    test(id, async ({ page }) => {
      test.setTimeout(600_000);
      const fs = await nodeFs();
      const dir = `notes/biomes/${id}`;
      fs.mkdirSync(dir, { recursive: true });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`/?scene=${id}&quality=${QUALITY}`);
      await expect
        .poll(() => page.evaluate(() => Boolean(window.__biome?.ready())), { timeout: 120_000 })
        .toBe(true);

      const views = await page.evaluate(() => window.__biome?.views() ?? []);
      for (const [i, v] of views.entries())
        await look(page, dir, `${String(i + 1).padStart(2, '0')}-${v.name}`, v, 'day');
      for (const [i, v] of views.slice(0, 2).entries()) {
        await look(page, dir, `${String(i + 1).padStart(2, '0')}-${v.name}-sunset`, v, 'sunset');
        await look(page, dir, `${String(i + 1).padStart(2, '0')}-${v.name}-night`, v, 'night');
      }
      await dino(page, dir, '20-rex', 'rex', 12, 2.5, 2.5);
      await dino(page, dir, '21-diplodocus', 'diplodocus', 24, 10, 6);
      await page.evaluate(() => window.__biome?.perchFlock());
      await page.waitForTimeout(600);
      await dino(page, dir, '22-ptero', 'ptero-0', 9, 1.5, 0.5);

      if (process.env.BIOME_PERF !== '0') {
        const walk = await measure(page, 'walk', 30);
        const fly = await measure(page, 'fly', 60);
        const line = (n: string, r: Recorded) =>
          `| ${n} | ${r.fps.toFixed(1)} | ${r.avg.toFixed(2)} | ${r.p95.toFixed(2)} | ${r.max.toFixed(1)} | ${r.calls.toFixed(0)} (max ${r.callsMax}) | ${(r.trianglesMax / 1e6).toFixed(2)} M |`;
        const report = [
          `# ${id}: speed (${QUALITY}, 2560×1240 at 1.5)`,
          '',
          '| trip | fps | avg ms | p95 ms | max ms | draws | tris max |',
          '|---|---|---|---|---|---|---|',
          line('walk', walk),
          line('flight', fly),
          '',
          'Needed: avg ≤ 16.7 ms, p95 ≤ 17 ms, max ≤ 25 ms.',
          '',
        ].join('\n');
        fs.writeFileSync(`${dir}/speed.md`, report);
        console.log(report);
      }
      expect(errors).toEqual([]);
    });
  }
});
