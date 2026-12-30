import { distanceTo, polyline } from '@/components/jungle/jungleLayout';
import { fbm, hash2, smoothstep } from '@/components/jungle/noise';

import { makeLand } from '../landKit';
import type { BiomeWorld } from '../world';

/**
 * The swamp: murky yellow-green air, still dark pools everywhere between low hummocky banks,
 * reeds round them and duckweed on them, and crooked dead trees standing grey over it all —
 * a ring of the biggest in the middle, seen through the haze. A dry path of firmer ground winds
 * in from the south. Bubbles rise from the pools by day; fireflies come out at night.
 */
const PATH: [number, number][] = [
  [-6, 240],
  [8, 190],
  [-10, 140],
  [6, 90],
  [-4, 50],
  [10, 20],
];
const pathLine = polyline(PATH, 2);

/** The dead trees: a ring of the big ones round the middle, more scattered further out. */
export const DEAD_TREES = Array.from({ length: 16 }, (_, i) => {
  const big = i < 7;
  const a = (i / (big ? 7 : 9)) * Math.PI * 2 + hash2(i, 1, 21) * 0.6;
  const r = big ? 24 + hash2(i, 2, 21) * 14 : 70 + hash2(i, 3, 21) * 110;
  return {
    x: Math.cos(a) * r,
    z: -20 + Math.sin(a) * r,
    height: big ? 20 + hash2(i, 4, 21) * 8 : 10 + hash2(i, 5, 21) * 8,
    seed: i * 3.1 + 1,
  };
});

const REX_TRAIL = polyline(
  [
    [-150, 150],
    [-110, 100],
    [-90, 40],
    [-100, -30],
    [-130, -90],
  ],
  2,
);
const HERD_TRAIL = polyline(
  [
    [130, 150],
    [100, 100],
    [86, 40],
    [100, -30],
    [120, -100],
  ],
  2,
);

export const land = makeLand({
  plot: 250,
  seed: 704,
  base: 0.9,
  calm: 1.1,
  rough: 6,
  scale: 90,
  rim: 26,
  mounds: [],
  glades: [],
  path: PATH,
  pathHalf: 1.6,
  streams: [],
  ponds: [{ x: 0, z: -20, r: 14, depth: 1.6 }],
  // Pools sunk under the water all over; the path and the dinosaurs' ways stay firmer.
  shape: (x, z, h) => {
    const pools = smoothstep(-0.22, 0.08, fbm(x / 42, z / 42, 3, 71));
    const firm = Math.max(
      1 - smoothstep(2.5, 6, distanceTo(pathLine, x, z, 10)),
      1 -
        smoothstep(
          4,
          9,
          Math.min(distanceTo(REX_TRAIL, x, z, 12), distanceTo(HERD_TRAIL, x, z, 12)),
        ) *
          0.7,
    );
    return h - 3.6 * pools * (1 - firm) + 0.25 * firm;
  },
  plants: () => 0.6,
});

export const swamp: BiomeWorld = {
  id: 'swamp',
  land,
  start: { x: -6, z: 226, yaw: 0 },
  coloring: 0,
  plants: [
    {
      name: 'reeds',
      spacing: 2.3,
      size: [0.7, 1.25],
      reach: 300,
      above: -0.7,
      chance: (_x, _z, g) => (g.h < 0.55 ? 0.75 : 0.04) * smoothstep(2, 4, g.path),
    },
    {
      name: 'duckweed',
      spacing: 2.6,
      size: [0.7, 1.4],
      reach: 260,
      above: -4,
      float: true,
      chance: (x, z, g) =>
        g.h < -0.2 ? 0.5 * smoothstep(-0.2, 0.2, fbm(x / 20, z / 20, 2, 72)) : 0,
    },
    {
      name: 'hummock',
      spacing: 3.2,
      size: [0.7, 1.4],
      reach: 260,
      above: 0.05,
      chance: (_x, _z, g) => (g.h < 0.9 ? 0.3 : 0.06) * smoothstep(2, 4, g.path),
    },
  ],
  rexTrail: REX_TRAIL,
  herdTrail: HERD_TRAIL,
  views: [
    { name: 'path', x: -6, z: 226, at: [0, 120] },
    { name: 'dead-trees', x: 14, z: 46, at: [0, -20], aim: 12 },
    { name: 'pool', x: 40, z: 120, at: [60, 70], aim: 0 },
    { name: 'from-air', x: 80, z: 180, at: [0, -20], up: 45 },
    { name: 'reeds', x: -30, z: 150, at: [-60, 110], aim: 1 },
  ],
  shades: [],
  flock: {
    cx: 0,
    cz: -20,
    height: 44,
    colorings: [0, 0, 0, 0],
    seats: DEAD_TREES.slice(0, 4).map((t, i) => {
      const lean = hash2(t.seed, 1) * Math.PI * 2;
      const x = t.x + Math.cos(lean) * (t.height * 0.18 + Math.sin(5 + t.seed) * 0.6);
      const z = t.z + Math.sin(lean) * t.height * 0.18 + Math.cos(4 + t.seed) * 0.5;
      return {
        x,
        z,
        y: land.heightAt(t.x, t.z) - 0.5 + t.height + 0.1,
        abs: true,
        heading: i * 1.4,
      };
    }),
  },
};
