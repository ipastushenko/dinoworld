import { createRng, type Rng } from '@/game/rng';
import { distToSegment, type Rect, type Vec2 } from '@/game/world3d/geometry';

export interface City {
  kind: 'home' | 'dark';
  x: number;
  z: number;
  half: number;
  gate: Vec2;
  rect: Rect;
}

export interface Camp extends Vec2 {
  id: number;
}

export type Segment = [Vec2, Vec2];

/** The square plot next to home where the player builds the dinosaur farm. */
export interface FarmPlot extends Vec2 {
  half: number;
  rect: Rect;
  /** The middle of the side that faces home: where the farm sign stands. */
  entrance: Vec2;
}

export const FARM_HALF = 24;
/** The farm grows by up to this many cells on every side (stars and the shop). */
export const FARM_GROW_MAX = 3;
const GROW_CELL = 2;
/** Half the side of the farm at its biggest: the land around is kept flat and clear for it. */
export const FARM_HALF_MAX = FARM_HALF + FARM_GROW_MAX * GROW_CELL;

/** The farm plot after growing `grow` cells on every side (the middle stays where it was). */
export function grownPlot(base: FarmPlot, grow: number): FarmPlot {
  if (grow <= 0) return base;
  const d = grow * GROW_CELL;
  const out = { x: Math.sign(base.entrance.x - base.x), z: Math.sign(base.entrance.z - base.z) };
  return {
    x: base.x,
    z: base.z,
    half: base.half + d,
    rect: {
      minX: base.rect.minX - d,
      maxX: base.rect.maxX + d,
      minZ: base.rect.minZ - d,
      maxZ: base.rect.maxZ + d,
    },
    entrance: { x: base.entrance.x + out.x * d, z: base.entrance.z + out.z * d },
  };
}

export interface Landmarks {
  home: City;
  dark: City;
  camps: Camp[];
  /** Every road as a list of points. */
  roads: Vec2[][];
  segments: Segment[];
  farm: FarmPlot;
  museum: MuseumSite;
}

/**
 * The old museum: a big stone building not far from the farm, its front (with the door)
 * towards home. Only the front is walked up to; the halls are a scene of their own.
 */
export interface MuseumSite extends Vec2 {
  /** Width along the front and depth (metres). */
  w: number;
  d: number;
  /** Which way the front looks: +1 / -1 along x or z. */
  face: { x: number; z: number };
  /** In front of the door, where E takes the hero in. */
  door: Vec2;
  rect: Rect;
}

export const MUSEUM_W = 34;
export const MUSEUM_D = 24;

function city(kind: City['kind'], x: number, z: number, half: number, gateDir: 1 | -1): City {
  return {
    kind,
    x,
    z,
    half,
    gate: { x: x + gateDir * (half + 0.8), z },
    rect: { minX: x - half, maxX: x + half, minZ: z - half, maxZ: z + half },
  };
}

/** A gently winding road from a to b. */
function road(rng: Rng, a: Vec2, b: Vec2): Vec2[] {
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(2, Math.round(len / 24));
  const nx = -(b.z - a.z) / len;
  const nz = (b.x - a.x) / len;
  const bends = Array.from({ length: 5 }, () => (rng.next() * 2 - 1) * Math.min(40, len * 0.12));
  const offsetAt = (t: number) => {
    const f = t * (bends.length - 1);
    const i = Math.floor(f);
    const k = (1 - Math.cos((f - i) * Math.PI)) / 2;
    const v = (bends[i] ?? 0) * (1 - k) + (bends[Math.min(i + 1, bends.length - 1)] ?? 0) * k;
    return v * Math.sin(t * Math.PI);
  };
  const points: Vec2[] = [];
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const o = offsetAt(t);
    points.push({ x: a.x + (b.x - a.x) * t + nx * o, z: a.z + (b.z - a.z) * t + nz * o });
  }
  return points;
}

function rectDistance(rect: Rect, a: Vec2, b: Vec2): number {
  const corners = [
    { x: rect.minX, z: rect.minZ },
    { x: rect.maxX, z: rect.minZ },
    { x: rect.minX, z: rect.maxZ },
    { x: rect.maxX, z: rect.maxZ },
  ];
  const inside = (p: Vec2) =>
    p.x >= rect.minX && p.x <= rect.maxX && p.z >= rect.minZ && p.z <= rect.maxZ;
  if (inside(a) || inside(b)) return 0;
  let best = Math.min(...corners.map((c) => distToSegment(c, a, b)));
  // The segment may cross the rectangle without a corner being near it.
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
  for (let i = 0; i <= steps; i++) {
    const t = i / Math.max(1, steps);
    const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    if (inside(p)) return 0;
    const dx = Math.max(rect.minX - p.x, 0, p.x - rect.maxX);
    const dz = Math.max(rect.minZ - p.z, 0, p.z - rect.maxZ);
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

/** The farm plot: next to home, on the side away from the gate, clear of every road. */
function farmPlot(home: City, segments: Segment[]): FarmPlot {
  const away = home.half + 10 + FARM_HALF;
  const candidates = [Math.PI, Math.PI / 2, -Math.PI / 2, (Math.PI * 3) / 4, -(Math.PI * 3) / 4];
  const plots = candidates.map((a): FarmPlot => {
    const x = home.x + Math.cos(a) * away;
    const z = home.z + Math.sin(a) * away;
    const rect = {
      minX: x - FARM_HALF,
      maxX: x + FARM_HALF,
      minZ: z - FARM_HALF,
      maxZ: z + FARM_HALF,
    };
    const toHome = { x: home.x - x, z: home.z - z };
    const side = Math.abs(toHome.x) > Math.abs(toHome.z) ? 'x' : 'z';
    const entrance =
      side === 'x'
        ? { x: x + Math.sign(toHome.x) * FARM_HALF, z }
        : { x, z: z + Math.sign(toHome.z) * FARM_HALF };
    return { x, z, half: FARM_HALF, rect, entrance };
  });
  const [first, ...rest] = plots;
  if (!first) throw new Error('no farm plot');
  return (
    [first, ...rest].find((p) => segments.every(([a, b]) => rectDistance(p.rect, a, b) > 7)) ??
    first
  );
}

/** A clear place 150–210 m from home, away from roads, the farm and the camps; nearest the farm. */
function museumSite(home: City, farm: FarmPlot, camps: Camp[], segments: Segment[]): MuseumSite {
  const make = (a: number, r: number): MuseumSite => {
    const x = home.x + Math.cos(a) * r;
    const z = home.z + Math.sin(a) * r;
    const alongX = Math.abs(home.x - x) > Math.abs(home.z - z);
    const face = alongX ? { x: Math.sign(home.x - x), z: 0 } : { x: 0, z: Math.sign(home.z - z) };
    const [hx, hz] = alongX ? [MUSEUM_D / 2, MUSEUM_W / 2] : [MUSEUM_W / 2, MUSEUM_D / 2];
    const front = alongX ? hx : hz;
    return {
      x,
      z,
      w: MUSEUM_W,
      d: MUSEUM_D,
      face,
      // In the doorway on the portico (museumFront.ts: museumDoor).
      door: {
        x: x + face.x * (front - 4 + 1.6),
        z: z + face.z * (front - 4 + 1.6),
      },
      rect: { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz },
    };
  };
  const options: MuseumSite[] = [];
  for (const r of [150, 175, 200])
    for (let k = 0; k < 24; k++) options.push(make((k / 24) * Math.PI * 2, r));
  const fits = (m: MuseumSite) =>
    segments.every(([a, b]) => rectDistance(m.rect, a, b) > 22) &&
    Math.hypot(m.x - farm.x, m.z - farm.z) > FARM_HALF_MAX * 1.45 + 45 &&
    camps.every((c) => Math.hypot(m.x - c.x, m.z - c.z) > 70);
  const byFarm = (m: MuseumSite) => Math.hypot(m.x - farm.x, m.z - farm.z);
  const best = options.filter(fits).sort((a, b) => byFarm(a) - byFarm(b))[0];
  return best ?? options.sort((a, b) => byFarm(a) - byFarm(b))[0] ?? make(Math.PI, 175);
}

export function createLandmarks(seed: number): Landmarks {
  const rng = createRng(seed ^ 0x1a2d);
  const jitter = (v: number, amount: number) => v + (rng.next() * 2 - 1) * amount;
  const home = city('home', 0, 0, 7, 1);
  const dark = city('dark', jitter(720, 40), jitter(60, 60), 12, -1);
  const camps: Camp[] = [
    { id: 0, x: jitter(180, 25), z: jitter(-120, 25) },
    { id: 1, x: jitter(-220, 25), z: jitter(160, 25) },
    { id: 2, x: jitter(320, 25), z: jitter(260, 25) },
  ];
  const roads = [
    ...camps.map((c) => road(rng, home.gate, { x: c.x - 6, z: c.z })),
    road(rng, home.gate, dark.gate),
  ];
  const segments: Segment[] = roads.flatMap((points) =>
    points.slice(1).map((p, i): Segment => [points[i] ?? p, p]),
  );
  const farm = farmPlot(home, segments);
  return {
    home,
    dark,
    camps,
    roads,
    segments,
    farm,
    museum: museumSite(home, farm, camps, segments),
  };
}
