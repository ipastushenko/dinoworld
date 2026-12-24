import { expect, test, type Page } from '@playwright/test';

import {
  facing,
  landmarks,
  openGame,
  sim,
  skipTime,
  teleport,
  waitForChunks,
  type Vec2,
} from './helpers';

/**
 * The playthrough tour — only on demand, it is long:
 *   npm run playthrough            (the robot plays the whole game, writes saves)
 *   docker compose run --rm -e PLAYTHROUGH=1 e2e npx playwright test playthrough
 *
 * Part 1 plays the first minutes with real keys: the first pen, the first dinosaur, the town,
 * the first night. Part 2 opens the robot's saves (each star, each camp) in the real game and
 * takes pictures. Everything goes to notes/playthrough/ (not in git).
 */

declare const process: { env: Record<string, string | undefined> };

interface Fs {
  mkdirSync: (path: string, options: { recursive: boolean }) => void;
  writeFileSync: (path: string, text: string) => void;
  readFileSync: (path: string, enc: 'utf8') => string;
  readdirSync: (path: string) => string[];
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;

const OUT = 'notes/playthrough';
const SAVE_KEY = 'dinoworld:save:v8';

interface TourGame {
  screen: string;
  coins: number;
  darts: number;
  planks: number;
  metal: number;
  message: { key: string } | null;
  dinos: { species: string; pen: number | null }[];
  farm: { stars: number; buildings: { kind: string }[] };
}

const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => TourGame)());

interface Step {
  n: number;
  what: string;
  shot: string;
  gameTime: number;
  realSeconds: number;
  coins: number;
  darts: number;
  dinos: number;
  stars: number;
  buildings: number;
  message: string;
  note?: string;
}

test('playthrough tour: the first minutes with real keys, then every star of the robot', async ({
  page: first,
  browser,
}) => {
  let page = first;
  test.skip(!process.env.PLAYTHROUGH, 'only on demand: PLAYTHROUGH=1');
  test.setTimeout(3_600_000);
  const fs = await nodeFs();
  fs.mkdirSync(OUT, { recursive: true });
  const steps: Step[] = [];
  const started = Date.now();
  let n = 0;
  const step = async (what: string, note?: string) => {
    n++;
    const name = `tour-${String(n).padStart(2, '0')}-${what.replace(/[^a-z0-9]+/gi, '-')}`;
    await page.screenshot({ path: `${OUT}/${name}.png` });
    const g = await game(page);
    const s = await sim(page);
    steps.push({
      n,
      what,
      shot: `${name}.png`,
      gameTime: Math.round(s.time),
      realSeconds: Math.round((Date.now() - started) / 1000),
      coins: g.coins,
      darts: g.darts,
      dinos: g.dinos.length,
      stars: g.farm.stars,
      buildings: g.farm.buildings.length,
      message: (await page.locator('.hud-message').allInnerTexts()).join(' / '),
      ...(note ? { note } : {}),
    });
    fs.writeFileSync(`${OUT}/tour-log.json`, JSON.stringify(steps, null, 1));
  };

  // ---------- Part 1: a new game, played with the keyboard ----------
  const errors = await openGame(page);
  await page.waitForTimeout(1500);
  await step('start', 'a new game: what does a child see first?');

  const marks = (await landmarks(page)) as unknown as {
    farm: Vec2 & { entrance: Vec2; rect: { minX: number; minZ: number } };
    home: { gate: Vec2 };
  };
  const { farm } = marks;
  // To the farm (teleport: the walk itself is in the robot's report).
  const inside = { x: farm.rect.minX + 2 * 2 + 5, z: farm.rect.minZ + 2 * 2 - 3.5 };
  await teleport(page, inside.x, inside.z, 0, 800);
  await waitForChunks(page);
  await page.keyboard.press('KeyB');
  await expect(page.locator('.build-bar')).toBeVisible();
  await page.waitForTimeout(1500);
  await step('build-mode', 'B: build mode at the farm, with a starting gift of 🪙10 🪵8');
  await page.keyboard.press('KeyE');
  await expect
    .poll(async () => (await game(page)).farm.buildings.length, { timeout: 60_000 })
    .toBe(1);
  await page.keyboard.press('KeyB');
  await page.waitForTimeout(1200);
  await step('first-pen');

  // The first dinosaur: a longneck right ahead, darts with Space until it sleeps, E to catch.
  await page.evaluate(() => {
    const d = window.__dino;
    const s = (d?.sim as () => { hero: Vec2 & { angle: number } })();
    const { x, z, angle } = s.hero;
    (d?.placeDino as (spot: unknown, extra: unknown) => void)(
      {
        id: 'tour-longneck',
        species: 'longneck',
        color: 'normal',
        baby: false,
        x: x + Math.sin(angle + Math.PI) * 14,
        z: z + Math.cos(angle + Math.PI) * 14,
      },
      { mode: 'idle', until: 1e9, nextThink: 1e9 },
    );
  });
  const here = (await sim(page)).hero;
  await teleport(page, here.x, here.z, here.angle + Math.PI, 800);
  let darts = 0;
  for (let i = 0; i < 12; i++) {
    const asleep = await page.evaluate(
      () =>
        (
          window.__dino?.sim as () => { hunt: { wild: { id: string; mode: string }[] } }
        )().hunt.wild.find((w) => w.id === 'tour-longneck')?.mode === 'sleep',
    );
    if (asleep) break;
    await page.keyboard.press('Space');
    darts++;
    await page.waitForTimeout(1500);
  }
  await step('longneck-asleep', `darts used: ${darts}`);
  const d = await page.evaluate(
    () =>
      (window.__dino?.sim as () => { hunt: { wild: (Vec2 & { id: string })[] } })().hunt.wild.find(
        (w) => w.id === 'tour-longneck',
      ) ?? null,
  );
  if (d) {
    const h = (await sim(page)).hero;
    const back = 3;
    const len = Math.hypot(d.x - h.x, d.z - h.z) || 1;
    const p = { x: d.x - ((d.x - h.x) / len) * back, z: d.z - ((d.z - h.z) / len) * back };
    await teleport(page, p.x, p.z, facing(p, d), 800);
  }
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1500);
  await step('first-catch');

  // The town: E at the gate, then every tab.
  const gate = marks.home.gate;
  await teleport(page, gate.x + 2, gate.z, facing({ x: gate.x + 2, z: gate.z }, gate), 800);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.city')).toBeVisible({ timeout: 30_000 });
  for (const tab of ['Farm', 'Quests', 'Nest', 'Shop', 'Work', 'Dinopedia']) {
    await page.locator('.tabs button', { hasText: tab }).click();
    await page.waitForTimeout(600);
    await step(`town-${tab.toLowerCase()}`);
  }
  await page.locator('button', { hasText: 'To the forest' }).click();
  await expect(page.locator('.city')).toBeHidden({ timeout: 30_000 });

  // The first evening and night at the farm.
  const s0 = await sim(page);
  // A day is 600 s: 25 s an hour, and the game starts at 8 in the morning.
  const hour = (8 + s0.time / 25) % 24;
  await skipTime(page, ((((20.6 - hour) % 24) + 24) % 24) * 25);
  await teleport(page, inside.x, inside.z - 6, 0, 2500);
  await step('first-night', 'the poachers come at night once the farm has a star');
  expect(errors).toEqual([]);

  // ---------- Part 2: the robot's game, at every star and camp ----------
  const saves = fs
    .readdirSync(OUT)
    .filter((f) => f.startsWith('save-') && f.endsWith('.txt'))
    .sort();
  for (const file of saves) {
    const text = fs.readFileSync(`${OUT}/${file}`, 'utf8');
    // A clean browser for each save, so the game open before cannot save over it.
    const context = await browser.newContext({
      baseURL: test.info().project.use.baseURL ?? 'http://localhost:5174',
      viewport: { width: 1280, height: 800 },
    });
    await context.addInitScript(
      ([key, value]) => {
        localStorage.setItem(key, value);
      },
      [SAVE_KEY, text] as const,
    );
    if (page !== first) await page.context().close();
    page = await context.newPage();
    await page.goto('/?hq');
    await page.waitForFunction(() => typeof window.__dino?.sim === 'function', null, {
      timeout: 60_000,
    });
    await waitForChunks(page);
    // A save made right at a freed camp still has the solved lock open: close it.
    await page.evaluate(() => {
      (window.__dino?.dispatch as (a: unknown) => void)({ type: 'closeField' });
    });
    const { farm } = (await landmarks(page)) as unknown as {
      farm: Vec2 & { entrance: Vec2 };
    };
    const label = file.replace(/^save-\d+-\d+-/, '').replace(/\.txt$/, '');
    // A look over the farm from its entrance.
    const look = {
      x: farm.entrance.x + (farm.entrance.x - farm.x) * 0.25,
      z: farm.entrance.z + (farm.entrance.z - farm.z) * 0.25,
    };
    await teleport(page, look.x, look.z, facing(look, farm), 2500);
    await waitForChunks(page);
    await step(`robot-${label}-farm`, `the robot's game at "${label}"`);
    await page.evaluate(() => {
      (window.__dino?.dispatch as (a: unknown) => void)({ type: 'enterCity' });
    });
    await expect(page.locator('.city')).toBeVisible({ timeout: 30_000 });
    await step(`robot-${label}-town`);
    await page.evaluate(() => {
      (window.__dino?.dispatch as (a: unknown) => void)({ type: 'leaveCity' });
    });
  }
});
