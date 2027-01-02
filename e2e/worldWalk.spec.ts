import { expect, test, type Page } from '@playwright/test';

import { createWorld } from '@/game/world3d/world';

import { findPath } from '../tests/playthrough/path';

import {
  findBiome,
  landmarks,
  measureFps,
  openGame,
  skipTime,
  state,
  teleport,
  waitForChunks,
  type Vec2,
} from './helpers';

declare const process: { env: Record<string, string | undefined> };

interface Fs {
  writeFileSync: (path: string, text: string) => void;
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;

/**
 * A walk through the whole world (on demand: WALK=1), the way a child would go: the explorer
 * walks by the keys (no jumps) from the camp to the farm, through every one of the ten places,
 * to a poachers' camp, the Dark Town's gate, a dig site, into a mine's hall and out, in through
 * the museum's door and out; then at night round the camp and the farm, and on a
 * quetzalcoatlus through the air to the Dark Town and back.
 *
 * On the way it notes where the explorer got stuck, where it stood inside a tree or a wall,
 * every frame that took long (with the place), the frames per second at every stop and the
 * console's errors. A picture of every stop and a report go to notes/new-world/walk/.
 */
const DIR = 'notes/new-world/walk';
/** The game runs this much faster while walking (the pictures are taken at normal speed). */
const SPEED = Number(process.env.WALK_SPEED ?? '1');

interface Stop {
  name: string;
  fps: number;
  at: Vec2;
}
interface Leg {
  name: string;
  metres: number;
  seconds: number;
  gaveUp: boolean;
  stuck: Vec2[];
  /** What stood round the hero the first time it got stuck at each spot. */
  why: string[];
  inside: Vec2[];
  hitches: { x: number; z: number; ms: number }[];
  worst: number;
  fps: number;
}

interface WalkWorld {
  height: (x: number, z: number) => number;
  biome: (x: number, z: number) => string;
  solidsNear: (
    p: Vec2,
    r: number,
  ) => {
    circles: { x: number; z: number; r: number }[];
    rects: { minX: number; maxX: number; minZ: number; maxZ: number }[];
  };
}

const hero = (page: Page) =>
  page.evaluate(
    () => (window.__dino?.sim as () => { hero: Vec2 & { angle: number; alt?: number } })().hero,
  );

/**
 * Walks (or flies) through `points` by holding the keys, steering every frame; turns aside when
 * stuck. Runs in the page, so the steering and the frame times are exact.
 */
export function walkTo(
  page: Page,
  name: string,
  target: Vec2 | Vec2[],
  o: { near?: number; fly?: boolean } = {},
) {
  const points = Array.isArray(target) ? target : [target];
  return page.evaluate(
    async ({ name, points, near, fly, speed }): Promise<Leg> => {
      let next = 0;
      const to = { ...(points[0] ?? { x: 0, z: 0 }) };
      const d = window.__dino as Record<string, unknown>;
      const w = d.world as WalkWorld;
      const sim = d.sim as () => { hero: Vec2 & { angle: number } };
      const hold = d.hold as (i: object | null) => void;
      const start = sim().hero;
      let metres = 0;
      let prev: Vec2 = start;
      for (const q of points) {
        metres += Math.hypot(q.x - prev.x, q.z - prev.z);
        prev = q;
      }
      // Long enough for the way round a lake or a hill, not for ever.
      const limit = (metres / (fly ? 14 : 5) / speed + 60) * 1000;
      return new Promise<Leg>((done) => {
        const t0 = performance.now();
        let last = t0;
        const frames: number[] = [];
        const hitches: Leg['hitches'] = [];
        const stuck: Vec2[] = [];
        const why: string[] = [];
        const inside: Vec2[] = [];
        let checkAt = t0;
        let checkPos = { x: start.x, z: start.z };
        // Going round a wall: first turn aside, then walk along it, longer each time.
        let turnUntil = 0;
        let dodgeUntil = 0;
        let dodgeTurn = 1;
        let dodgeFrom: Vec2 | null = null;
        const step = () => {
          const now = performance.now();
          const dt = now - last;
          last = now;
          frames.push(dt);
          const h = sim().hero;
          if (dt > 50 && now - t0 > 500)
            hitches.push({ x: Math.round(h.x), z: Math.round(h.z), ms: Math.round(dt) });
          const dx = to.x - h.x;
          const dz = to.z - h.z;
          const left = Math.hypot(dx, dz);
          const over = now - t0 > limit;
          // On to the next point of the way (the last one must be reached closer).
          if (next < points.length - 1 && left < 1.3) {
            next++;
            Object.assign(to, points[next]);
            requestAnimationFrame(step);
            return;
          }
          if ((next === points.length - 1 && left < near) || over) {
            hold(null);
            const sorted = [...frames].sort((a, b) => a - b);
            const mean = frames.reduce((a, b) => a + b, 0) / Math.max(1, frames.length);
            done({
              name,
              metres: Math.round(metres),
              seconds: Math.round((now - t0) / 100) / 10,
              gaveUp: over,
              stuck: stuck.slice(0, 20),
              why,
              inside,
              hitches: hitches.slice(0, 12),
              worst: Math.round(sorted[Math.max(0, sorted.length - 2)] ?? 0),
              fps: Math.round(1000 / mean),
            });
            return;
          }
          // Inside a tree or a wall? (The hero's middle more than 10 cm into it.)
          if (!fly && frames.length % 10 === 0) {
            const s = w.solidsNear(h, 2);
            const inTree = s.circles.some((c) => Math.hypot(h.x - c.x, h.z - c.z) < c.r - 0.1);
            const inWall = s.rects.some(
              (r) =>
                h.x > r.minX + 0.1 &&
                h.x < r.maxX - 0.1 &&
                h.z > r.minZ + 0.1 &&
                h.z < r.maxZ - 0.1,
            );
            if ((inTree || inWall) && inside.length < 20)
              inside.push({ x: Math.round(h.x * 10) / 10, z: Math.round(h.z * 10) / 10 });
          }
          // Not moving for two seconds: stuck; turn aside for a moment (one way, then the other).
          if (now - checkAt > 2000 / speed && now > dodgeUntil) {
            if (Math.hypot(h.x - checkPos.x, h.z - checkPos.z) < 1) {
              const spot = { x: Math.round(h.x), z: Math.round(h.z) };
              if (!stuck.some((q) => q.x === spot.x && q.z === spot.z) && why.length < 6) {
                const s = w.solidsNear(h, 3);
                const round = (n: number) => Math.round(n * 10) / 10;
                why.push(
                  `${spot.x},${spot.z}: ground ${round(w.height(h.x, h.z))} m, ${w.biome(h.x, h.z)}, ` +
                    `trees ${JSON.stringify(s.circles.map((c) => [round(c.x), round(c.z), round(c.r)]))}, ` +
                    `walls ${JSON.stringify(s.rects.map((r) => [round(r.minX), round(r.maxX), round(r.minZ), round(r.maxZ)]))}`,
                );
              }
              stuck.push(spot);
              const k = stuck.length;
              // Left twice, then right twice, each try walking farther along the wall.
              dodgeTurn = Math.floor((k - 1) / 2) % 2 ? -1 : 1;
              dodgeFrom = { x: h.x, z: h.z };
              turnUntil = now + 450 / speed;
              dodgeUntil = turnUntil + (1200 + 700 * Math.min(k, 10)) / speed;
            }
            checkAt = now;
            checkPos = { x: h.x, z: h.z };
          }
          if (dodgeFrom && now >= dodgeUntil) {
            // A dodge that moved nowhere: the hero is walled in on every side.
            if (Math.hypot(h.x - dodgeFrom.x, h.z - dodgeFrom.z) < 0.3 && why.length < 8)
              why.push(`TRAPPED at ${Math.round(h.x)},${Math.round(h.z)}: a dodge moved nowhere`);
            dodgeFrom = null;
          }
          if (now < turnUntil) hold({ forward: 0, turn: dodgeTurn, run: false });
          else if (now < dodgeUntil) hold({ forward: 1, turn: 0, run: true });
          else {
            const diff = Math.atan2(
              Math.sin(Math.atan2(dx, dz) - h.angle),
              Math.cos(Math.atan2(dx, dz) - h.angle),
            );
            hold({
              forward: Math.abs(diff) > 1.2 ? 0.2 : 1,
              turn: Math.max(-1, Math.min(1, diff * 3)),
              run: true,
            });
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    },
    { name, points, near: o.near ?? 2.5, fly: o.fly ?? false, speed: SPEED },
  );
}

const setSpeed = (page: Page, speed: number) =>
  page.evaluate((s) => {
    (window.__dino as Record<string, unknown>).speed = s;
  }, speed);

test.describe('a walk through the whole world', () => {
  test.skip(!process.env.WALK, 'on demand: WALK=1');

  test('on foot through every place, in and out of the mine and the museum, by day and night, and in the air', async ({
    page,
  }) => {
    test.setTimeout(90 * 60_000);
    const errors = await openGame(page, {
      quality: (process.env.WALK_QUALITY ?? 'high') as 'high',
    });
    const stops: Stop[] = [];
    const legs: Leg[] = [];
    let n = 0;
    const stop = async (name: string) => {
      await setSpeed(page, 1);
      await waitForChunks(page);
      await page.waitForTimeout(1500);
      n++;
      await page.screenshot({ path: `${DIR}/${String(n).padStart(2, '0')}-${name}.png` });
      const at = await hero(page);
      stops.push({
        name,
        fps: Math.round(await measureFps(page, 1500)),
        at: { x: Math.round(at.x), z: Math.round(at.z) },
      });
    };
    // The way is found like the robot finds it (A* round trees, fences, walls and deep water on
    // the same world, worked out here from the seed); the hero walks it by the keys, 60 m at a time.
    const world = createWorld(
      await page.evaluate(() => (window.__dino?.world as { seed: number }).seed),
    );
    let doorway: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
    const go = async (name: string, to: Vec2, near = 2.5) => {
      await setSpeed(page, SPEED);
      const parts: Leg[] = [];
      for (let k = 0; k < 80; k++) {
        const from = await hero(page);
        if (Math.hypot(to.x - from.x, to.z - from.z) < near) break;
        // The museum's doorway takes you in just by walking through it: the way goes round it.
        const points = findPath(world, from, to, doorway);
        const end = points.at(-1) ?? to;
        const last = Math.hypot(end.x - to.x, end.z - to.z) < 0.5;
        const part = await walkTo(page, name, points, { near: last ? near : 1.3 });
        parts.push(part);
        if (part.gaveUp) break;
      }
      const leg: Leg = {
        name,
        metres: parts.reduce((a, p) => a + p.metres, 0),
        seconds: Math.round(parts.reduce((a, p) => a + p.seconds, 0) * 10) / 10,
        gaveUp: parts.some((p) => p.gaveUp),
        stuck: parts.flatMap((p) => p.stuck).slice(0, 20),
        why: parts.flatMap((p) => p.why),
        inside: parts.flatMap((p) => p.inside),
        hitches: parts.flatMap((p) => p.hitches).slice(0, 12),
        worst: Math.max(0, ...parts.map((p) => p.worst)),
        fps: Math.round(
          parts.reduce((a, p) => a + p.fps * p.seconds, 0) /
            Math.max(
              0.1,
              parts.reduce((a, p) => a + p.seconds, 0),
            ),
        ),
      };
      legs.push(leg);
      // Gave up: on to the goal all the same (noted in the report).
      if (leg.gaveUp) await teleport(page, to.x, to.z, 0, 1500);
    };

    const lm = (await landmarks(page)) as unknown as {
      home: Vec2;
      farm: Vec2;
      dark: Vec2 & { gate: Vec2 };
      camps: (Vec2 & { id: number })[];
      museum: Vec2 & { d: number; face: Vec2; door: Vec2 };
    };
    const w = await page.evaluate(() => {
      const world = window.__dino?.world as {
        camp: { fire: Vec2 };
        digSpots: () => Vec2[];
        mines: (Vec2 & { angle: number })[];
      };
      return { fire: world.camp.fire, digs: world.digSpots(), mines: world.mines };
    });
    const home = lm.home;
    const byHome = <T extends Vec2>(list: T[]) =>
      [...list].sort(
        (a, b) => Math.hypot(a.x - home.x, a.z - home.z) - Math.hypot(b.x - home.x, b.z - home.z),
      );

    // The places to go, then the order: always the nearest one not yet seen.
    const places: { name: string; at: Vec2; kind?: 'mine' | 'museum' }[] = [
      { name: 'farm', at: { x: lm.farm.x, z: lm.farm.z - 14 } },
    ];
    for (const biome of [
      'forest',
      'pine',
      'meadow',
      'rocky',
      'lake',
      'desert',
      'swamp',
      'jungle',
      'snow',
      'volcano',
    ]) {
      const p = await findBiome(page, biome);
      if (p) places.push({ name: `place-${biome}`, at: { x: p.x - 14, z: p.z - 14 } });
    }
    const camp = byHome(lm.camps)[0];
    if (camp) places.push({ name: 'poachers-camp', at: { x: camp.x + 2.4, z: camp.z - 8 } });
    places.push({ name: 'dark-town-gate', at: { x: lm.dark.gate.x - 24, z: lm.dark.gate.z } });
    const dig = byHome(w.digs)[0];
    if (dig) places.push({ name: 'dig-site', at: { x: dig.x + 4, z: dig.z + 4 } });
    const mine = byHome(w.mines)[0];
    const mineAt = (lx: number, lz: number) =>
      mine
        ? {
            x: mine.x + lx * Math.cos(mine.angle) + lz * Math.sin(mine.angle),
            z: mine.z - lx * Math.sin(mine.angle) + lz * Math.cos(mine.angle),
          }
        : home;
    if (mine) places.push({ name: 'mine', at: mineAt(1.8, 10), kind: 'mine' });
    const m = lm.museum;
    const front = { x: m.x + m.face.x * (m.d / 2 + 6), z: m.z + m.face.z * (m.d / 2 + 6) };
    doorway = [
      { minX: m.door.x - 2.5, maxX: m.door.x + 2.5, minZ: m.door.z - 2.5, maxZ: m.door.z + 2.5 },
    ];
    places.push({ name: 'museum', at: front, kind: 'museum' });

    // Day: from the camp's fire.
    await teleport(page, w.fire.x - 3.5, w.fire.z - 3.5, Math.PI / 4, 1500);
    await stop('camp-day');
    let here: Vec2 = await hero(page);
    const left = [...places];
    while (left.length > 0) {
      left.sort(
        (a, b) =>
          Math.hypot(a.at.x - here.x, a.at.z - here.z) -
          Math.hypot(b.at.x - here.x, b.at.z - here.z),
      );
      const next = left.shift();
      if (!next) break;
      await go(next.name, next.at);
      await stop(next.name);
      if (next.kind === 'mine') {
        // In through the tunnel to the hall, and out again.
        for (const [k, p] of [
          [0, 2],
          [0, -4],
          [-1.5, -9],
          [-4, -13],
        ].entries())
          await go(`mine-in-${k}`, mineAt(p[0] ?? 0, p[1] ?? 0), 1.2);
        await stop('mine-hall');
        for (const [k, p] of [
          [-1.5, -9],
          [0, -4],
          [1.6, 9.5],
        ].entries())
          await go(`mine-out-${k}`, mineAt(p[0] ?? 0, p[1] ?? 0), 1.2);
        await stop('mine-out');
      }
      if (next.kind === 'museum') {
        // Up to the door and in (the valley hands over to the museum), then round and out.
        const inside = () =>
          page.evaluate(
            () =>
              (window.__dino?.state as () => { arch: { museum: { inside: boolean } } })().arch
                .museum.inside,
          );
        // From the front straight up the steps to the door.
        legs.push(
          await walkTo(
            page,
            'museum-door',
            { x: m.door.x + m.face.x * 1.5, z: m.door.z + m.face.z * 1.5 },
            { near: 1 },
          ),
        );
        await page.keyboard.down('ArrowUp');
        for (let k = 0; k < 40 && !(await inside()); k++) await page.waitForTimeout(250);
        await page.waitForTimeout(1200);
        await page.keyboard.up('ArrowUp');
        const inMuseum = await inside();
        await page.screenshot({ path: `${DIR}/${String(++n).padStart(2, '0')}-museum-inside.png` });
        stops.push({
          name: `museum-inside (${inMuseum ? 'in' : 'NOT in'})`,
          fps: Math.round(await measureFps(page, 1500)),
          at: m.door,
        });
        if (inMuseum) {
          await page.evaluate(() => {
            const mu = (window.__dino?.museum as () => { walker: { x: number; z: number } })();
            const to = window.__dino?.museumTo as (x: number, z: number, a: number) => void;
            to(0, mu.walker.z, Math.PI);
          });
          await page.waitForTimeout(800);
          await page.keyboard.down('ArrowUp');
          for (let k = 0; k < 60 && (await inside()); k++) await page.waitForTimeout(250);
          await page.waitForTimeout(1500);
          await page.keyboard.up('ArrowUp');
          await stop('museum-out');
          // Straight out, down the steps, away from the doorway.
          legs.push(await walkTo(page, 'museum-steps', front, { near: 1.5 }));
        }
      }
      here = await hero(page);
    }
    await go('back-home', { x: w.fire.x - 3.5, z: w.fire.z - 3.5 });
    await stop('camp-back');

    // Night (22:00): the camp and the farm. A day is 600 s, 25 s an hour, from 8:00.
    const clock = await page.evaluate(() => (window.__dino?.sim as () => { time: number })().time);
    const hour = (8 + (clock / 600) * 24) % 24;
    await skipTime(page, ((22 - hour + 24) % 24) * 25);
    await stop('camp-night');
    await go('farm-night', { x: lm.farm.x, z: lm.farm.z - 14 });
    await stop('farm-night');

    // On a quetzalcoatlus through the night air to the Dark Town and back.
    const give = (patch: object) =>
      page.evaluate((p) => {
        (window.__dino?.give as (x: object) => void)(p);
      }, patch);
    const dispatch = (a: object) =>
      page.evaluate((x) => {
        (window.__dino?.dispatch as (y: object) => void)(x);
      }, a);
    const farmState = (await state(page)) as unknown as { farm: object };
    await give({ coins: 999, planks: 999, metal: 999, farm: { ...farmState.farm, stars: 2 } });
    await dispatch({ type: 'build', kind: 'penMeat', i: 2, j: 2, rot: 0 });
    await dispatch({ type: 'caught', species: 'quetzal', color: 'normal', baby: false });
    await page.waitForTimeout(500);
    await page.keyboard.press('KeyR');
    await page.waitForTimeout(800);
    const riding = ((await state(page)) as unknown as { riding: number | null }).riding !== null;
    await setSpeed(page, SPEED);
    const flyLeg = async (name: string, to: Vec2) => {
      const leg = await page
        .evaluate(() => 0)
        .then(() => walkTo(page, name, to, { fly: true, near: 30 }));
      legs.push(leg);
    };
    await flyLeg('fly-to-dark-town', { x: lm.dark.x - 60, z: lm.dark.z });
    await page.screenshot({ path: `${DIR}/${String(++n).padStart(2, '0')}-flying-night.png` });
    stops.push({
      name: `flying-night (${riding ? 'riding' : 'NOT riding'})`,
      fps: Math.round(await measureFps(page, 1500)),
      at: await hero(page),
    });
    await flyLeg('fly-home', { x: home.x, z: home.z });
    await page.waitForTimeout(6000);
    await stop('landed-home');

    // The report.
    const seed = await page.evaluate(() => (window.__dino?.world as { seed: number }).seed);
    const lines: string[] = [
      '# A walk through the whole world',
      '',
      `World ${seed}, quality ${process.env.WALK_QUALITY ?? 'high'}; the game ran ${SPEED}× while walking; ${process.env.E2E_BASE_URL ? 'site build' : 'dev server'}.`,
      '',
      '## Stops',
      '',
      '| # | stop | fps | where |',
      '|---|---|---|---|',
      ...stops.map((s, i) => `| ${i + 1} | ${s.name} | ${s.fps} | ${s.at.x}, ${s.at.z} |`),
      '',
      '## Legs',
      '',
      '| leg | m | s | fps | worst frame ms | long frames | stuck | inside solid | gave up |',
      '|---|---|---|---|---|---|---|---|---|',
      ...legs.map(
        (l) =>
          `| ${l.name} | ${l.metres} | ${l.seconds} | ${l.fps} | ${l.worst} | ${l.hitches.length} | ${l.stuck.length} | ${l.inside.length} | ${l.gaveUp ? 'YES' : ''} |`,
      ),
      '',
      '## Where',
      '',
      ...legs
        .filter((l) => l.stuck.length || l.inside.length || l.hitches.length)
        .map(
          (l) =>
            `- ${l.name}: stuck ${JSON.stringify(l.stuck)}; inside ${JSON.stringify(l.inside)}; long frames ${JSON.stringify(l.hitches)}` +
            l.why.map((x) => `\n  - ${x}`).join(''),
        ),
      '',
      '## Console errors',
      '',
      ...(errors.length ? errors.map((e) => `- ${e.slice(0, 300)}`) : ['none']),
      '',
    ];
    (await nodeFs()).writeFileSync(`${DIR}/report.md`, lines.join('\n'));
    console.log(lines.join('\n'));
    expect.soft(legs.filter((l) => l.gaveUp).map((l) => l.name)).toEqual([]);
    expect(errors.filter((e) => /webgl|shader|gl_|Error/i.test(e))).toEqual([]);
  });
});
