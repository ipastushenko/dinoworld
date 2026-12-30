import { fbm, lerp, smin, smoothstep } from './noise';

/**
 * The jungle plot, laid out by hand: a detailed centre (path, clearing, stream, pond, the
 * giant tree), a ring of forest with a river, the rock arch on a hill and a volcano at the edge,
 * and hills in the haze beyond. Metres; x to the east, z to the south, y up. Pure functions:
 * the page, the land worker and the tests use the same land.
 */

/** Half the size of the plot one may walk or fly over. */
export const PLOT = 490;
/** Half the size of the land that is drawn (hills beyond the plot hide the end of the world). */
export const LAND = 1024;
/** The level of all water: the river, the stream and the pond. */
export const WATER_Y = 0;

type P = readonly [number, number];

export const CLEARING = { x: 8, z: 0, r: 15 } as const;
export const GIANT_TREE = { x: -12, z: -10, trunk: 2.1 } as const;
export const POND = { x: -26, z: 30, r: 10 } as const;
export const ARCH = { x: 270, z: -110, hill: 22, height: 58, span: 60, yaw: -1.18 } as const;
export const VOLCANO = { x: -330, z: -330, r: 200, h: 150, crater: 30 } as const;

/** Where the walk starts: on the path, looking along it to the clearing. */
export const START = { x: -4, z: 58, yaw: 0.12 } as const;

const PATH_POINTS: P[] = [
  [-10, 95],
  [-6, 62],
  [-3, 42],
  [4, 22],
  [8, 6],
  [14, -10],
  [24, -28],
  [40, -46],
  [58, -60],
  [80, -78],
];
const STREAM_POINTS: P[] = [
  [-95, -70],
  [-72, -48],
  [-58, -22],
  [-50, 0],
  [-40, 16],
  [-32, 26],
];
const RIVER_POINTS: P[] = [
  [-620, 230],
  [-460, 205],
  [-330, 210],
  [-200, 180],
  [-70, 190],
  [60, 165],
  [150, 110],
  [195, 20],
  [200, -90],
  [215, -190],
  [270, -300],
  [350, -420],
  [430, -560],
];

/** A smooth curve through the points (Catmull-Rom), as short straight pieces. */
function densify(points: readonly P[], step: number): P[] {
  const out: P[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)] ?? p2;
    if (!p0 || !p1 || !p2 || !p3) continue;
    const len = Math.sqrt((p2[0] - p1[0]) ** 2 + (p2[1] - p1[1]) ** 2);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  const last = points[points.length - 1];
  if (last) out.push(last);
  return out;
}

/** A line of short pieces, kept in groups with a box each, so a far point skips a group fast. */
export interface Polyline {
  xs: Float64Array;
  zs: Float64Array;
  /** Per group of GROUP pieces: min x, min z, max x, max z. */
  boxes: Float64Array;
}
const GROUP = 12;

export function polyline(points: readonly P[], step: number): Polyline {
  const d = densify(points, step);
  const xs = new Float64Array(d.length);
  const zs = new Float64Array(d.length);
  d.forEach((p, i) => {
    xs[i] = p[0];
    zs[i] = p[1];
  });
  const groups = Math.ceil((d.length - 1) / GROUP);
  const boxes = new Float64Array(groups * 4);
  for (let g = 0; g < groups; g++) {
    let x0 = Infinity;
    let z0 = Infinity;
    let x1 = -Infinity;
    let z1 = -Infinity;
    for (let i = g * GROUP; i <= Math.min(d.length - 1, (g + 1) * GROUP); i++) {
      x0 = Math.min(x0, xs[i] ?? 0);
      z0 = Math.min(z0, zs[i] ?? 0);
      x1 = Math.max(x1, xs[i] ?? 0);
      z1 = Math.max(z1, zs[i] ?? 0);
    }
    boxes.set([x0, z0, x1, z1], g * 4);
  }
  return { xs, zs, boxes };
}

export const PATH = polyline(PATH_POINTS, 2);
export const STREAM = polyline(STREAM_POINTS, 2);
export const RIVER = polyline(RIVER_POINTS, 6);

/**
 * The dinosaurs' trails: the green T-rex (and its youngster) along the stream's bank down to
 * the pond; the long-neck herd from the pond's south side round to the river bank, with their
 * feeding trees at both ends; the grey-orange T-rex across the volcano's dry slope. No tree
 * grows on them (animals 12–25 m long keep them open).
 */
export const REX_TRAIL = polyline(
  [
    [-89, -76],
    [-66, -53],
    [-51, -25],
    [-43, -3],
    [-33, 11],
    [-25, 19],
  ],
  2,
);
export const DIPLO_TRAIL = polyline(
  [
    [-26, 53],
    [-50, 53],
    [-74, 66],
    [-90, 95],
    [-93, 128],
    [-82, 158],
    [-60, 172],
  ],
  2,
);
export const LAVA_TRAIL = polyline(
  [
    [-189, -279],
    [-207, -244],
    [-234, -215],
    [-267, -194],
    [-304, -182],
  ],
  3,
);
/** Each trail with how far on either side it is kept free of trees. */
export const TRAILS: readonly { line: Polyline; half: number }[] = [
  { line: REX_TRAIL, half: 5 },
  { line: DIPLO_TRAIL, half: 9 },
  { line: LAVA_TRAIL, half: 6 },
];

/**
 * The distance from a point to the line, or `far` when it is farther than that (the quick
 * answer for most of the land).
 */
export function distanceTo(line: Polyline, x: number, z: number, far: number): number {
  const { xs, zs, boxes } = line;
  let best = far * far;
  const groups = boxes.length / 4;
  for (let g = 0; g < groups; g++) {
    const o = g * 4;
    if (
      x < (boxes[o] ?? 0) - far ||
      z < (boxes[o + 1] ?? 0) - far ||
      x > (boxes[o + 2] ?? 0) + far ||
      z > (boxes[o + 3] ?? 0) + far
    ) {
      continue;
    }
    const end = Math.min(xs.length - 1, (g + 1) * GROUP);
    for (let i = g * GROUP; i < end; i++) {
      const ax = xs[i] ?? 0;
      const az = zs[i] ?? 0;
      const bx = (xs[i + 1] ?? 0) - ax;
      const bz = (zs[i + 1] ?? 0) - az;
      const px = x - ax;
      const pz = z - az;
      const len2 = bx * bx + bz * bz;
      const t = len2 > 0 ? Math.min(1, Math.max(0, (px * bx + pz * bz) / len2)) : 0;
      const dx = px - bx * t;
      const dz = pz - bz * t;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) best = d2;
    }
  }
  return Math.sqrt(best);
}

/**
 * The direction of the line at its nearest piece (unit, along the line's order), written into
 * `out`; zero when the line is farther than `far`.
 */
export function directionAt(
  line: Polyline,
  x: number,
  z: number,
  far: number,
  out: { x: number; z: number },
): { x: number; z: number } {
  const { xs, zs, boxes } = line;
  let best = far * far;
  out.x = 0;
  out.z = 0;
  const groups = boxes.length / 4;
  for (let g = 0; g < groups; g++) {
    const o = g * 4;
    if (
      x < (boxes[o] ?? 0) - far ||
      z < (boxes[o + 1] ?? 0) - far ||
      x > (boxes[o + 2] ?? 0) + far ||
      z > (boxes[o + 3] ?? 0) + far
    ) {
      continue;
    }
    const end = Math.min(xs.length - 1, (g + 1) * GROUP);
    for (let i = g * GROUP; i < end; i++) {
      const ax = xs[i] ?? 0;
      const az = zs[i] ?? 0;
      const bx = (xs[i + 1] ?? 0) - ax;
      const bz = (zs[i + 1] ?? 0) - az;
      const len2 = bx * bx + bz * bz;
      const t = len2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * bx + (z - az) * bz) / len2)) : 0;
      const dx = x - ax - bx * t;
      const dz = z - az - bz * t;
      const d2 = dx * dx + dz * dz;
      if (d2 < best && len2 > 0) {
        best = d2;
        const l = Math.sqrt(len2);
        out.x = bx / l;
        out.z = bz / l;
      }
    }
  }
  return out;
}

/** Half widths of the water and the path, metres. */
export const RIVER_HALF = 10;
export const STREAM_HALF = 2.2;
export const PATH_HALF = 1.3;

/**
 * The ground of a water bed: deepest in the middle, at the water's edge a little above it,
 * then a gentle bank. `half` is the half width, `depth` how deep below the water.
 */
export function bed(d: number, half: number, depth: number, bank: number): number {
  if (d < half) {
    const t = d / half;
    return WATER_Y + 0.35 - (depth + 0.35) * (1 - t * t);
  }
  return WATER_Y + 0.35 + (d - half) * bank;
}

/**
 * Lays a water bed into the land: fully near the water, fading out towards `far` (so the land
 * far from water is untouched and there is no step where the bed's reach ends).
 */
export function carve(h: number, d: number, far: number, bedH: number, k: number): number {
  const w = 1 - smoothstep(far * 0.5, far, d);
  return w > 0 ? lerp(h, smin(h, bedH, k), w) : h;
}

/** How far the pond's edge reaches in that direction (a round pond with a wavy shore). */
function pondRadius(x: number, z: number): number {
  const a = Math.atan2(z - POND.z, x - POND.x);
  return POND.r * (1 + 0.18 * Math.sin(a * 3 + 0.7) + 0.08 * Math.sin(a * 5 + 2.1));
}

/** Everything the land knows about a point; filled by `sample` without new objects. */
export interface Ground {
  h: number;
  /** Distance to the nearest water edge zone (river, stream, pond), metres, capped at 40. */
  water: number;
  /** Distance to the middle of the path, capped at 20. */
  path: number;
  /** 0..1: on the volcano's dry slope. */
  volcano: number;
  /** 0..1: on the clearing. */
  clearing: number;
}

export const newGround = (): Ground => ({ h: 0, water: 40, path: 20, volcano: 0, clearing: 0 });

/** The land at a point. */
export function sample(x: number, z: number, out: Ground): Ground {
  const r = Math.sqrt(x * x + z * z);
  // Rolling ground, calm in the middle and bigger farther out; never below the water by itself.
  const ring = smoothstep(70, 260, r);
  let h = 1.4 + (fbm(x / 110, z / 110, 4, 1) * 0.5 + 0.5) * (1.5 + 13 * ring);
  h += fbm(x / 26, z / 26, 3, 2) * (0.35 + 0.6 * ring);
  // Hills beyond the plot, in the haze.
  const edge = smoothstep(420, 700, Math.max(Math.abs(x), Math.abs(z)));
  h += edge * (35 + fbm(x / 140, z / 140, 3, 3) * 40);

  // The arch's hill.
  const ax = x - ARCH.x;
  const az = z - ARCH.z;
  h += ARCH.hill * Math.exp(-(ax * ax + az * az) / (2 * 45 * 45));

  // The volcano: a cone with a crater and ridges.
  const vx = x - VOLCANO.x;
  const vz = z - VOLCANO.z;
  const dv = Math.sqrt(vx * vx + vz * vz);
  let volcano = 0;
  if (dv < VOLCANO.r) {
    const a = Math.atan2(vz, vx);
    const ridges = 1 + 0.07 * Math.sin(a * 9) + 0.05 * fbm(a * 3, dv / 30, 2, 5);
    const t = 1 - dv / VOLCANO.r;
    let cone = VOLCANO.h * Math.pow(t, 1.7) * ridges;
    if (dv < VOLCANO.crater) {
      const c = 1 - dv / VOLCANO.crater;
      cone -= 32 * c * c * (3 - 2 * c);
    }
    h += cone;
    volcano = smoothstep(0.15, 0.45, t);
  }

  // The clearing: flatter and a little lower.
  const dc = Math.sqrt((x - CLEARING.x) ** 2 + (z - CLEARING.z) ** 2);
  const clearing = 1 - smoothstep(CLEARING.r * 0.7, CLEARING.r * 1.3, dc);
  h = lerp(h, 1.3 + fbm(x / 9, z / 9, 2, 7) * 0.12, clearing * 0.8);

  // The path: trodden a little into the ground.
  const dp = distanceTo(PATH, x, z, 20);
  h -= 0.14 * (1 - smoothstep(PATH_HALF * 0.5, PATH_HALF * 1.6, dp));

  // Water beds: the river, the stream and the pond, cut softly into the land.
  const dr = distanceTo(RIVER, x, z, 60);
  const ds = distanceTo(STREAM, x, z, 30);
  const pr = pondRadius(x, z);
  const dpond = Math.sqrt((x - POND.x) ** 2 + (z - POND.z) ** 2);
  h = carve(h, dr, 60, bed(dr, RIVER_HALF, 3.2, 0.2), 1.5);
  h = carve(h, ds, 30, bed(ds, STREAM_HALF, 0.7, 0.2), 0.8);
  {
    // The pond is shallow at the edge (a sandy shelf) and deep in the middle.
    const t = dpond / pr;
    const pond =
      t < 1
        ? WATER_Y + 0.35 - 2.6 * (1 - t * t) * (0.4 + 0.6 * (1 - t))
        : WATER_Y + 0.35 + (dpond - pr) * 0.15;
    h = carve(h, dpond - pr, 30, pond, 1);
  }

  out.h = h;
  out.water = Math.min(
    40,
    Math.max(0, dr - RIVER_HALF),
    Math.max(0, ds - STREAM_HALF),
    Math.max(0, dpond - pr),
  );
  out.path = dp;
  out.volcano = volcano;
  out.clearing = clearing;
  return out;
}

const tmp = newGround();
/** Only the height. */
export const heightAt = (x: number, z: number): number => sample(x, z, tmp).h;

/**
 * How thick the jungle is here, 0..1: thick almost everywhere, with lighter glades, and none on
 * the clearing, the path, the water, the arch's rock and the volcano's dry slope. The ground
 * gets leaf litter under it; the plants (stage 3) are placed by it.
 */
export function forestAt(x: number, z: number, g: Ground): number {
  let f = 0.35 + 0.65 * smoothstep(-0.25, 0.3, fbm(x / 70, z / 70, 3, 21));
  f *= 1 - g.clearing;
  f *= smoothstep(PATH_HALF * 1.2, PATH_HALF * 4, g.path);
  f *= smoothstep(0.5, 6, g.water);
  f *= 1 - g.volcano;
  const ax = x - ARCH.x;
  const az = z - ARCH.z;
  f *= smoothstep(30, 55, Math.sqrt(ax * ax + az * az));
  return f;
}
