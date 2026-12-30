import { polyline } from '@/components/jungle/jungleLayout';
import { fbm, hash2, smoothstep } from '@/components/jungle/noise';

import { makeLand } from '../landKit';
import type { BiomeWorld, FlockPlan } from '../world';

/**
 * The rocks: clean sharp light in clear air, rugged stony uplands with grey crags, and a forest
 * of tall stone pillars standing in a wide hollow, green on their tops; pterosaurs soar round
 * them and sit on the tops. Mountain grass in the hollows, lichen on the stones; a clear brook.
 */
export const PILLARS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2 + hash2(i, 1, 61) * 0.5;
  const r = 30 + hash2(i, 2, 61) * 70;
  return {
    x: Math.cos(a) * r,
    z: -40 + Math.sin(a) * r,
    r: 6 + hash2(i, 3, 61) * 6,
    height: 40 + hash2(i, 4, 61) * 45,
    seed: i * 1.7 + 0.3,
  };
});

const near = (x: number, z: number) => {
  let d = 1e9;
  for (const p of PILLARS) d = Math.min(d, Math.hypot(x - p.x, z - p.z) - p.r);
  return d;
};

export const land = makeLand({
  plot: 260,
  seed: 1007,
  base: 3,
  calm: 5,
  rough: 34,
  scale: 85,
  rim: 60,
  mounds: [
    { x: 0, z: -40, r: 120, h: -3 },
    { x: -180, z: 120, r: 70, h: 18 },
    { x: 170, z: 140, r: 60, h: 14 },
  ],
  glades: [],
  path: [
    [6, 260],
    [-8, 200],
    [6, 140],
    [-4, 90],
    [2, 50],
  ],
  pathHalf: 1.4,
  streams: [
    {
      points: [
        [-320, 20],
        [-220, 10],
        [-140, 30],
        [-60, 60],
        [20, 90],
        [100, 70],
        [200, 90],
        [320, 70],
      ],
      half: 2.4,
      depth: 1,
    },
  ],
  ponds: [],
  // Crags: sharp ridged bumps on the high ground, more the farther out.
  shape: (x, z, h) => {
    const ridged = 1 - Math.abs(fbm(x / 40, z / 40, 3, 1011));
    const out = smoothstep(80, 220, Math.hypot(x, z + 40));
    return h + ridged ** 4 * 22 * out;
  },
  rock: (x, z, h) =>
    Math.min(
      1,
      smoothstep(0.05, 0.3, fbm(x / 26, z / 26, 3, 1012)) +
        smoothstep(14, 30, h) +
        (1 - smoothstep(0, 8, near(x, z))),
    ),
  plants: () => 0.5,
});

/** A flock's seats on four pillars' tops. */
const onTops = (ids: readonly number[]): FlockPlan['seats'] =>
  ids.map((id, k) => {
    const p = PILLARS[id] ?? { x: 0, z: 0, r: 6, height: 40, seed: 0 };
    const ground = land.heightAt(p.x, p.z);
    return {
      x: p.x + p.r * 0.25 * (k % 2 ? 1 : -1),
      z: p.z,
      y: ground + p.height + p.r * 0.18,
      abs: true,
      heading: k * 1.6,
    };
  });

export const rocks: BiomeWorld = {
  id: 'rocks',
  land,
  start: { x: 6, z: 226, yaw: 0 },
  coloring: 2,
  plants: [
    {
      name: 'grass',
      spacing: 1.6,
      size: [0.8, 1.4],
      reach: 270,
      steep: 0.45,
      chance: (_x, _z, g) => (1 - g.volcano) * 0.75 * smoothstep(1.4, 3, g.path),
    },
    {
      name: 'lichen',
      spacing: 3,
      size: [0.7, 1.4],
      reach: 270,
      steep: 0.7,
      chance: (_x, _z, g) => 0.15 + g.volcano * 0.55,
    },
  ],
  rexTrail: polyline(
    [
      [-120, 200],
      [-100, 140],
      [-70, 90],
      [-90, 20],
      [-60, -40],
    ],
    2,
  ),
  herdTrail: polyline(
    [
      [120, 200],
      [100, 130],
      [70, 100],
      [60, 40],
      [80, -20],
    ],
    2,
  ),
  views: [
    { name: 'path', x: 6, z: 226, at: [0, -40], aim: 30 },
    { name: 'pillars', x: 10, z: 70, at: [0, -40], aim: 40 },
    { name: 'among-pillars', x: 20, z: -30, at: [-40, -80], aim: 30 },
    { name: 'from-air', x: 120, z: 160, at: [0, -40], up: 70 },
    { name: 'brook', x: -40, z: 100, at: [-120, 40], aim: 0 },
  ],
  flock: { cx: 0, cz: -40, height: 70, colorings: [2, 2, 2, 2], seats: onTops([0, 3, 6, 9]) },
  flocks: [{ cx: 40, cz: -20, height: 95, colorings: [2, 1, 2, 2], seats: onTops([1, 4, 7, 10]) }],
};
