import type { Vector3, BufferGeometry } from 'three';

import { hash2 } from '@/components/jungle/noise';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { ball, beam, block, faceted, IRON, lathe, mix, V } from '@/components/worldLook/build';
import { ITEM, type FarmKind } from '@/game/farm/catalog';
import { GARDEN_MAX, GARDEN_SECONDS } from '@/game/farm/farm';
import { CELL, GATE_WIDTH } from '@/game/farm/layout';

/**
 * The farm's buildings in the farm showcase's look (round posts and rails, pointed logs, straw,
 * stone, painted wood), each drawn round its middle with a pen's gate to +z. A shape is made
 * once for each kind and state (how full a feeder is, how far a garden has grown).
 */

const WOOD: RGB = [0.62, 0.44, 0.27];
const WOOD_DARK: RGB = [0.38, 0.26, 0.16];
const PALE: RGB = [0.9, 0.84, 0.7];
const SOIL: RGB = [0.36, 0.25, 0.16];
const DIRT: RGB = [0.5, 0.4, 0.27];
const LEAF: RGB = [0.3, 0.56, 0.22];
const STONE: RGB = [0.6, 0.58, 0.54];
const WATER: RGB = [0.26, 0.55, 0.62];
const HAY: RGB = [0.86, 0.72, 0.38];
const EGG: RGB = [0.94, 0.88, 0.74];
const CARROT: RGB = [0.95, 0.5, 0.15];
const MEAT: RGB = [0.7, 0.28, 0.2];
const RED: RGB = [0.72, 0.2, 0.16];
const WHITE: RGB = [0.94, 0.93, 0.9];
const GREEN: RGB = [0.24, 0.6, 0.42];
const GLOW: RGB = [1, 0.86, 0.5];
const DINO: RGB = [0.5, 0.74, 0.4];
const BLOOMS: RGB[] = [
  [0.95, 0.3, 0.45],
  [1, 0.75, 0.2],
  [0.7, 0.4, 0.95],
  [1, 1, 1],
  [0.4, 0.6, 1],
];

/** A flat quad on the ground (floors, water): corners x0..x1, z0..z1 at height y. */
function floor(b: Builder, x0: number, x1: number, z0: number, z1: number, y: number, c: RGB) {
  const v = [
    b.vertex(x0, y, z0, c, 1),
    b.vertex(x1, y, z0, c, 1),
    b.vertex(x1, y, z1, c, 1),
    b.vertex(x0, y, z1, c, 1),
  ];
  b.quad(v[0] ?? 0, v[3] ?? 0, v[1] ?? 0, v[2] ?? 0);
}

/** Round posts and rails round a W×D rectangle, with the gate gap in the +z side. */
function railFence(b: Builder, W: number, D: number, height: number, rails: number, color: RGB) {
  const gap = GATE_WIDTH / 2;
  const sides: [number, number, number, number, boolean][] = [
    [-W / 2, -D / 2, W / 2, -D / 2, false],
    [W / 2, -D / 2, W / 2, D / 2, false],
    [W / 2, D / 2, -W / 2, D / 2, true],
    [-W / 2, D / 2, -W / 2, -D / 2, false],
  ];
  for (const [ax, az, ex, ez, gate] of sides) {
    const len = Math.hypot(ex - ax, ez - az);
    const dx = (ex - ax) / len;
    const dz = (ez - az) / len;
    const pieces: [number, number][] = gate
      ? [
          [0, len / 2 - gap],
          [len / 2 + gap, len],
        ]
      : [[0, len]];
    for (const [s0, s1] of pieces) {
      const n = Math.max(1, Math.round((s1 - s0) / 2.2));
      for (let k = 0; k <= n; k++) {
        const s = s0 + ((s1 - s0) * k) / n;
        const x = ax + dx * s;
        const z = az + dz * s;
        b.tube(
          [V(x, -0.1, z), V(x, height + 0.12, z)],
          0.09,
          0.08,
          6,
          mix(color, WOOD_DARK, hash2(x, z, 1) * 0.35),
          0.8,
        );
      }
      for (let k = 1; k <= rails; k++) {
        const y = (height * k) / (rails + 0.4);
        beam(b, V(ax + dx * s0, y, az + dz * s0), V(ax + dx * s1, y, az + dz * s1), 0.05, color);
      }
    }
  }
}

/** Pointed logs with iron bands round the rectangle (the meat-eaters' pen), gate to +z. */
function palisade(b: Builder, W: number, D: number) {
  const gap = GATE_WIDTH / 2;
  const sides: [number, number, number, number, boolean][] = [
    [-W / 2, -D / 2, W / 2, -D / 2, false],
    [W / 2, -D / 2, W / 2, D / 2, false],
    [W / 2, D / 2, -W / 2, D / 2, true],
    [-W / 2, D / 2, -W / 2, -D / 2, false],
  ];
  for (const [ax, az, ex, ez, gate] of sides) {
    const len = Math.hypot(ex - ax, ez - az);
    const dx = (ex - ax) / len;
    const dz = (ez - az) / len;
    for (let s = 0.2; s < len; s += 0.42) {
      const x = ax + dx * s;
      const z = az + dz * s;
      if (gate && Math.abs(x) < gap) continue;
      const h = 1.9 + hash2(x * 2, z * 2, 3) * 0.35;
      const c = mix(WOOD_DARK, WOOD, hash2(x, z, 4) * 0.5);
      b.tube([V(x, -0.1, z), V(x, h, z)], 0.19, 0.17, 6, c, 0.75);
      b.tube([V(x, h, z), V(x, h + 0.35, z)], 0.17, 0.01, 6, mix(c, PALE, 0.3), 1);
    }
    const out = Math.abs(dx) > 0.5 ? V(0, 0, az < 0 ? -0.2 : 0.2) : V(ax > 0 ? 0.2 : -0.2, 0, 0);
    for (const y of [0.6, 1.6]) {
      if (gate) {
        beam(b, V(ax, y, az).add(out), V(gap, y, az).add(out), 0.045, IRON);
        beam(b, V(-gap, y, az).add(out), V(ex, y, ez).add(out), 0.045, IRON);
      } else beam(b, V(ax, y, az).add(out), V(ex, y, ez).add(out), 0.045, IRON);
    }
  }
}

/** Two tall gate posts with a board across (the sign hangs over it). */
function gatePosts(b: Builder, D: number, height: number, color: RGB) {
  const gap = GATE_WIDTH / 2;
  for (const x of [-gap, gap])
    b.tube([V(x, -0.1, D / 2), V(x, height + 0.9, D / 2)], 0.16, 0.14, 7, color, 0.8);
  block(b, 0, height + 0.8, D / 2, GATE_WIDTH + 0.5, 0.3, 0.2, color);
}

/** A feeder trough with food on it: carrots, fish or meat. */
function feeder(b: Builder, at: Vector3, food: number, meat: boolean) {
  block(b, at.x, 0.3, at.z, 1.5, 0.45, 0.8, WOOD_DARK);
  block(b, at.x, 0.53, at.z, 1.3, 0.02, 0.6, mix(WOOD_DARK, [0, 0, 0], 0.3));
  for (let k = 0; k < food; k++) {
    const p = at.clone().add(V(-0.5 + (k % 4) * 0.33, 0.62, k < 4 ? -0.15 : 0.15));
    if (meat) ball(b, p, 0.15, 0.12, 0.18, MEAT, 7);
    else {
      b.tube(
        [p.clone().add(V(-0.2, 0, 0)), p.clone().add(V(0.2, 0, 0))],
        0.08,
        0.02,
        6,
        CARROT,
        0.9,
      );
      beam(b, p.clone().add(V(0.2, 0, 0)), p.clone().add(V(0.32, 0.08, 0)), 0.03, LEAF);
    }
  }
}

function pen(b: Builder, kind: FarmKind, stock: number) {
  const item = ITEM[kind];
  const W = item.w * CELL;
  const D = item.d * CELL;
  const meat = kind !== 'penPlants';
  const pool = kind === 'penPool';
  if (pool) {
    floor(b, -W / 2 + 0.3, W / 2 - 0.3, -D / 2 + 0.3, D / 2 - 0.3, 0.06, WATER);
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      const a = t * Math.PI * 2;
      const p = V(Math.cos(a) * (W / 2 - 0.5), 0.05, Math.sin(a) * (D / 2 - 0.5));
      ball(b, p, 0.3, 0.2, 0.3, mix(STONE, [0.4, 0.4, 0.38], hash2(k, 1, 30)), 6);
    }
  } else
    floor(b, -W / 2 + 0.15, W / 2 - 0.15, -D / 2 + 0.15, D / 2 - 0.15, 0.04, meat ? SOIL : DIRT);
  if (kind === 'penMeat') palisade(b, W, D);
  else railFence(b, W, D, pool ? 1.3 : 1.1, pool ? 3 : 2, WOOD);
  gatePosts(b, D, kind === 'penMeat' ? 2.2 : 1.2, WOOD_DARK);
  feeder(b, V(-CELL, 0, D / 2 - CELL / 2), Math.min(stock, 8), meat);
}

function garden(b: Builder, stock: number, timer: number) {
  const growth = Math.min(1, (stock + timer / GARDEN_SECONDS) / GARDEN_MAX);
  block(b, 0, 0.11, 0, 5.6, 0.22, 3.6, mix(SOIL, WOOD_DARK, 0.3));
  const spots: [number, number][] = [];
  for (const z of [-1.1, 0, 1.1]) {
    block(b, 0, 0.25, z, 5.2, 0.1, 0.55, SOIL);
    for (const x of [-2, -1, 0, 1, 2]) spots.push([x, z]);
  }
  const leaves = Math.max(2, Math.round(growth * spots.length));
  const carrots = Math.min(spots.length, stock * 4);
  spots.forEach(([x, z], k) => {
    const p = V(x + (hash2(k, 1, 40) - 0.5) * 0.2, 0.3, z);
    if (k < carrots) b.tube([p, p.clone().setY(0.42)], 0.09, 0.06, 6, CARROT, 0.9);
    if (k < leaves) {
      const h = 0.25 + growth * 0.35;
      for (let l = 0; l < 4; l++) {
        const a = l * 1.6 + k;
        beam(
          b,
          p.clone().setY(0.36),
          p.clone().add(V(Math.cos(a) * 0.14, h, Math.sin(a) * 0.14)),
          0.02,
          LEAF,
        );
      }
    }
  });
  // A little scarecrow at the end.
  const s = V(3.1, 0, -1.6);
  b.tube([s, s.clone().setY(2)], 0.05, 0.05, 5, WOOD_DARK, 0.8);
  beam(b, s.clone().add(V(-0.7, 1.45, 0)), s.clone().add(V(0.7, 1.45, 0)), 0.04, WOOD_DARK);
  block(b, s.x, 1.2, s.z, 0.45, 0.6, 0.28, [0.4, 0.55, 0.75]);
  b.tube([s.clone().setY(1.65), s.clone().setY(1.95)], 0.15, 0.12, 8, HAY, 0.9);
  b.tube([s.clone().setY(1.95), s.clone().setY(1.98)], 0.32, 0.32, 10, [0.55, 0.4, 0.2], 1);
  b.tube([s.clone().setY(1.98), s.clone().setY(2.2)], 0.15, 0.1, 8, [0.55, 0.4, 0.2], 1);
}

function trough(b: Builder) {
  block(b, 0, 0.35, 0, 1.0, 0.55, 3.2, WOOD);
  block(b, 0, 0.6, 0, 0.8, 0.04, 3.0, WATER);
  for (const z of [-1.3, 1.3]) block(b, 0, 0.35, z, 1.08, 0.6, 0.1, WOOD_DARK);
}

function incubator(b: Builder, eggs: number) {
  // A straw nest on a mound under a little roof on posts, with a warm lamp.
  lathe(
    b,
    V(0, 0, 0),
    [
      [0, 1.4],
      [0.25, 1.2],
      [0.35, 0.9],
    ],
    14,
    mix(SOIL, HAY, 0.3),
  );
  const ring: Vector3[] = [];
  for (let k = 0; k <= 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    ring.push(V(Math.cos(a) * 0.85, 0.45 + 0.04 * Math.sin(a * 3), Math.sin(a) * 0.85));
  }
  b.tube(ring, 0.24, 0.24, 7, HAY, 0.75);
  for (let k = 0; k < Math.min(eggs, 6); k++) {
    const a = (k / Math.max(1, Math.min(eggs, 6))) * Math.PI * 2;
    const p = V(Math.cos(a) * 0.35, 0.42, Math.sin(a) * 0.35);
    b.tube(
      [p, p.clone().setY(0.6), p.clone().setY(0.82)],
      0.17,
      0.08,
      8,
      k % 2 ? EGG : [0.78, 0.9, 0.82],
      0.85,
    );
  }
  for (const [x, z] of [
    [-1.6, -1.6],
    [1.6, -1.6],
    [1.6, 1.6],
    [-1.6, 1.6],
  ] as const)
    b.tube([V(x, -0.1, z), V(x, 2.4, z)], 0.1, 0.09, 6, WOOD_DARK, 0.8);
  for (const s of [-1, 1]) box2(b, V(0, 2.75, s * 1.0), 2.0, 0.08, 1.35, s * 0.5, RED);
  beam(b, V(0, 3.1, 0), V(0, 2.2, 0), 0.015, IRON);
  ball(b, V(0, 2.15, 0), 0.14, 0.12, 0.14, GLOW, 7);
}

/** A tilted roof board: centre, half-length along x, thickness, half-depth, tilt about x. */
function box2(b: Builder, c: Vector3, hx: number, t: number, hz: number, tilt: number, color: RGB) {
  const cz = Math.cos(tilt);
  const sz = Math.sin(tilt);
  const u = V(hx, 0, 0);
  const v = V(0, t * cz, -t * sz);
  const w = V(0, hz * sz, hz * cz);
  const corners: number[] = [];
  for (const sy of [-1, 1])
    for (const [su, sw] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      const p = c.clone().addScaledVector(u, su).addScaledVector(v, sy).addScaledVector(w, sw);
      corners.push(b.vertex(p.x, p.y, p.z, color, sy > 0 ? 1.05 : 0.75));
    }
  const [a0, a1, a2, a3, t0, t1, t2, t3] = corners as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  b.quad(t0, t1, t3, t2);
  b.quad(a1, a0, a2, a3);
  b.quad(a0, t0, a1, t1);
  b.quad(a1, t1, a2, t2);
  b.quad(a2, t2, a3, t3);
  b.quad(a3, t3, a0, t0);
}

function pond(b: Builder, stock: number) {
  const n = 28;
  const c = b.vertex(0, 0.07, 0, mix(WATER, [0.1, 0.3, 0.4], 0.3), 1);
  const rim: number[] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    rim.push(b.vertex(Math.cos(a) * 3.5, 0.07, Math.sin(a) * 2.5, WATER, 1));
  }
  for (let k = 0; k < n; k++) b.tri(c, rim[(k + 1) % n] ?? 0, rim[k] ?? 0);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const r = 0.35 + hash2(k, 1, 50) * 0.15;
    ball(
      b,
      V(Math.cos(a) * 3.7, 0.08, Math.sin(a) * 2.75),
      r,
      r * 0.65,
      r,
      mix(STONE, [0.42, 0.42, 0.4], hash2(k, 2, 50)),
      6,
    );
  }
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + 0.4;
    lathe(
      b,
      V(Math.cos(a) * 2, 0.09, Math.sin(a) * 1.3),
      [
        [0, 0.32],
        [0.02, 0.3],
      ],
      9,
      [0.32, 0.6, 0.26],
      { from: 0.4, to: Math.PI * 2 },
    );
  }
  for (let k = 0; k < Math.min(stock, 10); k++) {
    const a = (k / Math.max(1, stock)) * Math.PI * 2;
    block(b, Math.cos(a) * 1.6, 0.1, Math.sin(a) * 1.1, 0.42, 0.1, 0.16, CARROT, -a);
  }
}

function tree(b: Builder) {
  b.tube([V(0, -0.1, 0), V(0.05, 1.4, 0), V(-0.05, 2.4, 0.05)], 0.22, 0.13, 8, WOOD_DARK, 0.75);
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9;
    const r = 0.75 + hash2(k, 1, 60) * 0.35;
    const p = V(Math.cos(a) * 0.55 * (k % 2), 2.6 + (k % 3) * 0.35, Math.sin(a) * 0.55 * (k % 2));
    ball(b, p, r, r * 0.85, r, (t) => mix(LEAF, [0.5, 0.75, 0.3], t * 0.5), 9);
  }
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3;
    ball(b, V(Math.cos(a) * 0.9, 2.5 + (k % 2) * 0.6, Math.sin(a) * 0.9), 0.1, 0.1, 0.1, RED, 5);
  }
}

function flowers(b: Builder) {
  lathe(
    b,
    V(0, 0, 0),
    [
      [0, 0.85],
      [0.18, 0.85],
      [0.2, 0.75],
    ],
    12,
    STONE,
  );
  floor(b, -0.6, 0.6, -0.6, 0.6, 0.19, SOIL);
  for (let k = 0; k < 12; k++) {
    const a = k * 2.4;
    const r = 0.15 + (k % 3) * 0.18;
    const p = V(Math.cos(a) * r, 0.2, Math.sin(a) * r);
    const top = p.clone().setY(0.55 + hash2(k, 1, 70) * 0.25);
    b.tube([p, top], 0.02, 0.015, 4, LEAF, 0.9);
    ball(b, top, 0.09, 0.05, 0.09, BLOOMS[k % BLOOMS.length] ?? WHITE, 6);
    ball(b, top.clone().setY(top.y + 0.03), 0.03, 0.02, 0.03, [1, 0.85, 0.2], 4);
  }
}

function lantern(b: Builder): Vector3[] {
  b.tube([V(0, -0.1, 0), V(0, 2.2, 0)], 0.07, 0.06, 6, WOOD_DARK, 0.8);
  beam(b, V(0, 2.1, 0), V(0.45, 2.1, 0), 0.04, WOOD_DARK);
  block(b, 0.45, 1.8, 0, 0.26, 0.34, 0.26, IRON);
  block(b, 0.45, 1.8, 0, 0.2, 0.26, 0.28, GLOW);
  block(b, 0.45, 1.8, 0, 0.28, 0.26, 0.2, GLOW);
  return [V(0.45, 1.8, 0)];
}

function dinoFigure(b: Builder, at: Vector3, s: number, c: RGB) {
  ball(b, at.clone().add(V(0, 1.0 * s, 0)), 0.55 * s, 0.45 * s, 0.8 * s, c, 10);
  b.tube(
    [
      at.clone().add(V(0, 1.2 * s, 0.5 * s)),
      at.clone().add(V(0, 1.9 * s, 0.9 * s)),
      at.clone().add(V(0, 2.5 * s, 1.0 * s)),
    ],
    0.25 * s,
    0.16 * s,
    8,
    c,
    0.85,
  );
  ball(b, at.clone().add(V(0, 2.6 * s, 1.15 * s)), 0.26 * s, 0.22 * s, 0.34 * s, c, 8);
  b.tube(
    [
      at.clone().add(V(0, 1.0 * s, -0.6 * s)),
      at.clone().add(V(0, 0.8 * s, -1.2 * s)),
      at.clone().add(V(0, 0.4 * s, -1.8 * s)),
    ],
    0.3 * s,
    0.05 * s,
    7,
    c,
    0.85,
  );
  for (const [x, z] of [
    [-0.3, 0.35],
    [0.3, 0.35],
    [-0.3, -0.35],
    [0.3, -0.35],
  ] as const)
    b.tube(
      [at.clone().add(V(x * s, 0.8 * s, z * s)), at.clone().add(V(x * s, 0, z * s))],
      0.14 * s,
      0.12 * s,
      6,
      c,
      0.8,
    );
}

function fountain(b: Builder) {
  lathe(
    b,
    V(0, 0, 0),
    [
      [0, 1.7],
      [0.5, 1.7],
      [0.55, 1.55],
      [0.2, 1.5],
    ],
    16,
    STONE,
  );
  floor(b, -1.2, 1.2, -1.2, 1.2, 0.45, WATER);
  lathe(
    b,
    V(0, 0.4, 0),
    [
      [0, 0.25],
      [0.9, 0.18],
      [1.0, 0.6],
      [1.15, 0.6],
      [1.2, 0.08],
    ],
    12,
    mix(STONE, WHITE, 0.3),
  );
  ball(b, V(0, 1.75, 0), 0.22, 0.3, 0.22, mix(WATER, WHITE, 0.4), 8);
}

function statue(b: Builder) {
  block(b, 0, 0.5, 0, 2.2, 1.0, 2.2, mix(STONE, WHITE, 0.2));
  block(b, 0, 1.05, 0, 2.4, 0.12, 2.4, STONE);
  dinoFigure(b, V(0, 1.1, -0.3), 0.75, [0.78, 0.66, 0.3]);
}

function arch(b: Builder) {
  for (const x of [-2.4, 2.4]) {
    b.tube([V(x, -0.1, 0), V(x, 3.2, 0)], 0.32, 0.28, 10, mix(STONE, WHITE, 0.15), 0.8);
    block(b, x, 0.15, 0, 0.9, 0.3, 0.9, STONE);
  }
  const top: Vector3[] = [];
  for (let k = 0; k <= 12; k++) {
    const t = k / 12;
    top.push(V(-2.4 + t * 4.8, 3.2 + Math.sin(t * Math.PI) * 0.9, 0));
  }
  b.tube(top, 0.3, 0.3, 8, mix(STONE, WHITE, 0.15), 0.85);
  for (let k = 0; k < 14; k++) {
    const p = top[k % top.length] ?? V(0, 3, 0);
    ball(
      b,
      p.clone().add(V(0, -0.2, 0.25)),
      0.16,
      0.12,
      0.08,
      BLOOMS[k % BLOOMS.length] ?? WHITE,
      5,
    );
  }
}

function dinoFountain(b: Builder) {
  lathe(
    b,
    V(0, 0, 0),
    [
      [0, 2.7],
      [0.5, 2.7],
      [0.6, 2.5],
      [0.3, 2.45],
    ],
    18,
    STONE,
  );
  floor(b, -2, 2, -2, 2, 0.5, WATER);
  dinoFigure(b, V(0, 0.45, -0.3), 0.9, mix(DINO, STONE, 0.4));
  // The water it spouts: an arc of drops.
  for (let k = 0; k < 8; k++) {
    const t = k / 7;
    ball(b, V(0, 2.9 - t * t * 2.2, 1.6 + t * 1.2), 0.1, 0.12, 0.1, mix(WATER, WHITE, 0.5), 5);
  }
}

function path(b: Builder) {
  for (let k = 0; k < 4; k++) {
    const x = (k % 2) * 0.95 - 0.48 + (hash2(k, 1, 80) - 0.5) * 0.1;
    const z = Math.floor(k / 2) * 0.95 - 0.48;
    block(
      b,
      x,
      0.05,
      z,
      0.85,
      0.08,
      0.85,
      mix(PALE, STONE, hash2(k, 2, 80) * 0.6),
      hash2(k, 3, 80) * 0.2,
    );
  }
}

function playground(b: Builder) {
  // A slide with a ladder, and a log seesaw.
  block(b, -0.8, 1.2, -0.8, 1.0, 0.1, 1.0, WOOD);
  for (const [x, z] of [
    [-1.25, -1.25],
    [-0.35, -1.25],
    [-1.25, -0.35],
    [-0.35, -0.35],
  ] as const)
    b.tube([V(x, -0.1, z), V(x, 1.2, z)], 0.07, 0.06, 6, WOOD_DARK, 0.8);
  box2(b, V(0.35, 0.65, -0.8), 0.35, 0.04, 1.2, 0, RED);
  beam(b, V(-0.8, 1.2, -0.3), V(0.9, 0.05, 1.6), 0.36, [0.92, 0.36, 0.2]);
  for (let k = 0; k < 5; k++)
    beam(b, V(-1.25, 0.2 + k * 0.22, -1.3), V(-0.35, 0.2 + k * 0.22, -1.3), 0.03, WOOD);
  b.tube([V(0.6, 0.25, -1.6), V(1.6, 0.25, -1.6)], 0.2, 0.2, 7, WOOD_DARK, 0.8);
  box2(b, V(1.1, 0.5, 0.4), 0.18, 0.05, 1.5, 0.12, WOOD);
}

function kassa(b: Builder) {
  block(b, 0, 1.1, 0, 2.4, 2.2, 2.0, mix(WOOD, PALE, 0.3));
  block(b, 0, 1.0, 1.02, 1.6, 0.9, 0.05, [0.15, 0.12, 0.1]);
  block(b, 0, 0.98, 1.2, 2.0, 0.08, 0.4, WOOD_DARK);
  // A striped awning.
  for (let k = 0; k < 6; k++)
    box2(b, V(-1.0 + k * 0.4, 2.35, 1.3), 0.2, 0.04, 0.5, 0.5, k % 2 ? WHITE : RED);
  box2(b, V(0, 2.4, 0), 1.35, 0.08, 1.15, 0, RED);
}

function tower(b: Builder) {
  for (const [x, z] of [
    [-1.3, -1.3],
    [1.3, -1.3],
    [1.3, 1.3],
    [-1.3, 1.3],
  ] as const)
    b.tube([V(x, -0.1, z), V(x * 0.8, 4.2, z * 0.8)], 0.13, 0.11, 7, WOOD_DARK, 0.8);
  block(b, 0, 4.2, 0, 2.6, 0.15, 2.6, WOOD);
  for (const s of [-1, 1]) {
    beam(b, V(-1.2, 5.0, s * 1.2), V(1.2, 5.0, s * 1.2), 0.05, WOOD);
    beam(b, V(s * 1.2, 5.0, -1.2), V(s * 1.2, 5.0, 1.2), 0.05, WOOD);
    beam(b, V(-1.3, 1.2, s * 1.3), V(1.3, 3.0, s * 1.3), 0.05, WOOD_DARK);
  }
  for (const [x, z] of [
    [-1.05, -1.05],
    [1.05, -1.05],
    [1.05, 1.05],
    [-1.05, 1.05],
  ] as const)
    b.tube([V(x, 4.2, z), V(x, 5.9, z)], 0.06, 0.06, 5, WOOD_DARK, 0.8);
  lathe(
    b,
    V(0, 5.9, 0),
    [
      [0, 1.9],
      [1.2, 0.02],
    ],
    4,
    RED,
  );
  for (let k = 0; k < 10; k++)
    beam(b, V(1.35, 0.4 + k * 0.4, 0.3), V(1.35, 0.4 + k * 0.4, -0.3), 0.03, WOOD);
}

function lab(b: Builder): Vector3[] {
  block(b, 0, 1.4, 0, 5.2, 2.8, 4.4, WHITE);
  box2(b, V(0, 3.0, -1.1), 2.9, 0.1, 1.35, -0.35, GREEN);
  box2(b, V(0, 3.0, 1.1), 2.9, 0.1, 1.35, 0.35, GREEN);
  block(b, -1.2, 1.0, 2.22, 1.0, 2.0, 0.05, WOOD_DARK);
  block(b, 1.0, 1.5, 2.22, 1.6, 1.0, 0.05, [0.5, 0.95, 0.7]);
  // A dish on the roof and a flask-shaped sign.
  b.tube([V(1.8, 3.2, -0.6), V(1.8, 3.9, -0.6)], 0.05, 0.05, 5, IRON, 0.8);
  lathe(
    b,
    V(1.8, 3.9, -0.6),
    [
      [0, 0.02],
      [0.2, 0.5],
    ],
    10,
    WHITE,
  );
  return [V(1.0, 1.5, 2.3)];
}

function pump(b: Builder) {
  block(b, 0, 0.1, 0, 2.2, 0.2, 2.2, STONE);
  b.tube([V(0, 0.2, 0), V(0, 1.4, 0)], 0.16, 0.14, 8, IRON, 0.8);
  beam(b, V(0, 1.35, 0), V(0, 1.55, -0.8), 0.04, IRON);
  beam(b, V(0, 1.1, 0.1), V(0, 1.0, 0.45), 0.05, IRON);
  lathe(
    b,
    V(0, 0.2, 0.75),
    [
      [0, 0.24],
      [0.45, 0.28],
    ],
    10,
    WOOD,
  );
  floor(b, -0.24, 0.24, 0.55, 0.95, 0.62, WATER);
}

function autoFeeder(b: Builder) {
  for (const [x, z] of [
    [-0.7, -0.7],
    [0.7, -0.7],
    [0.7, 0.7],
    [-0.7, 0.7],
  ] as const)
    b.tube([V(x, -0.1, z), V(x, 1.6, z)], 0.07, 0.06, 6, IRON, 0.8);
  lathe(
    b,
    V(0, 1.2, 0),
    [
      [0, 0.15],
      [0.6, 0.9],
      [1.4, 0.9],
    ],
    4,
    mix(WHITE, STONE, 0.3),
  );
  block(b, 0, 0.35, 0.9, 1.6, 0.4, 0.6, WOOD_DARK);
  for (let k = 0; k < 6; k++) ball(b, V(-0.6 + k * 0.24, 0.6, 0.9), 0.1, 0.08, 0.1, HAY, 5);
  beam(b, V(0, 1.2, 0), V(0, 0.6, 0.8), 0.08, IRON);
}

export interface FarmShape {
  geometry: BufferGeometry;
  /** Warm lights on it (a lantern, a lit window). */
  glows: Vector3[];
}

const made = new Map<string, FarmShape>();

/** The shape of a farm building of a kind in a state (made once, then shared). */
export function farmShape(kind: FarmKind, stock: number, timer: number, eggs: number): FarmShape {
  const grow = kind === 'garden' ? Math.round((timer / GARDEN_SECONDS) * 6) : 0;
  const key = `${kind}:${String(stock)}:${String(grow)}:${String(eggs)}`;
  const had = made.get(key);
  if (had) return had;
  const b = new Builder();
  let glows: Vector3[] = [];
  switch (kind) {
    case 'penPlants':
    case 'penMeat':
    case 'penPool':
      pen(b, kind, stock);
      break;
    case 'garden':
      garden(b, stock, (grow / 6) * GARDEN_SECONDS);
      break;
    case 'trough':
      trough(b);
      break;
    case 'incubator':
      incubator(b, eggs);
      break;
    case 'pond':
      pond(b, stock);
      break;
    case 'tree':
      tree(b);
      break;
    case 'flowers':
      flowers(b);
      break;
    case 'lantern':
      glows = lantern(b);
      break;
    case 'fountain':
      fountain(b);
      break;
    case 'statue':
      statue(b);
      break;
    case 'arch':
      arch(b);
      break;
    case 'dinoFountain':
      dinoFountain(b);
      break;
    case 'path':
      path(b);
      break;
    case 'playground':
      playground(b);
      break;
    case 'kassa':
      kassa(b);
      break;
    case 'tower':
      tower(b);
      break;
    case 'lab':
      glows = lab(b);
      break;
    case 'pump':
      pump(b);
      break;
    case 'autoFeeder':
      autoFeeder(b);
      break;
  }
  const shape = { geometry: faceted(b), glows };
  made.set(key, shape);
  return shape;
}
