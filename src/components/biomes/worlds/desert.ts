import { polyline } from '@/components/jungle/jungleLayout';
import { fbm, smoothstep } from '@/components/jungle/noise';

import { makeLand } from '../landKit';
import type { BiomeWorld } from '../world';

/**
 * The desert: white sun and shimmering air over dunes of orange sand, the great sandstone arch
 * at the end of a path, a smaller arch to the west, and tall flat-topped buttes of banded rock
 * round about; column cacti and dry bushes few and far between; sand blowing in the wind.
 */
export const ARCHES = [
  { x: 0, z: -30, span: 50, height: 32, yaw: 0.2, seed: 1 },
  { x: -140, z: 70, span: 28, height: 18, yaw: 1.2, seed: 2 },
] as const;
export const BUTTES = [
  { x: 120, z: -110, r: 14, height: 62, seed: 3 },
  { x: -110, z: -150, r: 12, height: 48, seed: 4 },
  { x: 170, z: 60, r: 10, height: 40, seed: 5 },
  { x: -200, z: -40, r: 13, height: 56, seed: 6 },
  { x: 60, z: 150, r: 8, height: 30, seed: 7 },
] as const;

const near = (x: number, z: number) => {
  let d = 1e9;
  for (const b of BUTTES) d = Math.min(d, Math.hypot(x - b.x, z - b.z) - b.r);
  for (const a of ARCHES) d = Math.min(d, Math.hypot(x - a.x, z - a.z) - a.span * 0.6);
  return d;
};

export const land = makeLand({
  plot: 260,
  seed: 906,
  base: 3,
  calm: 2.5,
  rough: 10,
  scale: 130,
  rim: 34,
  mounds: [],
  glades: [],
  path: [
    [10, 260],
    [0, 200],
    [12, 140],
    [-4, 80],
    [4, 20],
  ],
  pathHalf: 1.6,
  streams: [],
  ponds: [],
  // Dunes: long ridges across the wind, gentle on one side and steep on the other; flat round
  // the rocks and along the path.
  shape: (x, z, h) => {
    const w = (x * 0.8 + z * 0.6) / 22 + fbm(x / 80, z / 80, 2, 91) * 3;
    const ridge = Math.pow(0.5 + 0.5 * Math.sin(w), 3);
    const flat = smoothstep(4, 30, near(x, z));
    return h + 5.5 * ridge * flat;
  },
  rock: (x, z) => 1 - smoothstep(-2, 10, near(x, z)),
  plants: () => 0.5,
});

export const desert: BiomeWorld = {
  id: 'desert',
  land,
  start: { x: 8, z: 226, yaw: 0 },
  coloring: 1,
  plants: [
    {
      name: 'cactus',
      spacing: 22,
      size: [0.6, 1.3],
      reach: 420,
      steep: 0.5,
      chance: (_x, _z, g) => 0.4 * smoothstep(5, 10, g.path) * (1 - g.volcano),
      solid: { r: 0.6, top: 7, spread: 1 },
    },
    {
      name: 'drybush',
      spacing: 6,
      size: [0.6, 1.4],
      reach: 260,
      steep: 0.5,
      chance: (_x, _z, g) => 0.28 * smoothstep(2.5, 4, g.path) * (1 - g.volcano * 0.6),
    },
  ],
  rexTrail: polyline(
    [
      [-60, 200],
      [-80, 130],
      [-60, 40],
      [-50, -40],
      [-40, -120],
    ],
    2,
  ),
  herdTrail: polyline(
    [
      [90, 200],
      [70, 120],
      [90, 40],
      [70, -30],
      [40, -100],
    ],
    2,
  ),
  views: [
    { name: 'path', x: 8, z: 226, at: [0, -30], aim: 16 },
    { name: 'great-arch', x: 30, z: 50, at: [0, -30], aim: 18 },
    { name: 'buttes', x: 40, z: -10, at: [120, -110], aim: 20 },
    { name: 'from-air', x: 80, z: 200, at: [0, -30], up: 50 },
    { name: 'dunes', x: -90, z: 150, at: [-200, 120], aim: 0 },
  ],
  flock: {
    cx: 0,
    cz: -30,
    height: 60,
    colorings: [1, 1, 1, 1],
    // On the great arch's top (its shape worked out as archRock builds it).
    seats: [-6, -2, 2, 6].map((d, i) => {
      const a = ARCHES[0];
      const ang = Math.acos(Math.max(-1, Math.min(1, (-2 * d) / a.span)));
      const t = ang / Math.PI;
      const r = a.height * (0.16 + 0.22 * Math.cos(Math.PI * t) ** 2);
      const ground = land.heightAt(a.x, a.z);
      return {
        x: a.x + Math.cos(a.yaw) * d + Math.sin(a.yaw) * (i % 2 ? 1 : -1),
        z: a.z - Math.sin(a.yaw) * d + Math.cos(a.yaw) * (i % 2 ? 1 : -1),
        y: ground + Math.sin(ang) * a.height - 2 + r * 0.88,
        abs: true,
        heading: a.yaw + Math.PI / 2,
      };
    }),
  },
};
