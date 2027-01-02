import { expect, test, type Page } from '@playwright/test';

import { openGame, skipTime, teleport, waitForChunks } from './helpers';

declare const process: { env: Record<string, string | undefined> };

/**
 * Animations and flicker (on demand: ANIM=1; ANIM_ONLY=strips,still,world to run a part).
 * - Frame strips of every animation the game draws (?gallery=anim: the dinosaurs, the young,
 *   the explorer on foot, working and riding; the museum's figures; the farm's hatching), six
 *   frames each in notes/anim/strips/, and which ones do not move at all.
 * - Flicker: a still camera over the showcases and places, day and night, ten frames; pixels
 *   that jump back and forth with nothing moving there are reported with a crop
 *   (notes/anim/flicker/). Report: notes/anim/report.md.
 */
const DIR = 'notes/anim';
const only = process.env.ANIM_ONLY?.split(',');
const wanted = (part: string) => !only || only.includes(part);

interface Png {
  width: number;
  height: number;
  data: Uint8Array;
}
interface PngLib {
  sync: { read: (b: Uint8Array) => Png; write: (p: Png) => Uint8Array };
  new (o: { width: number; height: number }): Png;
}
interface Fs {
  writeFileSync: (p: string, t: string | Uint8Array) => void;
  mkdirSync: (p: string, o: { recursive: boolean }) => void;
  appendFileSync: (p: string, t: string) => void;
}

const libs = async () => {
  const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;
  const bundle = (await import(/* @vite-ignore */ 'playwright-core/lib/' + 'utilsBundle')) as {
    PNG: PngLib;
  };
  return { fs, PNG: bundle.PNG };
};

const luma = (d: Uint8Array, i: number) =>
  0.3 * (d[i] ?? 0) + 0.59 * (d[i + 1] ?? 0) + 0.11 * (d[i + 2] ?? 0);

/** How much two frames differ (share of pixels changed by more than a little). */
function moved(a: Png, b: Png): number {
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4)
    if (Math.abs(luma(a.data, i) - luma(b.data, i)) > 12) n++;
  return n / (a.width * a.height);
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  px: number;
}

/**
 * Pixels that blink: at least two jumps back and forth (up then down, or down then up) by more
 * than a clear step in a row of frames. Grouped in cells, then in boxes of touching cells.
 */
function blinks(frames: Png[]): { count: number; boxes: Box[] } {
  const f0 = frames[0];
  if (!f0) return { count: 0, boxes: [] };
  const { width: w, height: h } = f0;
  const CELL = 24;
  const cw = Math.ceil(w / CELL);
  const ch = Math.ceil(h / CELL);
  const cells = new Uint16Array(cw * ch);
  let count = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let flips = 0;
      let last = 0;
      for (let k = 1; k < frames.length; k++) {
        const d = luma(frames[k]?.data ?? f0.data, i) - luma(frames[k - 1]?.data ?? f0.data, i);
        if (Math.abs(d) < 40) continue;
        const s = Math.sign(d);
        if (last !== 0 && s !== last) flips++;
        last = s;
      }
      if (flips >= 2) {
        count++;
        const c = Math.floor(y / CELL) * cw + Math.floor(x / CELL);
        cells[c] = (cells[c] ?? 0) + 1;
      }
    }
  // Touching cells with a dozen blinking pixels or more, as boxes.
  const seen = new Uint8Array(cw * ch);
  const boxes: Box[] = [];
  for (let c = 0; c < cw * ch; c++) {
    if (seen[c] || (cells[c] ?? 0) < 12) continue;
    let [x0, y0, x1, y1, px] = [c % cw, Math.floor(c / cw), c % cw, Math.floor(c / cw), 0];
    const stack = [c];
    seen[c] = 1;
    while (stack.length) {
      const k = stack.pop() ?? 0;
      const kx = k % cw;
      const ky = Math.floor(k / cw);
      px += cells[k] ?? 0;
      x0 = Math.min(x0, kx);
      y0 = Math.min(y0, ky);
      x1 = Math.max(x1, kx);
      y1 = Math.max(y1, ky);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nx = kx + dx;
        const ny = ky + dy;
        const n = ny * cw + nx;
        if (nx < 0 || ny < 0 || nx >= cw || ny >= ch || seen[n] || (cells[n] ?? 0) < 12) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    boxes.push({
      x: x0 * CELL,
      y: y0 * CELL,
      w: (x1 - x0 + 1) * CELL,
      h: (y1 - y0 + 1) * CELL,
      px,
    });
  }
  boxes.sort((a, b) => b.px - a.px);
  return { count, boxes };
}

/** A part of a frame, a little bigger than the box, as a picture. */
function crop(PNG: PngLib, f: Png, b: Box): Uint8Array {
  const pad = 24;
  const x0 = Math.max(0, b.x - pad);
  const y0 = Math.max(0, b.y - pad);
  const x1 = Math.min(f.width, b.x + b.w + pad);
  const y1 = Math.min(f.height, b.y + b.h + pad);
  const out = new PNG({ width: x1 - x0, height: y1 - y0 });
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * f.width + x) * 4;
      const o = ((y - y0) * out.width + (x - x0)) * 4;
      for (let k = 0; k < 4; k++) out.data[o + k] = f.data[i + k] ?? 0;
    }
  return PNG.sync.write(out);
}

async function frames(page: Page, n: number, gap: number): Promise<Uint8Array[]> {
  const out: Uint8Array[] = [];
  for (let k = 0; k < n; k++) {
    const shot: unknown = await page.screenshot();
    out.push(shot as Uint8Array);
    await page.waitForTimeout(gap);
  }
  return out;
}

const report: string[] = [];
const note = (s: string) => {
  report.push(s);
  console.log(s);
};

test.describe('animations and flicker', () => {
  test.skip(!process.env.ANIM, 'on demand: ANIM=1');
  test.setTimeout(1_500_000);

  test.afterAll(async () => {
    const { fs } = await libs();
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(
      `${DIR}/report.md`,
      ['# Animations and flicker', '', ...report, ''].join('\n'),
    );
  });

  test('frame strips of every animation', async ({ page }) => {
    test.skip(!wanted('strips'), 'not in ANIM_ONLY');
    const { fs, PNG } = await libs();
    fs.mkdirSync(`${DIR}/strips`, { recursive: true });
    await page.setViewportSize({ width: 800, height: 600 });
    await page.goto('/?gallery=anim');
    await page.waitForFunction(() => window.__anim !== undefined);
    const names = await page.evaluate(() => window.__anim?.names ?? []);
    note('## Frame strips (?gallery=anim&at=N)');
    const still: string[] = [];
    for (const [i, name] of names.entries()) {
      await page.goto(`/?gallery=anim&at=${String(i)}`);
      await page.locator('.gallery canvas').waitFor();
      // (the bodies come in a few seconds)
      await page.waitForTimeout(4500);
      const shots = await frames(page, 6, 140);
      shots.forEach((s, k) => {
        fs.writeFileSync(`${DIR}/strips/${name}-${String(k)}.png`, s);
      });
      const pngs = shots.map((s) => PNG.sync.read(s));
      const steps = pngs.slice(1).map((p, k) => moved(pngs[k] ?? p, p));
      const most = Math.max(...steps);
      const calm = /stand|sleep/.test(name) ? 0.0005 : 0.003;
      if (most < calm) still.push(name);
      note(`- ${name}: moved ${steps.map((m) => (m * 100).toFixed(1)).join(' ')} %`);
    }
    note(
      `Not moving (where they should): ${still.filter((n) => !/stand|sleep/.test(n)).join(', ') || 'none'}`,
    );
    // The museum's figures and the farm's hatching, as the game draws them.
    for (const [name, url] of [
      ['museum-figures', '/?gallery=museum&at=predators&open&deep=7&bones=all'],
      ['museum-rising', '/?gallery=museum&at=duckbills&open&deep=4&grow'],
    ] as const) {
      await page.goto(url);
      await page.locator('.gallery canvas').waitFor();
      await page.waitForTimeout(3000);
      const shots = await frames(page, 6, 200);
      shots.forEach((s, k) => {
        fs.writeFileSync(`${DIR}/strips/${name}-${String(k)}.png`, s);
      });
      const pngs = shots.map((s) => PNG.sync.read(s));
      note(
        `- ${name}: moved ${pngs
          .slice(1)
          .map((p, k) => (moved(pngs[k] ?? p, p) * 100).toFixed(1))
          .join(' ')} %`,
      );
    }
    expect(names.length).toBeGreaterThan(20);
  });

  /**
   * Lets a test stop the page's clock: with `window.__freeze` set, performance.now and the
   * frame times stand still, so the wind, the water and the creatures hold still too.
   */
  async function clockStopper(page: Page) {
    await page.addInitScript(() => {
      const w = window as unknown as { __freeze?: number };
      const now = performance.now.bind(performance);
      performance.now = () => w.__freeze ?? now();
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) =>
        raf((t) => {
          cb(w.__freeze ?? t);
        });
    });
  }

  /**
   * Ten frames of a still view; what blinks in them, with crops. First as it is (the wind, the
   * water and the fire move: that is motion, not flicker), then with the clock stopped: what
   * still changes then really blinks.
   */
  async function stillView(page: Page, name: string) {
    const moving = await stillShots(page, name);
    await page.evaluate(() => {
      (window as unknown as { __freeze?: number }).__freeze = performance.now();
    });
    await page.waitForTimeout(300);
    const still = await stillShots(page, `${name}-stopped`);
    await page.evaluate(() => {
      delete (window as unknown as { __freeze?: number }).__freeze;
    });
    return { moving, still };
  }

  async function stillShots(page: Page, name: string) {
    const { fs, PNG } = await libs();
    fs.mkdirSync(`${DIR}/flicker`, { recursive: true });
    const shots = await frames(page, 10, 90);
    const pngs = shots.map((s) => PNG.sync.read(s));
    const { count, boxes } = blinks(pngs);
    const f0 = pngs[0];
    const f1 = pngs[1];
    fs.writeFileSync(`${DIR}/flicker/${name}.png`, shots[0] ?? new Uint8Array());
    boxes.slice(0, 5).forEach((b, k) => {
      if (f0) fs.writeFileSync(`${DIR}/flicker/${name}-box${String(k)}-a.png`, crop(PNG, f0, b));
      if (f1) fs.writeFileSync(`${DIR}/flicker/${name}-box${String(k)}-b.png`, crop(PNG, f1, b));
    });
    note(
      `- ${name}: ${String(count)} blinking pixels${
        boxes.length
          ? `; spots ${boxes
              .slice(0, 5)
              .map(
                (b) =>
                  `${String(b.w)}×${String(b.h)} at ${String(b.x)},${String(b.y)} (${String(b.px)})`,
              )
              .join('; ')}`
          : ''
      }`,
    );
    return count;
  }

  test('flicker: a still camera over the showcases, day and night', async ({ page }) => {
    test.skip(!wanted('still'), 'not in ANIM_ONLY');
    await page.setViewportSize({ width: 1280, height: 800 });
    await clockStopper(page);
    note('## Flicker on the showcases (still camera; "-stopped": with the clock stopped)');
    for (const q of [
      'buildings',
      'buildings&night',
      'buildings&at=0',
      'buildings&at=3&night',
      'town',
      'rooms',
      'crates',
      'land',
      'ride&at=0',
      'anim&night',
    ]) {
      await page.goto(`/?gallery=${q}`);
      await page.locator('.gallery canvas').waitFor();
      await page.waitForTimeout(q.startsWith('ride') || q.startsWith('anim') ? 7000 : 3000);
      await stillView(page, `gallery-${q.replace(/[&=]/g, '-')}`);
    }
    for (const thing of ['camp', 'farm', 'mine', 'dark']) {
      await page.goto(`/?look=${thing}`);
      await page.waitForFunction(() => window.__look?.ready() === true, undefined, {
        timeout: 60_000,
      });
      await page.waitForTimeout(2500);
      await stillView(page, `look-${thing}`);
    }
  });

  test('flicker: a still camera in the valley, by day, at dusk and at night', async ({ page }) => {
    test.skip(!wanted('world'), 'not in ANIM_ONLY');
    await clockStopper(page);
    await openGame(page, { quality: 'high' });
    note(
      '## Flicker in the valley (still camera, the explorer standing; "-stopped": clock stopped)',
    );
    const marks = await page.evaluate(() => {
      const w = window.__dino?.world as {
        landmarks: { farm: { rect: { minX: number; maxX: number; maxZ: number } } };
      };
      const h = (window.__dino?.sim as () => { hero: { x: number; z: number } })().hero;
      return { farm: w.landmarks.farm.rect, spawn: { x: h.x, z: h.z } };
    });
    const fx = (marks.farm.minX + marks.farm.maxX) / 2;
    // (a day is 600 s from 8 in the morning: to 7 in the evening, then to 11 at night)
    for (const [when, skip] of [
      ['day', 0],
      ['dusk', 275],
      ['night', 100],
    ] as const) {
      if (skip) await skipTime(page, skip);
      await teleport(page, marks.spawn.x, marks.spawn.z, 0, 2500);
      await waitForChunks(page);
      await page.waitForTimeout(1500);
      await stillView(page, `valley-start-${when}`);
      await teleport(page, fx, marks.farm.maxZ + 6, Math.PI, 2500);
      await waitForChunks(page);
      await page.waitForTimeout(1500);
      await stillView(page, `valley-farm-${when}`);
    }
  });
});
