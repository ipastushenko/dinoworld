import { expect, test, type Page } from '@playwright/test';

import {
  facing,
  landmarks,
  measureFps,
  openGame,
  setLanguage,
  skipTime,
  teleport,
  type Vec2,
} from './helpers';

/**
 * Short scenes played like a child plays them — real time, real keys, "Beautiful" graphics —
 * in each language. Only on demand: the pictures and fps go to notes/playthrough/realtime/
 * for a look by eye, nothing here must "pass" but the game working without errors.
 *   docker compose run --rm -e REALTIME=1 e2e npx playwright test realtime
 */

declare const process: { env: Record<string, string | undefined> };

const OUT = 'notes/playthrough/realtime';

const LANGS = [
  ['en', 'English'],
  ['ru', 'Русский'],
  ['sr', 'Srpski'],
] as const;

const dispatch = (page: Page, action: Record<string, unknown>) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: unknown) => void)(a);
  }, action);

const farmPlot = (page: Page) =>
  page.evaluate(
    () =>
      (window.__dino?.world as { landmarks: { farm: Vec2 & { entrance: Vec2 } } }).landmarks.farm,
  );

const heroAhead = (page: Page, ahead: number) =>
  page.evaluate((a) => {
    const s = (window.__dino?.sim as () => { hero: Vec2 & { angle: number } })();
    return {
      x: s.hero.x + Math.sin(s.hero.angle) * a,
      z: s.hero.z + Math.cos(s.hero.angle) * a,
      angle: s.hero.angle,
    };
  }, ahead);

for (const [lang, label] of LANGS) {
  test(`realtime scenes (${lang})`, async ({ page }) => {
    test.skip(!process.env.REALTIME, 'only on demand: REALTIME=1');
    test.setTimeout(600_000);
    const fps: string[] = [];
    const snap = async (name: string) => {
      fps.push(`${name}: ${(await measureFps(page, 1500)).toFixed(0)} fps`);
      await page.screenshot({ path: `${OUT}/${lang}-${name}.png` });
    };
    const errors = await openGame(page, { quality: 'ultra' });
    await setLanguage(page, label);

    // The first minutes: look around, walk and run with the keys.
    await page.waitForTimeout(3000);
    await snap('01-start');
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(2500);
    await page.keyboard.down('ShiftLeft');
    await page.waitForTimeout(2000);
    await page.keyboard.up('ShiftLeft');
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(1200);
    await page.keyboard.up('KeyA');
    await page.keyboard.up('KeyW');
    await snap('02-walked');
    await page.locator('button.inventory').click();
    await snap('03-backpack');
    await page.keyboard.press('Escape');

    // A pen at the farm: B, then E to place it.
    const plot = await farmPlot(page);
    await teleport(page, plot.entrance.x, plot.entrance.z, facing(plot.entrance, plot), 2500);
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(1500);
    await snap('04-build');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(1500);
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(1000);
    await snap('05-pen');

    // A dinosaur ahead: darts with the space bar until it sleeps, then E.
    const spot = await heroAhead(page, 14);
    await page.evaluate((p) => {
      (window.__dino?.clearWild as () => void)();
      (window.__dino?.placeDino as (spot: unknown, extra: unknown) => void)(
        { id: 'rt/longneck', species: 'longneck', color: 'normal', baby: false, x: p.x, z: p.z },
        { angle: p.angle + Math.PI, mode: 'idle', until: 1e9, nextThink: 1e9 },
      );
    }, spot);
    await page.waitForTimeout(1500);
    await snap('06-dino');
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Space');
      await page.waitForTimeout(800);
    }
    await snap('07-darts');

    // Evening and night on the farm.
    await skipTime(page, 10 * 25);
    await page.waitForTimeout(2500);
    await snap('08-evening');
    await skipTime(page, 3 * 25);
    await page.waitForTimeout(2500);
    await snap('09-night');

    // The camp: the shop tent.
    await dispatch(page, { type: 'enterCity', tab: 'shop' });
    await page.waitForTimeout(1500);
    await snap('10-shop');
    await dispatch(page, { type: 'leaveCity' });

    // The Dark Town gate, by day.
    await skipTime(page, 12 * 25);
    const marks = await landmarks(page);
    const gate = marks.dark.gate;
    const from = {
      x: gate.x + (gate.x - marks.dark.x) * 0.6,
      z: gate.z + (gate.z - marks.dark.z) * 0.6,
    };
    await teleport(page, from.x, from.z, facing(from, marks.dark), 3000);
    await snap('11-dark-town');

    const { writeFileSync, mkdirSync } = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
      writeFileSync: (p: string, t: string) => void;
      mkdirSync: (p: string, o: { recursive: boolean }) => void;
    };
    mkdirSync(OUT, { recursive: true });
    writeFileSync(`${OUT}/${lang}-fps.txt`, fps.join('\n'));
    console.log(`${lang}: ${fps.join(', ')}`);
    expect(errors).toEqual([]);
  });
}
