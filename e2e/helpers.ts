import { expect, type Page } from '@playwright/test';

export const SHOTS = 'e2e/screenshots';
export const TEST_SEED = 7919;

export interface Vec2 {
  x: number;
  z: number;
}

export interface DebugBuilding extends Vec2 {
  id: string;
  kind: string;
  style: string;
  w: number;
  d: number;
  doorSide: number;
}

interface DebugChunk {
  buildings: DebugBuilding[];
  boxes: (Vec2 & { id: string; darts: number })[];
  debris: (Vec2 & { id: string; planks: number; metal: number })[];
  bushes: (Vec2 & { id: string })[];
  decor: (Vec2 & { kind: string })[];
}

/** The parts of the world object the tests use inside the page. */
export interface DebugWorld {
  chunk: (cx: number, cz: number) => DebugChunk;
  height: (x: number, z: number) => number;
  biome: (x: number, z: number) => string;
  landmarks: {
    home: Vec2 & { gate: Vec2; half: number };
    dark: Vec2 & { gate: Vec2 };
    camps: (Vec2 & { id: number })[];
    roads: Vec2[][];
  };
}

export interface DebugSim {
  hero: Vec2 & { angle: number };
  time: number;
}

export interface DebugState {
  screen: string;
  darts: number;
  planks: number;
  metal: number;
  eggs: unknown[];
  message: string;
  steps: number;
}

/**
 * Opens the game on the fixed test world. Tests run on the simplest graphics ("Fast"), so they
 * are quick and the same on any computer; a test can ask for another level.
 */
export async function openGame(
  page: Page,
  {
    quality = 'low',
    shows = false,
    url = '',
  }: {
    quality?: 'ultra' | 'high' | 'low' | 'auto';
    /** Keep the "new kind!" cards and the finale show (other tests skip them). */
    shows?: boolean;
    /** More of the address, like `&nocheck`. */
    url?: string;
  } = {},
): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  // A fixed world, so every run walks the same valley.
  await page.goto(`/?quality=${quality}&seed=${TEST_SEED}${url}`);
  await page.waitForFunction(() => typeof window.__dino?.sim === 'function', null, {
    timeout: 60_000,
  });
  if (!shows) {
    await page.evaluate(() => {
      (window.__dino as Record<string, unknown>).noShows = true;
    });
  }
  await page.locator('.world-canvas canvas').click();
  await waitForChunks(page);
  return errors;
}

/** Waits until chunk streaming has caught up around the hero. */
export async function waitForChunks(page: Page) {
  await page.waitForFunction(
    () => {
      const d = window.__dino;
      return typeof d?.chunksReady === 'function' && (d.chunksReady as () => boolean)();
    },
    null,
    { timeout: 90_000 },
  );
}

export const chunkCount = (page: Page) =>
  page.evaluate(() => (window.__dino?.chunks as () => number)());

export const landmarks = (page: Page) =>
  page.evaluate(() => (window.__dino?.world as DebugWorld).landmarks);

export const sim = (page: Page) => page.evaluate(() => (window.__dino?.sim as () => DebugSim)());

export const state = (page: Page) =>
  page.evaluate(() => (window.__dino?.state as () => DebugState)());

/** The nearest building of a kind to the world centre, with its boxes and debris. */
export const findBuilding = (page: Page, kind: string) =>
  page.evaluate((k) => {
    const w = window.__dino?.world as DebugWorld;
    for (let r = 0; r < 12; r++) {
      for (let cx = -r; cx <= r; cx++) {
        for (let cz = -r; cz <= r; cz++) {
          if (Math.max(Math.abs(cx), Math.abs(cz)) !== r) continue;
          const c = w.chunk(cx, cz);
          const b = c.buildings.find((x) => x.kind === k);
          if (b) {
            const mine = (id: string) => id.startsWith(`${b.id}/`);
            return {
              building: b,
              boxes: c.boxes.filter((x) => mine(x.id)),
              debris: c.debris.filter((x) => mine(x.id)),
            };
          }
        }
      }
    }
    return null;
  }, kind);

/** A point of a biome (or under water for 'lake') within 3 km of home (the biomes are big). */
export const findBiome = (page: Page, biome: string) =>
  page.evaluate((want) => {
    const w = window.__dino?.world as DebugWorld;
    for (let r = 60; r < 3000; r += 20) {
      for (let a = 0; a < 6.28; a += 0.2) {
        const p = { x: Math.sin(a) * r, z: Math.cos(a) * r };
        const h = w.height(p.x, p.z);
        // The spot 14 m before it (where the hero stands) must be open, gentle ground.
        const back = w.height(p.x - 14, p.z - 14);
        const gentle = Math.abs(back - h) < 3 && Math.abs(w.height(p.x - 20, p.z - 20) - back) < 3;
        if (!gentle) continue;
        if (want === 'lake' ? h < -1.2 && back > -0.5 : w.biome(p.x, p.z) === want && h > 1)
          return p;
      }
    }
    return null;
  }, biome);

/** The nearest biome mark of a kind (reed, drift, skeleton, vent...) around home. */
export const findDecor = (page: Page, kind: string) =>
  page.evaluate((want) => {
    const w = window.__dino?.world as DebugWorld;
    for (let r = 0; r < 45; r++) {
      for (let cx = -r; cx <= r; cx++) {
        for (let cz = -r; cz <= r; cz++) {
          if (Math.max(Math.abs(cx), Math.abs(cz)) !== r) continue;
          const d = w.chunk(cx, cz).decor.find((m) => m.kind === want);
          if (d) return { x: d.x, z: d.z };
        }
      }
    }
    return null;
  }, kind);

export async function teleport(page: Page, x: number, z: number, angle: number, wait = 1500) {
  await page.evaluate(
    ([px, pz, a]) => {
      (window.__dino?.teleport as (x: number, z: number, angle: number) => void)(px, pz, a);
    },
    [x, z, angle] as const,
  );
  // Let the camera (and chunk streaming) catch up.
  await page.waitForTimeout(wait);
}

export async function skipTime(page: Page, seconds: number) {
  await page.evaluate((s) => {
    (window.__dino?.skipTime as (s: number) => void)(s);
  }, seconds);
}

/** Angle that makes the hero look from `from` towards `to`. */
export const facing = (from: Vec2, to: Vec2) => Math.atan2(to.x - from.x, to.z - from.z);

export async function shot(page: Page, name: string) {
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

/** A point `d` metres from `to` along the straight line towards `from`. */
export function approach(from: Vec2, to: Vec2, d: number): Vec2 {
  const len = Math.hypot(from.x - to.x, from.z - to.z) || 1;
  return { x: to.x + ((from.x - to.x) / len) * d, z: to.z + ((from.z - to.z) / len) * d };
}

export async function measureFps(page: Page, ms = 2000) {
  return page.evaluate(
    (duration) =>
      new Promise<number>((resolve) => {
        let frames = 0;
        const start = performance.now();
        const tick = () => {
          frames++;
          if (performance.now() - start < duration) requestAnimationFrame(tick);
          else resolve(frames / ((performance.now() - start) / 1000));
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );
}

interface OpenWorld {
  height: (x: number, z: number) => number;
  biome: (x: number, z: number) => string;
  chunksNear: (p: Vec2, r: number) => { trees: Vec2[]; rocks: Vec2[]; buildings: Vec2[] }[];
}

/** A wide, open, gentle meadow with no trees or houses around: a clear view to hunt. */
export const findOpen = (page: Page, clearance: number) =>
  page.evaluate((minGap) => {
    const w = window.__dino?.world as OpenWorld;
    const gentle = (p: Vec2, h: number) => {
      for (let dx = -15; dx <= 15; dx += 5)
        for (let dz = -15; dz <= 15; dz += 5) {
          const y = w.height(p.x + dx, p.z + dz);
          if (Math.abs(y - h) >= 3 || y <= 0.5) return false;
        }
      return true;
    };
    for (let r = 80; r < 1500; r += 15) {
      for (let a = 0; a < 6.28; a += 0.15) {
        const p = { x: Math.sin(a) * r, z: Math.cos(a) * r };
        const h = w.height(p.x, p.z);
        if (h < 1 || !gentle(p, h)) continue;
        const clear = w
          .chunksNear(p, 45)
          .every(
            (c) =>
              c.trees.every((t) => Math.hypot(t.x - p.x, t.z - p.z) > minGap) &&
              c.rocks.every((t) => Math.hypot(t.x - p.x, t.z - p.z) > minGap) &&
              c.buildings.every((b) => Math.hypot(b.x - p.x, b.z - p.z) > 40),
          );
        if (clear) return p;
      }
    }
    return null;
  }, clearance);

declare global {
  interface Window {
    __pad?: { buttons: number[]; axes: number[] } | null;
  }
}

/** A pretend gamepad: the test sets which buttons are down and where the stick points. */
export async function fakePad(page: Page) {
  await page.addInitScript(() => {
    window.__pad = { buttons: [], axes: [0, 0, 0, 0] };
    const read = () => {
      const p = window.__pad ?? { buttons: [], axes: [0, 0, 0, 0] };
      return {
        id: 'Test pad',
        index: 0,
        connected: true,
        mapping: 'standard',
        timestamp: performance.now(),
        axes: p.axes,
        buttons: Array.from({ length: 17 }, (_, b) => {
          const down = p.buttons.includes(b);
          return { pressed: down, touched: down, value: down ? 1 : 0 };
        }),
      };
    };
    // window.__pad = null unplugs the pad.
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => (window.__pad === null ? [] : [read()]),
    });
  });
}

export const setPad = (page: Page, buttons: number[], axes: number[] = [0, 0, 0, 0]) =>
  page.evaluate(
    ([b, a]) => {
      window.__pad = { buttons: [...b], axes: [...a] };
    },
    [buttons, axes] as const,
  );

/** Presses a button and lets it go, slowly enough for a slow test browser to see it. */
export async function tap(page: Page, button: number) {
  await setPad(page, [button]);
  await page.waitForTimeout(1200);
  await setPad(page, []);
  await page.waitForTimeout(800);
}

/** Picks a language in the ⚙️ settings (the flags live there) and closes them again. */
export async function setLanguage(page: Page, label: string) {
  await page.locator('.settings-button').click();
  await page.locator('.settings-menu').getByRole('button', { name: label }).click();
  await page.keyboard.press('Escape');
}

/** The text of the "new game" button, inside the ⚙️ settings. */
export async function newGameText(page: Page): Promise<string> {
  await page.locator('.settings-button').click();
  const text = await page.locator('.settings-menu .newgame').innerText();
  await page.keyboard.press('Escape');
  return text;
}

/** Opens the Buttons window (H) unless it is open already. */
export async function openHelp(page: Page) {
  const help = page.locator('.hud-help');
  if (!(await help.isVisible())) await page.keyboard.press('KeyH');
  await expect(help).toBeVisible({ timeout: 30_000 });
}
