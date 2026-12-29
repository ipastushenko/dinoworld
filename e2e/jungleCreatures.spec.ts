import { expect, test, type Page } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

interface Fs {
  mkdirSync: (path: string, options: { recursive: boolean }) => void;
  writeFileSync: (path: string, text: string) => void;
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;

/**
 * The dinosaur showcase (?scene=jungle&creature=…), on demand (JUNGLE=1): each species close
 * up in its three colourings, from the side, its face, roaring, walking with its footprints
 * behind, at sunset and at night; and the frame times while it walks. Pictures and numbers go
 * to notes/jungle/<JUNGLE_ROUND>/creatures/.
 *
 *   docker compose run --rm -e JUNGLE=1 -e JUNGLE_ROUND=stage-5 e2e npx playwright test jungleCreatures
 *
 * CREATURES=trex,ptero takes only those. VIDEO=1 also films each one walking and roaring
 * (<species>.webm in the same folder).
 */
const DIR = `notes/jungle/${process.env.JUNGLE_ROUND ?? 'dev'}/creatures`;
const ONLY = (process.env.CREATURES ?? 'trex,diplodocus,ptero').split(',');

type Motion = 'stand' | 'walk' | 'eat' | 'fly' | 'preen' | 'roar' | 'look';

const set = (page: Page, o: { coloring?: number; motion?: Motion }) =>
  page.evaluate((a) => window.__creature?.set(a), o);
const orbit = (page: Page, az: number, el: number, dist?: number) =>
  page.evaluate(([a, e, d]) => window.__creature?.orbit(a, e, d ?? undefined), [
    az,
    el,
    dist ?? null,
  ] as const);
const setTime = (page: Page, t: 'day' | 'sunset' | 'night') =>
  page.evaluate((x) => window.__creature?.setTime(x, true), t);
const info = (page: Page) => page.evaluate(() => window.__creature?.info() ?? {});

async function ready(page: Page) {
  await page.waitForFunction(() => window.__creature?.ready() === true, null, { timeout: 60_000 });
}

async function shot(page: Page, name: string, settle = 1200) {
  await page.waitForTimeout(settle);
  await page.screenshot({ path: `${DIR}/${name}.png` });
}

/** Frame times over a few seconds (requestAnimationFrame). */
async function measure(page: Page, seconds: number) {
  return page.evaluate(
    (ms) =>
      new Promise<number[]>((done) => {
        const out: number[] = [];
        let last = performance.now();
        const start = last;
        const tick = (now: number) => {
          out.push(now - last);
          last = now;
          if (now - start < ms) requestAnimationFrame(tick);
          else done(out.slice(5));
        };
        requestAnimationFrame(tick);
      }),
    seconds * 1000,
  );
}

test.describe('the dinosaur showcase (pictures and speed)', () => {
  test.skip(!process.env.JUNGLE, 'only on demand: JUNGLE=1');
  test.use({ viewport: { width: 1707, height: 827 }, deviceScaleFactor: 1.5 });

  test('one round', async ({ page }) => {
    test.setTimeout(600_000);
    const fs = await nodeFs();
    fs.mkdirSync(DIR, { recursive: true });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const lines = [
      '| вид | fps | средний кадр | p95 | худший | рисований | треугольников |',
      '|---|---|---|---|---|---|---|',
    ];
    for (const species of ONLY) {
      await page.goto(`/?scene=jungle&creature=${species}`);
      await ready(page);
      const dist = { trex: 17, diplodocus: 34, ptero: 3 }[species] ?? 17;
      for (const i of [0, 1, 2]) {
        await set(page, { coloring: i, motion: 'stand' });
        await orbit(page, 0.9, 0.18, dist);
        await shot(page, `${species}-color-${i + 1}`);
      }
      await set(page, { coloring: 0 });
      await orbit(page, Math.PI / 2, 0.08, dist * 1.15);
      await shot(page, `${species}-side`);
      await set(page, { motion: 'look' });
      await orbit(page, 0.5, 0.08, dist * 0.32);
      await shot(page, `${species}-face`, 2000);
      await orbit(page, 1.45, 0.3, dist * 0.16);
      await shot(page, `${species}-eye`, 800);
      await set(page, { motion: 'roar' });
      await orbit(page, 0.5, 0.1, dist * 0.8);
      await shot(page, `${species}-roar`, 1700);
      if (species === 'diplodocus') {
        await set(page, { motion: 'eat' });
        await orbit(page, 1.25, 0.12, dist * 0.85);
        await shot(page, `${species}-eat`, 3500);
      }
      if (species === 'ptero') {
        // The flock: preening on the ground, then up in the air, gliding, and landing again.
        await set(page, { motion: 'preen' });
        await orbit(page, 0.7, 0.15, dist * 0.7);
        await shot(page, `${species}-preen`, 2500);
        await set(page, { motion: 'fly' });
        await orbit(page, 0.9, 0.12, dist * 1.2);
        await shot(page, `${species}-takeoff`, 700);
        await orbit(page, 0.9, 0.25, dist * 2.6);
        await shot(page, `${species}-fly`, 5000);
        await orbit(page, 2.2, -0.05, dist * 1.4);
        await shot(page, `${species}-fly-low`, 1500);
        await orbit(page, 0.9, 0.2, dist * 1.6);
        await set(page, { motion: 'stand' });
        await shot(page, `${species}-landed`, 4500);
      }
      await set(page, { motion: 'walk' });
      await orbit(page, 2.4, 0.45, dist * 1.3);
      await page.waitForTimeout(2000);
      const t = (await measure(page, 6)).sort((a, b) => a - b);
      const avg = t.reduce((s, v) => s + v, 0) / t.length;
      const p95 = t[Math.floor(t.length * 0.95)] ?? 0;
      const worst = t[t.length - 1] ?? 0;
      const inf = await info(page);
      lines.push(
        `| ${species} | ${(1000 / avg).toFixed(1)} | ${avg.toFixed(2)} | ${p95.toFixed(2)} | ${worst.toFixed(1)} | ${inf.calls} | ${((inf.triangles ?? 0) / 1e6).toFixed(2)} M |`,
      );
      await shot(page, `${species}-walk-prints`, 4000);
      await orbit(page, 1.9, 0.04, dist * 0.55);
      await shot(page, `${species}-dust`, 1500);
      await orbit(page, 2.4, 1.1, dist * 1.6);
      await shot(page, `${species}-prints-above`, 500);
      await set(page, { motion: 'stand' });
      for (const time of ['sunset', 'night'] as const) {
        await setTime(page, time);
        await orbit(page, 0.9, 0.18, dist);
        await shot(page, `${species}-${time}`, 1500);
      }
      await setTime(page, 'day');
    }
    fs.writeFileSync(`${DIR}/speed.md`, `${lines.join('\n')}\n`);
    console.log(lines.join('\n'));
    expect(errors).toEqual([]);
  });

  test('video', async ({ browser }) => {
    test.skip(!process.env.VIDEO, 'only with VIDEO=1');
    test.setTimeout(600_000);
    const fs = await nodeFs();
    fs.mkdirSync(DIR, { recursive: true });
    const size = { width: 1280, height: 720 };
    for (const species of ONLY) {
      const ctx = await browser.newContext({
        baseURL: test.info().project.use.baseURL ?? '',
        viewport: size,
        recordVideo: { dir: `${DIR}/video-tmp`, size },
      });
      const page = await ctx.newPage();
      await page.goto(`/?scene=jungle&creature=${species}`);
      await ready(page);
      const dist = { trex: 17, diplodocus: 34, ptero: 3 }[species] ?? 17;
      // Walking past, low; then the roar, face on.
      await set(page, { coloring: 0, motion: 'walk' });
      await orbit(page, 1.7, 0.1, dist * 1.1);
      await page.waitForTimeout(9000);
      await orbit(page, 2.6, 0.06, dist * 0.6);
      await page.waitForTimeout(5000);
      if (species === 'diplodocus') {
        await set(page, { motion: 'eat' });
        await orbit(page, 1.25, 0.12, dist * 0.85);
        await page.waitForTimeout(9000);
      }
      if (species === 'ptero') {
        await set(page, { motion: 'preen' });
        await orbit(page, 0.7, 0.15, dist * 0.8);
        await page.waitForTimeout(6000);
        await set(page, { motion: 'fly' });
        await orbit(page, 0.9, 0.2, dist * 2.6);
        await page.waitForTimeout(12000);
        // Gliding down, landing, and the little steps while it settles.
        await set(page, { motion: 'stand' });
        await orbit(page, 0.9, 0.2, dist * 1.6);
        await page.waitForTimeout(8000);
      }
      await set(page, { motion: 'roar' });
      await orbit(page, 0.5, 0.1, dist * 0.8);
      await page.waitForTimeout(5500);
      await ctx.close();
      await page.video()?.saveAs(`${DIR}/${species}.webm`);
    }
  });
});
