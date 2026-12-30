import {
  bed,
  carve,
  distanceTo,
  newGround,
  polyline,
  type Ground,
  type Polyline,
} from '@/components/jungle/jungleLayout';
import { fbm, lerp, smoothstep } from '@/components/jungle/noise';

/**
 * A biome's plot, described by a few shapes instead of written by hand like the jungle's: rolling
 * ground, hills in the haze round the edge, mounds and hollows, a path, streams and ponds cut
 * into the land, flat glades, and its own touch (`shape`) on top. Pure functions, so the page,
 * the land worker and the tests all get the same land. Metres; x east, z south, y up; the water
 * is at 0 (WATER_Y) as in the jungle.
 */

export type P = readonly [number, number];

export interface Mound {
  x: number;
  z: number;
  /** Radius (a soft bell of about this size). */
  r: number;
  /** Height; below 0 a hollow. */
  h: number;
  /** A glade levelled wholly flat (a showcase's stage), not just mostly. */
  flat?: boolean;
}

export interface Stream {
  points: readonly P[];
  half: number;
  depth: number;
}

export interface Pond {
  x: number;
  z: number;
  r: number;
  depth: number;
}

export interface LandSpec {
  /** Half the size of the plot one may walk and fly over. */
  plot: number;
  seed: number;
  /** Ground level in the calm middle, and how much it rolls there and farther out. */
  base: number;
  calm: number;
  rough: number;
  /** Size of the rolling, metres. */
  scale: number;
  /** Height of the hills in the haze beyond the plot. */
  rim: number;
  mounds?: readonly Mound[];
  /** Flat glades: the ground there is levelled to `h` (no plants on them). */
  glades?: readonly Mound[];
  path?: readonly P[];
  pathHalf?: number;
  streams?: readonly Stream[];
  ponds?: readonly Pond[];
  /** The biome's own touch on the height (dunes, crags, the volcano's cone...). */
  shape?: (x: number, z: number, h: number) => number;
  /** How rocky the ground is here, 0..1 (rock colour; no plants). */
  rock?: (x: number, z: number, h: number) => number;
  /** How thick the plants are here, 0..1, before the path, the water and the glades thin them. */
  plants?: (x: number, z: number, g: Ground) => number;
}

export interface Land {
  plot: number;
  sample: (x: number, z: number, out: Ground) => Ground;
  heightAt: (x: number, z: number) => number;
  /** How thick the plants are, 0..1 (also the forest floor's colour on the ground). */
  forestAt: (x: number, z: number, g: Ground) => number;
  path: Polyline | null;
  pathHalf: number;
  streams: readonly { line: Polyline; half: number }[];
  ponds: readonly Pond[];
  spec: LandSpec;
}

const bell = (d2: number, r: number) => Math.exp(-d2 / (2 * r * r));

/** How far a pond's edge reaches in that direction (round, with a wavy shore). */
export function pondRadius(p: Pond, x: number, z: number): number {
  const a = Math.atan2(z - p.z, x - p.x);
  return p.r * (1 + 0.16 * Math.sin(a * 3 + p.x * 0.01) + 0.07 * Math.sin(a * 5 + 2.1));
}

export function makeLand(spec: LandSpec): Land {
  const path = spec.path ? polyline(spec.path, 2) : null;
  const pathHalf = spec.pathHalf ?? 1.3;
  const streams = (spec.streams ?? []).map((s) => ({
    line: polyline(s.points, 2),
    half: s.half,
    depth: s.depth,
  }));
  const ponds = spec.ponds ?? [];
  const mounds = spec.mounds ?? [];
  const glades = spec.glades ?? [];
  const seed = spec.seed;

  const sample = (x: number, z: number, out: Ground): Ground => {
    const r = Math.sqrt(x * x + z * z);
    const ring = smoothstep(spec.plot * 0.25, spec.plot, r);
    let h =
      spec.base +
      (fbm(x / spec.scale, z / spec.scale, 4, seed) * 0.5 + 0.5) * (spec.calm + spec.rough * ring);
    h += fbm(x / 24, z / 24, 3, seed + 2) * (0.3 + 0.5 * ring);
    const edge = smoothstep(spec.plot * 0.95, spec.plot * 1.55, Math.max(Math.abs(x), Math.abs(z)));
    h += edge * (spec.rim + fbm(x / 140, z / 140, 3, seed + 3) * spec.rim * 0.9);
    for (const m of mounds) h += m.h * bell((x - m.x) ** 2 + (z - m.z) ** 2, m.r);
    if (spec.shape) h = spec.shape(x, z, h);

    let glade = 0;
    for (const m of glades) {
      const d = Math.sqrt((x - m.x) ** 2 + (z - m.z) ** 2);
      const w = 1 - smoothstep(m.r * 0.7, m.r * 1.3, d);
      if (w > 0) {
        h = m.flat
          ? lerp(h, m.h, w)
          : lerp(h, m.h + fbm(x / 9, z / 9, 2, seed + 7) * 0.12, w * 0.85);
        glade = Math.max(glade, w);
      }
    }

    const dp = path ? distanceTo(path, x, z, 20) : 20;
    h -= 0.14 * (1 - smoothstep(pathHalf * 0.5, pathHalf * 1.6, dp));

    let water = 40;
    for (const s of streams) {
      const far = s.half * 6 + 10;
      const ds = distanceTo(s.line, x, z, far);
      h = carve(h, ds, far, bed(ds, s.half, s.depth, 0.2), s.half * 0.4);
      water = Math.min(water, Math.max(0, ds - s.half));
    }
    for (const p of ponds) {
      const pr = pondRadius(p, x, z);
      const d = Math.sqrt((x - p.x) ** 2 + (z - p.z) ** 2);
      const t = d / pr;
      const floor =
        t < 1
          ? 0.35 - (p.depth + 0.35) * (1 - t * t) * (0.4 + 0.6 * (1 - t))
          : 0.35 + (d - pr) * 0.15;
      h = carve(h, d - pr, 30, floor, 1);
      water = Math.min(water, Math.max(0, d - pr));
    }

    // Low ground the biome's own shape sank under the water (a swamp's pools) counts as water.
    water = Math.min(water, Math.max(0, (h - 0.05) * 6));
    out.h = h;
    out.water = water;
    out.path = dp;
    out.volcano = spec.rock ? spec.rock(x, z, h) : 0;
    out.clearing = glade;
    return out;
  };

  const tmp = newGround();
  const heightAt = (x: number, z: number) => sample(x, z, tmp).h;

  const forestAt = (x: number, z: number, g: Ground) => {
    let f = spec.plants ? spec.plants(x, z, g) : 0.5;
    f *= 1 - g.clearing;
    f *= smoothstep(pathHalf * 1.2, pathHalf * 4, g.path);
    f *= smoothstep(0.5, 5, g.water);
    f *= 1 - g.volcano;
    return Math.max(0, Math.min(1, f));
  };

  return { plot: spec.plot, sample, heightAt, forestAt, path, pathHalf, streams, ponds, spec };
}
