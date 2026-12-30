import { distanceTo, polyline } from '@/components/jungle/jungleLayout';
import { fbm, hash2, smoothstep } from '@/components/jungle/noise';

import { makeLand } from '../landKit';
import type { BiomeWorld } from '../world';

/**
 * The pine forest: dense dark spruces in a cool blue haze, mist between the trunks, a path up
 * from the south to a hill where the old pines stand — bare reddish trunks over 40 m tall with
 * small crowns at the top, seen over the spruces from everywhere. A cold brook in a ravine to the
 * east, a small dark lake to the west. Bilberries under the spruces, moss in the glades.
 */
export const GROVE = { x: -10, z: -30, r: 16 } as const;

/** The old pines: around the hilltop, a little apart. */
export const OLD_PINES = Array.from({ length: 7 }, (_, i) => {
  const a = (i / 7) * Math.PI * 2 + hash2(i, 1, 9) * 0.5;
  const r = i === 0 ? 0 : GROVE.r * (0.7 + hash2(i, 2, 9) * 0.5);
  return {
    x: GROVE.x + Math.cos(a) * r,
    z: GROVE.z + Math.sin(a) * r,
    height: 54 + hash2(i, 3, 9) * 10,
  };
});

const REX_TRAIL = polyline(
  [
    [70, 200],
    [84, 140],
    [80, 80],
    [70, 20],
    [76, -40],
    [70, -110],
  ],
  2,
);
const HERD_TRAIL = polyline(
  [
    [-60, 150],
    [-80, 100],
    [-76, 40],
    [-54, -10],
    [-60, -70],
    [-90, -120],
  ],
  2,
);
/** Spruces keep off the animals' ways and the path (open strips: one sees the dinosaurs). */
const open = (x: number, z: number, path: number) =>
  smoothstep(6, 12, Math.min(distanceTo(REX_TRAIL, x, z, 20), distanceTo(HERD_TRAIL, x, z, 20))) *
  smoothstep(6, 12, path);

const thick = (x: number, z: number) =>
  0.45 + 0.55 * smoothstep(-0.3, 0.3, fbm(x / 70, z / 70, 3, 52));

export const land = makeLand({
  plot: 260,
  seed: 502,
  base: 2.2,
  calm: 3,
  rough: 18,
  scale: 100,
  rim: 50,
  mounds: [
    { x: GROVE.x, z: GROVE.z, r: 60, h: 15 },
    { x: 150, z: -120, r: 55, h: 20 },
    { x: -160, z: -150, r: 60, h: 16 },
  ],
  glades: [
    { x: GROVE.x, z: GROVE.z, r: 22, h: 0 },
    { x: 20, z: 120, r: 16, h: 0 },
  ],
  path: [
    [-4, 260],
    [10, 210],
    [22, 160],
    [20, 120],
    [6, 70],
    [-8, 20],
    [-10, -10],
  ],
  streams: [
    {
      points: [
        [140, -300],
        [110, -200],
        [96, -110],
        [100, -20],
        [118, 60],
        [130, 140],
        [120, 300],
      ],
      half: 2.2,
      depth: 1.2,
    },
  ],
  ponds: [{ x: -120, z: 60, r: 26, depth: 2.6 }],
  plants: (x, z) => thick(x, z),
});

export const taiga: BiomeWorld = {
  id: 'taiga',
  land,
  start: { x: -4, z: 232, yaw: -0.1 },
  coloring: 3,
  plants: [
    {
      name: 'spruce',
      spacing: 8,
      size: [0.65, 1.25],
      reach: 420,
      chance: (x, z, g, f) => f * 0.72 * (1 - g.clearing) * open(x, z, g.path),
      solid: { r: 0.45, top: 20, spread: 4.5 },
    },
    {
      name: 'bilberry',
      spacing: 2.4,
      size: [0.7, 1.3],
      reach: 200,
      chance: (_x, _z, g, f) => f * 0.5 * (1 - g.clearing * 0.6),
    },
    {
      name: 'moss',
      spacing: 2.6,
      size: [0.6, 1.4],
      reach: 200,
      chance: (_x, _z, g, f) => 0.25 + (1 - f) * 0.3 + g.clearing * 0.3,
    },
  ],
  rexTrail: REX_TRAIL,
  herdTrail: HERD_TRAIL,
  views: [
    { name: 'path', x: -4, z: 232, at: [16, 150] },
    { name: 'old-pines', x: 18, z: 60, at: [GROVE.x, GROVE.z], aim: 30 },
    { name: 'lake', x: -84, z: 86, at: [-130, 50], aim: 1 },
    { name: 'from-air', x: 60, z: 200, at: [GROVE.x, GROVE.z], up: 50 },
    { name: 'in-the-grove', x: GROVE.x + 22, z: GROVE.z + 10, at: [GROVE.x, GROVE.z], aim: 24 },
  ],
  shades: OLD_PINES.map((p) => ({ x: p.x, z: p.z, r: 10, top: p.height + 2 })),
  flock: {
    cx: GROVE.x,
    cz: GROVE.z,
    height: 74,
    colorings: [3, 3, 3, 3],
    seats: OLD_PINES.slice(1, 5).map((p, i) => ({
      x: p.x,
      z: p.z,
      y: p.height + 5.2,
      heading: i * 1.5,
    })),
  },
};
