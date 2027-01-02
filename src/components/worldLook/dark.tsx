import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
  type BufferAttribute,
  type Material,
} from 'three';

import { state } from '@/components/jungle/jungleState';
import { fbm, hash2 } from '@/components/jungle/noise';
import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { addFire } from '@/components/three/fireLight';
import { frameState } from '@/components/three/frameState';
import { useShadersFirst } from '@/components/three/shadersFirst';
import { poacherRig } from '@/components/towns/poacher';
import { DinoBody } from '@/components/world/DinoBody';
import type { Captive, CampState } from '@/game/poachers';
import type { City } from '@/game/world3d/landmarks';

import type { SoundScape } from '../biomes/sound';

import { beam, block, cage, faceted, IRON, mix, puffTexture, smooth, V } from './build';
import { show } from './show';
import { chirpSound, clangSound, crackleSound, runSound, shineSound } from './sounds';
import { DARK_END } from './things';

/**
 * The Dark Town, made anew: a square of dark stone walls with crenellations and round corner
 * towers under red cone roofs, a gatehouse with braziers, the citadel in the middle rising to a
 * spire with the red crystal floating over it (seen from far), crooked houses of two storeys
 * with steep slate roofs, lit windows and smoking chimneys along cobbled streets, street lamps,
 * an iron-railed yard with a dead tree and a well. Outside the gate the poachers' camp: patched
 * tents, a fire, crates, and a cage with a little dinosaur in it.
 *
 * "Free them": the poachers start, then run off into the trees; the cage's door falls open; the
 * little dinosaur trots out and hops for joy; the crystal turns from red to white.
 */

const HALF = 12;
const WALL_H = 4.6;
const CAMP = V(-23, 0, -3);
const CITADEL = V(3, 0, 0);

const STONE: RGB = [0.48, 0.44, 0.52];
const STONE_DARK: RGB = [0.34, 0.31, 0.38];
const SLATE: RGB = [0.33, 0.31, 0.4];
const RED_ROOF: RGB = [0.56, 0.16, 0.2];
const TIMBER: RGB = [0.36, 0.26, 0.2];
const PLASTER: RGB = [0.64, 0.58, 0.62];
const COBBLE: RGB = [0.42, 0.4, 0.44];
const CANVAS: RGB = [0.54, 0.46, 0.34];
const PATCH: RGB = [0.42, 0.46, 0.34];
const DINO: RGB = [0.48, 0.74, 0.36];
const WARM: RGB = [1, 0.7, 0.35];

/** Stone blocks in courses between two corners on the ground, `h` high, `t` thick. */
function wall(b: Builder, a: Vector3, e: Vector3, h: number, t: number, seed: number) {
  const along = new Vector3().subVectors(e, a);
  const len = along.length();
  const d = along.clone().divideScalar(len);
  const yaw = Math.atan2(d.x, d.z) + Math.PI / 2;
  const course = 0.55;
  for (let row = 0; row * course < h; row++) {
    const off = row % 2 ? 0.45 : 0;
    for (let s = -off; s < len; s += 0.9) {
      const s0 = Math.max(0, s);
      const s1 = Math.min(len, s + 0.9);
      if (s1 - s0 < 0.05) continue;
      const m = a.clone().addScaledVector(d, (s0 + s1) / 2);
      const k = hash2(s0 * 3 + seed, row, 21);
      block(
        b,
        m.x,
        row * course + course / 2,
        m.z,
        s1 - s0 - 0.03,
        course - 0.03,
        t,
        mix(STONE, STONE_DARK, k * 0.8),
        yaw,
      );
    }
  }
  // Crenellations along the top.
  for (let s = 0.3; s < len - 0.2; s += 1.1) {
    const m = a.clone().addScaledVector(d, s + 0.3);
    block(b, m.x, h + 0.35, m.z, 0.6, 0.7, t, STONE_DARK, yaw);
  }
}

/** A round tower with a cone roof and a lit slit window. */
function tower(
  b: Builder,
  glow: Builder,
  x: number,
  z: number,
  r: number,
  h: number,
  seed: number,
) {
  const sides = 12;
  const rows = Math.round(h / 0.6);
  const ring = (y: number, rr: number, k: number) => {
    const out: number[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const n = 0.05 * fbm(i * 0.7 + seed, k * 0.8, 2, 23);
      const col = mix(STONE, STONE_DARK, (hash2(i + seed, k, 24) * 0.7 + (k % 2) * 0.2) * 0.9);
      out.push(
        b.vertex(
          x + Math.cos(a) * (rr + n),
          y,
          z + Math.sin(a) * (rr + n),
          col,
          0.8 + 0.25 * (y / h),
        ),
      );
    }
    return out;
  };
  let prev = ring(-0.1, r * 1.08, 0);
  for (let k = 1; k <= rows; k++) {
    const next = ring((k / rows) * h, r, k);
    for (let i = 0; i < sides; i++)
      b.quad(prev[i] ?? 0, prev[(i + 1) % sides] ?? 0, next[i] ?? 0, next[(i + 1) % sides] ?? 0);
    prev = next;
  }
  // A jutting rim, then the roof.
  b.tube([V(x, h - 0.1, z), V(x, h + 0.5, z)], r + 0.35, r + 0.35, sides, STONE_DARK, 0.8);
  b.tube(
    [V(x, h + 0.5, z), V(x, h + 0.6, z), V(x, h + 0.6 + r * 2.4, z)],
    r + 0.55,
    0.02,
    sides,
    RED_ROOF,
    0.7,
  );
  b.tube([V(x, h + 0.6 + r * 2.4, z), V(x, h + 1.3 + r * 2.4, z)], 0.04, 0.02, 4, IRON, 1);
  // A slit window looking out.
  const a = hash2(x, z, 25) * Math.PI * 2;
  for (const y of [h * 0.45, h * 0.75]) {
    const c = V(x + Math.cos(a) * (r + 0.02), y, z + Math.sin(a) * (r + 0.02));
    const side = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.12);
    const v = [
      c.clone().sub(side),
      c.clone().add(side),
      c
        .clone()
        .sub(side)
        .setY(y + 0.7),
      c
        .clone()
        .add(side)
        .setY(y + 0.7),
    ].map((p) => glow.vertex(p.x, p.y, p.z, WARM, 1));
    glow.quad(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
  }
}

/** A lit window on a wall facing `n` (unit, horizontal), with a dark frame round it. */
function pane(b: Builder, glow: Builder, c: Vector3, n: Vector3, w: number, h: number, tone = 1) {
  const side = V(-n.z, 0, n.x).multiplyScalar(w / 2);
  const at = c.clone().addScaledVector(n, 0.03);
  const v = [
    at.clone().sub(side),
    at.clone().add(side),
    at
      .clone()
      .sub(side)
      .setY(c.y + h),
    at
      .clone()
      .add(side)
      .setY(c.y + h),
  ].map((p) => glow.vertex(p.x, p.y, p.z, [WARM[0] * tone, WARM[1] * tone, WARM[2] * tone], 1));
  glow.quad(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
  const yaw = Math.atan2(n.x, n.z);
  const f = c.clone().addScaledVector(n, 0.02);
  block(b, f.x, c.y - 0.05, f.z, w + 0.2, 0.1, 0.12, TIMBER, yaw);
  block(b, f.x, c.y + h + 0.05, f.z, w + 0.2, 0.1, 0.12, TIMBER, yaw);
  block(b, f.x, c.y + h / 2, f.z, 0.06, h, 0.08, TIMBER, yaw);
}

interface House {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  yaw: number;
}

/**
 * A crooked town house: a stone ground floor, a timbered upper floor jutting out, a steep slate
 * roof leaning a little, a chimney; windows on its front (towards the street, +z in its frame).
 */
function house(b: Builder, glow: Builder, hs: House, k: number): Vector3 {
  const c = Math.cos(hs.yaw);
  const s = Math.sin(hs.yaw);
  const at = (x: number, y: number, z: number) => V(hs.x + x * c + z * s, y, hs.z - x * s + z * c);
  const g = hs.h * 0.45;
  const base = at(0, g / 2, 0);
  block(
    b,
    base.x,
    base.y,
    base.z,
    hs.w,
    g,
    hs.d,
    mix(STONE, STONE_DARK, hash2(k, 1, 30) * 0.6),
    hs.yaw,
  );
  const up = at(0, g + (hs.h - g) / 2, 0.15);
  block(
    b,
    up.x,
    up.y,
    up.z,
    hs.w + 0.3,
    hs.h - g,
    hs.d + 0.3,
    mix(PLASTER, [0.3, 0.26, 0.3], hash2(k, 2, 30) * 0.6),
    hs.yaw,
  );
  // Timbers on the upper floor's front.
  const fz = hs.d / 2 + 0.3;
  for (let i = 0; i <= 3; i++) {
    const x = -hs.w / 2 - 0.15 + (i / 3) * (hs.w + 0.3);
    beam(b, at(x, g, fz), at(x, hs.h, fz), 0.07, TIMBER);
  }
  beam(b, at(-hs.w / 2 - 0.15, g + 0.05, fz), at(hs.w / 2 + 0.15, g + 0.05, fz), 0.08, TIMBER);
  beam(b, at(-hs.w / 2 - 0.15, g, fz), at(0, hs.h, fz), 0.05, TIMBER);
  // The roof: a steep gable along the front, leaning a touch.
  const lean = (hash2(k, 3, 30) - 0.5) * 0.4;
  const rw = hs.w / 2 + 0.55;
  const rd = hs.d / 2 + 0.6;
  const top = hs.h + hs.d * 0.9;
  const roofCol = k % 3 === 0 ? RED_ROOF : SLATE;
  const r = [
    at(-rw, hs.h, -rd),
    at(rw, hs.h, -rd),
    at(-rw + lean, top, 0),
    at(rw + lean, top, 0),
    at(-rw, hs.h, rd),
    at(rw, hs.h, rd),
  ].map((p, i) => b.vertex(p.x, p.y, p.z, roofCol, i === 2 || i === 3 ? 1 : 0.75));
  b.quad(r[0] ?? 0, r[1] ?? 0, r[2] ?? 0, r[3] ?? 0);
  b.quad(r[2] ?? 0, r[3] ?? 0, r[4] ?? 0, r[5] ?? 0);
  // The gable ends, plastered.
  for (const e of [-1, 1]) {
    const v = [
      at(e * (hs.w / 2 + 0.15), hs.h, -hs.d / 2),
      at(e * (hs.w / 2 + 0.15), hs.h, hs.d / 2 + 0.3),
      at(e * (hs.w / 2 + 0.15) + lean * 0.8, top - 0.3, 0),
    ].map((p) => b.vertex(p.x, p.y, p.z, PLASTER, 0.8));
    b.tri(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
  }
  // A chimney.
  const ch = at(hs.w * 0.3, 0, -hs.d * 0.2);
  block(b, ch.x, top - 0.2, ch.z, 0.5, 2, 0.5, STONE_DARK, hs.yaw);
  // Windows: two down, three up; a door.
  const n = V(s, 0, c);
  for (const x of [-hs.w * 0.3, hs.w * 0.3])
    pane(b, glow, at(x, g * 0.45, hs.d / 2), n, 0.5, 0.7, hash2(k, x, 31) > 0.3 ? 1 : 0.2);
  for (const x of [-hs.w * 0.33, 0, hs.w * 0.33])
    pane(b, glow, at(x, g + 0.5, fz), n, 0.45, 0.65, hash2(k, x, 32) > 0.25 ? 1 : 0.15);
  const door = at(0.05, 0, hs.d / 2 + 0.02);
  block(b, door.x, 0.85, door.z, 0.8, 1.7, 0.06, [0.14, 0.1, 0.08], hs.yaw);
  return at(hs.w * 0.3, top + 0.8, -hs.d * 0.2);
}

/** The houses along the streets: the main one from the gate to the citadel, a cross street. */
const HOUSES: House[] = [
  { x: -8, z: -5.2, w: 3.4, d: 3, h: 5, yaw: 0 },
  { x: -4.2, z: -5.6, w: 3, d: 3.2, h: 5.8, yaw: 0.05 },
  { x: -8.2, z: 5.2, w: 3.6, d: 3, h: 5.4, yaw: Math.PI },
  { x: -4.3, z: 5.5, w: 3, d: 3, h: 6.2, yaw: Math.PI - 0.06 },
  { x: -8.5, z: -9.5, w: 3.2, d: 2.6, h: 4.6, yaw: 0 },
  { x: -4.5, z: 9.6, w: 3.2, d: 2.6, h: 4.8, yaw: Math.PI },
  { x: 8.5, z: -8.5, w: 3, d: 3.2, h: 5.2, yaw: -Math.PI / 2 },
  { x: 8.6, z: 8.2, w: 3, d: 3, h: 5.6, yaw: -Math.PI / 2 },
  { x: 3, z: -9.4, w: 3.6, d: 2.6, h: 4.6, yaw: 0 },
  { x: 2.4, z: 9.4, w: 3.4, d: 2.6, h: 5, yaw: Math.PI },
];

/** The cobbled streets: quads of stones a little apart. */
function streets(b: Builder) {
  const lane = (x0: number, z0: number, x1: number, z1: number, w: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const dx = (x1 - x0) / len;
    const dz = (z1 - z0) / len;
    for (let s = 0; s < len; s += 0.5)
      for (let q = -w / 2; q < w / 2; q += 0.5) {
        const jx = (hash2(s * 7 + x0, q * 5, 40) - 0.5) * 0.08;
        const x = x0 + dx * s - dz * q + jx;
        const z = z0 + dz * s + dx * q;
        block(
          b,
          x,
          0.04,
          z,
          0.44,
          0.08,
          0.44,
          mix(COBBLE, [0.18, 0.17, 0.2], hash2(s, q, 41)),
          Math.atan2(dx, dz),
        );
      }
  };
  lane(-HALF - 2.5, 0, CITADEL.x - 3.8, 0, 3.6);
  lane(-2.2, -HALF + 1, -2.2, HALF - 1, 2.5);
}

/** A street lamp: an iron post with a crook and a lantern. */
function lampPost(b: Builder, x: number, z: number): Vector3 {
  b.tube([V(x, 0, z), V(x, 2.8, z)], 0.07, 0.05, 6, IRON, 0.8);
  b.tube([V(x, 2.8, z), V(x + 0.25, 3.05, z), V(x + 0.5, 2.95, z)], 0.04, 0.03, 5, IRON, 0.9);
  const at = V(x + 0.5, 2.6, z);
  beam(b, at.clone().setY(2.95), at.clone().setY(2.8), 0.01, IRON);
  cage(b, at);
  return at;
}

/** The citadel: a great keep, a tower out of it to a spire, spikes round it, buttresses. */
function citadel(b: Builder, glow: Builder): Vector3 {
  const { x, z } = CITADEL;
  const keepH = 10;
  wall(b, V(x - 3.5, 0, z - 3.5), V(x + 3.5, 0, z - 3.5), keepH, 0.6, 1);
  wall(b, V(x - 3.5, 0, z + 3.5), V(x + 3.5, 0, z + 3.5), keepH, 0.6, 2);
  wall(b, V(x - 3.5, 0, z - 3.5), V(x - 3.5, 0, z + 3.5), keepH, 0.6, 3);
  wall(b, V(x + 3.5, 0, z - 3.5), V(x + 3.5, 0, z + 3.5), keepH, 0.6, 4);
  block(b, x, keepH - 0.2, z, 7, 0.4, 7, STONE_DARK);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    tower(b, glow, x + sx * 3.5, z + sz * 3.5, 1.1, keepH + 2, sx * 3 + sz);
    // A buttress down to the ground on each corner.
    beam(b, V(x + sx * 5.2, 0, z + sz * 5.2), V(x + sx * 4, 6, z + sz * 4), 0.35, STONE_DARK);
  }
  // The great tower.
  const th = 24;
  const sides = 8;
  let prev: number[] = [];
  for (let k = 0; k <= 16; k++) {
    const y = keepH + (k / 16) * (th - keepH);
    const r = 2.3 - (k / 16) * 0.6;
    const ring: number[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + Math.PI / 8;
      const col = mix(STONE, STONE_DARK, hash2(i, k, 50) * 0.8);
      ring.push(b.vertex(x + Math.cos(a) * r, y, z + Math.sin(a) * r, col, 0.75 + 0.3 * (k / 16)));
    }
    if (prev.length)
      for (let i = 0; i < sides; i++)
        b.quad(prev[i] ?? 0, prev[(i + 1) % sides] ?? 0, ring[i] ?? 0, ring[(i + 1) % sides] ?? 0);
    prev = ring;
  }
  // Spikes round its top and the spire.
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / 8;
    const p = V(x + Math.cos(a) * 1.75, th, z + Math.sin(a) * 1.75);
    b.tube(
      [p, p.clone().add(V(Math.cos(a) * 0.5, 2.2, Math.sin(a) * 0.5))],
      0.28,
      0.02,
      5,
      STONE_DARK,
      0.8,
    );
  }
  b.tube(
    [V(x, th - 0.2, z), V(x, th + 1.5, z), V(x, th + 6.5, z)],
    1.7,
    0.05,
    sides,
    RED_ROOF,
    0.7,
  );
  // Windows up the tower, lit.
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7;
    const y = keepH + 2 + k * 3;
    const r = 2.3 - ((y - keepH) / (th - keepH)) * 0.6;
    const n = V(Math.cos(a), 0, Math.sin(a));
    const v = [-0.25, 0.25].flatMap((sx) =>
      [0, 1.1].map((sy) =>
        n
          .clone()
          .multiplyScalar(r + 0.03)
          .add(V(x - n.z * sx, y + sy, z + n.x * sx)),
      ),
    );
    const q = v.map((p) => glow.vertex(p.x, p.y, p.z, WARM, 1));
    glow.quad(q[0] ?? 0, q[2] ?? 0, q[1] ?? 0, q[3] ?? 0);
  }
  // The great door to the street, with a lit window over it.
  block(b, x - 3.75, 1.6, z, 0.3, 3.2, 2.2, [0.12, 0.09, 0.08], 0);
  pane(b, glow, V(x - 3.85, 5, z), V(-1, 0, 0), 1.2, 1.4);
  return V(x, th + 8.5, z);
}

/** The gatehouse: two square towers, an arch beam, a raised portcullis, two braziers. */
function gatehouse(b: Builder, glow: Builder): Vector3[] {
  const x = -HALF;
  for (const sz of [-1, 1]) {
    const z = sz * 2.9;
    wall(b, V(x - 1.4, 0, z - 1.2), V(x + 1.2, 0, z - 1.2), 7, 0.5, 5 + sz);
    wall(b, V(x - 1.4, 0, z + 1.2), V(x + 1.2, 0, z + 1.2), 7, 0.5, 6 + sz);
    wall(b, V(x - 1.4, 0, z - 1.2), V(x - 1.4, 0, z + 1.2), 7, 0.5, 7 + sz);
    b.tube([V(x - 0.1, 7, z), V(x - 0.1, 7.2, z), V(x - 0.1, 10, z)], 2.1, 0.03, 4, RED_ROOF, 0.7);
    pane(b, glow, V(x - 1.7, 4.4, z), V(-1, 0, 0), 0.4, 0.9);
  }
  // The arch over the opening and the iron grid, raised.
  block(b, x - 0.1, 5.2, 0, 2.6, 1.6, 3.4, STONE_DARK);
  for (let k = -3; k <= 3; k++)
    beam(b, V(x - 0.5, 3.4, k * 0.27), V(x - 0.5, 5, k * 0.27), 0.04, IRON);
  for (const y of [3.6, 4.2, 4.8]) beam(b, V(x - 0.5, y, -0.95), V(x - 0.5, y, 0.95), 0.03, IRON);
  for (let k = -2; k <= 2; k++)
    beam(b, V(x - 0.5, 3.4, k * 0.4), V(x - 0.5, 3.1, k * 0.4), 0.025, IRON);
  // Braziers on posts before it.
  return [-1, 1].map((sz) => {
    const p = V(x - 2.3, 0, sz * 2.2);
    b.tube([p, p.clone().setY(1.5)], 0.08, 0.06, 6, IRON, 0.8);
    b.tube([p.clone().setY(1.5), p.clone().setY(1.85)], 0.15, 0.38, 8, IRON, 0.8);
    return p.clone().setY(1.95);
  });
}

/** An iron-railed yard with a dead tree and a well. */
function yard(b: Builder) {
  const c = V(7, 0, -2);
  const w = 3.2;
  const d = 5;
  const rail = (a: Vector3, e: Vector3) => {
    const len = a.distanceTo(e);
    for (let s = 0; s <= len; s += 0.25) {
      const p = a.clone().lerp(e, s / len);
      beam(b, p, p.clone().setY(1.2), 0.02, IRON);
      b.tube([p.clone().setY(1.2), p.clone().setY(1.38)], 0.04, 0.005, 4, IRON, 1);
    }
    for (const y of [0.2, 1.05]) beam(b, a.clone().setY(y), e.clone().setY(y), 0.025, IRON);
  };
  const c0 = c.clone().add(V(-w / 2, 0, -d / 2));
  const c1 = c.clone().add(V(w / 2, 0, -d / 2));
  const c2 = c.clone().add(V(w / 2, 0, d / 2));
  const c3 = c.clone().add(V(-w / 2, 0, d / 2));
  rail(c0, c1);
  rail(c1, c2);
  rail(c2, c3);
  rail(c3, c0.clone().add(V(0, 0, 1.4)));
  // The dead tree: a crooked trunk with bare branches.
  const t = c.clone().add(V(0.3, 0, -1));
  const trunk = [
    t,
    t.clone().add(V(0.1, 1.2, 0)),
    t.clone().add(V(-0.2, 2.4, 0.1)),
    t.clone().add(V(0.1, 3.6, -0.1)),
  ];
  b.tube(trunk, 0.22, 0.08, 6, [0.18, 0.15, 0.14], 0.7);
  for (let k = 0; k < 7; k++) {
    const from = trunk[1 + (k % 3)] ?? t;
    const a = k * 2.1;
    const to = from
      .clone()
      .add(V(Math.cos(a) * 1.3, 0.8 + hash2(k, 1, 60) * 0.6, Math.sin(a) * 1.3));
    b.tube(
      [
        from,
        from
          .clone()
          .lerp(to, 0.5)
          .add(V(0, 0.15, 0)),
        to,
      ],
      0.07,
      0.015,
      4,
      [0.18, 0.15, 0.14],
      0.8,
    );
  }
  // The well.
  const wl = c.clone().add(V(-0.4, 0, 1.4));
  b.tube([wl.clone().setY(-0.1), wl.clone().setY(0.8)], 0.7, 0.7, 10, STONE, 0.75);
  for (const sx of [-0.6, 0.6])
    beam(b, wl.clone().add(V(sx, 0.7, 0)), wl.clone().add(V(sx, 2, 0)), 0.06, TIMBER);
  b.tube(
    [wl.clone().add(V(-0.75, 2, 0)), wl.clone().add(V(0.75, 2, 0))],
    0.07,
    0.07,
    6,
    TIMBER,
    0.8,
  );
  const roof = [
    V(-1, 1.95, -0.7),
    V(1, 1.95, -0.7),
    V(-1, 2.6, 0),
    V(1, 2.6, 0),
    V(-1, 1.95, 0.7),
    V(1, 1.95, 0.7),
  ].map((p) => b.vertex(wl.x + p.x, p.y, wl.z + p.z, SLATE, 0.85));
  b.quad(roof[0] ?? 0, roof[1] ?? 0, roof[2] ?? 0, roof[3] ?? 0);
  b.quad(roof[2] ?? 0, roof[3] ?? 0, roof[4] ?? 0, roof[5] ?? 0);
}

/** A patched tent of the poachers. */
function poacherTent(b: Builder, x: number, z: number, yaw: number, size: number) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const at = (px: number, py: number, pz: number) =>
    V(x + px * c + pz * s, py, z - px * s + pz * c);
  const L = 2.8 * size;
  const W = 2.4 * size;
  const H = 1.9 * size;
  const N = 6;
  const rows: number[][] = [];
  for (let i = 0; i <= N; i++) {
    const zz = -L / 2 + (i / N) * L;
    const row: number[] = [];
    for (let k = -4; k <= 4; k++) {
      const a = k / 4;
      const sag = 0.08 * Math.sin(Math.PI * Math.abs(a));
      const p = at((a * W) / 2, Math.max(0, H * (1 - Math.abs(a)) - sag), zz);
      const patch = hash2(i, k, 70) > 0.82;
      row.push(
        b.vertex(
          p.x,
          p.y,
          p.z,
          patch ? PATCH : mix(CANVAS, [0.2, 0.17, 0.13], hash2(i, k, 71) * 0.4),
          0.8 + 0.2 * (1 - Math.abs(a)),
        ),
      );
    }
    rows.push(row);
  }
  for (let i = 0; i < N; i++)
    for (let k = 0; k < 8; k++)
      b.quad(
        rows[i]?.[k] ?? 0,
        rows[i]?.[k + 1] ?? 0,
        rows[i + 1]?.[k] ?? 0,
        rows[i + 1]?.[k + 1] ?? 0,
      );
  for (const e of [-1, 1]) {
    const v = [at(-W / 2, 0, (e * L) / 2), at(W / 2, 0, (e * L) / 2), at(0, H, (e * L) / 2)].map(
      (p) => b.vertex(p.x, p.y, p.z, e > 0 ? [0.1, 0.08, 0.06] : CANVAS, 0.8),
    );
    b.tri(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
    beam(b, at(0, 0, (e * (L + 0.2)) / 2), at(0, H + 0.25, (e * (L + 0.2)) / 2), 0.04, TIMBER);
  }
}

/** The cage's fixed part (floor, roof, three sides of bars); its door apart. */
function cageGeometry(b: Builder) {
  const w = 2.2;
  const d = 1.8;
  const h = 1.8;
  block(b, 0, 0.08, 0, w + 0.2, 0.16, d + 0.2, [0.25, 0.2, 0.16]);
  block(b, 0, h, 0, w + 0.2, 0.1, d + 0.2, IRON);
  for (let k = 0; k <= 8; k++) {
    const x = -w / 2 + (k / 8) * w;
    beam(b, V(x, 0.15, -d / 2), V(x, h, -d / 2), 0.025, IRON);
  }
  for (const sx of [-1, 1])
    for (let k = 0; k <= 6; k++) {
      const z = -d / 2 + (k / 6) * d;
      beam(b, V((sx * w) / 2, 0.15, z), V((sx * w) / 2, h, z), 0.025, IRON);
    }
  for (const y of [0.9]) {
    beam(b, V(-w / 2, y, -d / 2), V(w / 2, y, -d / 2), 0.03, IRON);
    beam(b, V(-w / 2, y, -d / 2), V(-w / 2, y, d / 2), 0.03, IRON);
    beam(b, V(w / 2, y, -d / 2), V(w / 2, y, d / 2), 0.03, IRON);
  }
}

/** The door: bars hinged at the bottom, built standing (it falls forward, about x). */
function doorGeometry(b: Builder) {
  const w = 2.2;
  const h = 1.65;
  for (let k = 0; k <= 8; k++) {
    const x = -w / 2 + (k / 8) * w;
    beam(b, V(x, 0, 0), V(x, h, 0), 0.025, IRON);
  }
  for (const y of [0.05, 0.85, h]) beam(b, V(-w / 2, y, 0), V(w / 2, y, 0), 0.03, IRON);
  block(b, 0.85, 0.85, 0.05, 0.15, 0.2, 0.08, [0.5, 0.45, 0.3]);
}

/** A little long-necked dinosaur, sitting low (its legs apart for the trot). */
function dinoGeometry(b: Builder) {
  const belly = mix(DINO, [1, 1, 0.8], 0.35);
  const body: [number, number, number][] = [
    [-0.75, 0.5, 0.04],
    [-0.45, 0.52, 0.18],
    [-0.1, 0.55, 0.3],
    [0.25, 0.58, 0.3],
    [0.5, 0.62, 0.22],
    [0.72, 0.82, 0.13],
    [0.88, 1.12, 0.1],
    [0.98, 1.35, 0.09],
  ];
  const sides = 10;
  const rows: number[][] = [];
  for (const [z, y, r] of body) {
    const row: number[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const down = Math.sin(a) < -0.3;
      row.push(
        b.vertex(
          Math.cos(a) * r,
          y + Math.sin(a) * r * 0.9,
          z,
          down ? belly : DINO,
          0.8 + 0.25 * Math.max(0, Math.sin(a)),
        ),
      );
    }
    rows.push(row);
  }
  for (let i = 0; i < rows.length - 1; i++)
    for (let k = 0; k < sides; k++)
      b.quad(
        rows[i]?.[k] ?? 0,
        rows[i]?.[(k + 1) % sides] ?? 0,
        rows[i + 1]?.[k] ?? 0,
        rows[i + 1]?.[(k + 1) % sides] ?? 0,
      );
  // The tail to a point behind.
  b.tube([V(0, 0.5, -0.75), V(0, 0.42, -1.1), V(0.08, 0.3, -1.5)], 0.06, 0.01, 6, DINO, 0.85);
  // The head: round, with a little snout and two shining eyes.
  b.tube([V(0, 1.36, 0.95), V(0, 1.42, 1.08), V(0, 1.38, 1.28)], 0.15, 0.08, 8, DINO, 0.9);
  for (const sx of [-1, 1]) {
    block(b, sx * 0.12, 1.47, 1.12, 0.05, 0.07, 0.07, [0.05, 0.05, 0.05]);
    block(b, sx * 0.125, 1.49, 1.135, 0.02, 0.025, 0.02, [1, 1, 1]);
  }
  // Back spots.
  for (let k = 0; k < 4; k++)
    block(
      b,
      0,
      0.84 - k * 0.02,
      -0.3 + k * 0.25,
      0.12,
      0.03,
      0.12,
      mix(DINO, [0.1, 0.3, 0.1], 0.5),
    );
}

function legGeometry(b: Builder, r: number) {
  b.tube([V(0, 0, 0), V(0, -0.3, 0.02), V(0, -0.5, 0)], r, r * 0.85, 6, DINO, 0.8);
}

interface Runner {
  g: Group;
  legs: Group[];
  arms: Group[];
  from: Vector3;
  dir: Vector3;
  face: number;
}

interface Made {
  root: Group;
  runners: Runner[];
  door: Group;
  dino: Group;
  dinoLegs: Group[];
  crystal: Mesh;
  crystalMat: MeshBasicMaterial;
  crystalHalo: Sprite;
  crystalAt: Vector3;
  windows: MeshBasicMaterial;
  /** All the lamps' cores one set of copies, their halos one cloud of points. */
  lampCount: number;
  cores: InstancedMesh;
  halos: Points;
  /** All the braziers' (and the camp fire's) flames one set of copies; the camp's two last. */
  flames: InstancedMesh;
  flameAt: Vector3[];
  /** The camp fire is out (its camp freed). */
  campOut: boolean;
  fireLight: PointLight;
  smoke: Points;
  chimneys: Vector3[];
  campFire: Vector3;
  cageAt: Vector3;
  dispose: () => void;
}

/** The poachers by the fire: where (from the camp's middle), facing, and the way they run. */
const POACHERS = [
  [1.8, 0.4, -1.9, -0.8, -0.6],
  [-0.6, -0.9, 0.8, -1, 0.35],
  [1.4, 2.2, -2.6, -0.6, -1],
] as const;

const SMOKE_PER = 8;
const FLEE = { start: 0.6, run: 1.0, gone: 4.6 };
const DOOR = { at: 2.2, down: 2.6 };
const WALK = { from: 3.0, to: 6.4 };
const HOPS = [5.3, 6.6];
const SHINE = { from: 6.8, to: 8.3 };

interface MakeOpts {
  /** The walled town with its towers, houses, citadel and crystal. */
  town: boolean;
  /** The poachers' camp (tents, fire, crates, cage, poachers). */
  camp: boolean;
  /** The showcase's little dinosaur in the cage (the game puts its captives in themselves). */
  dino: boolean;
  /** A point light of its own at the fire (the game shares one for all fires). */
  light: boolean;
  /** Where the camp is, in the made thing's own space. */
  campAt: Vector3;
}

const SHOWCASE: MakeOpts = { town: true, camp: true, dino: true, light: true, campAt: CAMP };

function make(o: MakeOpts = SHOWCASE): Made {
  const C = o.campAt;
  const root = new Group();
  const geos: BufferGeometry[] = [];
  const mats: Material[] = [];
  const keep = <G extends BufferGeometry>(g: G) => {
    geos.push(g);
    return g;
  };
  const solid = plantMaterial({
    key: 'look-dark-solid',
    wind: 0,
    windHeight: 1,
    canopy: false,
    doubleSide: true,
  });
  solid.look.value.set(5000, 1, 0, 1);
  mats.push(solid.material);

  const b = new Builder();
  const glow = new Builder();
  let braziers: Vector3[] = [];
  let crystalAt = V(0, -100, 0);
  let chimneys: Vector3[] = [];
  let lampAt: Vector3[] = [];
  if (o.town) {
    // The walls, with a gap for the gate on the -x side.
    wall(b, V(-HALF, 0, -HALF), V(HALF, 0, -HALF), WALL_H, 1, 11);
    wall(b, V(-HALF, 0, HALF), V(HALF, 0, HALF), WALL_H, 1, 12);
    wall(b, V(HALF, 0, -HALF), V(HALF, 0, HALF), WALL_H, 1, 13);
    wall(b, V(-HALF, 0, -HALF), V(-HALF, 0, -4.1), WALL_H, 1, 14);
    wall(b, V(-HALF, 0, 4.1), V(-HALF, 0, HALF), WALL_H, 1, 15);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const)
      tower(b, glow, sx * HALF, sz * HALF, 1.7, 7.5, sx * 5 + sz * 2);
    braziers = gatehouse(b, glow);
    crystalAt = citadel(b, glow);
    streets(b);
    chimneys = HOUSES.map((hs, k) => house(b, glow, hs, k));
    lampAt = [
      lampPost(b, -10, -2.3),
      lampPost(b, -6.2, 2.3),
      lampPost(b, -3.6, -2.3),
      lampPost(b, -0.8, 2.3),
      lampPost(b, -2.2 + 1.6, -7),
      lampPost(b, -2.2 - 1.6, 7.5),
    ];
    yard(b);
  }
  const fire = C.clone().add(V(0.5, 0, 0.6));
  if (o.camp) {
    // The poachers' camp before the gate: tents, a fire ring, crates and a barrel.
    poacherTent(b, C.x - 3.2, C.z - 2.4, 0.5, 1);
    poacherTent(b, C.x - 4, C.z + 2.6, 2.4, 0.85);
    poacherTent(b, C.x + 0.5, C.z - 4.6, 0.2, 0.9);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      const p = fire.clone().add(V(Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6));
      b.tube(
        [p.clone().setY(-0.02), p.clone().setY(0.12), p.clone().setY(0.2)],
        0.16,
        0.08,
        6,
        mix(STONE, [0.15, 0.15, 0.15], hash2(k, 3, 80)),
        0.75,
      );
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      b.tube(
        [
          fire.clone().add(V(Math.cos(a) * 0.4, 0.02, Math.sin(a) * 0.4)),
          fire.clone().add(V(0, 0.6, 0)),
        ],
        0.06,
        0.035,
        5,
        [0.25, 0.17, 0.1],
        0.5,
      );
    }
    for (const [dx, dz, s, y] of [
      [2.6, -1.6, 0.6, 0.2],
      [3.1, -1, 0.5, -0.3],
      [2.8, -1.3, 0.45, 0.6],
    ] as const) {
      const p = C.clone().add(V(dx, 0, dz));
      block(b, p.x, s / 2, p.z, s, s, s, [0.4, 0.28, 0.17], y);
    }
    b.tube(
      [
        C.clone().add(V(-1, 0, -3.4)),
        C.clone().add(V(-1, 0.5, -3.4)),
        C.clone().add(V(-1, 1, -3.4)),
      ],
      0.32,
      0.32,
      10,
      [0.32, 0.22, 0.14],
      0.8,
    );
  }
  root.add(new Mesh(keep(faceted(b)), solid.material));

  // Windows: one warm, unlit shape, dim by day and bright at night.
  const windows = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  mats.push(windows);
  root.add(new Mesh(keep(glow.geometry(false)), windows));

  // The cage, its door and the little dinosaur.
  const cagePos = C.clone().add(V(-1.2, 0, 2.6));
  const cg = new Builder();
  cageGeometry(cg);
  const cageMesh = new Mesh(keep(faceted(cg)), solid.material);
  cageMesh.position.copy(cagePos);
  cageMesh.rotation.y = Math.PI / 2;
  if (o.camp) root.add(cageMesh);
  const dg = new Builder();
  doorGeometry(dg);
  const door = new Group();
  door.add(new Mesh(keep(faceted(dg)), solid.material));
  door.position.copy(cagePos).add(V(0.9, 0.15, 0));
  door.rotation.y = Math.PI / 2;
  if (o.camp) root.add(door);
  const db = new Builder();
  dinoGeometry(db);
  const dino = new Group();
  dino.add(new Mesh(keep(faceted(db)), solid.material));
  const lb = new Builder();
  legGeometry(lb, 0.07);
  const legGeo = keep(faceted(lb));
  const dinoLegs = (
    [
      [-0.16, 0.48, -0.4],
      [0.16, 0.48, -0.4],
      [-0.16, 0.52, 0.35],
      [0.16, 0.52, 0.35],
    ] as const
  ).map(([x, y, z]) => {
    const g = new Group();
    g.position.set(x, y, z);
    g.add(new Mesh(legGeo, solid.material));
    dino.add(g);
    return g;
  });
  dino.position.copy(cagePos);
  dino.rotation.y = Math.PI / 2;
  dino.scale.setScalar(0.85);
  if (o.camp && o.dino) root.add(dino);

  // Three poachers by the fire.
  const runners: Runner[] = (o.camp ? POACHERS : []).map(([dx, dz, face, rx, rz], k) => {
    const { g, legs, arms } = poacherRig(solid.material, k);
    const from = C.clone().add(V(dx, 0, dz));
    g.position.copy(from);
    g.rotation.y = face;
    root.add(g);
    return { g, legs, arms, from, dir: V(rx, 0, rz).normalize(), face };
  });

  // The crystal over the spire, its glow; the lamps, the braziers and the fire.
  const crystalMat = new MeshBasicMaterial({
    color: new Color(2.4, 0.15, 0.25),
    toneMapped: false,
  });
  mats.push(crystalMat);
  const crystal = new Mesh(keep(new OctahedronGeometry(1.1)), crystalMat);
  crystal.position.copy(crystalAt);
  crystal.scale.set(1, 1.5, 1);
  if (o.town) root.add(crystal);
  const warmTex = puffTexture(true);
  const haloMat = new SpriteMaterial({
    map: warmTex,
    color: new Color(1, 0.15, 0.2),
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  mats.push(haloMat);
  const crystalHalo = new Sprite(haloMat);
  crystalHalo.position.copy(crystalAt);
  crystalHalo.scale.setScalar(9);
  if (o.town) root.add(crystalHalo);

  const coreGeo = keep(new BoxGeometry(0.13, 0.22, 0.13));
  const lampHalo = new SpriteMaterial({
    map: warmTex,
    color: new Color(1, 0.55, 0.3),
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  mats.push(lampHalo);
  const one = new Object3D();
  const coreMat = new MeshBasicMaterial({ toneMapped: false });
  mats.push(coreMat);
  const cores = new InstancedMesh(coreGeo, coreMat, Math.max(1, lampAt.length));
  cores.count = lampAt.length;
  lampAt.forEach((p, k) => {
    one.position.copy(p);
    one.updateMatrix();
    cores.setMatrixAt(k, one.matrix);
    cores.setColorAt(k, new Color(2.2, 1.2, 0.5));
  });
  // (An empty set would still cost a draw.)
  if (lampAt.length > 0) root.add(cores);
  // Halos as points: a point's size is twice a sprite's for the same look.
  const haloPoints = (at: Vector3[], size: number, dynamic: boolean) => {
    const g = keep(new BufferGeometry());
    g.setAttribute(
      'position',
      new Float32BufferAttribute(
        at.flatMap((p) => [p.x, p.y, p.z]),
        3,
      ),
    );
    const c = new Float32BufferAttribute(
      at.flatMap(() => [1, 0.55, 0.3]),
      3,
    );
    if (dynamic) c.setUsage(DynamicDrawUsage);
    g.setAttribute('color', c);
    const mat = new PointsMaterial({
      map: warmTex,
      size: size * 2,
      vertexColors: true,
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    });
    mats.push(mat);
    const pts = new Points(g, mat);
    if (at.length > 0) root.add(pts);
    return pts;
  };
  const halos = haloPoints(lampAt, 1.8, true);
  const flameGeo = keep(new ConeGeometry(0.2, 0.8, 7, 1, true));
  const flameMat = new MeshBasicMaterial({
    color: new Color(2.2, 0.9, 0.25),
    transparent: true,
    opacity: 0.85,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  mats.push(flameMat);
  const fires = [...braziers, ...(o.camp ? [fire.clone().setY(0.15)] : [])];
  const flameAt = fires.flatMap((p) =>
    [0, 1].map((k) => p.clone().add(V((k - 0.5) * 0.12, 0.35, 0))),
  );
  const flames = new InstancedMesh(flameGeo, flameMat, Math.max(1, flameAt.length));
  flames.count = flameAt.length;
  flames.instanceMatrix.setUsage(DynamicDrawUsage);
  flames.frustumCulled = false;
  if (flameAt.length > 0) root.add(flames);
  if (fires.length > 0)
    haloPoints(
      fires.map((p) => p.clone().add(V(0, 0.4, 0))),
      2.6,
      false,
    );
  const fireLight = new PointLight(new Color(1, 0.55, 0.3), 4, 10, 1.6);
  fireLight.position.copy(fire).setY(1.1);
  if (o.light && o.camp) root.add(fireLight);

  // Smoke from the chimneys and the camp fire.
  const sources = [...chimneys, ...(o.camp ? [fire.clone().setY(0.8)] : [])];
  const count = sources.length * SMOKE_PER;
  const sg = keep(new BufferGeometry());
  sg.setAttribute(
    'position',
    new Float32BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage),
  );
  sg.setAttribute(
    'color',
    new Float32BufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage),
  );
  const smokeMat = new PointsMaterial({
    map: puffTexture(false),
    size: 1.4,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  mats.push(smokeMat);
  const smoke = new Points(sg, smokeMat);
  smoke.frustumCulled = false;
  root.add(smoke);

  return {
    root,
    runners,
    door,
    dino,
    dinoLegs,
    crystal,
    crystalMat,
    crystalHalo,
    crystalAt,
    windows,
    lampCount: lampAt.length,
    cores,
    halos,
    flames,
    flameAt,
    campOut: false,
    fireLight,
    smoke,
    chimneys: sources,
    campFire: fire,
    cageAt: cagePos,
    dispose: () => {
      for (const g of geos) g.dispose();
      warmTex.dispose();
      smokeMat.map?.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

const tmp = new Vector3();

const tint = new Color();
const flameOne = new Object3D();

/** Poses the town at show time `t` and live time `now` (flames, smoke). */
function pose(
  m: Made,
  t: number,
  now: number,
  night = state.time === 'night' ? 1 : state.time === 'sunset' ? 0.7 : 0.5,
) {
  m.windows.color.setScalar(0.25 + 1.1 * night);
  // The poachers: by the fire, then a start, then off they run and are gone.
  for (const [k, r] of m.runners.entries()) {
    const jump = Math.max(0, Math.sin(Math.PI * smooth(FLEE.start, FLEE.start + 0.35, t)));
    const run = Math.max(0, t - FLEE.run - k * 0.15);
    const speed = 5.5;
    const ease = Math.min(run, 0.6);
    const dist = run > 0 ? speed * (run - ease / 2) : 0;
    tmp.copy(r.from).addScaledVector(r.dir, dist);
    const stride = run > 0 ? Math.sin(run * 13) : Math.sin(now * 1.3 + k) * 0.05;
    r.g.position.set(tmp.x, jump * 0.35 + (run > 0 ? Math.abs(stride) * 0.12 : 0), tmp.z);
    const runFace = Math.atan2(r.dir.x, r.dir.z);
    const turn = smooth(FLEE.start + 0.1, FLEE.run + 0.2, t);
    r.g.rotation.y = r.face + (runFace - r.face) * turn;
    r.g.rotation.x = run > 0 ? 0.25 : 0;
    const legs = run > 0 ? 0.9 : 0;
    r.legs[0]?.rotation.set(stride * legs, 0, 0);
    r.legs[1]?.rotation.set(-stride * legs, 0, 0);
    const arm = run > 0 ? 1.1 : jump * 2.6;
    r.arms[0]?.rotation.set(run > 0 ? -stride * arm : -arm, 0, run > 0 ? 0 : 0.3 * jump);
    r.arms[1]?.rotation.set(run > 0 ? stride * arm : -arm, 0, run > 0 ? 0 : -0.3 * jump);
    const gone = 1 - smooth(FLEE.gone - 0.5 + k * 0.15, FLEE.gone + k * 0.15, t);
    r.g.scale.setScalar(Math.max(1e-4, gone));
  }
  // The cage's door falls open with a little bounce.
  const fall = smooth(DOOR.at, DOOR.down, t);
  const bounce = t > DOOR.down ? Math.sin(Math.min(1, (t - DOOR.down) / 0.35) * Math.PI) * 0.12 : 0;
  m.door.rotation.set(0, Math.PI / 2, 0);
  m.door.rotateX(fall * (Math.PI / 2) - bounce);
  // The little dinosaur trots out and hops for joy.
  const walk = smooth(WALK.from, WALK.to, t);
  const base = m.door.position;
  const sx = base.x - 0.9 + walk * 4.6;
  let hop = 0;
  for (const h of HOPS)
    if (t > h && t < h + 0.45) hop = Math.sin(((t - h) / 0.45) * Math.PI) * 0.45;
  const moving = t > WALK.from && t < WALK.to;
  const step = moving ? Math.sin((t - WALK.from) * 14) : 0;
  m.dino.position.set(sx, hop + (moving ? Math.abs(step) * 0.04 : 0), base.z + walk * 0.8);
  m.dino.rotation.set(0, Math.PI / 2 - walk * 0.2, 0);
  m.dinoLegs.forEach((l, k) => {
    l.rotation.x = (k % 2 === 0 ? 1 : -1) * (k < 2 ? 1 : -1) * step * 0.5;
  });
  // The crystal: red, then white.
  const white = smooth(SHINE.from, SHINE.to, t);
  const pulse =
    1 + 0.25 * Math.sin(Math.PI * smooth(SHINE.from, SHINE.to, t)) + 0.05 * Math.sin(now * 2);
  m.crystalMat.color.setRGB(
    2.4 * pulse,
    (0.15 + 2.1 * white) * pulse,
    (0.25 + 2.1 * white) * pulse,
  );
  m.crystalHalo.material.color.setRGB(1, 0.15 + 0.85 * white, 0.2 + 0.8 * white);
  m.crystalHalo.scale.setScalar(9 * pulse);
  m.crystal.rotation.y = now * 0.4;
  m.crystal.position.y = m.crystalAt.y + Math.sin(now * 0.8) * 0.3;
  m.crystalHalo.position.y = m.crystal.position.y;
  // Lamps and flames.
  const hc = m.halos.geometry.getAttribute('color') as BufferAttribute;
  for (let k = 0; k < m.lampCount; k++) {
    const f = 0.9 + 0.1 * Math.sin(now * 6 + k * 2);
    tint.setRGB(2.2 * f, 1.2 * f, 0.5 * f);
    m.cores.setColorAt(k, tint);
    // The halo's size came with night; as added light, its brightness does the same.
    const a = (0.6 + 0.4 * night) * f;
    hc.setXYZ(k, a, 0.55 * a, 0.3 * a);
  }
  if (m.cores.instanceColor) m.cores.instanceColor.needsUpdate = true;
  hc.needsUpdate = true;
  const n = m.flameAt.length;
  m.flameAt.forEach((p, k) => {
    // The camp fire is out once the camp is free (its two flames are the last).
    const out = m.campOut && k >= n - 2;
    const sc = out ? 1e-4 : 0.9 + 0.25 * Math.sin(now * (9 + k) + k * 1.3);
    flameOne.position.copy(p);
    flameOne.scale.set(sc, sc * (1 + 0.3 * Math.sin(now * 12 + k)), sc);
    flameOne.updateMatrix();
    m.flames.setMatrixAt(k, flameOne.matrix);
  });
  m.flames.instanceMatrix.needsUpdate = true;
  m.fireLight.intensity = 4 * (0.85 + 0.15 * Math.sin(now * 11));
  const sp = m.smoke.geometry.getAttribute('position') as BufferAttribute;
  const sc = m.smoke.geometry.getAttribute('color') as BufferAttribute;
  m.chimneys.forEach((c, j) => {
    for (let i = 0; i < SMOKE_PER; i++) {
      const n = j * SMOKE_PER + i;
      const f = (now * 0.1 + i / SMOKE_PER + j * 0.37) % 1;
      sp.setXYZ(
        n,
        c.x + f * f * 2.5 + Math.sin(n * 2.3 + now * 0.5) * 0.2 * f,
        c.y + f * 5,
        c.z + f * 0.8,
      );
      const g = 0.3 + 0.12 * hash2(n, 1, 90);
      sc.setXYZW(n, g, g * 0.95, g * 1.05, 0.5 * Math.sin(Math.PI * f));
    }
  });
  sp.needsUpdate = true;
  sc.needsUpdate = true;
}

export function DarkShow({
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
      if (show.t >= DARK_END) {
        show.t = DARK_END;
        show.playing = false;
      }
    }
    const t = show.t;
    const crossed = (moment: number) => prev < moment && t >= moment && show.playing;
    if (crossed(FLEE.run)) sound.play(runSound, 0.8);
    if (crossed(DOOR.down)) sound.play(clangSound, 0.8);
    if (crossed(0.2)) sound.play(crackleSound, 0.5);
    for (const h of HOPS) if (crossed(h)) sound.play(chirpSound, 0.8);
    if (crossed(SHINE.from)) sound.play(shineSound, 0.8);
    show.label = 0;
    pose(made, t, clock.elapsedTime);
  });
  return <primitive object={made.root} position={[at.x, at.y, at.z]} />;
}

/** A camp's moment in the game: 0 before it is freed, then the flight runs on to its end. */
interface CampClock {
  t: number;
  wasFreed: boolean;
}

function gameDarkFrame(
  m: Made,
  c: CampClock,
  freed: boolean,
  won: number,
  dt: number,
  now: number,
) {
  if (freed && !c.wasFreed) c.t = Math.min(DARK_END, c.t + dt);
  const night = 1 - Math.min(1, frameState.daylight * 1.4);
  pose(m, freed ? (c.wasFreed ? DARK_END : c.t) : 0, now, 0.5 + 0.5 * night);
  // The crystal turns white only when the whole town is won.
  const pulse = 1 + 0.05 * Math.sin(now * 2);
  m.crystalMat.color.setRGB(2.4 * pulse, (0.15 + 2.1 * won) * pulse, (0.25 + 2.1 * won) * pulse);
  m.crystalHalo.material.color.setRGB(1, 0.15 + 0.85 * won, 0.2 + 0.8 * won);
  // The camp fire is out once the camp is free (see pose).
  m.campOut = freed;
}

function useCampFire(m: Made, at: { x: number; y: number; z: number }, lit: boolean, has: boolean) {
  useEffect(() => {
    if (!has || !lit) return;
    return addFire({ x: at.x + m.campFire.x, y: at.y + 0.3, z: at.z + m.campFire.z, size: 0.8 });
  }, [m, at, lit, has]);
}

/** The captives in a cage, until their camp is freed. */
function Captives({ at, captives, show }: { at: Vector3; captives: Captive[]; show: boolean }) {
  if (!show) return null;
  return (
    <>
      {captives.map((c, k) => (
        <group
          key={`${c.species}-${String(k)}`}
          position={[at.x + (k - (captives.length - 1) / 2) * 0.9, at.y + 0.18, at.z]}
          rotation={[0, Math.PI / 2 + k, 0]}
        >
          <DinoBody species={c.species} color={c.color} fit={1.7} motion={SAD} />
        </group>
      ))}
    </>
  );
}

const SAD = { current: { speed: 0, mode: 'stand' as const } };

/**
 * The Dark Town in the game where the rules put it (its walls are where the hero bumps), with
 * the last poachers' camp before its gate; the crystal over the citadel turns white once won.
 */
export function GameDarkTown({
  city,
  ground,
  campAt,
  camp,
  won,
}: {
  city: City;
  ground: number;
  campAt: { x: number; z: number };
  camp: CampState | undefined;
  won: boolean;
}) {
  const has = camp !== undefined;
  // By value: the camp's spot comes as a new object on every render of the places.
  const { x: campX, z: campZ } = campAt;
  const made = useMemo(
    () =>
      make({
        town: true,
        camp: has,
        dino: false,
        light: false,
        campAt: V(campX - city.x, 0, campZ - city.z),
      }),
    [city, campX, campZ, has],
  );
  const at = useMemo(() => ({ x: city.x, y: ground, z: city.z }), [city, ground]);
  const clock = useRef<CampClock>({ t: 0, wasFreed: camp?.freed ?? false });
  const white = useRef(won ? 1 : 0);
  useCampFire(made, at, !(camp?.freed ?? true), has);
  useShadersFirst(useMemo(() => ({ current: made.root }), [made]));
  useEffect(
    () => () => {
      made.dispose();
    },
    [made],
  );
  useFrame(({ clock: c }, dt) => {
    white.current += ((won ? 1 : 0) - white.current) * Math.min(1, dt * 0.8);
    gameDarkFrame(
      made,
      clock.current,
      camp?.freed ?? false,
      white.current,
      Math.min(dt, 0.1),
      c.elapsedTime,
    );
  });
  return (
    <group name="dark-town" position={[at.x, at.y, at.z]}>
      <primitive object={made.root} />
      {camp && <Captives at={made.cageAt} captives={camp.captives} show={!camp.freed} />}
    </group>
  );
}

/** A poachers' camp in the wild: patched tents, a fire, crates, the cage and the poachers. */
export function GamePoacherCamp({
  x,
  z,
  ground,
  camp,
}: {
  x: number;
  z: number;
  ground: number;
  camp: CampState;
}) {
  const made = useMemo(
    () => make({ town: false, camp: true, dino: false, light: false, campAt: V(0, 0, 0) }),
    [],
  );
  const at = useMemo(() => ({ x, y: ground, z }), [x, z, ground]);
  const clock = useRef<CampClock>({ t: 0, wasFreed: camp.freed });
  useCampFire(made, at, !camp.freed, true);
  useShadersFirst(useMemo(() => ({ current: made.root }), [made]));
  useEffect(
    () => () => {
      made.dispose();
    },
    [made],
  );
  useFrame(({ clock: c }, dt) => {
    gameDarkFrame(made, clock.current, camp.freed, 0, Math.min(dt, 0.1), c.elapsedTime);
  });
  return (
    <group name="poacher-camp" position={[x, ground, z]}>
      <primitive object={made.root} />
      <Captives at={made.cageAt} captives={camp.captives} show={!camp.freed} />
    </group>
  );
}
