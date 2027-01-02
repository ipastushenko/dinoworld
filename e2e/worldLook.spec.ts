import { expect, test, type Page } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

interface Fs {
  mkdirSync: (path: string, options: { recursive: boolean }) => void;
  writeFileSync: (path: string, text: string) => void;
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;

/**
 * Pictures and speed of the world's showcases (?look=…), on demand:
 *   LOOK_WORLD=chop [LOOK_BIOMES=forest,taiga] [LOOK_PERF=0]
 * → notes/world-look/<thing>/<biome>/. Each thing: its views by day, the first one at sunset
 * and at night, then its show stopped at its moments; then the show played through while the
 * frames are measured.
 */

const THING = process.env.LOOK_WORLD ?? '';
const ALL = ['forest', 'taiga', 'meadow', 'swamp', 'lake', 'desert', 'rocks', 'snow', 'volcano'];
const OWN: Record<string, string[]> = {
  mine: ['rocks', 'snow', 'volcano', 'desert'],
  dark: ['swamp', 'rocks', 'volcano', 'desert'],
  farm: ['meadow', 'forest', 'lake', 'swamp'],
  places: ['forest', 'desert', 'rocks', 'meadow'],
  zoo: ['lake', 'meadow', 'forest'],
  hero: ['meadow', 'forest', 'taiga', 'swamp', 'lake', 'desert', 'snow', 'rocks', 'volcano'],
  camp: ['meadow', 'forest', 'taiga', 'swamp', 'lake', 'desert', 'rocks', 'snow', 'volcano'],
  portals: ['meadow', 'forest', 'desert', 'rocks', 'snow', 'swamp', 'lake', 'taiga', 'volcano'],
};
const BIOMES = (process.env.LOOK_BIOMES ?? (OWN[THING] ?? ALL).join(','))
  .split(',')
  .filter(Boolean);
const QUALITY = process.env.LOOK_QUALITY ?? 'ultra';

/** Moments of each show worth a picture: [name, seconds, view, time of day]. */
const MOMENTS: Record<string, [string, number, string, string?][]> = {
  chop: [
    ['10-blow', 1.37, 'close'],
    ['11-leaning', 4.3, 'front'],
    ['12-falling', 5.4, 'front'],
    ['13-landing', 6.15, 'side'],
    ['14-planks', 8.75, 'close'],
    ['15-stump', 9.6, 'close'],
    ['16-young-tree', 13.5, 'front'],
    ['17-grown', 17.5, 'front'],
  ],
  mine: [
    ['10-blow', 0.66, 'hall'],
    ['11-sparks', 1.45, 'hall'],
    ['12-ore-flying', 3.5, 'hall'],
    ['13-ore-in-cart', 4.2, 'hall'],
    ['14-vein-grows', 8, 'hall'],
  ],
  camp: [
    ['10-dark', 0, 'inside', 'night'],
    ['11-fire-caught', 1.6, 'inside', 'night'],
    ['12-lanterns', 4, 'inside', 'night'],
    ['13-lit', 8, 'inside', 'night'],
    ['14-fire-night', 8, 'fire', 'night'],
    ['15-gate-night', 8, 'gate', 'night'],
    ['16-sunset', 8, 'inside', 'sunset'],
  ],
  dark: [
    ['10-poachers', 0.3, 'camp'],
    ['11-startled', 0.8, 'camp'],
    ['12-running', 1.9, 'camp'],
    ['13-door-open', 3.2, 'camp'],
    ['14-free', 5.45, 'camp'],
    ['15-crystal-white', 9, 'gate'],
    ['16-street-night', 0, 'street', 'night'],
    ['17-far-sunset', 0, 'far', 'sunset'],
    ['18-white-night', 9, 'far', 'night'],
  ],
  farm: [
    ['10-hay', 0.75, 'diplos'],
    ['11-meat', 1.5, 'rex'],
    ['12-egg-rocks', 4.4, 'nest'],
    ['13-hatching', 5.35, 'nest'],
    ['14-little-one', 7, 'nest'],
    ['15-night', 9, 'gate', 'night'],
    ['16-barn-sunset', 9, 'barn', 'sunset'],
    ['17-nest-night', 9, 'nest', 'night'],
  ],
  places: [
    ['10-digging', 1.8, 'dig'],
    ['11-dug', 5, 'dig'],
    ['12-signs', 6.2, 'stones'],
    ['13-signs-night', 8, 'stones', 'night'],
    ['14-lab-night', 8, 'lab', 'night'],
  ],
  hero: [
    ['10-wave', 1.4, 'parade'],
    ['11-jump', 4.9, 'parade'],
    ['12-run', 3, 'buddy'],
    ['13-night', 8, 'parade', 'night'],
    ['14-ride-sunset', 8, 'ride', 'sunset'],
  ],
  zoo: [
    ['10-feeding', 3, 'hunters'],
    ['11-feeding-longnecks', 3, 'longnecks'],
    ['12-night', 6, 'plant-eaters', 'night'],
    ['13-pond-sunset', 6, 'pond', 'sunset'],
  ],
  portals: [
    ['10-asleep', 0, 'both'],
    ['11-waking', 1, 'arch'],
    ['12-awake', 2.2, 'arch'],
    ['13-walking-in', 4.2, 'through'],
    ['14-flash', 5, 'both'],
    ['15-out-of-b', 6.2, 'arch-b'],
    ['16-riding-in', 10, 'arch-b'],
    ['17-ride-flash', 11, 'both'],
    ['18-ride-out', 12.4, 'arch'],
    ['19-awake-night', 3, 'arch', 'night'],
  ],
};
/** The moment the views are shown at (the camp is shown with its lamps lit). */
const OPEN: Record<string, number> = { camp: 8, portals: 3 };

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
  await page.waitForFunction(() => window.__look?.settled() === true, null, { timeout: 30_000 });
}

async function shot(page: Page, path: string, view: string, time: string, at: number) {
  await page.evaluate(
    ({ view, time, at }) => {
      const l = window.__look;
      l?.setTime(time as 'day', true);
      l?.view(view);
      l?.freeze(at);
    },
    { view, time, at },
  );
  await page.waitForTimeout(700);
  await settle(page);
  await page.waitForTimeout(1200);
  await page.screenshot({ path });
}

test.describe('the world showcases (pictures and speed)', () => {
  test.skip(!THING, 'only on demand: LOOK_WORLD=chop');
  test.use({ viewport: { width: 1707, height: 827 }, deviceScaleFactor: 1.5 });

  for (const biome of BIOMES) {
    test(`${THING} in ${biome}`, async ({ page }) => {
      test.setTimeout(300_000);
      const fs = await nodeFs();
      const dir = `notes/world-look/${THING}/${biome}`;
      fs.mkdirSync(dir, { recursive: true });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`/?look=${THING}&biome=${biome}&quality=${QUALITY}`);
      await expect
        .poll(() => page.evaluate(() => Boolean(window.__look?.ready())), { timeout: 120_000 })
        .toBe(true);
      // The dinosaur park opens when every animal has come.
      await expect
        .poll(() => page.evaluate(() => window.__zoo?.ready() ?? true), { timeout: 300_000 })
        .toBe(true);

      const views = await page.evaluate(() => window.__look?.views() ?? []);
      for (const [i, v] of views.entries())
        await shot(page, `${dir}/0${i + 1}-${v}.png`, v, 'day', OPEN[THING] ?? 0);
      const first = views[0] ?? 'front';
      await shot(page, `${dir}/01-${first}-sunset.png`, first, 'sunset', OPEN[THING] ?? 0);
      await shot(page, `${dir}/01-${first}-night.png`, first, 'night', OPEN[THING] ?? 0);
      for (const [name, at, view, time] of MOMENTS[THING] ?? [])
        await shot(page, `${dir}/${name}.png`, view, time ?? 'day', at);

      if (process.env.LOOK_PERF !== '0') {
        await page.evaluate((v) => {
          const l = window.__look;
          l?.setTime('day', true);
          l?.view(v);
          l?.freeze(0);
        }, first);
        await page.waitForTimeout(1500);
        await settle(page);
        await page.waitForTimeout(1000);
        await page.evaluate(() => {
          window.__biome?.startRecording();
          window.__look?.play(0);
        });
        const end = await page.evaluate(() => window.__look?.end ?? 10);
        await page.waitForTimeout(end * 1000 + 500);
        const r = await page.evaluate(() => window.__biome?.stopRecording() as Recorded);
        fs.writeFileSync(
          `${dir}/speed.md`,
          [
            `# ${THING} in ${biome}: speed (${QUALITY}, 1707×827 at 1.5), the show played through`,
            '',
            '| fps | avg ms | p95 ms | max ms | draws | tris max |',
            '|---|---|---|---|---|---|',
            `| ${r.fps.toFixed(1)} | ${r.avg.toFixed(2)} | ${r.p95.toFixed(2)} | ${r.max.toFixed(1)} | ${r.calls.toFixed(0)} (max ${r.callsMax}) | ${(r.trianglesMax / 1e6).toFixed(2)} M |`,
            '',
          ].join('\n'),
        );
      }
      expect(errors).toEqual([]);
    });
  }
});
