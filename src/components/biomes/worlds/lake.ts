import { polyline } from '@/components/jungle/jungleLayout';
import { fbm, smoothstep } from '@/components/jungle/noise';

import { makeLand, pondRadius } from '../landKit';
import type { BiomeWorld } from '../world';

/**
 * The lake: soft light, a wide calm water in the middle with glints of the sun, the far shore
 * under low wooded hills; reeds in the shallows, water lilies on the water, weeping willows
 * hanging over the banks; dragonflies darting low; the water lapping and ducks calling.
 */
export const LAKE = { x: 0, z: -40, r: 128, depth: 6 } as const;

const REX_TRAIL = polyline(
  [
    [175, 150],
    [168, 80],
    [178, 10],
    [170, -60],
    [150, -170],
  ],
  2,
);
const HERD_TRAIL = polyline(
  [
    [-165, 140],
    [-158, 70],
    [-170, 0],
    [-160, -70],
    [-130, -180],
  ],
  2,
);

export const land = makeLand({
  plot: 260,
  seed: 805,
  base: 1.4,
  calm: 2.2,
  rough: 14,
  scale: 110,
  rim: 40,
  mounds: [
    { x: 0, z: -200, r: 80, h: 18 },
    { x: -190, z: -90, r: 60, h: 12 },
    { x: 190, z: -100, r: 60, h: 14 },
  ],
  glades: [],
  path: [
    [-10, 260],
    [0, 200],
    [-6, 150],
    [0, 100],
  ],
  streams: [
    {
      points: [
        [60, 300],
        [50, 220],
        [30, 150],
        [20, 100],
        [12, 64],
      ],
      half: 2,
      depth: 0.9,
    },
  ],
  ponds: [LAKE],
  plants: (x, z) => 0.4 + 0.6 * smoothstep(-0.2, 0.3, fbm(x / 60, z / 60, 2, 81)),
});

export const lake: BiomeWorld = {
  id: 'lake',
  land,
  start: { x: -4, z: 190, yaw: 0 },
  coloring: 0,
  plants: [
    {
      name: 'reeds',
      spacing: 2.2,
      size: [0.7, 1.2],
      reach: 300,
      above: -0.9,
      chance: (x, z, g) =>
        g.h < 0.6 && g.h > -0.9 ? 0.75 * smoothstep(-0.3, 0.1, fbm(x / 25, z / 25, 2, 82)) : 0,
    },
    {
      name: 'lilies',
      spacing: 3.2,
      size: [0.8, 1.3],
      reach: 300,
      above: -8,
      float: true,
      chance: (x, z, g) =>
        g.h < -0.6 && g.h > -3.5 ? 0.6 * smoothstep(-0.15, 0.15, fbm(x / 30, z / 30, 2, 83)) : 0,
    },
    {
      name: 'willow',
      spacing: 17,
      size: [0.75, 1.15],
      reach: 420,
      chance: (x, z, g, f) => {
        // Round the lake's bank (not along the brook): a ring a little back from the water.
        const bank = Math.hypot(x - LAKE.x, z - LAKE.z) - pondRadius(LAKE, x, z);
        const ring = smoothstep(3, 7, bank) * (1 - smoothstep(26, 40, bank));
        return f * (0.04 + 0.7 * ring) * smoothstep(6, 12, g.path) * smoothstep(3, 6, g.water);
      },
      solid: { r: 0.6, top: 13, spread: 6 },
    },
  ],
  rexTrail: REX_TRAIL,
  herdTrail: HERD_TRAIL,
  views: [
    { name: 'shore', x: -4, z: 190, at: [0, -40], aim: 0 },
    { name: 'willows', x: -70, z: 100, at: [-100, 60], aim: 5 },
    { name: 'lilies', x: 60, z: 70, at: [40, 20], aim: -2 },
    { name: 'from-air', x: 60, z: 220, at: [0, -40], up: 50 },
    { name: 'far-shore', x: 20, z: -186, at: [0, 60], aim: 0 },
  ],
  flock: {
    cx: LAKE.x,
    cz: LAKE.z,
    height: 30,
    colorings: [0, 0, 2, 0],
    seats: [
      { x: -134, z: -20, y: 0.2, heading: 1.6 },
      { x: -136, z: -26, y: 0.2, heading: 1.4 },
      { x: -132, z: -33, y: 0.2, heading: 1.8 },
      { x: -138, z: -12, y: 0.2, heading: 1.2 },
    ],
  },
};
