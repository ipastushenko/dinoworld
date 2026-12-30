import { polyline } from '@/components/jungle/jungleLayout';
import { fbm, smoothstep } from '@/components/jungle/noise';

import { makeLand } from '../landKit';
import type { BiomeWorld } from '../world';

/**
 * The broad-leaved forest: warm light in spots under spreading oaks, a path from the south to
 * a big glade where the greatest oak stands (seen from far over the others), a brook from the
 * north-west into a pond, a hill to the north-east. Plants: oaks, ferns under them, grass with
 * flowers in the open.
 */
export const GREAT_OAK = { x: 4, z: -6, height: 12, crown: 26, top: 31 } as const;

const thick = (x: number, z: number) =>
  0.25 + 0.75 * smoothstep(-0.25, 0.35, fbm(x / 90, z / 90, 3, 41));

export const land = makeLand({
  plot: 260,
  seed: 401,
  base: 1.8,
  calm: 2.5,
  rough: 14,
  scale: 120,
  rim: 40,
  mounds: [
    { x: 130, z: -130, r: 60, h: 16 },
    { x: -150, z: 140, r: 50, h: 9 },
    { x: 170, z: 90, r: 35, h: 7 },
  ],
  glades: [{ x: 0, z: 0, r: 28, h: 2.4 }],
  path: [
    [8, 260],
    [4, 215],
    [-6, 172],
    [2, 124],
    [-8, 82],
    [0, 46],
    [4, 24],
  ],
  streams: [
    {
      points: [
        [-330, -150],
        [-240, -100],
        [-160, -62],
        [-104, -24],
        [-74, 18],
        [-60, 58],
      ],
      half: 2.4,
      depth: 0.8,
    },
  ],
  ponds: [{ x: -54, z: 80, r: 16, depth: 2.2 }],
  plants: (x, z) => thick(x, z),
});

export const forest: BiomeWorld = {
  id: 'forest',
  land,
  start: { x: 6, z: 222, yaw: 0.05 },
  coloring: 0,
  plants: [
    {
      name: 'oak',
      spacing: 14,
      size: [0.7, 1.15],
      reach: 420,
      chance: (_x, _z, g, f) => f * 0.62 * (1 - g.clearing),
      solid: { r: 0.8, top: 15, spread: 7 },
    },
    {
      name: 'oak-gold',
      spacing: 19,
      size: [0.7, 1.1],
      reach: 420,
      chance: (_x, _z, g, f) => f * 0.5 * (1 - g.clearing),
      solid: { r: 0.8, top: 15, spread: 7 },
    },
    {
      name: 'fern',
      spacing: 3.2,
      size: [0.7, 1.3],
      reach: 200,
      chance: (_x, _z, _g, f) => f * 0.45,
    },
    {
      name: 'flowers',
      spacing: 1.7,
      size: [0.8, 1.3],
      reach: 170,
      chance: (_x, _z, g, f) => (0.5 - f * 0.4) * (1 - g.clearing * 0.4),
    },
  ],
  rexTrail: polyline(
    [
      [-200, -66],
      [-140, -40],
      [-92, -6],
      [-66, 30],
      [-40, 64],
      [-30, 104],
    ],
    2,
  ),
  herdTrail: polyline(
    [
      [-24, 118],
      [18, 98],
      [56, 66],
      [80, 18],
      [86, -40],
      [60, -92],
    ],
    2,
  ),
  views: [
    { name: 'path', x: 6, z: 222, at: [0, 120] },
    { name: 'great-oak', x: 14, z: 34, at: [GREAT_OAK.x, GREAT_OAK.z], aim: 16 },
    { name: 'pond', x: -24, z: 108, at: [-54, 80], aim: 1 },
    { name: 'from-air', x: 40, z: 190, at: [0, 0], up: 45 },
    { name: 'under-oaks', x: 60, z: 150, at: [90, 110], aim: 3 },
  ],
  shades: [{ x: GREAT_OAK.x, z: GREAT_OAK.z, r: GREAT_OAK.crown, top: GREAT_OAK.top - 4 }],
  flock: {
    cx: 0,
    cz: 0,
    height: 34,
    colorings: [0, 0, 2, 0],
    seats: [
      { x: GREAT_OAK.x - 4, z: GREAT_OAK.z - 2, y: GREAT_OAK.top - 0.6, heading: 0.4 },
      { x: GREAT_OAK.x + 3, z: GREAT_OAK.z - 4, y: GREAT_OAK.top - 0.9, heading: 1.6 },
      { x: GREAT_OAK.x + 5, z: GREAT_OAK.z + 3, y: GREAT_OAK.top - 1.6, heading: 2.8 },
      { x: GREAT_OAK.x - 2, z: GREAT_OAK.z + 5, y: GREAT_OAK.top - 1.2, heading: -2.2 },
    ],
  },
};
