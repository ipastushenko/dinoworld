import { dist, type Circle, type Vec2 } from './geometry';
import type { Biome, TerrainNoise } from './noise';

/**
 * The big forms of the places, as landmarks seen from far: the greatest oak in a forest, an old
 * linden alone on a meadow, stone pillars in the rocks, a stone arch and buttes in the desert,
 * snowy crags, dead trees standing in a swamp, a grove of giant old pines in the pine forest.
 * One chance in each square of the world (480 m), deep inside its place, away from the roads,
 * the towns, the camps and the old buildings. The hero walks round them (their `solids`).
 */
export type WonderKind =
  'greatOak' | 'linden' | 'pillars' | 'arch' | 'crags' | 'deadTrees' | 'oldPines';

export interface WonderPart extends Vec2 {
  /** Size across (a pillar's, a crag's radius; a tree's trunk), metres. */
  r: number;
  /** Height, metres. */
  h: number;
  seed: number;
  /** The arch: its span (and `yaw` its turn). */
  span?: number;
  yaw?: number;
}

export interface Wonder extends Vec2 {
  id: string;
  kind: WonderKind;
  parts: WonderPart[];
  solids: Circle[];
  /** How far it reaches from its middle (for culling and for keeping things away). */
  reach: number;
}

export const WONDER_CELL = 480;

const KIND: Partial<Record<Biome, WonderKind>> = {
  forest: 'greatOak',
  meadow: 'linden',
  rocky: 'pillars',
  desert: 'arch',
  snow: 'crags',
  swamp: 'deadTrees',
  pine: 'oldPines',
};

export interface WonderContext {
  seed: number;
  noise: TerrainNoise;
  height: (x: number, z: number) => number;
  roadDistance: (p: Vec2) => number;
  /** Towns, camps, the farm, the museum (with their own radius). */
  zones: readonly Circle[];
  /** Old buildings and lost labs near a point (they keep their ground). */
  busy: (x: number, z: number, r: number) => boolean;
}

function hash(seed: number, a: number, b: number, salt: number): number {
  let h = (seed ^ Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1) ^ salt) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Parts of a wonder around its middle, by its kind. */
function layout(kind: WonderKind, x: number, z: number, r: (k: number) => number): WonderPart[] {
  const ring = (
    n: number,
    from: number,
    to: number,
    make: (i: number) => Omit<WonderPart, 'x' | 'z'>,
  ) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + r(10 + i) * 0.7;
      const d = i === 0 && from === 0 ? 0 : from + r(30 + i) * (to - from);
      return { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, ...make(i) };
    });
  switch (kind) {
    case 'greatOak':
      return [{ x, z, r: 3.2, h: 12, seed: r(1) * 9 }];
    case 'linden':
      return [{ x, z, r: 1.6, h: 20, seed: r(1) * 9 }];
    case 'pillars':
      return ring(5, 12, 40, (i) => ({
        r: 5 + r(50 + i) * 4,
        h: 30 + r(60 + i) * 30,
        seed: i * 1.7 + r(2),
      }));
    case 'arch':
      return [
        { x, z, r: 6, h: 24 + r(3) * 8, span: 36 + r(4) * 14, yaw: r(5) * Math.PI, seed: r(6) * 9 },
        ...ring(2, 70, 95, (i) => ({ r: 8 + r(70 + i) * 4, h: 35 + r(80 + i) * 20, seed: 3 + i })),
      ];
    case 'crags':
      return ring(5, 10, 45, (i) => ({
        r: 8 + r(50 + i) * 6,
        h: 10 + r(60 + i) * 14,
        seed: i * 2.3 + r(2),
      }));
    case 'deadTrees':
      return ring(6, 0, 30, (i) => ({
        r: 0.9,
        h: i < 3 ? 20 + r(60 + i) * 6 : 12 + r(60 + i) * 6,
        seed: i * 3.1 + r(2),
      }));
    case 'oldPines':
      return ring(5, 0, 18, (i) => ({ r: 1.1, h: 44 + r(60 + i) * 10, seed: i + r(2) }));
  }
}

/** What the hero can't walk through. */
function solidsOf(kind: WonderKind, parts: readonly WonderPart[]): Circle[] {
  const out: Circle[] = [];
  for (const p of parts) {
    if (p.span !== undefined) {
      // The arch stands on its two legs; under it one walks through.
      const yaw = p.yaw ?? 0;
      for (const s of [-1, 1]) {
        const d = (p.span / 2) * s;
        out.push({ x: p.x + Math.cos(yaw) * d, z: p.z - Math.sin(yaw) * d, r: p.h * 0.28 });
      }
      continue;
    }
    const k = kind === 'pillars' ? 1.05 : kind === 'crags' ? 0.85 : kind === 'arch' ? 1.1 : 1;
    out.push({ x: p.x, z: p.z, r: p.r * k });
  }
  return out;
}

/** The wonder of one square of the world, or null (three tries at a good spot in it). */
export function wonderAt(ctx: WonderContext, ix: number, iz: number): Wonder | null {
  for (let t = 0; t < 3; t++) {
    const r = (k: number) => hash(ctx.seed, ix, iz, 0x3d1 + t * 104729 + k * 7919);
    if (t === 0 && r(0) > 0.8) return null;
    const w = tryAt(ctx, ix, iz, r);
    if (w) return w;
  }
  return null;
}

function tryAt(
  ctx: WonderContext,
  ix: number,
  iz: number,
  r: (k: number) => number,
): Wonder | null {
  const x = (ix + 0.2 + 0.6 * r(1)) * WONDER_CELL;
  const z = (iz + 0.2 + 0.6 * r(2)) * WONDER_CELL;
  const h = ctx.height(x, z);
  if (h < 1.5) return null;
  const mix = ctx.noise.biomeMix(x, z, h);
  if (mix.t > 0.15) return null;
  const kind = KIND[mix.biome];
  if (!kind) return null;
  const parts = layout(kind, x, z, r).filter((p) => ctx.height(p.x, p.z) > 0.8);
  if (!parts.length) return null;
  let reach = 0;
  for (const p of parts)
    reach = Math.max(reach, dist(p, { x, z }) + Math.max(p.r, (p.span ?? 0) / 2 + 4));
  const p = { x, z };
  if (ctx.roadDistance(p) < reach + 12) return null;
  if (ctx.zones.some((c) => dist(c, p) < c.r + reach + 40)) return null;
  if (ctx.busy(x, z, reach + 4)) return null;
  const solids = solidsOf(kind, parts);
  return { id: `w${ix},${iz}`, kind, x, z, parts, solids, reach };
}

/** The squares of the world a box touches (with the wonders' own reach). */
export function wonderCells(
  minX: number,
  minZ: number,
  maxX: number,
  maxZ: number,
): [number, number][] {
  const out: [number, number][] = [];
  const pad = 140;
  for (
    let iz = Math.floor((minZ - pad) / WONDER_CELL);
    iz <= Math.floor((maxZ + pad) / WONDER_CELL);
    iz++
  )
    for (
      let ix = Math.floor((minX - pad) / WONDER_CELL);
      ix <= Math.floor((maxX + pad) / WONDER_CELL);
      ix++
    )
      out.push([ix, iz]);
  return out;
}
