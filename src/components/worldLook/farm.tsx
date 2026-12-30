import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Sprite,
  SpriteMaterial,
  type BufferGeometry,
  type Material,
  type Vector3,
} from 'three';

import { state } from '@/components/jungle/jungleState';
import { hash2 } from '@/components/jungle/noise';
import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { emojiTexture } from '@/components/three/sprites';

import type { SoundScape } from '../biomes/sound';

import { beam, block, cage, faceted, IRON, mix, puffTexture, smooth, V } from './build';
import {
  AVIARY,
  BARN,
  DIPLO_PEN,
  FARM_HALF,
  GARDEN,
  GREENHOUSE,
  MILL,
  NEST,
  REX_PEN,
  type Rect,
} from './farmPlan';
import { show } from './show';
import { chirpSound, crackleSound, thudSound } from './sounds';
import { FARM_END } from './things';

/**
 * The dinosaur farm, made anew round its pens: the long-necks' paddock with a pond, hay troughs
 * and its own trees, the T-rex's pen behind a log palisade with a meat slab, the pterosaurs'
 * aviary of tall posts with perches, a red barn with a hayloft, a windmill pump, garden beds
 * with a scarecrow, a greenhouse with nests and a heat lamp, a nest of big eggs by its door,
 * paths, lanterns (lit at night), a fence all round and the farm's gate.
 *
 * "Feed and hatch": hay drops into the troughs, meat onto the slab; an egg in the nest rocks,
 * cracks, and a little one pops out.
 */

const WOOD: RGB = [0.62, 0.46, 0.3];
const WOOD_DARK: RGB = [0.4, 0.28, 0.18];
const PALE: RGB = [0.86, 0.8, 0.68];
const RED: RGB = [0.66, 0.2, 0.16];
const ROOF: RGB = [0.36, 0.3, 0.3];
const HAY: RGB = [0.86, 0.74, 0.38];
const SOIL: RGB = [0.32, 0.22, 0.14];
const PATH: RGB = [0.56, 0.46, 0.33];
const LEAF: RGB = [0.3, 0.56, 0.22];
const STONE: RGB = [0.56, 0.54, 0.5];
const WATER: RGB = [0.26, 0.5, 0.56];
const EGG: RGB = [0.94, 0.88, 0.74];
const BABY: RGB = [0.56, 0.78, 0.38];

/** Posts and rails along a rectangle, leaving a gap on one side for a gate. */
function railFence(
  b: Builder,
  r: Rect,
  height: number,
  rails: number,
  color: RGB,
  gap?: { side: 'x1' | 'x0' | 'z1'; at: number; w: number },
) {
  const sides: [number, number, number, number, string][] = [
    [r.x0, r.z0, r.x1, r.z0, 'z0'],
    [r.x1, r.z0, r.x1, r.z1, 'x1'],
    [r.x1, r.z1, r.x0, r.z1, 'z1'],
    [r.x0, r.z1, r.x0, r.z0, 'x0'],
  ];
  for (const [ax, az, ex, ez, name] of sides) {
    const len = Math.hypot(ex - ax, ez - az);
    const dx = (ex - ax) / len;
    const dz = (ez - az) / len;
    const pieces: [number, number][] = [];
    if (gap?.side === name) {
      const along = Math.abs(dx) > 0.5 ? (gap.at - ax) * dx : (gap.at - az) * dz;
      pieces.push([0, along - gap.w / 2], [along + gap.w / 2, len]);
    } else pieces.push([0, len]);
    for (const [s0, s1] of pieces) {
      const n = Math.max(1, Math.round((s1 - s0) / 2.4));
      for (let k = 0; k <= n; k++) {
        const s = s0 + ((s1 - s0) * k) / n;
        const x = ax + dx * s;
        const z = az + dz * s;
        b.tube(
          [V(x, -0.1, z), V(x, height + 0.15, z)],
          0.09,
          0.08,
          6,
          mix(color, WOOD_DARK, hash2(x, z, 1) * 0.3),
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

/** A palisade of pointed logs with iron bands (the T-rex's pen). */
function palisade(b: Builder, r: Rect, gapAt: number) {
  const sides: [number, number, number, number, boolean][] = [
    [r.x0, r.z0, r.x1, r.z0, false],
    [r.x1, r.z0, r.x1, r.z1, false],
    [r.x1, r.z1, r.x0, r.z1, false],
    [r.x0, r.z1, r.x0, r.z0, true],
  ];
  for (const [ax, az, ex, ez, gate] of sides) {
    const len = Math.hypot(ex - ax, ez - az);
    const dx = (ex - ax) / len;
    const dz = (ez - az) / len;
    for (let s = 0.2; s < len; s += 0.5) {
      const x = ax + dx * s;
      const z = az + dz * s;
      if (gate && Math.abs(z - gapAt) < 2.2) continue;
      const h = 3 + hash2(x * 2, z * 2, 3) * 0.5;
      const c = mix(WOOD_DARK, WOOD, hash2(x, z, 4) * 0.5);
      b.tube([V(x, -0.1, z), V(x, h, z)], 0.24, 0.22, 6, c, 0.75);
      b.tube([V(x, h, z), V(x, h + 0.45, z)], 0.22, 0.01, 6, mix(c, PALE, 0.3), 1);
    }
    for (const y of [0.8, 2.3]) {
      const out =
        Math.abs(dx) > 0.5 ? V(0, 0, az < 0 ? -0.26 : 0.26) : V(ax > 0 ? 0.26 : -0.26, 0, 0);
      beam(b, V(ax, y, az).add(out), V(ex, y, ez).add(out), 0.05, IRON);
    }
  }
  // The gate: two heavy posts, a crossbar, two shut doors of planks with iron.
  const x = r.x0;
  for (const s of [-1, 1])
    b.tube(
      [V(x, -0.1, gapAt + s * 2.3), V(x, 4.2, gapAt + s * 2.3)],
      0.32,
      0.28,
      7,
      WOOD_DARK,
      0.75,
    );
  block(b, x, 4.0, gapAt, 0.5, 0.45, 5.4, WOOD_DARK);
  for (const s of [-1, 1]) {
    block(b, x, 1.6, gapAt + s * 1.05, 0.2, 3.1, 2.05, mix(WOOD, WOOD_DARK, 0.4));
    for (const y of [0.6, 2.6]) block(b, x - 0.13, y, gapAt + s * 1.05, 0.05, 0.14, 2.05, IRON);
  }
  block(b, x - 0.15, 1.6, gapAt, 0.12, 0.2, 4, IRON);
}

/** The red barn: walls with white trim, a gambrel roof, big X doors, a hayloft door. */
function barn(b: Builder, glow: Builder) {
  const { x, z } = BARN;
  const w = 12;
  const d = 10;
  const h = 4.4;
  block(b, x, h / 2, z, w, h, d, RED);
  // The gambrel roof, front to back (along z), two slopes each side.
  const prof: [number, number][] = [
    [-w / 2 - 0.4, h - 0.1],
    [-w * 0.32, h + 2.6],
    [0, h + 4.2],
    [w * 0.32, h + 2.6],
    [w / 2 + 0.4, h - 0.1],
  ];
  for (let i = 0; i < prof.length - 1; i++) {
    const [ax, ay] = prof[i] ?? [0, 0];
    const [bx, by] = prof[i + 1] ?? [0, 0];
    const v = [
      V(x + ax, ay, z - d / 2 - 0.5),
      V(x + bx, by, z - d / 2 - 0.5),
      V(x + ax, ay, z + d / 2 + 0.5),
      V(x + bx, by, z + d / 2 + 0.5),
    ].map((p, k) => b.vertex(p.x, p.y, p.z, ROOF, k % 2 ? 1 : 0.85));
    b.quad(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
  }
  for (const e of [-1, 1]) {
    // The gable ends in red, with white trim along the roof line.
    const zz = z + e * (d / 2);
    const c = b.vertex(x, h + 4.2, zz, RED, 1);
    const pts = prof.map(([px, py]) =>
      b.vertex(x + Math.max(-w / 2, Math.min(w / 2, px)), py, zz, RED, 0.9),
    );
    for (let i = 0; i < pts.length - 1; i++) b.tri(c, pts[i] ?? 0, pts[i + 1] ?? 0);
    for (let i = 0; i < prof.length - 1; i++) {
      const [ax, ay] = prof[i] ?? [0, 0];
      const [bx, by] = prof[i + 1] ?? [0, 0];
      beam(b, V(x + ax, ay + 0.05, zz + e * 0.06), V(x + bx, by + 0.05, zz + e * 0.06), 0.09, PALE);
    }
  }
  // Corner trim and the front doors with white X braces.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      beam(
        b,
        V(x + sx * (w / 2), 0, z + sz * (d / 2)),
        V(x + sx * (w / 2), h, z + sz * (d / 2)),
        0.12,
        PALE,
      );
  const fz = z + d / 2 + 0.04;
  for (const s of [-1, 1]) {
    const cx = x + s * 1.35;
    block(b, cx, 1.75, fz, 2.6, 3.5, 0.1, mix(RED, [0, 0, 0], 0.15));
    beam(b, V(cx - 1.25, 0.1, fz + 0.06), V(cx + 1.25, 3.4, fz + 0.06), 0.07, PALE);
    beam(b, V(cx + 1.25, 0.1, fz + 0.06), V(cx - 1.25, 3.4, fz + 0.06), 0.07, PALE);
    for (const y of [0.05, 3.45])
      beam(b, V(cx - 1.3, y, fz + 0.06), V(cx + 1.3, y, fz + 0.06), 0.07, PALE);
  }
  // The hayloft door, open: dark inside, hay showing, a beam with a pulley over it.
  const lz = fz + 0.02;
  const v = [
    V(x - 1, h + 0.6, lz),
    V(x + 1, h + 0.6, lz),
    V(x - 1, h + 2.6, lz),
    V(x + 1, h + 2.6, lz),
  ].map((p) => glow.vertex(p.x, p.y, p.z, [0.55, 0.38, 0.2], 1));
  glow.quad(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
  block(b, x, h + 0.75, lz + 0.15, 1.8, 0.35, 0.3, HAY);
  beam(b, V(x, h + 3.2, z + d / 2 - 0.5), V(x, h + 3.2, z + d / 2 + 1.4), 0.1, WOOD_DARK);
  beam(b, V(x, h + 3.1, z + d / 2 + 1.3), V(x, h + 1.4, z + d / 2 + 1.3), 0.012, [0.7, 0.6, 0.45]);
  // A dinosaur weathervane on the ridge.
  b.tube([V(x, h + 4.2, z), V(x, h + 5.6, z)], 0.03, 0.03, 4, IRON, 1);
  block(b, x, h + 5.6, z, 0.12, 0.25, 0.9, IRON);
  beam(b, V(x, h + 5.65, z + 0.4), V(x, h + 6.2, z + 0.75), 0.05, IRON);
  // Round bales of hay by the doors.
  for (const [dx, dz, yaw] of [
    [-5, 6.4, 0.2],
    [-3.6, 7.2, 1.2],
    [4.8, 6.6, -0.3],
  ] as const) {
    const c = V(x + dx, 0.62, z + dz);
    const a = V(Math.cos(yaw), 0, Math.sin(yaw)).multiplyScalar(0.6);
    b.tube([c.clone().sub(a), c.clone().add(a)], 0.62, 0.62, 12, HAY, 0.8);
  }
}

/** The windmill pump: a lattice tower, a turning wheel of blades (apart), a tank. */
function mill(b: Builder): Vector3 {
  const { x, z } = MILL;
  const h = 9;
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  const at = (sx: number, sz: number, y: number) => {
    const r = 1.4 - (y / h) * 1.0;
    return V(x + sx * r, y, z + sz * r);
  };
  for (const [sx, sz] of corners) b.tube([at(sx, sz, 0), at(sx, sz, h)], 0.06, 0.05, 5, PALE, 0.8);
  corners.forEach(([sx, sz], i) => {
    const [nx, nz] = corners[(i + 1) % 4] ?? [1, 1];
    for (let k = 0; k < 4; k++) {
      const y0 = (k / 4) * h;
      const y1 = ((k + 1) / 4) * h;
      beam(b, at(sx, sz, y0), at(nx, nz, y1), 0.03, PALE);
      beam(b, at(sx, sz, y1), at(nx, nz, y1), 0.03, PALE);
    }
  });
  block(b, x, h + 0.2, z, 0.7, 0.5, 0.9, RED);
  beam(b, V(x, h + 0.3, z - 0.3), V(x, h + 0.3, z - 2.4), 0.05, IRON);
  block(b, x, h + 0.5, z - 2.5, 0.05, 0.9, 1.1, RED);
  // The tank beside it.
  b.tube([V(x + 3, 0, z + 1), V(x + 3, 1.6, z + 1)], 1.1, 1.1, 14, WOOD, 0.8);
  for (const y of [0.3, 1.3])
    b.tube([V(x + 3, y, z + 1), V(x + 3, y + 0.08, z + 1)], 1.13, 1.13, 14, IRON, 1);
  beam(b, V(x, 1, z), V(x + 2, 1.3, z + 0.8), 0.05, IRON);
  return V(x, h + 0.3, z + 0.5);
}

function wheelGeometry(b: Builder) {
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    beam(b, V(0, 0, 0), V(c * 2.1, s * 2.1, 0), 0.025, IRON);
    const v = [
      V(c * 0.8 - s * 0.18, s * 0.8 + c * 0.18, 0.03),
      V(c * 0.8 + s * 0.18, s * 0.8 - c * 0.18, -0.03),
      V(c * 2.1 - s * 0.32, s * 2.1 + c * 0.32, 0.08),
      V(c * 2.1 + s * 0.32, s * 2.1 - c * 0.32, -0.08),
    ].map((p) => b.vertex(p.x, p.y, p.z, k % 2 ? PALE : [0.75, 0.72, 0.68], 1));
    b.quad(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
  }
  b.tube([V(0, 0, -0.1), V(0, 0, 0.15)], 0.16, 0.12, 8, RED, 0.9);
  for (let k = 0; k < 24; k++) {
    const a0 = (k / 24) * Math.PI * 2;
    const a1 = ((k + 1) / 24) * Math.PI * 2;
    beam(
      b,
      V(Math.cos(a0) * 2.1, Math.sin(a0) * 2.1, 0),
      V(Math.cos(a1) * 2.1, Math.sin(a1) * 2.1, 0),
      0.03,
      IRON,
    );
  }
}

/** Garden beds: rows of carrots, cabbages, pumpkins and sunflowers; a scarecrow. */
function garden(b: Builder) {
  const { x, z } = GARDEN;
  for (let row = 0; row < 4; row++) {
    const zz = z - 4.5 + row * 3;
    block(b, x, 0.12, zz, 12, 0.3, 1.6, SOIL);
    beam(b, V(x - 6.05, 0.15, zz - 0.82), V(x + 6.05, 0.15, zz - 0.82), 0.08, WOOD_DARK);
    beam(b, V(x - 6.05, 0.15, zz + 0.82), V(x + 6.05, 0.15, zz + 0.82), 0.08, WOOD_DARK);
    for (let k = 0; k < 11; k++) {
      const px = x - 5.3 + k * 1.06;
      for (const dz of [-0.4, 0.4]) {
        const p = V(px + (hash2(k, row, 5) - 0.5) * 0.2, 0.27, zz + dz);
        if (row === 0) {
          // Carrots: an orange top and a tuft of leaves.
          b.tube([p, p.clone().setY(0.33)], 0.07, 0.05, 6, [0.95, 0.5, 0.15], 0.9);
          for (let l = 0; l < 4; l++) {
            const a = l * 1.6 + k;
            beam(
              b,
              p.clone().setY(0.3),
              p.clone().add(V(Math.cos(a) * 0.12, 0.55, Math.sin(a) * 0.12)),
              0.018,
              LEAF,
            );
          }
        } else if (row === 1) {
          b.tube(
            [p, p.clone().setY(0.42), p.clone().setY(0.6)],
            0.2,
            0.08,
            8,
            mix(LEAF, [0.6, 0.85, 0.5], 0.4),
            0.8,
          );
        } else if (row === 2 && k % 2 === 0) {
          b.tube(
            [p.clone().setY(0.22), p.clone().setY(0.5), p.clone().setY(0.7)],
            0.3,
            0.12,
            10,
            [0.95, 0.55, 0.15],
            0.8,
          );
          b.tube([p.clone().setY(0.7), p.clone().setY(0.82)], 0.03, 0.02, 4, LEAF, 1);
        } else if (row === 3 && dz > 0) {
          const top = p.clone().setY(1.9 + hash2(k, 1, 6) * 0.5);
          b.tube([p, top], 0.04, 0.03, 5, LEAF, 0.8);
          b.tube(
            [top.clone().add(V(0, 0, -0.04)), top.clone().add(V(0, 0, 0.04))],
            0.28,
            0.28,
            10,
            [0.98, 0.8, 0.15],
            1,
          );
          b.tube(
            [top.clone().add(V(0, 0, 0.04)), top.clone().add(V(0, 0, 0.07))],
            0.13,
            0.12,
            8,
            [0.4, 0.25, 0.1],
            1,
          );
        }
      }
    }
  }
  // The scarecrow: a cross of sticks, a straw body, a hat.
  const s = V(x + 7.5, 0, z);
  b.tube([s, s.clone().setY(2.3)], 0.05, 0.05, 5, WOOD_DARK, 0.8);
  beam(b, s.clone().add(V(-0.9, 1.7, 0)), s.clone().add(V(0.9, 1.7, 0)), 0.04, WOOD_DARK);
  block(b, s.x, 1.4, s.z, 0.5, 0.7, 0.3, [0.4, 0.55, 0.75]);
  b.tube([s.clone().setY(1.95), s.clone().setY(2.3)], 0.17, 0.14, 8, HAY, 0.9);
  b.tube([s.clone().setY(2.3), s.clone().setY(2.33)], 0.36, 0.36, 10, [0.55, 0.4, 0.2], 1);
  b.tube([s.clone().setY(2.33), s.clone().setY(2.6)], 0.17, 0.12, 8, [0.55, 0.4, 0.2], 1);
}

/** The greenhouse: white frame, glass (apart), tables with nests and a warm heat lamp inside. */
function greenhouse(b: Builder, glass: Builder): Vector3 {
  const { x, z } = GREENHOUSE;
  const w = 8;
  const d = 5.5;
  const h = 2.4;
  const white: RGB = [0.95, 0.95, 0.92];
  const ridge = h + 1.6;
  for (let k = 0; k <= 4; k++) {
    const xx = x - w / 2 + (k / 4) * w;
    beam(b, V(xx, 0, z - d / 2), V(xx, h, z - d / 2), 0.05, white);
    beam(b, V(xx, 0, z + d / 2), V(xx, h, z + d / 2), 0.05, white);
    beam(b, V(xx, h, z - d / 2), V(xx, ridge, z), 0.05, white);
    beam(b, V(xx, h, z + d / 2), V(xx, ridge, z), 0.05, white);
  }
  for (const zz of [-d / 2, d / 2]) {
    beam(b, V(x - w / 2, h, z + zz), V(x + w / 2, h, z + zz), 0.05, white);
    beam(b, V(x - w / 2, 0.6, z + zz), V(x + w / 2, 0.6, z + zz), 0.05, white);
  }
  beam(b, V(x - w / 2, ridge, z), V(x + w / 2, ridge, z), 0.06, white);
  block(b, x, 0.3, z, w, 0.6, d, [0.62, 0.58, 0.52]);
  // Glass: the roof and the walls above the low wall; the door end left open.
  const pane = (a: Vector3, e: Vector3, c: Vector3, f: Vector3) => {
    const v = [a, e, c, f].map((p) => glass.vertex(p.x, p.y, p.z, [0.75, 0.9, 0.95], 1));
    glass.quad(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
  };
  for (const s of [-1, 1]) {
    pane(
      V(x - w / 2, h, z + (s * d) / 2),
      V(x + w / 2, h, z + (s * d) / 2),
      V(x - w / 2, ridge, z),
      V(x + w / 2, ridge, z),
    );
    pane(
      V(x - w / 2, 0.6, z + (s * d) / 2),
      V(x + w / 2, 0.6, z + (s * d) / 2),
      V(x - w / 2, h, z + (s * d) / 2),
      V(x + w / 2, h, z + (s * d) / 2),
    );
  }
  pane(
    V(x + w / 2, 0.6, z - d / 2),
    V(x + w / 2, 0.6, z + d / 2),
    V(x + w / 2, h, z - d / 2),
    V(x + w / 2, h, z + d / 2),
  );
  // Inside: two tables of straw nests with eggs.
  for (const zz of [-1.4, 1.4]) {
    block(b, x + 0.5, 0.9, z + zz, 5.5, 0.12, 1.2, WOOD);
    for (let k = 0; k < 4; k++) {
      const c = V(x - 1.5 + k * 1.35, 1.0, z + zz);
      b.tube([c, c.clone().setY(1.14)], 0.42, 0.38, 10, HAY, 0.85);
      for (let e = 0; e < 2; e++) {
        const p = c.clone().add(V((e - 0.5) * 0.3, 0.08, (e % 2) * 0.1));
        b.tube(
          [p, p.clone().setY(1.25), p.clone().setY(1.44)],
          0.12,
          0.06,
          8,
          k % 2 ? EGG : [0.78, 0.9, 0.82],
          0.85,
        );
      }
    }
  }
  const lamp = V(x + 0.5, ridge - 0.5, z);
  beam(b, lamp.clone().setY(ridge), lamp.clone().setY(lamp.y + 0.2), 0.01, IRON);
  return lamp;
}

/** The nest by the greenhouse door: a ring of straw on a mound, three big eggs (one apart). */
function nest(b: Builder) {
  const c = V(NEST.x, 0, NEST.z);
  const ring: Vector3[] = [];
  for (let k = 0; k <= 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    ring.push(
      c.clone().add(V(Math.cos(a) * 0.62, 0.16 + 0.04 * Math.sin(a * 3), Math.sin(a) * 0.62)),
    );
  }
  b.tube(ring, 0.2, 0.2, 7, mix(HAY, SOIL, 0.25), 0.7);
  // A bed of straw inside, criss-cross.
  for (let k = 0; k < 26; k++) {
    const a = hash2(k, 3, 12) * Math.PI;
    const o = V((hash2(k, 4, 12) - 0.5) * 0.7, 0.06, (hash2(k, 5, 12) - 0.5) * 0.7);
    const d = V(Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35);
    beam(
      b,
      c.clone().add(o).sub(d),
      c.clone().add(o).add(d),
      0.02,
      mix(HAY, SOIL, hash2(k, 6, 12) * 0.5),
    );
  }
  // Loose straws sticking out of the ring.
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2 + hash2(k, 1, 12);
    const p = c.clone().add(V(Math.cos(a) * 0.62, 0.22, Math.sin(a) * 0.62));
    beam(
      b,
      p,
      p
        .clone()
        .add(V(Math.cos(a + 1.2) * 0.35, 0.08 + hash2(k, 2, 12) * 0.1, Math.sin(a + 1.2) * 0.35)),
      0.012,
      mix(HAY, [1, 1, 1], 0.25),
    );
  }
  for (const [dx, dz, col] of [
    [-0.32, 0.2, EGG],
    [0.25, -0.3, [0.8, 0.9, 0.78] as RGB],
  ] as const) {
    const p = c.clone().add(V(dx, 0.15, dz));
    b.tube([p, p.clone().setY(0.45), p.clone().setY(0.8)], 0.24, 0.1, 10, col, 0.85);
  }
}

/** An egg's halves, built at the origin: the bottom cup and the top cap. */
function eggHalf(b: Builder, top: boolean) {
  const rows = [
    [0, 0.05],
    [0.12, 0.2],
    [0.28, 0.27],
    [0.45, 0.27],
    [0.62, 0.22],
    [0.78, 0.13],
    [0.86, 0.04],
  ] as const;
  const cut = 0.45;
  const part = rows.filter(([y]) => (top ? y >= cut : y <= cut));
  const sides = 10;
  let prev: number[] = [];
  part.forEach(([y, r], i) => {
    const ring: number[] = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      // A zigzag crack along the cut.
      const zig = (top ? i === 0 : i === part.length - 1) ? (k % 2 ? 0.05 : -0.05) : 0;
      ring.push(
        b.vertex(
          Math.cos(a) * r,
          y + zig - (top ? cut : 0),
          Math.sin(a) * r,
          EGG,
          0.85 + 0.15 * (y / 0.86),
        ),
      );
    }
    if (prev.length)
      for (let k = 0; k < sides; k++)
        b.quad(prev[k] ?? 0, prev[(k + 1) % sides] ?? 0, ring[k] ?? 0, ring[(k + 1) % sides] ?? 0);
    prev = ring;
  });
  // Spots.
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + (top ? 0.5 : 0);
    block(
      b,
      Math.cos(a) * 0.26,
      top ? 0.1 : 0.3,
      Math.sin(a) * 0.26,
      0.07,
      0.07,
      0.07,
      [0.6, 0.75, 0.5],
    );
  }
}

/** The little one: a round body, a big head, little arms, eyes. */
function babyGeometry(b: Builder) {
  b.tube([V(0, 0, 0), V(0, 0.18, 0), V(0, 0.36, 0.02)], 0.17, 0.12, 10, BABY, 0.8);
  b.tube([V(0, 0.36, 0.02), V(0, 0.48, 0.06), V(0, 0.55, 0.14)], 0.16, 0.1, 10, BABY, 0.9);
  for (const sx of [-1, 1]) {
    block(b, sx * 0.09, 0.53, 0.17, 0.05, 0.07, 0.05, [0.05, 0.05, 0.05]);
    block(b, sx * 0.095, 0.55, 0.19, 0.02, 0.025, 0.02, [1, 1, 1]);
    beam(b, V(sx * 0.14, 0.26, 0.08), V(sx * 0.2, 0.2, 0.18), 0.025, BABY);
  }
  b.tube([V(0, 0.08, -0.1), V(0, 0.05, -0.32)], 0.06, 0.01, 6, BABY, 0.85);
}

/** A trough of planks; its heap of hay is apart (it drops in). */
function trough(b: Builder, x: number, z: number, yaw: number) {
  block(b, x, 0.35, z, 2.4, 0.7, 0.9, WOOD, yaw);
  block(b, x, 0.72, z, 2.5, 0.06, 1.0, WOOD_DARK, yaw);
}

/** A viewing platform by the T-rex's pen: four legs, a floor with a rail, stairs up. */
function platform(b: Builder) {
  const x = 4.8;
  const z = -4;
  const h = 4.2;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      b.tube(
        [V(x + sx * 1.3, -0.1, z + sz * 1.3), V(x + sx * 1.3, h + 1.1, z + sz * 1.3)],
        0.12,
        0.1,
        6,
        WOOD_DARK,
        0.75,
      );
  block(b, x, h, z, 3, 0.15, 3, mix(WOOD, PALE, 0.2));
  for (const [ax, az, ex, ez] of [
    [-1.3, -1.3, 1.3, -1.3],
    [1.3, -1.3, 1.3, 1.3],
    [-1.3, -1.3, -1.3, 1.3],
  ] as const)
    for (const y of [h + 0.5, h + 1.05])
      beam(b, V(x + ax, y, z + az), V(x + ex, y, z + ez), 0.04, WOOD);
  for (const s of [-0.5, 0.5])
    beam(b, V(x - 0.6 + s, 0, z + 5.2), V(x - 0.6 + s, h, z + 1.4), 0.05, WOOD_DARK);
  for (let k = 1; k < 12; k++) {
    const f = k / 12;
    const zz = z + 5.2 - 3.8 * f;
    block(b, x - 0.6, h * f, zz, 1.05, 0.06, 0.3, mix(WOOD, PALE, 0.2));
  }
}

/** A lantern on a post; returns where its flame is. */
function lantern(b: Builder, x: number, z: number): Vector3 {
  b.tube([V(x, 0, z), V(x, 2.4, z)], 0.07, 0.06, 6, WOOD_DARK, 0.75);
  beam(b, V(x, 2.3, z), V(x + 0.5, 2.35, z), 0.04, WOOD_DARK);
  const at = V(x + 0.5, 1.9, z);
  beam(b, at.clone().setY(2.35), at.clone().setY(2.1), 0.01, IRON);
  cage(b, at);
  return at;
}

interface Made {
  root: Group;
  hay: Mesh[];
  meat: Mesh;
  egg: Group;
  cap: Mesh;
  baby: Mesh;
  wheel: Group;
  lamps: { core: MeshBasicMaterial; halo: Sprite }[];
  heat: Sprite;
  dispose: () => void;
}

const HAY_AT = 0.4;
const MEAT_AT = 1.0;
const WOBBLE = { from: 2.0, to: 5.2 };
const HATCH = 5.2;
const CRACKS = [3.4, 4.5, 5.15];
const HOPS = [6.2, 7.3];

function make(): Made {
  const root = new Group();
  const geos: BufferGeometry[] = [];
  const mats: Material[] = [];
  const keep = <G extends BufferGeometry>(g: G) => {
    geos.push(g);
    return g;
  };
  const solid = plantMaterial({
    key: 'look-farm-solid',
    wind: 0,
    windHeight: 1,
    canopy: false,
    doubleSide: true,
  });
  solid.look.value.set(5000, 1, 0, 1);
  mats.push(solid.material);

  // Paths and the pond: flat, lit from above.
  const gb = new Builder();
  const strip = (x0: number, z0: number, x1: number, z1: number, w: number, col: RGB) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const dx = (x1 - x0) / len;
    const dz = (z1 - z0) / len;
    const n = Math.ceil(len / 1.5);
    let prev: number[] = [];
    for (let k = 0; k <= n; k++) {
      const s = (k / n) * len;
      const ww = w / 2 + (hash2(s, x0, 7) - 0.5) * 0.3;
      const cx = x0 + dx * s;
      const cz = z0 + dz * s;
      const row = [
        gb.vertex(cx - dz * ww, 0.04, cz + dx * ww, col, 1),
        gb.vertex(cx + dz * ww, 0.04, cz - dx * ww, col, 1),
      ];
      if (prev.length) gb.quad(prev[1] ?? 0, prev[0] ?? 0, row[1] ?? 0, row[0] ?? 0);
      prev = row;
    }
  };
  strip(0, FARM_HALF + 2, 0, BARN.z + 5, 3.2, PATH);
  strip(-36, 8, 32, 8, 2.6, PATH);
  strip(0, BARN.z - 5, 0, AVIARY.z + AVIARY.r, 2.2, PATH);
  strip(-8, -12, 0, -12, 2, PATH);
  strip(0, -12, 8, -12, 2, PATH);
  strip(GREENHOUSE.x - 4, GREENHOUSE.z, GREENHOUSE.x - 4, 8, 2, PATH);
  // The pond in the long-necks' paddock.
  const pc = V(-34, 0, -6);
  const mid = gb.vertex(pc.x, 0.06, pc.z, WATER, 1);
  const rim: number[] = [];
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const r = 4.2 + Math.sin(a * 3) * 0.5;
    rim.push(
      gb.vertex(
        pc.x + Math.cos(a) * r * 1.3,
        0.06,
        pc.z + Math.sin(a) * r,
        mix(WATER, [0.4, 0.6, 0.6], 0.3),
        1,
      ),
    );
  }
  for (let k = 0; k < 24; k++) gb.tri(mid, rim[(k + 1) % 24] ?? 0, rim[k] ?? 0);
  root.add(new Mesh(keep(gb.geometry(false)), solid.material));

  const b = new Builder();
  const glow = new Builder();
  const glassB = new Builder();
  // The farm's fence with its gate, the paddock fence, the palisade, the aviary.
  railFence(b, { x0: -FARM_HALF, z0: -FARM_HALF, x1: FARM_HALF, z1: FARM_HALF }, 1.3, 2, WOOD, {
    side: 'z1',
    at: 0,
    w: 5,
  });
  railFence(b, DIPLO_PEN, 2.1, 3, PALE, { side: 'x1', at: -12, w: 3.5 });
  palisade(b, REX_PEN, -12);
  for (const s of [-1, 1])
    b.tube(
      [V(s * 2.7, -0.1, FARM_HALF), V(s * 2.7, 4.2, FARM_HALF)],
      0.22,
      0.2,
      7,
      WOOD_DARK,
      0.75,
    );
  block(b, 0, 3.7, FARM_HALF + 0.05, 6.4, 0.9, 0.16, mix(WOOD, PALE, 0.3));
  block(b, 0, 4.3, FARM_HALF, 6.6, 0.18, 0.3, WOOD_DARK);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const p = V(AVIARY.x + Math.cos(a) * AVIARY.r, 0, AVIARY.z + Math.sin(a) * AVIARY.r);
    b.tube([p.clone().setY(-0.1), p.clone().setY(12)], 0.18, 0.14, 7, WOOD_DARK, 0.75);
    const n = V(
      AVIARY.x + Math.cos(a + Math.PI / 3) * AVIARY.r,
      12,
      AVIARY.z + Math.sin(a + Math.PI / 3) * AVIARY.r,
    );
    beam(b, p.clone().setY(12), n, 0.07, WOOD_DARK);
    // Net lines down and across.
    beam(b, p.clone().setY(12), n.clone().setY(3), 0.012, [0.8, 0.78, 0.7]);
    beam(b, n, p.clone().setY(3), 0.012, [0.8, 0.78, 0.7]);
    beam(b, p.clone().setY(3), n.clone().setY(3), 0.02, WOOD_DARK);
    beam(b, p.clone().setY(12), V(AVIARY.x, 13.5, AVIARY.z), 0.012, [0.8, 0.78, 0.7]);
  }
  b.tube([V(AVIARY.x, 0, AVIARY.z), V(AVIARY.x, 13.5, AVIARY.z)], 0.2, 0.14, 7, WOOD_DARK, 0.75);
  for (let k = 0; k < 4; k++) {
    const a = 0.6 + k * 1.6;
    const p = V(
      AVIARY.x + Math.cos(a) * (AVIARY.r - 1.2),
      0,
      AVIARY.z + Math.sin(a) * (AVIARY.r - 1.2),
    );
    b.tube([p, p.clone().setY(8.5)], 0.1, 0.08, 6, WOOD, 0.8);
    const side = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.9);
    beam(b, p.clone().setY(8.4).sub(side), p.clone().setY(8.4).add(side), 0.07, WOOD);
  }
  barn(b, glow);
  platform(b);
  const millHub = mill(b);
  garden(b);
  const heatAt = greenhouse(b, glassB);
  nest(b);
  // Feed: hay troughs at the paddock's edge, the meat slab in the palisade.
  const troughs = [V(-11, 0, -5), V(-11, 0, -19)];
  for (const t of troughs) trough(b, t.x, t.z, Math.PI / 2);
  block(b, 11.5, 0.25, -18, 2.6, 0.5, 1.8, STONE);
  // Signs over the pens, crates, barrels and a cart.
  for (const [px, pz] of [
    [-6.2, 0.5],
    [6.2, 0.5],
  ] as const) {
    b.tube([V(px, 0, pz), V(px, 2.4, pz)], 0.06, 0.05, 5, WOOD_DARK, 0.8);
    block(b, px, 2.2, pz + 0.05, 1.1, 0.6, 0.06, mix(WOOD, PALE, 0.4));
  }
  for (const [px, pz, s] of [
    [7, -24, 0.7],
    [6, -25, 0.55],
    [-6, 12, 0.6],
    [26, 12, 0.6],
  ] as const) {
    block(b, px, s / 2, pz, s, s, s, mix(WOOD, PALE, 0.2), px * 0.3);
    block(b, px, s * 0.45, pz, s + 0.02, 0.05, s + 0.02, WOOD_DARK, px * 0.3);
  }
  for (const [px, pz] of [
    [-5.4, 11],
    [5.5, -9],
  ] as const) {
    b.tube([V(px, 0, pz), V(px, 0.5, pz), V(px, 1, pz)], 0.34, 0.34, 10, WOOD_DARK, 0.8);
    for (const y of [0.18, 0.82])
      b.tube([V(px, y, pz), V(px, y + 0.05, pz)], 0.355, 0.355, 10, IRON, 1);
  }
  // Lanterns along the paths.
  const lampAt = [
    lantern(b, 2.4, 40),
    lantern(b, -2.4, 30),
    lantern(b, 2.4, 20),
    lantern(b, -2.4, 12),
    lantern(b, -14, 10.2),
    lantern(b, 12, 10.2),
    lantern(b, 26, 10.2),
    lantern(b, 2.2, -8),
    lantern(b, -2.4, -30),
  ];
  root.add(new Mesh(keep(faceted(b)), solid.material));

  const glassMat = new MeshLambertMaterial({
    color: new Color(0.7, 0.88, 0.95),
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    side: 2,
  });
  mats.push(glassMat);
  root.add(new Mesh(keep(glassB.geometry(true)), glassMat));
  const darkMat = new MeshBasicMaterial({ vertexColors: true });
  mats.push(darkMat);
  root.add(new Mesh(keep(glow.geometry(false)), darkMat));

  // Signs (emoji).
  for (const [txt, px, py, pz, sc] of [
    ['🦕', -6.2, 2.25, 0.6, 0.5],
    ['🦖', 6.2, 2.25, 0.6, 0.5],
    ['🏡', 0, 3.75, FARM_HALF + 0.25, 0.7],
    ['🥚', GREENHOUSE.x - 4.2, 2.9, GREENHOUSE.z + 2.9, 0.45],
  ] as const) {
    const map = emojiTexture(txt);
    if (!map) continue;
    const m = new SpriteMaterial({ map, transparent: true, depthWrite: false });
    mats.push(m);
    const s = new Sprite(m);
    s.position.set(px, py, pz);
    s.scale.setScalar(sc);
    root.add(s);
  }

  // The windmill's wheel.
  const wb = new Builder();
  wheelGeometry(wb);
  const wheel = new Group();
  wheel.add(new Mesh(keep(faceted(wb)), solid.material));
  wheel.position.copy(millHub);
  root.add(wheel);

  // Hay heaps (drop into the troughs) and the meat (onto the slab).
  const hb = new Builder();
  hb.tube(
    [V(0, 0, -1), V(0, 0.15, -1.1), V(0, 0.32, 0), V(0, 0.15, 1.1), V(0, 0, 1)],
    0.2,
    0.2,
    10,
    HAY,
    0.8,
  );
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7;
    beam(
      hb,
      V(Math.cos(a) * 0.2, 0.25, -0.9 + k * 0.22),
      V(Math.cos(a + 1) * 0.35, 0.45, -0.8 + k * 0.22),
      0.015,
      mix(HAY, [1, 1, 1], 0.2),
    );
  }
  const hayGeo = keep(faceted(hb));
  const hay = troughs.map((t) => {
    const m = new Mesh(hayGeo, solid.material);
    m.position.set(t.x, 0.75, t.z);
    root.add(m);
    return m;
  });
  const mb = new Builder();
  for (let k = 0; k < 3; k++) {
    const p = V((k - 1) * 0.6, 0.2, (k % 2) * 0.3 - 0.15);
    mb.tube(
      [p, p.clone().add(V(0.05, 0.25, 0)), p.clone().add(V(0, 0.4, 0.1))],
      0.28,
      0.15,
      8,
      [0.72, 0.18, 0.16],
      0.8,
    );
    beam(
      mb,
      p.clone().add(V(-0.45, 0.1, 0)),
      p.clone().add(V(0.45, 0.1, 0)),
      0.05,
      [0.95, 0.92, 0.85],
    );
  }
  const meat = new Mesh(keep(faceted(mb)), solid.material);
  meat.position.set(11.5, 0.5, -18);
  root.add(meat);

  // The egg that hatches, its cap, the little one.
  const ebB = new Builder();
  eggHalf(ebB, false);
  const ecB = new Builder();
  eggHalf(ecB, true);
  const egg = new Group();
  egg.position.set(NEST.x + 0.05, 0.15, NEST.z - 0.05);
  const cup = new Mesh(keep(faceted(ebB)), solid.material);
  egg.add(cup);
  const cap = new Mesh(keep(faceted(ecB)), solid.material);
  cap.position.y = 0.45;
  egg.add(cap);
  root.add(egg);
  const bb = new Builder();
  babyGeometry(bb);
  const baby = new Mesh(keep(faceted(bb)), solid.material);
  baby.position.copy(egg.position);
  root.add(baby);

  // Lamps (lit at night), the greenhouse's heat lamp.
  const warm = puffTexture(true);
  const coreGeo = keep(new BoxGeometry(0.13, 0.22, 0.13));
  const lamps = lampAt.map((p) => {
    const core = new MeshBasicMaterial({ color: new Color(0.2, 0.16, 0.1), toneMapped: false });
    mats.push(core);
    const m = new Mesh(coreGeo, core);
    m.position.copy(p);
    root.add(m);
    const hm = new SpriteMaterial({
      map: warm,
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    });
    mats.push(hm);
    const halo = new Sprite(hm);
    halo.position.copy(p);
    halo.scale.setScalar(1.8);
    root.add(halo);
    return { core, halo };
  });
  const heatMat = new SpriteMaterial({
    map: warm,
    color: new Color(1, 0.5, 0.3),
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  mats.push(heatMat);
  const heat = new Sprite(heatMat);
  heat.position.copy(heatAt);
  heat.scale.setScalar(2.6);
  root.add(heat);

  return {
    root,
    hay,
    meat,
    egg,
    cap,
    baby,
    wheel,
    lamps,
    heat,
    dispose: () => {
      for (const g of geos) g.dispose();
      warm.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

/** Poses the farm at show time `t` and live time `now`. */
function pose(m: Made, t: number, now: number): number {
  const night = state.time === 'night' ? 1 : state.time === 'sunset' ? 0.5 : 0;
  // Hay drops in with a little bounce; the meat falls onto the slab.
  const drop = (at: number) => {
    const f = smooth(at, at + 0.35, t);
    const bounce =
      t > at + 0.35 && t < at + 0.7 ? Math.sin(((t - at - 0.35) / 0.35) * Math.PI) * 0.12 : 0;
    return { f, y: (1 - f) * 2.5 + bounce };
  };
  m.hay.forEach((h, k) => {
    const d = drop(HAY_AT + k * 0.2);
    h.scale.setScalar(Math.max(1e-4, d.f > 0 ? 1 : 0));
    h.position.y = 0.75 + d.y;
  });
  const md = drop(MEAT_AT);
  m.meat.scale.setScalar(Math.max(1e-4, md.f > 0 ? 1 : 0));
  m.meat.position.y = 0.5 + md.y;
  // The egg rocks harder and harder, then its cap flies off and the little one pops up.
  const rock = smooth(WOBBLE.from, WOBBLE.to, t);
  const swing = t < HATCH ? Math.sin((t - WOBBLE.from) * (8 + rock * 10)) * rock * 0.3 : 0;
  m.egg.rotation.set(swing * 0.6, 0, swing);
  const fly = Math.max(0, t - HATCH);
  if (fly > 0) {
    m.cap.position.set(fly * 1.1, 0.45 + fly * 2.2 - fly * fly * 4.2, fly * 0.4);
    m.cap.rotation.set(fly * 5, 0, fly * 3);
    m.cap.visible = m.cap.position.y > -0.3;
  } else {
    m.cap.position.set(0, 0.45, 0);
    m.cap.rotation.set(0, 0, 0);
    m.cap.visible = true;
  }
  const pop = smooth(HATCH, HATCH + 0.35, t);
  let hop = 0;
  for (const h of HOPS) if (t > h && t < h + 0.4) hop = Math.sin(((t - h) / 0.4) * Math.PI) * 0.25;
  m.baby.scale.setScalar(Math.max(1e-4, pop * 1.6));
  m.baby.position.set(m.egg.position.x, m.egg.position.y + 0.25 * pop + hop, m.egg.position.z);
  m.baby.rotation.y = 0.6 + Math.sin(now * 1.5) * 0.2 * pop;
  m.wheel.rotation.z = now * 0.9;
  for (const [k, l] of m.lamps.entries()) {
    const f = 0.92 + 0.08 * Math.sin(now * 5 + k * 2);
    l.core.color.setRGB(0.2 + 2.1 * night * f, 0.16 + 1.4 * night * f, 0.1 + 0.6 * night * f);
    l.halo.material.opacity = night * f;
  }
  m.heat.material.opacity = 0.35 + 0.5 * night;
  return t > HATCH + 0.3 ? 1 : 0;
}

export function FarmShow({
  at,
  sound,
}: {
  at: { x: number; y: number; z: number };
  sound: SoundScape;
}) {
  const made = useMemo(() => make(), []);
  useEffect(
    () => () => {
      made.dispose();
    },
    [made],
  );
  useFrame(({ clock }, dt) => {
    const prev = show.t;
    if (show.playing) {
      show.t += Math.min(dt, 0.1);
      if (show.t >= FARM_END) {
        show.t = FARM_END;
        show.playing = false;
      }
    }
    const t = show.t;
    const crossed = (moment: number) => prev < moment && t >= moment && show.playing;
    if (crossed(HAY_AT + 0.35)) sound.play(thudSound, 0.3);
    if (crossed(MEAT_AT + 0.35)) sound.play(thudSound, 0.4);
    for (const c of CRACKS) if (crossed(c)) sound.play(crackleSound, 0.7);
    for (const h of [HATCH + 0.2, ...HOPS]) if (crossed(h)) sound.play(chirpSound, 0.9);
    show.label = pose(made, t, clock.elapsedTime);
  });
  return <primitive object={made.root} position={[at.x, at.y, at.z]} />;
}
