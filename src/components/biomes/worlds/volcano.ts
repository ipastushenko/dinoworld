import { distanceTo, polyline, type Polyline } from '@/components/jungle/jungleLayout';
import { fbm, smoothstep } from '@/components/jungle/noise';

import { makeLand, type P } from '../landKit';
import type { BiomeWorld } from '../world';

/**
 * The volcano: dark air lit red from below, the volcano itself filling the north with a lava lake
 * in its crater and three rivers of lava running down its slope, ash falling and sparks rising,
 * a burnt forest at its foot with young ferns coming up through the ash.
 */
export const CONE = { x: 0, z: -150, r: 170, h: 150, crater: 26, depth: 18 } as const;

const coneAt = (d: number, a: number): number => {
  const rim = CONE.h * (1 - CONE.crater / CONE.r) ** 1.4;
  if (d < CONE.crater) return rim - CONE.depth * (1 - (d / CONE.crater) ** 2);
  const t = Math.max(0, 1 - d / CONE.r);
  // Ridges running down from the top.
  const ridge = 1 + 0.06 * Math.sin(a * 7) * smoothstep(0, 0.6, t);
  return CONE.h * t ** 1.4 * ridge;
};

/** The lava rivers, from the crater down the slope (angles: 0 east, π/2 south, toward the path). */
const RIVERS = [1.57, 2.35, 0.75].map((a, k) => {
  const pts: P[] = [];
  for (let d = CONE.crater + 1; d <= CONE.r * 0.85; d += 8) {
    const w = a + 0.14 * Math.sin(d / 23 + k * 1.7) * smoothstep(20, 60, d);
    pts.push([CONE.x + Math.cos(w) * d, CONE.z + Math.sin(w) * d]);
  }
  return pts;
});

export const LAVA: readonly { points: readonly P[]; line: Polyline }[] = RIVERS.map((points) => ({
  points,
  line: polyline(points, 2),
}));

/** How wide a river is, half, by the distance from the crater. */
export const lavaHalf = (d: number) => 1.6 + 2 * smoothstep(20, CONE.r * 0.8, d);

/** Distance to the nearest lava river, metres (capped at 40). */
export function lavaDistance(x: number, z: number): number {
  let best = 40;
  for (const l of LAVA) best = Math.min(best, distanceTo(l.line, x, z, 40));
  return best;
}

const fromCone = (x: number, z: number) => Math.hypot(x - CONE.x, z - CONE.z);

export const land = makeLand({
  plot: 260,
  seed: 1301,
  base: 3,
  calm: 3,
  rough: 26,
  scale: 90,
  rim: 50,
  mounds: [
    { x: -170, z: 110, r: 60, h: 10 },
    { x: 160, z: 90, r: 70, h: 12 },
  ],
  glades: [],
  path: [
    [0, 260],
    [-8, 200],
    [6, 140],
    [-2, 80],
    [4, 30],
  ],
  pathHalf: 1.4,
  streams: [],
  ponds: [],
  shape: (x, z, h) => {
    const d = fromCone(x, z);
    const a = Math.atan2(z - CONE.z, x - CONE.x);
    let out = h + coneAt(d, a);
    // A groove for each river, so the lava runs between low banks; a pool at its foot.
    if (d > CONE.crater * 0.8) {
      const dl = lavaDistance(x, z);
      const w = lavaHalf(d);
      out -= 1.1 * (1 - smoothstep(w * 0.6, w * 1.6, dl));
    }
    return out;
  },
  rock: (x, z, h) => {
    const d = fromCone(x, z);
    const dl = lavaDistance(x, z);
    return Math.min(
      1,
      1 -
        smoothstep(55, 95, d) +
        (1 - smoothstep(4, 11, dl)) * 0.9 +
        smoothstep(0.15, 0.4, fbm(x / 30, z / 30, 3, 1302)) * 0.5 +
        smoothstep(30, 60, h) * 0.3,
    );
  },
  // The burnt forest is thickest round the volcano's foot.
  plants: (x, z) => {
    const d = fromCone(x, z);
    return 0.3 + 0.5 * smoothstep(80, 140, d) * (1 - smoothstep(220, 330, d));
  },
});

/** Seats on the crater's rim, absolute. */
const rimSeat = (a: number, k: number) => {
  const r = CONE.crater + 4;
  const x = CONE.x + Math.cos(a) * r;
  const z = CONE.z + Math.sin(a) * r;
  return { x, z, y: land.heightAt(x, z) + 0.2, abs: true, heading: a + k * 0.2 };
};

export const volcano: BiomeWorld = {
  id: 'volcano',
  land,
  start: { x: 0, z: 226, yaw: 0 },
  coloring: 2,
  plants: [
    {
      name: 'burnt',
      spacing: 8,
      size: [0.7, 1.3],
      reach: 420,
      chance: (x, z, g, f) =>
        f * 0.8 * smoothstep(4, 8, g.path) * smoothstep(8, 16, lavaDistance(x, z)),
      solid: { r: 0.35, top: 9, spread: 0 },
    },
    {
      name: 'fern',
      spacing: 2.8,
      size: [0.7, 1.3],
      reach: 200,
      steep: 0.8,
      chance: (x, z, g) => {
        const d = fromCone(x, z);
        const slope = smoothstep(60, 90, d) * (1 - smoothstep(170, 230, d));
        return (
          (0.15 + 0.5 * slope) *
          smoothstep(1.6, 3.5, g.path) *
          smoothstep(5, 10, lavaDistance(x, z))
        );
      },
    },
    {
      name: 'ashgrass',
      spacing: 2.2,
      size: [0.7, 1.3],
      reach: 220,
      steep: 0.6,
      chance: (x, z, g) =>
        (0.2 + 0.25 * (1 - g.volcano)) *
        smoothstep(1.4, 3, g.path) *
        smoothstep(4, 8, lavaDistance(x, z)) *
        smoothstep(50, 80, fromCone(x, z)),
    },
  ],
  rexTrail: polyline(
    [
      [-120, 210],
      [-90, 150],
      [-70, 90],
      [-90, 40],
      [-70, -10],
    ],
    2,
  ),
  herdTrail: polyline(
    [
      [110, 210],
      [90, 150],
      [80, 100],
      [100, 50],
      [80, 0],
    ],
    2,
  ),
  views: [
    { name: 'path', x: 0, z: 226, at: [0, -150], aim: 80 },
    { name: 'lava', x: 26, z: 36, at: [0, -60], aim: 14 },
    { name: 'burnt-forest', x: -50, z: 90, at: [-120, 20], aim: 4 },
    { name: 'from-air', x: 140, z: 170, at: [0, -110], up: 70 },
    { name: 'crater', x: -30, z: -100, at: [0, -150], up: 120, aim: 0 },
  ],
  flock: {
    cx: CONE.x,
    cz: CONE.z,
    height: 200,
    colorings: [2, 2, 1, 2],
    seats: [0.9, 1.9, 2.9, 4.2].map(rimSeat),
  },
};
