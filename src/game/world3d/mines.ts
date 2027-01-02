/**
 * Mines: a craggy hill of the place's rock with a mouth framed in timber; inside, a tunnel with
 * a bend to a hall with veins of ore in its walls. They stand in the rocks, the snow, the
 * volcanoes and the desert. The hero walks in (no door to another scene): the hill is solid,
 * the tunnel and the hall are walked on their own flat floor. A vein dug with a pickaxe gives
 * metal and grows back in a day.
 *
 * Everything here is in the mine's own metres (local): the mouth looks to +z, the floor is at 0.
 * `toWorld` / `toLocal` turn points by the mine's angle and move them to its place.
 */
import { dist, distToSegment, type Rect, type Vec2 } from '@/game/world3d/geometry';
import type { Segment } from '@/game/world3d/landmarks';
import { WATER_LEVEL, type Biome, type TerrainNoise } from '@/game/world3d/noise';

export interface MineSite extends Vec2 {
  id: number;
  /** Which way the mouth looks (the local +z axis, as the hero's angle). */
  angle: number;
  biome: Biome;
  /** The ground there, flattened for it (the tunnel's floor). */
  floor: number;
}

/** The hill: its middle (local), radius and height. */
export const MINE_HILL = { z: -14, r: 16, h: 13 } as const;
/** The tunnel's way, from outside the mouth to the hall. */
export const MINE_WAY: readonly Vec2[] = [
  { x: 0, z: 3.2 },
  { x: 0, z: -4 },
  { x: -1.5, z: -9 },
  { x: -4, z: -13 },
  { x: -6, z: -17 },
];
/** Where the mouth is (the timber frame). */
export const MINE_MOUTH_Z = 1.6;
/** The rock wall round the mouth reaches this far to each side (mineShapes: the rock face). */
const MOUTH_WALL = 6.5;
/** The flattened ground round a mine reaches this far from its hill's middle. */
export const MINE_FLAT = MINE_HILL.r + 6;
/** Metal from a vein, and from the golden one (which gives coins too). */
export const VEIN_METAL = 2;
export const GOLD_VEIN_METAL = 3;
export const GOLD_VEIN_COINS = 10;
/** The hero can dig a vein from this far. */
export const VEIN_REACH = 1.9;

const MINE_BIOMES: readonly Biome[] = ['rocky', 'snow', 'volcano', 'desert'];

const WAY_LENGTHS = MINE_WAY.slice(1).map((p, i) => dist(MINE_WAY[i] ?? p, p));
const WAY_TOTAL = WAY_LENGTHS.reduce((s, l) => s + l, 0);

/** The tunnel's cross-section at a share `u` of its way: half width, wall height, arch height. */
export function mineSection(u: number): [number, number, number] {
  const hall = Math.max(0, Math.min(1, (u - 0.78) / 0.2));
  return [1.7 + 2.6 * hall, 2.1 + 1.1 * hall, 1.1 + 1.2 * hall];
}

/** The hall: the last point of the way, the way it points, and across it. */
const END = MINE_WAY[MINE_WAY.length - 1] ?? { x: 0, z: 0 };
const BEFORE = MINE_WAY[MINE_WAY.length - 2] ?? END;
const END_LEN = dist(END, BEFORE) || 1;
export const MINE_END_DIR: Vec2 = {
  x: (END.x - BEFORE.x) / END_LEN,
  z: (END.z - BEFORE.z) / END_LEN,
};
export const MINE_HALL_SIDE: Vec2 = { x: -MINE_END_DIR.z, z: MINE_END_DIR.x };

/** The hall's far wall stands this far past the way's last point. */
const HALL_END = 1.7;
/** Past the way's last point the hall's sides close in, meeting this far on. */
const CAP = 2.1;
/** The cart at the end of the rails in the hall: walked round, not through. */
export const MINE_CART: Vec2 = { x: END.x - MINE_END_DIR.x * 1.7, z: END.z - MINE_END_DIR.z * 1.7 };
const CART_R = 0.8;
/** The full cart outside, on the rails before the mouth: walked round too. */
export const MINE_CART_OUT: Vec2 = { x: 0, z: 7.4 };

export interface Vein {
  /** Local foot of the vein on the wall, and its height. */
  x: number;
  z: number;
  y: number;
  /** Out of the wall (local, flat). */
  out: Vec2;
  gold: boolean;
}

/** Heights of the veins on the walls (fixed, so the drawing and the rules agree). */
const VEIN_Y = [1.1, 1.9, 1.4, 1.5, 2.2, 1.0];

/** The veins of ore in the hall's walls (one of them gold) and one in its far wall. */
export const MINE_VEINS: readonly Vein[] = (() => {
  const out: Vein[] = [];
  for (let v = 0; v < 6; v++) {
    const sgn = v % 2 ? 1 : -1;
    // On the way's axis, 3.2, 1.8 and 0.4 m before its end; out on the wall as wide as it is there.
    const back = 3.2 - Math.floor(v / 2) * 1.4;
    const q = { x: END.x - MINE_END_DIR.x * back, z: END.z - MINE_END_DIR.z * back };
    const [hw] = mineSection(alongWay(q).u);
    out.push({
      x: q.x + MINE_HALL_SIDE.x * sgn * hw * 0.95,
      z: q.z + MINE_HALL_SIDE.z * sgn * hw * 0.95,
      y: VEIN_Y[v] ?? 1.4,
      out: { x: -MINE_HALL_SIDE.x * sgn, z: -MINE_HALL_SIDE.z * sgn },
      gold: v === 3,
    });
  }
  out.push({
    x: END.x + MINE_END_DIR.x * (HALL_END - 0.2),
    z: END.z + MINE_END_DIR.z * (HALL_END - 0.2),
    y: 1.4,
    out: { x: -MINE_END_DIR.x, z: -MINE_END_DIR.z },
    gold: false,
  });
  return out;
})();

export const veinKey = (mine: number, vein: number) => `${mine}/${vein}`;

export function toWorld(m: MineSite, p: Vec2): Vec2 {
  const c = Math.cos(m.angle);
  const s = Math.sin(m.angle);
  return { x: m.x + p.x * c + p.z * s, z: m.z - p.x * s + p.z * c };
}

export function toLocal(m: MineSite, p: Vec2): Vec2 {
  const dx = p.x - m.x;
  const dz = p.z - m.z;
  const c = Math.cos(m.angle);
  const s = Math.sin(m.angle);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

/** In front of the mouth, where the rails end (for the maps). */
export const mouthOf = (m: MineSite): Vec2 => toWorld(m, { x: 0, z: 6 });

/** The hill's middle in the world. */
export const hillMiddle = (m: MineSite): Vec2 => toWorld(m, { x: 0, z: MINE_HILL.z });

/** Where a local point is along the tunnel: how far from its line, and the share of the way. */
export function alongWay(p: Vec2): { d: number; u: number } {
  let best = Infinity;
  let bestU = 0;
  let walked = 0;
  for (let i = 0; i < MINE_WAY.length - 1; i++) {
    const a = MINE_WAY[i] ?? p;
    const b = MINE_WAY[i + 1] ?? a;
    const len = WAY_LENGTHS[i] ?? 1;
    const t = Math.max(
      0,
      Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / (len * len)),
    );
    const d = Math.hypot(a.x + (b.x - a.x) * t - p.x, a.z + (b.z - a.z) * t - p.z);
    if (d < best) {
      best = d;
      bestU = (walked + len * t) / WAY_TOTAL;
    }
    walked += len;
  }
  // The hall is round at its far end too: past the last point it is still the hall.
  return { d: best, u: bestU };
}

/** True where a body of radius `r` fits in the tunnel or the hall (local point). */
export function inTunnel(p: Vec2, r: number): boolean {
  const past = (p.x - END.x) * MINE_END_DIR.x + (p.z - END.z) * MINE_END_DIR.z;
  // The far wall is flat, not round like the way's end.
  if (past > HALL_END - r) return false;
  const { d, u } = alongWay(p);
  const [hw] = mineSection(u);
  if (past <= 0) return d < hw - r;
  // Past the way's last point the hall closes like its drawing (mineShapes: the far wall's
  // rings), narrowing to nothing about CAP metres on.
  const across = Math.abs((p.x - END.x) * MINE_HALL_SIDE.x + (p.z - END.z) * MINE_HALL_SIDE.z);
  return across < hw * (1 - past / CAP) - r;
}

/** True if the local point is under the hill (outside it is the open land). */
export function underHill(p: Vec2, grow = 0): boolean {
  // The hill's front is steep: the mouth's frame is its edge.
  if (p.z > MINE_MOUTH_Z + grow) return false;
  // The craggy wall round the mouth closes the hill's front, 7 m to each side.
  if (Math.abs(p.x) < MOUTH_WALL + grow && p.z > MINE_HILL.z) return true;
  return Math.hypot(p.x, p.z - MINE_HILL.z) < MINE_HILL.r * 0.86 + grow;
}

/** True if the world point is under a mine's hill (in its tunnel or hall). */
export function inMine(m: MineSite | null, p: Vec2): boolean {
  return m !== null && underHill(toLocal(m, p));
}

/**
 * Where a body of radius `r` may stand near a mine: in the open, or in the tunnel. Null if the
 * point is in the hill's rock.
 */
export function mineAllows(m: MineSite, p: Vec2, r: number): boolean {
  const l = toLocal(m, p);
  if (dist(l, MINE_CART_OUT) < CART_R + 0.1 + r) return false;
  if (!underHill(l, r)) return true;
  return inTunnel(l, r) && dist(l, MINE_CART) > CART_R + r;
}

/**
 * How high the camera may hang over the tunnel's floor at a local point: under the timber
 * frames' cross beams (at the wall's top) in the tunnel, under the arch in the hall.
 */
export function cameraRoom(p: Vec2): number {
  const { u } = alongWay(p);
  const [, wall, arch] = mineSection(u);
  return u < 0.78 ? wall - 0.2 : wall + arch * 0.6 - 0.35;
}

/**
 * Whether a point at height `y` over the floor is in the mouth's timber frame (the two posts
 * and the lintel over them, GameMines: the mouth), with a margin for the camera.
 */
export function inMouthFrame(p: Vec2, y: number): boolean {
  if (Math.abs(p.z - MINE_MOUTH_Z) > 0.7) return false;
  const post = Math.abs(Math.abs(p.x) - 1.95) < 0.55;
  const lintel = Math.abs(p.x) < 3 && y > 2.95 && y < 4.2;
  return post || lintel;
}

/** The hill's footprint as a box (to find the mines near a point quickly). */
export function mineRect(m: MineSite): Rect {
  const c = hillMiddle(m);
  const r = MINE_HILL.r + 4;
  return { minX: c.x - r, maxX: c.x + r, minZ: c.z - r, maxZ: c.z + r };
}

/** How far from home the mines go, the grid step and the least gap between two mines. */
const REACH = 2200;
const STEP = 90;
const SPACING = 320;
/** No mine nearer home than this (the camp and the farm are there). */
const MIN_HOME = 160;

/**
 * The mines of a world: on a grid over the valley, in the rocky lands only, on gentle dry ground
 * away from the roads and the landmarks, the mouth looking towards home. The nearest first.
 */
export function mineSites(
  seed: number,
  noise: TerrainNoise,
  home: Vec2,
  segments: readonly Segment[],
  keepOff: readonly (Vec2 & { r: number })[],
): MineSite[] {
  const found: MineSite[] = [];
  const cands: { p: Vec2; d: number; biome: Biome }[] = [];
  for (let gx = -REACH; gx <= REACH; gx += STEP)
    for (let gz = -REACH; gz <= REACH; gz += STEP) {
      const j = Math.sin(gx * 91.7 + gz * 37.1 + seed * 0.37) * 43758.5453;
      const shake = (j - Math.floor(j) - 0.5) * STEP * 0.6;
      const p = { x: home.x + gx + shake, z: home.z + gz + shake * 0.7 };
      const d = dist(p, home);
      if (d > REACH || d < MIN_HOME) continue;
      const h = noise.base(p.x, p.z);
      if (h < WATER_LEVEL + 2) continue;
      const biome = noise.biome(p.x, p.z, h);
      if (!MINE_BIOMES.includes(biome)) continue;
      cands.push({ p, d, biome });
    }
  cands.sort((a, b) => a.d - b.d);
  for (const c of cands) {
    if (found.some((m) => dist(m, c.p) < SPACING)) continue;
    if (keepOff.some((z) => dist(z, c.p) < z.r + MINE_FLAT + 10)) continue;
    if (segments.some(([a, b]) => distToSegment(c.p, a, b) < MINE_FLAT + 8)) continue;
    // Gentle, dry ground all round (the hill stands on it, the flattening evens the rest).
    let lo = Infinity;
    let hi = -Infinity;
    let ok = true;
    for (let i = 0; i < 13 && ok; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i === 12 ? 0 : MINE_FLAT;
      const h = noise.base(c.p.x + Math.sin(a) * r, c.p.z + Math.cos(a) * r);
      if (h < WATER_LEVEL + 1.5) ok = false;
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    if (!ok || hi - lo > 9) continue;
    // The hill's middle is the point found; the mouth looks towards home.
    const angle = Math.atan2(home.x - c.p.x, home.z - c.p.z);
    const mouthOff = -MINE_HILL.z;
    const site: MineSite = {
      id: found.length,
      x: c.p.x + Math.sin(angle) * mouthOff,
      z: c.p.z + Math.cos(angle) * mouthOff,
      angle,
      biome: c.biome,
      floor: Math.max(WATER_LEVEL + 1, noise.base(c.p.x, c.p.z)),
    };
    found.push(site);
    if (found.length >= 10) break;
  }
  return found;
}
