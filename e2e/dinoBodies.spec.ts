import { expect, test, type Page } from '@playwright/test';

declare const process: { env: Record<string, string | undefined> };

interface Fs {
  mkdirSync: (path: string, options: { recursive: boolean }) => void;
  writeFileSync: (path: string, text: string) => void;
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;

/**
 * Pictures of the new bodies of the game's species (?scene=jungle&creature=<id>), on demand
 * (DINOS=1, DINOS_ONLY=allosaurus,triceratops): three quarters, side, face, walking, and the
 * three main colourings. Into notes/dinos/<id>/.
 */
const ONLY = (process.env.DINOS_ONLY ?? 'allosaurus,triceratops').split(',');

type Motion = 'stand' | 'walk' | 'eat' | 'fly' | 'preen' | 'roar' | 'look' | 'swim';
const set = (page: Page, o: { coloring?: number; motion?: Motion }) =>
  page.evaluate((a) => window.__creature?.set(a), o);
const orbit = (page: Page, az: number, el: number, dist: number) =>
  page.evaluate(([a, e, d]) => window.__creature?.orbit(a, e, d), [az, el, dist] as const);

test.describe('the new dinosaur bodies (pictures)', () => {
  test.skip(!process.env.DINOS, 'only on demand: DINOS=1');
  test.use({ viewport: { width: 1280, height: 720 } });

  test('pictures', async ({ page }) => {
    test.setTimeout(120_000 + ONLY.length * 40_000);
    const fs = await nodeFs();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    for (const id of ONLY) {
      const dir = `notes/dinos/${id}`;
      fs.mkdirSync(dir, { recursive: true });
      await page.goto(`/?scene=jungle&creature=${id}`);
      await page.waitForFunction(() => window.__creature?.ready() === true, null, {
        timeout: 60_000,
      });
      const dist = await page.evaluate(() => window.__creature?.info().dist ?? 17);
      const shot = async (name: string, settle = 900) => {
        await page.waitForTimeout(settle);
        await page.screenshot({ path: `${dir}/${name}.png` });
      };
      await set(page, { coloring: 0, motion: 'stand' });
      await orbit(page, 0.9, 0.16, dist);
      await shot('1-three-quarters', 1500);
      await orbit(page, Math.PI / 2, 0.06, dist * 1.1);
      await shot('2-side');
      await set(page, { motion: 'look' });
      await orbit(page, 0.45, 0.1, dist * 0.55);
      await shot('3-face', 1800);
      await set(page, { motion: 'stand' });
      await orbit(page, -2.3, 0.35, dist);
      await shot('4-back');
      await orbit(page, Math.PI, 0.12, dist * 0.8);
      await shot('9-front');
      await set(page, { coloring: 1 });
      await orbit(page, 0.9, 0.16, dist);
      await shot('5-dry');
      await set(page, { coloring: 2 });
      await shot('6-rocks');
      const swims = await page.evaluate(() => (window.__creature?.info().swims ?? 0) > 0);
      await set(page, { coloring: 0, motion: swims ? 'swim' : 'walk' });
      await orbit(page, 1.2, 0.25, dist * 1.4);
      await shot('7-walk', 2500);
      await set(page, { motion: 'roar' });
      await orbit(page, 0.6, 0.12, dist * 0.8);
      await shot('8-roar', 1600);
    }
    expect(errors).toEqual([]);
  });
});
