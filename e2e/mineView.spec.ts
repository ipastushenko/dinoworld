import { expect, test, type Page } from '@playwright/test';

import { openGame, teleport } from './helpers';

declare const process: { env: Record<string, string | undefined> };

/**
 * The view inside a mine is never covered: the explorer walks in through the tunnel to the hall
 * (by the keys, the camera following as in play), round the cart, up to the veins on both walls,
 * turns round in the hall and looks round, then walks out. Every frame or so: what is drawn
 * between the camera and the explorer (`__dino.cameraBlockers`, lines to the feet, chest and
 * head), with pictures in notes/mine-view/.
 */
const DIR = 'notes/mine-view';

interface Mine {
  x: number;
  z: number;
  angle: number;
  floor: number;
}
interface Vein {
  x: number;
  z: number;
  out: { x: number; z: number };
}
interface Blocker {
  name: string;
  at: number;
  line: string;
}

const toWorld = (m: Mine, p: { x: number; z: number }) => {
  const c = Math.cos(m.angle);
  const s = Math.sin(m.angle);
  return { x: m.x + p.x * c + p.z * s, z: m.z - p.x * s + p.z * c };
};

/** The way in (local, mines.ts MINE_WAY), out past the mouth first. */
const WAY = [
  { x: 0, z: 5.5 },
  { x: 0, z: 3.2 },
  { x: 0, z: -4 },
  { x: -1.5, z: -9 },
  { x: -4, z: -13 },
  { x: -4.6, z: -14.2 },
];

/** Steers the explorer along world points by the keys' input (`__dino.drive`). */
async function follow(page: Page, points: { x: number; z: number }[], run = false) {
  await page.evaluate(
    ({ points, run }) => {
      const d = window.__dino as Record<string, unknown>;
      let k = 0;
      d.driveDone = false;
      d.drive = () => {
        const h = (d.sim as () => { hero: { x: number; z: number; angle: number } })().hero;
        let p = points[k];
        while (p && Math.hypot(p.x - h.x, p.z - h.z) < 0.6) p = points[++k];
        if (!p) {
          d.driveDone = true;
          return { forward: 0, turn: 0 };
        }
        const want = Math.atan2(p.x - h.x, p.z - h.z);
        let err = want - h.angle;
        while (err > Math.PI) err -= 2 * Math.PI;
        while (err < -Math.PI) err += 2 * Math.PI;
        return {
          forward: Math.abs(err) > 1.2 ? 0 : 1,
          turn: Math.max(-1, Math.min(1, err * 3)),
          run,
        };
      };
    },
    { points, run },
  );
}

async function stop(page: Page) {
  await page.evaluate(() => {
    const d = window.__dino as Record<string, unknown>;
    delete d.drive;
  });
}

test.describe('the view inside a mine', () => {
  test.setTimeout(300_000);

  test('nothing covers the explorer in the tunnel and the hall', async ({ page }) => {
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
      writeFileSync: (p: string, t: string) => void;
      mkdirSync: (p: string, o: { recursive: boolean }) => void;
    };
    fs.mkdirSync(DIR, { recursive: true });
    const quality = (process.env.MINE_Q ?? 'high') as 'high';
    const errors = await openGame(page, { quality });
    const mine = await page.evaluate(() => (window.__dino?.world as { mines: Mine[] }).mines[0]);
    expect(mine).toBeDefined();
    if (!mine) return;
    const veins = await page.evaluate(() => window.__dino?.mineVeins as Vein[]);
    // (in front of the full cart on the rails)
    const out = toWorld(mine, { x: 0, z: 6 });
    await teleport(page, out.x, out.z, mine.angle + Math.PI, 3000);
    await page.waitForTimeout(1500);

    const log: string[] = [];
    const bad: { where: string; what: Blocker[] }[] = [];
    let shots = 0;
    let samples = 0;
    /** Samples what is in the way while `until` is false, a picture now and then. */
    const watch = async (leg: string, until: () => Promise<boolean>, max = 20_000) => {
      const t0 = Date.now();
      let k = 0;
      while (Date.now() - t0 < max && !(await until())) {
        const s = await page.evaluate(() => {
          const d = window.__dino as Record<string, unknown>;
          const h = (d.sim as () => { hero: { x: number; z: number } })().hero;
          return {
            hero: [h.x, h.z],
            cam: (d.cameraAt as () => number[])(),
            what: (d.cameraBlockers as () => Blocker[])(),
          };
        });
        samples++;
        if (s.what.length > 0) {
          bad.push({ where: leg, what: s.what });
          const loc = (p: number[]) => {
            const dx = (p[0] ?? 0) - mine.x;
            const dz = (p[p.length - 1] ?? 0) - mine.z;
            const c = Math.cos(mine.angle);
            const sn = Math.sin(mine.angle);
            return `(${(dx * c - dz * sn).toFixed(1)}, ${(dx * sn + dz * c).toFixed(1)})`;
          };
          const camY = ((s.cam[1] ?? 0) - mine.floor).toFixed(1);
          log.push(
            `- ${leg}: hero ${loc(s.hero)} cam ${loc(s.cam)} y ${camY}: ${s.what.map((b) => `${b.line} ${b.name} at ${String(b.at)}`).join('; ')}`,
          );
        }
        if (k++ % 6 === 0 || s.what.length > 0)
          await page.screenshot({
            path: `${DIR}/${String(shots++).padStart(3, '0')}-${leg}${s.what.length ? '-BAD' : ''}.png`,
          });
        await page.waitForTimeout(100);
      }
    };
    const done = () =>
      page.evaluate(() => (window.__dino as Record<string, unknown>).driveDone === true);

    // In through the mouth and the tunnel's bends to the hall.
    await follow(
      page,
      WAY.map((p) => toWorld(mine, p)),
    );
    await watch('in', done);
    // Round in the hall: to the veins on either wall and the far one, past the cart.
    for (const [i, v] of veins.entries()) {
      await follow(page, [toWorld(mine, { x: v.x + v.out.x * 1.1, z: v.z + v.out.z * 1.1 })]);
      await watch(`vein${String(i)}`, done, 8000);
    }
    await stop(page);
    // Turning round on the spot, then looking round the explorer (the right stick's way).
    await page.evaluate(() => {
      const d = window.__dino as Record<string, unknown>;
      let t = 0;
      d.drive = (dt: number) => {
        t += dt;
        return { forward: 0, turn: t < 2.2 ? 1 : 0 };
      };
    });
    const never = () => Promise.resolve(false);
    await watch('turn', never, 2600);
    await stop(page);
    for (const yaw of [0.8, 1.6, 2.4, 3.14, -2.4, -1.6, -0.8, 0]) {
      await page.evaluate((y) => {
        const look = (window.__dino as Record<string, unknown>).look as { yaw: number };
        look.yaw = y;
      }, yaw);
      await watch(`look${yaw.toFixed(1)}`, never, 500);
    }
    // And out again, running.
    // (round the hall's cart first)
    await follow(
      page,
      [{ x: -6.4, z: -13.4 }, ...[...WAY].reverse()].map((p) => toWorld(mine, p)),
      true,
    );
    await watch('out', done);
    await stop(page);

    const report = [
      '# The view inside a mine',
      '',
      `${String(samples)} samples, ${String(bad.length)} with something between the camera and the explorer.`,
      '',
      ...log,
    ].join('\n');
    fs.writeFileSync(`${DIR}/report.md`, report + '\n');
    console.log(report.split('\n').slice(0, 40).join('\n'));
    expect(errors.filter((e) => /webgl|shader|gl_/i.test(e))).toEqual([]);
    // The head and the chest always in sight; the feet may go behind a cart or a wall's foot
    // near the explorer, not behind rock right in front of the camera.
    const covered = bad.filter((b) => b.what.some((w) => w.line !== 'feet' || w.at < 0.5));
    expect(covered.map((b) => b.where)).toEqual([]);
  });
});
