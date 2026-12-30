import { polyline } from '@/components/jungle/jungleLayout';
import { fbm, hash2, smoothstep } from '@/components/jungle/noise';

import { makeLand } from '../landKit';
import type { BiomeWorld } from '../world';

/**
 * The snow: white rolling land under a pale sky with blue shadows, a great snowy mountain to
 * the north filling the view, snowy crags round a frozen lake, groves of spruces under snow, dry
 * grass poking through; snowflakes drifting down; the wind blowing and wolves at night.
 */
export const PEAK = { x: 30, z: -520, r: 230, h: 280 } as const;
export const CRAGS = Array.from({ length: 9 }, (_, i) => {
  const a = (i / 9) * Math.PI * 2 + hash2(i, 1, 71) * 0.6;
  const d = 95 + hash2(i, 2, 71) * 95;
  return {
    x: Math.cos(a) * d,
    z: -40 + Math.sin(a) * d,
    r: 10 + hash2(i, 3, 71) * 14,
    h: 12 + hash2(i, 4, 71) * 22,
    seed: i * 2.3 + 0.7,
  };
});

export const land = makeLand({
  plot: 260,
  seed: 1108,
  base: 3,
  calm: 4,
  rough: 20,
  scale: 110,
  rim: 40,
  mounds: [
    { x: 160, z: 120, r: 60, h: 14 },
    { x: -170, z: 60, r: 70, h: 16 },
  ],
  glades: [],
  path: [
    [-6, 260],
    [6, 200],
    [-6, 140],
    [4, 90],
    [0, 40],
  ],
  streams: [],
  ponds: [{ x: 10, z: -20, r: 34, depth: 1.5 }],
  plants: (x, z) => smoothstep(-0.1, 0.25, fbm(x / 70, z / 70, 3, 1109)),
});

export const snow: BiomeWorld = {
  id: 'snow',
  land,
  start: { x: -6, z: 226, yaw: 0 },
  coloring: 4,
  plants: [
    {
      name: 'spruce',
      spacing: 11,
      size: [0.6, 1.25],
      reach: 420,
      chance: (_x, _z, g, f) => f * 0.75 * smoothstep(5, 10, g.path),
      solid: { r: 0.4, top: 16, spread: 4 },
    },
    {
      name: 'drygrass',
      spacing: 2.4,
      size: [0.7, 1.4],
      reach: 260,
      chance: (_x, _z, g, f) => (0.35 + (1 - f) * 0.25) * smoothstep(1.4, 3, g.path),
    },
  ],
  rexTrail: polyline(
    [
      [-120, 200],
      [-100, 130],
      [-90, 60],
      [-110, -10],
      [-90, -90],
    ],
    2,
  ),
  herdTrail: polyline(
    [
      [110, 200],
      [90, 130],
      [100, 60],
      [80, 0],
      [100, -80],
    ],
    2,
  ),
  views: [
    { name: 'path', x: -6, z: 226, at: [30, -520], aim: 120 },
    { name: 'frozen-lake', x: 20, z: 40, at: [10, -20], aim: 0 },
    { name: 'crags', x: 30, z: -30, at: [-110, -40], aim: 14 },
    { name: 'from-air', x: 80, z: 200, at: [0, -120], up: 55 },
    { name: 'spruces', x: 60, z: 160, at: [120, 120], aim: 6 },
  ],
  flock: {
    cx: 0,
    cz: -40,
    height: 50,
    colorings: [4, 4, 4, 4],
    seats: CRAGS.slice(0, 4).map((c, i) => ({
      x: c.x,
      z: c.z,
      y: c.h * 0.92,
      heading: i * 1.5,
    })),
  },
};
