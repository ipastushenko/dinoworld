import { distanceTo, polyline } from '@/components/jungle/jungleLayout';
import { fbm, smoothstep } from '@/components/jungle/noise';

import { makeLand } from '../landKit';
import type { BiomeWorld } from '../world';

/**
 * The meadow: open rolling land in bright light, seen far; tall grass with waves of wind
 * running over it, poppies in red patches, round bushes here and there. In the middle a broad
 * hill with one old linden on its top, seen from everywhere. A brook winds along the west.
 */
export const LINDEN = { x: 0, z: -30, height: 20, crown: 34, depth: 20 } as const;

const REX_TRAIL = polyline(
  [
    [-150, 170],
    [-100, 120],
    [-70, 60],
    [-80, 0],
    [-120, -60],
    [-150, -130],
  ],
  2,
);
const HERD_TRAIL = polyline(
  [
    [120, 170],
    [80, 120],
    [70, 60],
    [96, 0],
    [130, -60],
    [110, -140],
  ],
  2,
);

const patches = (x: number, z: number) => smoothstep(-0.05, 0.25, fbm(x / 40, z / 40, 3, 63));

export const land = makeLand({
  plot: 260,
  seed: 603,
  base: 2,
  calm: 3,
  rough: 10,
  scale: 140,
  rim: 30,
  mounds: [
    { x: LINDEN.x, z: LINDEN.z, r: 95, h: 22 },
    { x: 170, z: 140, r: 60, h: 8 },
    { x: -170, z: -170, r: 70, h: 10 },
  ],
  glades: [],
  path: [
    [10, 260],
    [0, 200],
    [-14, 140],
    [-6, 80],
    [0, 30],
    [0, -10],
  ],
  streams: [
    {
      points: [
        [-260, -300],
        [-210, -200],
        [-190, -100],
        [-210, 0],
        [-200, 100],
        [-230, 200],
        [-220, 300],
      ],
      half: 2,
      depth: 0.9,
    },
  ],
  ponds: [],
  plants: (x, z) => 0.3 + 0.7 * fbm(x / 120, z / 120, 2, 64) ** 2,
});

const awayFromWays = (x: number, z: number) =>
  smoothstep(5, 10, Math.min(distanceTo(REX_TRAIL, x, z, 20), distanceTo(HERD_TRAIL, x, z, 20)));

export const meadow: BiomeWorld = {
  id: 'meadow',
  land,
  start: { x: 8, z: 232, yaw: 0.05 },
  coloring: 1,
  plants: [
    {
      name: 'grass',
      spacing: 1.5,
      size: [0.8, 1.25],
      reach: 270,
      chance: (_x, _z, g) => 0.85 * smoothstep(1.4, 3, g.path),
    },
    {
      name: 'poppies',
      spacing: 1.7,
      size: [0.8, 1.2],
      reach: 270,
      chance: (x, z, g) => patches(x, z) * 0.75 * smoothstep(1.4, 3, g.path),
    },
    {
      name: 'bush',
      spacing: 22,
      size: [0.7, 1.4],
      reach: 420,
      chance: (x, z, g, f) =>
        f *
        0.55 *
        awayFromWays(x, z) *
        smoothstep(4, 9, g.path) *
        smoothstep(45, 60, Math.hypot(x - LINDEN.x, z - LINDEN.z)),
    },
  ],
  rexTrail: REX_TRAIL,
  herdTrail: HERD_TRAIL,
  views: [
    { name: 'path', x: 8, z: 232, at: [0, 0], aim: 20 },
    { name: 'linden', x: 30, z: 50, at: [LINDEN.x, LINDEN.z], aim: 14 },
    { name: 'from-hill', x: 6, z: -4, at: [-200, 120], aim: -6 },
    { name: 'from-air', x: 120, z: 200, at: [0, 0], up: 50 },
    { name: 'brook', x: -186, z: 40, at: [-210, 0], aim: 0 },
  ],
  shades: [{ x: LINDEN.x, z: LINDEN.z, r: LINDEN.crown / 2, top: LINDEN.height + 4 }],
  flock: {
    cx: LINDEN.x,
    cz: LINDEN.z,
    height: 60,
    colorings: [1, 1, 1, 1],
    seats: [
      { x: LINDEN.x - 3, z: LINDEN.z - 2, y: LINDEN.height + 4, heading: 0.4 },
      { x: LINDEN.x + 4, z: LINDEN.z - 3, y: LINDEN.height + 3.5, heading: 1.6 },
      { x: LINDEN.x + 2, z: LINDEN.z + 4, y: LINDEN.height + 3.6, heading: 2.8 },
      { x: LINDEN.x - 4, z: LINDEN.z + 3, y: LINDEN.height + 3.2, heading: -2.2 },
    ],
  },
};
