import { test, type Page } from '@playwright/test';

import { findBuilding, openGame, skipTime, teleport, waitForChunks } from './helpers';

/**
 * Frames per second in the heavy places, on "Beautiful" — only on demand:
 *   docker compose run --rm -e FPS=1 e2e npx playwright test fpsScenes
 * Each scene: frames per second, the slowest frame and draw calls; written to
 * notes/graphics/fps-scenes.md, to compare before and after a speed-up.
 */

declare const process: { env: Record<string, string | undefined> };

interface Fs {
  writeFileSync: (path: string, text: string) => void;
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;

interface Reading {
  scene: string;
  fps: number;
  worst: number;
  /** Frames slower than 34 ms (below 30 fps). */
  long: number;
  calls: number;
  triangles: number;
  programs: number;
}

/** Frames per second and the slowest frame (ms) over a few seconds. */
function measure(page: Page, ms: number) {
  return page.evaluate(
    (duration) =>
      new Promise<{ fps: number; worst: number; long: number }>((resolve) => {
        let frames = 0;
        let worst = 0;
        let long = 0;
        const start = performance.now();
        let last = start;
        const tick = () => {
          const now = performance.now();
          worst = Math.max(worst, now - last);
          if (now - last > 34) long++;
          last = now;
          frames++;
          if (now - start < duration) requestAnimationFrame(tick);
          else resolve({ fps: frames / ((now - start) / 1000), worst, long });
        };
        requestAnimationFrame(tick);
      }),
    ms,
  );
}

const stats = (page: Page) =>
  page.evaluate(() => {
    const s = (
      window.__dino?.graphicsInfo as
        (() => { calls: number; triangles: number; programs: number }) | undefined
    )?.();
    return { calls: s?.calls ?? 0, triangles: s?.triangles ?? 0, programs: s?.programs ?? 0 };
  });

test.describe('frames per second in heavy places', () => {
  test.skip(!process.env.FPS, 'only on demand: FPS=1');

  test('start, ruins, camp, Dark Town, farm at night', async ({ page }) => {
    test.setTimeout(400_000);
    const readings: Reading[] = [];
    const scene = async (name: string, x: number, z: number, angle: number) => {
      // Arriving: chunks stream in, new materials are built; the slowest frame shows hitches.
      const before = await stats(page);
      await teleport(page, x, z, angle, 200);
      const arrive = await measure(page, 4000);
      await waitForChunks(page);
      const stay = await measure(page, 4000);
      const s = await stats(page);
      readings.push({ scene: `${name} (arriving)`, ...arrive, ...s, programs: before.programs });
      readings.push({ scene: name, ...stay, ...s });
      console.log(name, arrive, stay, s);
    };
    await openGame(page, { quality: 'high', url: process.env.CHECK ? '' : '&nocheck' });
    await page.waitForTimeout(3000);
    const lm = (await page.evaluate(
      () => (window.__dino?.world as { landmarks: unknown }).landmarks,
    )) as Record<string, unknown>;
    const home = lm.home as { x: number; z: number };
    await scene('start', home.x, home.z - 4, 0);
    const ruin = (await findBuilding(page, 'house'))?.building as
      { x: number; z: number } | undefined;
    if (ruin) await scene('ruins', ruin.x, ruin.z - 14, 0);
    const camp = (lm.camps as { x: number; z: number }[])[0];
    if (camp) await scene('poachers camp', camp.x, camp.z - 14, 0);
    const dark = lm.dark as { x: number; z: number };
    await scene('Dark Town', dark.x, dark.z - 30, 0);
    // The nearest volcano: first at rest, then erupting (lava fountain, ash, streams).
    const volcanoes = await page.evaluate(() =>
      (window.__dino?.volcanoes as (() => { x: number; z: number }[]) | undefined)?.(),
    );
    const v = volcanoes?.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
    if (v) {
      await scene('volcano', v.x - 215, v.z - 215, Math.PI / 4);
      await page.evaluate(() => {
        (window.__dino?.erupt as () => void)();
      });
      await page.waitForTimeout(6000);
      const erupting = await measure(page, 4000);
      readings.push({ scene: 'volcano erupting', ...erupting, ...(await stats(page)) });
    }
    const farm = lm.farm as { x: number; z: number };
    await skipTime(page, 13 * 25);
    await scene('farm at night', farm.x, farm.z - 10, 0);

    // The museum, its own scene: every hall repaired and every skeleton whole (the most it
    // will ever draw), at the entrance and in the big hall of the hunters.
    await page.evaluate(() => {
      const st = (window.__dino?.state as () => { arch: { museum: object } })();
      const found: Record<string, true> = {};
      for (const s of window.__dino?.speciesIds as string[])
        for (const p of ['skull', 'spine', 'ribs', 'limbs', 'tail']) found[`bone:${s}:${p}`] = true;
      (window.__dino?.give as (p: object) => void)({
        arch: {
          ...st.arch,
          tools: true,
          found,
          museum: { ...st.arch.museum, open: window.__dino?.hallIds, placed: found },
        },
      });
    });
    const door = (lm.museum as { door: { x: number; z: number } }).door;
    await teleport(page, door.x, door.z, 0, 500);
    await page.keyboard.press('KeyE');
    await page.locator('.museum-view').waitFor();
    await page.waitForFunction(() => typeof window.__dino?.museumGfx === 'function');
    const museumScene = async (name: string, x: number, z: number, angle: number) => {
      await page.evaluate(
        ([px, pz, a]) => {
          (window.__dino?.museumTo as (x: number, z: number, a: number) => void)(px, pz, a);
        },
        [x, z, angle] as const,
      );
      const arrive = await measure(page, 3000);
      const stay = await measure(page, 4000);
      const g = await page.evaluate(() =>
        (
          window.__dino?.museumGfx as () => { calls: number; triangles: number; programs: number }
        )(),
      );
      readings.push({ scene: `${name} (arriving)`, ...arrive, ...g });
      readings.push({ scene: name, ...stay, ...g });
      console.log(name, arrive, stay, g);
    };
    const plan = await page.evaluate(
      () =>
        (
          window.__dino?.museum as () => {
            plan: {
              start: { x: number; z: number };
              halls: { id: string; door: { x: number; z: number }; side: number }[];
            };
          }
        )().plan,
    );
    await museumScene('museum, entrance', plan.start.x, plan.start.z + 2, 0);
    const hunters = plan.halls.find((h) => h.id === 'predators');
    if (hunters)
      await museumScene(
        'museum, big hall',
        hunters.door.x + hunters.side * 5,
        hunters.door.z,
        hunters.side > 0 ? Math.PI / 2 : -Math.PI / 2,
      );

    const rows = readings.map(
      (r) =>
        `| ${r.scene} | ${r.fps.toFixed(1)} | ${r.worst.toFixed(0)} | ${r.long} | ${r.calls} | ${r.triangles} | ${r.programs} |`,
    );
    const fs = await nodeFs();
    fs.writeFileSync(
      'notes/graphics/fps-scenes.md',
      [
        `# Frames per second on "Beautiful" (${new Date().toISOString().slice(0, 16)})`,
        '',
        '| scene | fps | slowest frame, ms | frames over 34 ms | draw calls | triangles | shaders |',
        '|---|---|---|---|---|---|---|',
        ...rows,
        '',
      ].join('\n'),
    );
  });
});
