import { expect, test, type Page } from '@playwright/test';

import { openGame, setLanguage, teleport } from './helpers';

declare const process: { env: Record<string, string | undefined> };

/**
 * A walk through the whole museum like a child (on demand: TOUR=1), in three states: in ruins,
 * half repaired with some skeletons whole, and all done. The hero walks on its own feet (held
 * keys, turned towards the next spot) from the rotunda through every door to every pedestal
 * and back. Where it gets stuck, a picture; frame times per hall; console errors.
 * Pictures and tour.md go to notes/museum/tour/.
 */
const DIR = 'notes/museum/tour';
const ROTUNDA_R = 13;
const DOOR_RADIUS = ROTUNDA_R + 1.2;
const PASSAGE = 6;

interface Vec2 {
  x: number;
  z: number;
}
interface Pedestal extends Vec2 {
  species: string;
  angle: number;
  len: number;
  wide: number;
  /** The figure's podium beside it. */
  figure?: Vec2;
}
interface Room {
  id: string;
  angle: number;
  pedestals: Pedestal[];
  showcases: (Vec2 & { find: string; angle: number })[];
}
interface Plan {
  rooms: Room[];
  exit: Vec2;
  tools: Vec2;
  start: Vec2 & { angle: number };
}
interface Walker extends Vec2 {
  space: string;
  angle: number;
}
interface Arch {
  tools: boolean;
  found: Record<string, true>;
  museum: { open: string[]; placed: Record<string, true>; inside: boolean; rewarded: string[] };
}

const PARTS = ['skull', 'spine', 'ribs', 'limbs', 'tail'];
const log: string[] = [];
/** Whether a thing shows within `ms`. */
const shows = (page: Page, sel: string, ms: number) =>
  page
    .locator(sel)
    .waitFor({ state: 'visible', timeout: ms })
    .then(() => true)
    .catch(() => false);
const note = (s: string) => {
  log.push(s);
  console.log(s);
};

const arch = (page: Page) =>
  page.evaluate(() => (window.__dino?.state as () => { arch: Arch })().arch);
const walker = (page: Page) =>
  page.evaluate(() => (window.__dino?.museum as () => { walker: Walker })().walker);
const plan = (page: Page) =>
  page.evaluate(() => (window.__dino?.museum as () => { plan: Plan })().plan);
const museumTo = (page: Page, x: number, z: number, angle: number, space: string) =>
  page.evaluate(
    ([px, pz, a, s]) => {
      (window.__dino?.museumTo as (x: number, z: number, a: number, s: string) => void)(
        px,
        pz,
        a,
        s,
      );
    },
    [x, z, angle, space] as const,
  );

function roomToRotunda(angle: number, p: Vec2): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: DOOR_RADIUS * s + p.x * c + p.z * s, z: DOOR_RADIUS * c - p.x * s + p.z * c };
}
function rotundaToRoom(angle: number, p: Vec2): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = p.x - DOOR_RADIUS * s;
  const dz = p.z - DOOR_RADIUS * c;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}
/** A point of space `to` seen in space `from`. */
function across(rooms: Room[], to: string, from: string, p: Vec2): Vec2 {
  if (to === from) return p;
  const angleOf = (id: string) => rooms.find((r) => r.id === id)?.angle ?? 0;
  const inRot = to === 'rotunda' ? p : roomToRotunda(angleOf(to), p);
  return from === 'rotunda' ? inRot : rotundaToRoom(angleOf(from), inRot);
}

/** Frame times: a recorder in the page, read and emptied per stretch. */
async function startFrames(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __ft: number[] };
    w.__ft = [];
    let last = performance.now();
    const tick = (t: number) => {
      w.__ft.push(t - last);
      last = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
async function frames(page: Page) {
  const ft = await page.evaluate(() => {
    const w = window as unknown as { __ft: number[] };
    const out = w.__ft;
    w.__ft = [];
    return out;
  });
  if (ft.length < 3) return { fps: 0, p95: 0, max: 0 };
  const sorted = [...ft].sort((a, b) => a - b);
  const sum = ft.reduce((a, b) => a + b, 0);
  return {
    fps: Math.round((ft.length / sum) * 10000) / 10,
    p95: Math.round(sorted[Math.floor(sorted.length * 0.95)] ?? 0),
    max: Math.round(sorted.at(-1) ?? 0),
  };
}

let shots = 0;
async function picture(page: Page, name: string) {
  shots++;
  await page.screenshot({ path: `${DIR}/${name}.png` });
}

/**
 * Walks on its own feet to `target` (a point of `space`), turning towards it every tenth of a
 * second; when it stops moving, a step aside and on. Returns whether it got within `near`.
 */
async function walkTo(
  page: Page,
  rooms: Room[],
  space: string,
  target: Vec2,
  near: number,
  label: string,
  done?: (w: Walker) => boolean,
): Promise<boolean> {
  const started = Date.now();
  let last = await walker(page);
  let lastMoved = Date.now();
  let detours = 0;
  let detourUntil = 0;
  let detourTurn = 0;
  await page.keyboard.down('ArrowUp');
  try {
    while (Date.now() - started < 30_000) {
      const w = await walker(page);
      const t = across(rooms, space, w.space, target);
      const d = Math.hypot(t.x - w.x, t.z - w.z);
      if ((done ? done(w) : false) || (!done && d < near)) return true;
      if (Math.hypot(w.x - last.x, w.z - last.z) > 0.25 || w.space !== last.space) {
        last = w;
        lastMoved = Date.now();
      }
      if (Date.now() - lastMoved > 1200) {
        if (detours >= 6) {
          note(`  STUCK: ${label} (${w.space} ${w.x.toFixed(1)},${w.z.toFixed(1)})`);
          await picture(page, `stuck-${label}`);
          return false;
        }
        detours++;
        detourTurn = (detours % 2 ? 1 : -1) * (0.9 + detours * 0.15);
        detourUntil = Date.now() + 900;
        lastMoved = Date.now();
      }
      const aim = Math.atan2(t.x - w.x, t.z - w.z) + (Date.now() < detourUntil ? detourTurn : 0);
      await museumTo(page, w.x, w.z, aim, w.space);
      await page.waitForTimeout(100);
    }
    note(`  SLOW (30 s): ${label}`);
    await picture(page, `slow-${label}`);
    return false;
  } finally {
    await page.keyboard.up('ArrowUp');
  }
}

/** The spot beside a pedestal (on the side nearer the hero) and its distance test. */
function besidePedestal(p: Pedestal, from: Vec2): Vec2 {
  const nx = Math.sin(p.angle);
  const nz = Math.cos(p.angle);
  const off = p.wide / 2 + 1.4;
  const a = { x: p.x + nx * off, z: p.z + nz * off };
  const b = { x: p.x - nx * off, z: p.z - nz * off };
  // The side of the walk, not of the figure's podium.
  const f = p.figure;
  if (f) return (f.x - p.x) * nx + (f.z - p.z) * nz > 0 ? b : a;
  return Math.hypot(a.x - from.x, a.z - from.z) < Math.hypot(b.x - from.x, b.z - from.z) ? a : b;
}
function pedestalGap(p: Pedestal, w: Vec2) {
  const rx = w.x - p.x;
  const rz = w.z - p.z;
  const along = rx * Math.cos(p.angle) - rz * Math.sin(p.angle);
  const side = rx * Math.sin(p.angle) + rz * Math.cos(p.angle);
  return Math.hypot(
    Math.max(0, Math.abs(along) - p.len / 2),
    Math.max(0, Math.abs(side) - p.wide / 2),
  );
}

async function enter(page: Page) {
  const door = await page.evaluate(
    () => (window.__dino?.world as { landmarks: { museum: { door: Vec2 } } }).landmarks.museum.door,
  );
  // (again if the prompt does not come: the valley may still be settling after a load)
  for (let i = 0; i < 3; i++) {
    await teleport(page, door.x, door.z, 0);
    if (await shows(page, '.hud-prompt', 8000)) break;
  }
  await expect(page.locator('.hud-prompt')).toBeVisible({ timeout: 8000 });
  await page.keyboard.press('KeyE');
  await expect(page.locator('.museum-view')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => typeof window.__dino?.museum === 'function'), {
      timeout: 20_000,
    })
    .toBe(true);
  await page.waitForTimeout(2500);
}
async function leave(page: Page, p: Plan) {
  await museumTo(page, p.exit.x, p.exit.z + 0.5, Math.PI, 'rotunda');
  await expect(page.locator('.museum-prompt')).toBeVisible({ timeout: 8000 });
  await page.keyboard.press('KeyE');
  await expect(page.locator('.museum-view')).toBeHidden({ timeout: 10_000 });
}

/** Sets the museum: which halls are open and which kinds stand whole. */
async function setMuseum(page: Page, open: string[], whole: string[], bag: string[]) {
  await page.evaluate(
    ([o, w, b, parts]) => {
      const s = (window.__dino?.state as () => { arch: Arch })();
      const found: Record<string, true> = { ...s.arch.found };
      const placed: Record<string, true> = {};
      for (const k of w)
        for (const p of parts) {
          found[`bone:${k}:${p}`] = true;
          placed[`bone:${k}:${p}`] = true;
        }
      for (const id of b) found[id] = true;
      (window.__dino?.give as (p: object) => void)({
        coins: 2000,
        planks: 500,
        metal: 500,
        arch: {
          ...s.arch,
          tools: true,
          found,
          museum: { ...s.arch.museum, open: o, placed, rewarded: [] },
        },
      });
    },
    [open, whole, bag, PARTS] as const,
  );
  await page.waitForTimeout(500);
}

/** Through the door of a hall, round every pedestal, and back out to the rotunda. */
async function tourHall(page: Page, p: Plan, room: Room, tag: string) {
  const id = room.id;
  // From the middle of the rotunda (beside the fountain) in front of the hall's door.
  const from = roomToRotunda(room.angle, { x: 0, z: -7 });
  await museumTo(page, from.x, from.z, room.angle, 'rotunda');
  await page.waitForTimeout(700);
  await frames(page);
  const inOk = await walkTo(
    page,
    p.rooms,
    id,
    { x: 0, z: PASSAGE + 2.5 },
    1.2,
    `${tag}-${id}-in`,
    (w) => w.space === id && w.z > PASSAGE + 1,
  );
  const walkIn = await frames(page);
  if (!inOk) return { id, inOk, reached: 0, total: room.pedestals.length, walkIn, stand: walkIn };
  await page.waitForTimeout(1500);
  await frames(page);
  await page.waitForTimeout(2500);
  const stand = await frames(page);
  await picture(page, `${tag}-${id}-1door`);
  let reached = 0;
  let plaques = 0;
  const order = [...room.pedestals].sort((a, b) => a.z - b.z || a.x - b.x);
  for (const [i, ped] of order.entries()) {
    const w = await walker(page);
    const here = across(p.rooms, w.space, id, w);
    const to = besidePedestal(ped, here);
    const ok = await walkTo(page, p.rooms, id, to, 0.8, `${tag}-${id}-${ped.species}`, (ww) =>
      ww.space === id ? pedestalGap(ped, ww) < 2.0 : false,
    );
    if (ok) {
      reached++;
      // Face the skeleton: the plaque with its name shows.
      const ww = await walker(page);
      await museumTo(page, ww.x, ww.z, Math.atan2(ped.x - ww.x, ped.z - ww.z), id);
      if (await shows(page, '.museum-plaque', 1500)) plaques++;
      if (i === Math.floor(order.length / 2)) await picture(page, `${tag}-${id}-2middle`);
    }
  }
  // The glass cases: to 1.6 m in front of each.
  let cases = 0;
  for (const c of room.showcases) {
    const to = { x: c.x + Math.sin(c.angle) * 1.6, z: c.z + Math.cos(c.angle) * 1.6 };
    if (await walkTo(page, p.rooms, id, to, 0.7, `${tag}-${id}-${c.find.replace(/:/g, '_')}`))
      cases++;
  }
  if (room.showcases.length) await picture(page, `${tag}-${id}-3cases`);
  const back = await walkTo(
    page,
    p.rooms,
    'rotunda',
    { x: 0, z: 0 },
    1,
    `${tag}-${id}-out`,
    (w) => w.space === 'rotunda' && Math.hypot(w.x, w.z) < ROTUNDA_R - 4,
  );
  if (!back) note(`  ⚠️ ${id}: did not get back to the rotunda`);
  return {
    id,
    inOk,
    reached,
    plaques,
    total: room.pedestals.length,
    cases: `${cases}/${room.showcases.length}`,
    walkIn,
    stand,
  };
}

test.describe('the museum tour', () => {
  test.skip(!process.env.TOUR, 'on demand: TOUR=1');
  test.setTimeout(3_600_000);
  test.use({ viewport: { width: 1600, height: 900 } });

  test('ruins, half and whole: every door, every pedestal, on foot', async ({ page }) => {
    const errors = await openGame(page, { quality: 'high' });
    const all: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') all.push(`${m.type()}: ${m.text()}`);
    });
    await startFrames(page);

    // —— 1. Ruins: only the rotunda open. Every rubble has its prompt; one repair by hand.
    await setMuseum(page, ['entrance'], [], []);
    await enter(page);
    const p = await plan(page);
    note(`# Museum tour\n\n## Ruins`);
    await museumTo(page, p.start.x, p.start.z, p.start.angle, 'rotunda');
    await page.waitForTimeout(2500);
    await frames(page);
    await page.waitForTimeout(3000);
    note(`- rotunda at the way in: ${JSON.stringify(await frames(page))}`);
    await picture(page, 'ruins-rotunda');
    await museumTo(page, 0, 0, Math.PI, 'rotunda');
    await page.waitForTimeout(1500);
    await picture(page, 'ruins-rotunda-back');
    for (const r of p.rooms) {
      const at = roomToRotunda(r.angle, { x: 0, z: -1.2 - 1.6 - 1.5 });
      await museumTo(page, at.x, at.z, r.angle, 'rotunda');
      await page.waitForTimeout(900);
      const prompt = await shows(page, '.museum-prompt', 2500);
      const text = prompt ? await page.locator('.museum-prompt').innerText() : '';
      note(`- rubble ${r.id}: prompt ${prompt ? '✓' : '✗ MISSING'} ${text.replace(/\n/g, ' / ')}`);
      if (r.id === 'predators' || r.id === 'sea') await picture(page, `ruins-rubble-${r.id}`);
    }
    // Repair the predators' hall with E, as a child would, and walk in.
    const pred = p.rooms.find((r) => r.id === 'predators');
    if (pred) {
      const at = roomToRotunda(pred.angle, { x: 0, z: -4.3 });
      await museumTo(page, at.x, at.z, pred.angle, 'rotunda');
      await expect(page.locator('.museum-prompt')).toBeVisible({ timeout: 5000 });
      await page.keyboard.press('KeyE');
      await expect.poll(async () => (await arch(page)).museum.open).toContain('predators');
      await page.waitForTimeout(1500);
      await picture(page, 'ruins-repaired-predators');
      const r = await tourHall(page, p, pred, 'ruins');
      note(`- predators after repair: ${JSON.stringify(r)}`);
    }
    await leave(page, p);

    // —— 2. Half: five halls open, half of their skeletons whole; one finished by hand.
    const half = ['predators', 'longnecks', 'sky', 'sea', 'fossils'];
    const whole: string[] = [];
    let last: Pedestal | undefined;
    for (const r of p.rooms)
      if (half.includes(r.id))
        r.pedestals.forEach((ped, i) => {
          if (i % 2 === 0) whole.push(ped.species);
          else if (!last && r.id === 'longnecks') last = ped;
        });
    const lastBones = last ? PARTS.map((q) => `bone:${last?.species}:${q}`) : [];
    await setMuseum(page, ['entrance', ...half], whole, lastBones);
    await enter(page);
    note(`\n## Half (${half.join(', ')}; whole skeletons ${whole.length})`);
    await museumTo(page, 0, -4, 0, 'rotunda');
    await page.waitForTimeout(2500);
    await frames(page);
    await page.waitForTimeout(3000);
    note(`- rotunda: ${JSON.stringify(await frames(page))}`);
    await picture(page, 'half-rotunda');
    for (const r of p.rooms.filter((x) => half.includes(x.id))) {
      const res = await tourHall(page, p, r, 'half');
      note(`- ${r.id}: ${JSON.stringify(res)}`);
    }
    // The last skeleton put together at its pedestal: bones from the bag, then the figure rises.
    if (last) {
      const room = p.rooms.find((r) => r.id === 'longnecks');
      if (room) {
        await walkTo(
          page,
          p.rooms,
          'longnecks',
          { x: 0, z: PASSAGE + 2.5 },
          1.2,
          'half-back-longnecks',
        );
        const w = await walker(page);
        const spot = besidePedestal(last, across(p.rooms, w.space, 'longnecks', w));
        await museumTo(
          page,
          spot.x,
          spot.z,
          Math.atan2(last.x - spot.x, last.z - spot.z),
          'longnecks',
        );
        await expect(page.locator('.museum-plaque')).toBeVisible({ timeout: 8000 });
        await page.keyboard.press('KeyE');
        const board = page.locator('.skeleton-board');
        await expect(board).toBeVisible();
        await picture(page, 'half-board');
        for (const q of PARTS) {
          await board.locator(`[data-bone="bone:${last.species}:${q}"]`).click({ timeout: 5000 });
          await board.locator(`[data-place="${q}"]`).click({ timeout: 5000 });
          await page.waitForTimeout(250);
        }
        await picture(page, 'half-board-full');
        await page.keyboard.press('Escape');
        await expect(board).toHaveCount(0);
        // Step back to see the figure rise.
        const ww = await walker(page);
        const back = Math.atan2(last.x - ww.x, last.z - ww.z);
        await museumTo(
          page,
          ww.x - Math.sin(back) * 3,
          ww.z - Math.cos(back) * 3,
          back,
          'longnecks',
        );
        for (let i = 0; i < 5; i++) {
          await page.waitForTimeout(450);
          await picture(page, `half-figure-${i}`);
        }
        const placed = (await arch(page)).museum.placed;
        note(
          `- skeleton ${last.species} put together by hand: ${PARTS.every((q) => placed[`bone:${last?.species}:${q}`]) ? '✓' : '✗'}`,
        );
      }
    }
    // A closed hall next to open ones: the rubble from inside the rotunda.
    const closed = p.rooms.find((r) => !half.includes(r.id));
    if (closed) {
      const at = roomToRotunda(closed.angle, { x: 0, z: -9 });
      await museumTo(page, at.x, at.z, closed.angle, 'rotunda');
      await page.waitForTimeout(1500);
      await picture(page, `half-closed-${closed.id}`);
    }
    await leave(page, p);

    // —— 3. Whole: every hall open, every skeleton whole.
    const every = p.rooms.flatMap((r) => r.pedestals.map((x) => x.species));
    await setMuseum(page, ['entrance', ...p.rooms.map((r) => r.id)], every, []);
    await enter(page);
    note(`\n## All done (${every.length} skeletons)`);
    await museumTo(page, p.start.x, p.start.z, p.start.angle, 'rotunda');
    await page.waitForTimeout(3000);
    await frames(page);
    await page.waitForTimeout(3000);
    note(`- rotunda at the way in: ${JSON.stringify(await frames(page))}`);
    await picture(page, 'all-rotunda');
    for (const r of p.rooms) {
      const res = await tourHall(page, p, r, 'all');
      note(`- ${r.id}: ${JSON.stringify(res)}`);
    }
    await leave(page, p);
    const bad = [...errors, ...all].filter((e) => /error|webgl|shader|gl_|warn/i.test(e));
    note(
      `\n## Console\n${bad.length ? bad.map((e) => `- ${e.slice(0, 300)}`).join('\n') : '- clean'}`,
    );
    note(`\nPictures: ${shots}`);
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
      writeFileSync: (p: string, t: string) => void;
    };
    fs.writeFileSync(`${DIR}/tour.md`, log.join('\n') + '\n');
  });

  test('a skeleton finished by hand: its figure rises; texts in three languages', async ({
    page,
  }) => {
    await openGame(page, { quality: 'high' });
    await startFrames(page);
    // Four bones of the Mamenchisaurus on, the fifth in the bag.
    const sp = 'mamenchisaurus';
    await setMuseum(
      page,
      ['entrance', 'longnecks'],
      [],
      PARTS.map((q) => `bone:${sp}:${q}`),
    );
    await page.evaluate(
      ([k, parts]) => {
        const s = (window.__dino?.state as () => { arch: Arch })();
        const placed: Record<string, true> = {};
        for (const q of parts.slice(0, 4)) placed[`bone:${k}:${q}`] = true;
        (window.__dino?.give as (p: object) => void)({
          arch: { ...s.arch, museum: { ...s.arch.museum, placed } },
        });
      },
      [sp, PARTS] as const,
    );
    await enter(page);
    const p = await plan(page);
    const room = p.rooms.find((r) => r.id === 'longnecks');
    const ped = room?.pedestals.find((x) => x.species === sp);
    if (!room || !ped) throw new Error('no pedestal');
    // Both sides of the pedestal: where a child stands, and the far side to watch from.
    const nx = Math.sin(ped.angle);
    const nz = Math.cos(ped.angle);
    const side = (k: number) => ({
      x: ped.x + nx * k * (ped.wide / 2 + 1.4),
      z: ped.z + nz * k * (ped.wide / 2 + 1.4),
    });
    for (const k of [1, -1]) {
      const at = side(k);
      await museumTo(page, at.x, at.z, Math.atan2(ped.x - at.x, ped.z - at.z), 'longnecks');
      await page.waitForTimeout(1200);
      await picture(page, `figure-side${k}-before`);
    }
    // Where a child stands putting the last bone on: the walk's side (the podium is solid).
    const at = besidePedestal(ped, { x: 0, z: 0 });
    await museumTo(page, at.x, at.z, Math.atan2(ped.x - at.x, ped.z - at.z), 'longnecks');
    await expect(page.locator('.museum-plaque')).toBeVisible({ timeout: 8000 });
    await page.keyboard.press('KeyE');
    const board = page.locator('.skeleton-board');
    await expect(board).toBeVisible();
    await board.locator(`[data-bone="bone:${sp}:tail"]`).click({ timeout: 5000 });
    await board.locator('[data-place="tail"]').click({ timeout: 5000 });
    await page.keyboard.press('Escape');
    await expect(board).toHaveCount(0);
    const before = await walker(page);
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(400);
      await picture(page, `figure-here-${i}`);
    }
    const after = await walker(page);
    note(
      `- hero moved by the rising figure: ${Math.hypot(after.x - before.x, after.z - before.z).toFixed(2)} m`,
    );
    // From far off, on each side, to see the figure whole.
    for (const k of [1, -1]) {
      const far = {
        x: ped.x + nx * k * (ped.wide / 2 + 14),
        z: ped.z + nz * k * (ped.wide / 2 + 14),
      };
      await museumTo(page, far.x, far.z, Math.atan2(ped.x - far.x, ped.z - far.z), 'longnecks');
      await page.waitForTimeout(1500);
      await picture(page, `figure-far${k}`);
    }
    // Texts in the three languages: a plaque and the rubble of a closed hall.
    const closed = p.rooms.find((r) => r.id === 'horned');
    for (const [lang, label] of [
      ['ru', 'Русский'],
      ['sr', 'Srpski'],
      ['en', 'English'],
    ] as const) {
      await setLanguage(page, label);
      await museumTo(page, at.x, at.z, Math.atan2(ped.x - at.x, ped.z - at.z), 'longnecks');
      await page.waitForTimeout(1200);
      await picture(page, `lang-${lang}-plaque`);
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(800);
      await picture(page, `lang-${lang}-board`);
      await page.keyboard.press('Escape');
      if (closed) {
        const r = roomToRotunda(closed.angle, { x: 0, z: -4.3 });
        await museumTo(page, r.x, r.z, closed.angle, 'rotunda');
        await page.waitForTimeout(1200);
        await picture(page, `lang-${lang}-rubble`);
      }
    }
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
      appendFileSync: (p: string, t: string) => void;
    };
    fs.appendFileSync(`${DIR}/tour.md`, log.join('\n') + '\n');
  });
  test('walking into each hall: no hitch at the door', async ({ page }) => {
    // Which shaders the driver finishes when: three looks each program over at its first use.
    await page.addInitScript(() => {
      const w = window as unknown as { __firstUse: string[] };
      w.__firstUse = [];
      const proto = WebGL2RenderingContext.prototype;
      // eslint-disable-next-line @typescript-eslint/unbound-method -- called with its own this
      const origP = proto.getProgramInfoLog;
      proto.getProgramInfoLog = function (this: WebGL2RenderingContext, gp: WebGLProgram) {
        const key = (
          (window as unknown as { __dino?: { museumProgramKey?: (g: WebGLProgram) => string } })
            .__dino?.museumProgramKey ?? (() => null)
        )(gp);
        if (key) w.__firstUse.push(`${String(Math.round(performance.now()))} ${key}`);
        return origP.call(this, gp);
      };
    });
    await openGame(page, { quality: 'high' });
    await startFrames(page);
    const allOpen = ['predators', 'longnecks', 'horned', 'duckbills', 'small', 'sky', 'sea'];
    await setMuseum(page, ['entrance', ...allOpen, 'neighbours', 'fossils', 'expedition'], [], []);
    await enter(page);
    const p0 = await plan(page);
    const whole = p0.rooms.flatMap((r) =>
      r.pedestals.filter((_, i) => i % 2 === 0).map((x) => x.species),
    );
    await setMuseum(page, ['entrance', ...p0.rooms.map((r) => r.id)], whole, []);
    await page.waitForTimeout(8000);
    const order = (process.env.TOUR_ORDER ?? 'longnecks,predators,sky,horned,sea').split(',');
    log.length = 0;
    note('## Walking in (all open, half the skeletons whole)');
    for (const id of order) {
      const room = p0.rooms.find((r) => r.id === id);
      if (!room) continue;
      const from = roomToRotunda(room.angle, { x: 0, z: -7 });
      await museumTo(page, from.x, from.z, room.angle, 'rotunda');
      await page.waitForTimeout(1500);
      await frames(page);
      const first = id === order[0];
      const progs = () =>
        page.evaluate(() => [
          ...((window.__dino?.museumPrograms as (() => string[]) | undefined)?.() ?? []),
          ...((window.__dino?.programNames as (() => string[]) | undefined)?.() ?? []).map(
            (x) => `valley ${x.replace(/ #\d+/, '')}`,
          ),
        ]);
      const before = first ? await progs() : [];
      const t0 = await page.evaluate(() => performance.now());

      const cdp =
        first && process.env.TOUR_PROFILE ? await page.context().newCDPSession(page) : null;
      if (cdp) {
        await cdp.send('Profiler.enable');
        await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
        await cdp.send('Profiler.start');
      }
      await walkTo(
        page,
        p0.rooms,
        id,
        { x: 0, z: PASSAGE + 2.5 },
        1.2,
        `hitch-${id}-in`,
        (w) => w.space === id && w.z > PASSAGE + 1,
      );
      await page.waitForTimeout(800);
      note(`- ${id} walk-in: ${JSON.stringify(await frames(page))}`);
      if (first) {
        const after = await progs();
        const had = new Set(before);
        note(`  new shaders: ${after.length - before.length}`);
        const firstUse = await page.evaluate(
          () => (window as unknown as { __firstUse: string[] }).__firstUse,
        );
        note(`  programs first drawn on walking in (their settings):`);
        for (const x of firstUse.filter((v) => Number(v.split(' ')[0]) >= t0))
          note(`    ${x.slice(-330)}`);
        // Each new one against the nearest old one: the settings that differ.
        const parts = (x: string) => x.split(',');
        for (const x of after) {
          if (had.has(x)) continue;
          const mine = parts(x);
          let best: string[] = [];
          let bestSame = -1;
          for (const o of before) {
            const theirs = parts(o);
            let same = 0;
            for (let i = 0; i < Math.min(mine.length, theirs.length); i++)
              if (mine[i] === theirs[i]) same++;
            if (same > bestSame) {
              bestSame = same;
              best = theirs;
            }
          }
          const diff = mine
            .map((v, i) => (v === best[i] ? null : `#${String(i)}:${best[i] ?? ''}->${v}`))
            .filter((v) => v !== null);
          note(`    ${(x.split('|')[0] ?? '').slice(0, 40)} ${diff.join(' ').slice(0, 300)}`);
          note(`      new: ${x.replace(/\s+/g, ' ').slice(-700)}`);
        }
      }
      if (cdp) {
        interface Node {
          id: number;
          callFrame: { functionName: string; url: string; lineNumber: number };
          children?: number[];
        }
        const { profile } = (await cdp.send('Profiler.stop')) as unknown as {
          profile: { nodes: Node[]; samples: number[]; timeDeltas: number[] };
        };
        const self = new Map<number, number>();
        profile.samples.forEach((n, i) =>
          self.set(n, (self.get(n) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000),
        );
        const byName = new Map<string, number>();
        for (const n of profile.nodes) {
          const f = n.callFrame;
          const k = `${f.functionName || '(anon)'} ${f.url.split('/').pop() ?? ''}:${f.lineNumber}`;
          byName.set(k, (byName.get(k) ?? 0) + (self.get(n.id) ?? 0));
        }
        note('  profile (self ms):');
        for (const [k, v] of [...byName].sort((x, y) => y[1] - x[1]).slice(0, 25))
          note(`    ${v.toFixed(0)} ${k}`);
      }
      await walkTo(
        page,
        p0.rooms,
        'rotunda',
        { x: 0, z: 0 },
        1,
        `hitch-${id}-out`,
        (w) => w.space === 'rotunda' && Math.hypot(w.x, w.z) < ROTUNDA_R - 4,
      );
      await page.waitForTimeout(800);
      note(`- ${id} walk-out: ${JSON.stringify(await frames(page))}`);
    }
    const fs = (await import(/* @vite-ignore */ 'node:' + 'fs')) as {
      writeFileSync: (p: string, t: string) => void;
      mkdirSync: (p: string, o: { recursive: boolean }) => void;
    };
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(`${DIR}/hitch.md`, log.join('\n') + '\n');
  });
});
