/**
 * The portal arches of the ancient people: the first one by the museum, on the way from home
 * (there from the start, its puzzle the easiest), and one in most squares of the endless world,
 * in the land it stands in (by the lakes on the shore, facing the water), away from roads, the
 * labs and the mystery places. Worked out square by square when asked, the same every time for
 * a seed. Each arch stands on a small levelled step of ground.
 */
import { createRng } from '@/game/rng';
import { dist, distToSegment, type Circle, type Vec2 } from '@/game/world3d/geometry';
import type { LabSite } from '@/game/world3d/labs';
import type { Landmarks } from '@/game/world3d/landmarks';
import type { MysterySite } from '@/game/world3d/mystery';
import { WATER_LEVEL, type Biome, type TerrainNoise } from '@/game/world3d/noise';

export interface PortalSite extends Vec2 {
  /** Same id everywhere (the game keeps the awake ones under it). */
  id: string;
  biome: Biome;
  /** Which way the arch faces (radians about y; its front looks along (sin, cos)). */
  angle: number;
  /** The first arch, by the museum. */
  first: boolean;
  /** Metres from home (the farther, the harder its puzzle). */
  d: number;
}

/** The ground an arch takes: trees, houses and other places stay out of it. */
export const PORTAL_RADIUS = 9;
/** The levelled step of ground under it. */
export const PORTAL_FLAT = 7;
/**
 * The world's squares, one arch at most in each, in the middle part of it (so arches stand at
 * least PORTAL_SQUARE × (1 − INNER) apart).
 */
export const PORTAL_SQUARE = 420;
const INNER = 0.36;
/** Chance a square has an arch, and that a square with a lake shore puts it there. */
const CHANCE = 0.8;
const SHORE_FIRST = 0.45;
const MIN_HOME = 110;

export interface PortalWorld {
  seed: number;
  noise: TerrainNoise;
  landmarks: Landmarks;
  /** Round places that keep arches out (the town, the farm, the camps, the mines). */
  zones: readonly Circle[];
  labs: () => readonly LabSite[];
  mysteries: () => readonly MysterySite[];
}

export interface PortalMap {
  first: PortalSite;
  /** The arches within `r` of a point. */
  near: (x: number, z: number, r: number) => PortalSite[];
}

const idOf = (p: Vec2) => `${Math.round(p.x)},${Math.round(p.z)}`;
const squareOf = (v: number) => Math.floor(v / PORTAL_SQUARE);

/** The arches of one world, worked out square by square as they are asked for. */
export function portalMap(w: PortalWorld): PortalMap {
  const home = w.landmarks.home;
  const { at: firstAt, angle: firstAngle } = firstSpot(w);
  const first = site(
    firstAt,
    w.noise.biome(firstAt.x, firstAt.z, w.noise.base(firstAt.x, firstAt.z)),
    true,
    firstAngle,
    home,
  );
  const cache = new Map<number, PortalSite | null>();
  const inSquare = (ix: number, iz: number): PortalSite | null => {
    const key = (ix + 50_000) * 100_000 + (iz + 50_000);
    if (cache.has(key)) return cache.get(key) ?? null;
    const s = archInSquare(w, ix, iz, first);
    if (cache.size > 20_000) cache.clear();
    cache.set(key, s);
    return s;
  };
  const near = (x: number, z: number, r: number): PortalSite[] => {
    const out: PortalSite[] = [];
    if (dist(first, { x, z }) < r) out.push(first);
    for (let ix = squareOf(x - r); ix <= squareOf(x + r); ix++)
      for (let iz = squareOf(z - r); iz <= squareOf(z + r); iz++) {
        const s = inSquare(ix, iz);
        if (s && dist(s, { x, z }) < r) out.push(s);
      }
    return out;
  };
  return { first, near };
}

function site(p: Vec2, biome: Biome, first: boolean, angle: number, home: Vec2): PortalSite {
  return { id: idOf(p), x: p.x, z: p.z, biome, angle, first, d: dist(p, home) };
}

/** The arch of one square, if it has one. */
function archInSquare(
  w: PortalWorld,
  ix: number,
  iz: number,
  first: PortalSite,
): PortalSite | null {
  const home = w.landmarks.home;
  const rng = createRng(
    (w.seed ^ Math.imul(ix + 7919, 0x2c1b3c6d) ^ Math.imul(iz + 104729, 0x297a2d39) ^ 0x9047) >>> 0,
  );
  if (rng.next() >= CHANCE) return null;
  const shoreFirst = rng.next() < SHORE_FIRST;
  const lo = (0.5 - INNER / 2) * PORTAL_SQUARE;
  const span = INNER * PORTAL_SQUARE;
  // A loose grid of spots in the square's middle part, in a shuffled order.
  const spots: Vec2[] = [];
  for (let a = 0; a < 5; a++)
    for (let b = 0; b < 5; b++)
      spots.push({
        x: ix * PORTAL_SQUARE + lo + ((a + 0.2 + rng.next() * 0.6) / 5) * span,
        z: iz * PORTAL_SQUARE + lo + ((b + 0.2 + rng.next() * 0.6) / 5) * span,
      });
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const a = spots[i];
    const b = spots[j];
    if (a && b) {
      spots[i] = b;
      spots[j] = a;
    }
  }
  const free = (p: Vec2) =>
    dist(p, home) > MIN_HOME &&
    dist(p, first) > PORTAL_SQUARE * (1 - INNER) &&
    w.landmarks.segments.every(([a, b]) => distToSegment(p, a, b) > PORTAL_RADIUS + 5) &&
    w.zones.every((z) => dist(z, p) > z.r + PORTAL_RADIUS + 3) &&
    w.labs().every((l) => dist(l, p) > 30) &&
    w.mysteries().every((m) => dist(m, p) > mysteryGap(m));
  const tryShore = () => {
    for (const p of spots) {
      if (!free(p) || !flatGround(p, w.noise, 'lake')) continue;
      const water = waterNear(p, w.noise);
      if (!water) continue;
      // Its back to the water (the lake seen through it), dry land in front to arrive on.
      const angle = Math.atan2(p.x - water.x, p.z - water.z);
      if (dryFront(p, angle, w.noise)) return site(p, 'lake', false, angle, home);
    }
    return null;
  };
  const tryLand = () => {
    for (const p of spots) {
      const h = w.noise.base(p.x, p.z);
      if (h < WATER_LEVEL + 1.2) continue;
      const biome = w.noise.biome(p.x, p.z, h);
      if (biome === 'lake' || !free(p) || !flatGround(p, w.noise, biome)) continue;
      // Facing the square's middle, where one comes from.
      const mx = (ix + 0.5) * PORTAL_SQUARE;
      const mz = (iz + 0.5) * PORTAL_SQUARE;
      const angle =
        Math.hypot(mx - p.x, mz - p.z) < 5
          ? rng.next() * Math.PI * 2
          : Math.atan2(mx - p.x, mz - p.z);
      for (const turn of [0, Math.PI, Math.PI / 2, -Math.PI / 2])
        if (dryFront(p, angle + turn, w.noise)) return site(p, biome, false, angle + turn, home);
    }
    return null;
  };
  return shoreFirst ? (tryShore() ?? tryLand()) : (tryLand() ?? tryShore());
}

/** How far an arch keeps from a mystery place (the giant bones lie long). */
const mysteryGap = (m: MysterySite) => (m.kind === 'bones' ? 48 : 24);

/** Dry, gentle ground of one land all round the arch's step. */
function flatGround(p: Vec2, noise: TerrainNoise, biome: Biome): boolean {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i === 8 ? 0 : PORTAL_RADIUS;
    const x = p.x + Math.sin(a) * r;
    const z = p.z + Math.cos(a) * r;
    const h = noise.base(x, z);
    if (biome === 'lake') {
      // The lake's own land is its wet margin: a shore arch stands on the dry, low ground just
      // above it (its step is levelled up out of the wet).
      if (i === 8 && (h < WATER_LEVEL + 0.8 || h > WATER_LEVEL + 3.5)) return false;
      if (h < WATER_LEVEL - 0.2) return false;
    } else {
      if (h < WATER_LEVEL + 1.2) return false;
      if (noise.biome(x, z, h) !== biome) return false;
    }
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
  }
  return hi - lo < 3;
}

/** Dry, gentle ground in front of an arch, where one steps out of it. */
export function dryFront(p: Vec2, angle: number, noise: TerrainNoise): boolean {
  const h0 = noise.base(p.x, p.z);
  for (const d of [5, 9, 13, 17]) {
    for (const side of [-3, 0, 3]) {
      const x = p.x + Math.sin(angle) * d + Math.cos(angle) * side;
      const z = p.z + Math.cos(angle) * d - Math.sin(angle) * side;
      const h = noise.base(x, z);
      if (h < WATER_LEVEL + 0.6 || Math.abs(h - h0) > 0.35 * d + 1) return false;
    }
  }
  return true;
}

/** The nearest open water within 40 m (for a shore arch to face). */
function waterNear(p: Vec2, noise: TerrainNoise): Vec2 | null {
  for (const r of [16, 24, 32, 40])
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const q = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r };
      if (noise.base(q.x, q.z) < WATER_LEVEL - 0.5) return q;
    }
  return null;
}

/**
 * Where the first arch stands: near the museum, on the side towards home, off the way there, on
 * ground clear of the museum's yard and the roads, with dry ground in front: the first good
 * one of a ring of spots.
 */
function firstSpot(w: PortalWorld): { at: Vec2; angle: number } {
  const m = w.landmarks.museum;
  const home = w.landmarks.home;
  // A ring of spots round the museum, the nearest to home first.
  const spots: Vec2[] = [];
  for (const d of [44, 52, 60, 70])
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      spots.push({ x: m.x + Math.sin(a) * d, z: m.z + Math.cos(a) * d });
    }
  spots.sort((a, b) => dist(a, home) - dist(b, home));
  const clear = (p: Vec2) =>
    w.noise.base(p.x, p.z) > WATER_LEVEL + 1.2 &&
    w.landmarks.segments.every(([a, b]) => distToSegment(p, a, b) > PORTAL_RADIUS + 4) &&
    w.zones.every((z) => dist(z, p) > z.r + PORTAL_RADIUS) &&
    w.labs().every((l) => dist(l, p) > 30) &&
    w.mysteries().every((s) => dist(s, p) > mysteryGap(s));
  // Facing home if the ground in front is dry there, else turned a little from it.
  for (const p of spots)
    for (const turn of [0, 0.5, -0.5, 1, -1]) {
      const angle = Math.atan2(home.x - p.x, home.z - p.z) + turn;
      if (clear(p) && dryFront(p, angle, w.noise)) return { at: p, angle };
    }
  const at = spots.find(clear) ?? { x: m.x + m.face.x * 50, z: m.z + m.face.z * 50 };
  return { at, angle: Math.atan2(home.x - at.x, home.z - at.z) };
}

/** The pillars, for walking into: two posts, the opening between them free. */
export function portalSolids(s: PortalSite): Circle[] {
  const c = Math.cos(s.angle);
  const n = Math.sin(s.angle);
  return [-2.15, 2.15].map((side) => ({ x: s.x + side * c, z: s.z - side * n, r: 0.75 }));
}

/** The arch's levelled step of ground, at the height of its middle. */
export function portalFlat(s: PortalSite, noise: TerrainNoise): Circle & { level: number } {
  return {
    x: s.x,
    z: s.z,
    r: PORTAL_FLAT,
    level: Math.max(WATER_LEVEL + 1, noise.base(s.x, s.z)),
  };
}

/** The key an awake arch is kept under among the game's done places. */
export const portalKey = (id: string) => `portal:${id}`;
