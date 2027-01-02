import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import type { BufferAttribute, Material } from 'three';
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
  PointLight,
  Points,
  PointsMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { state } from '@/components/jungle/jungleState';
import { fbm, hash2 } from '@/components/jungle/noise';
import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { addFire } from '@/components/three/fireLight';
import { frameState } from '@/components/three/frameState';
import { useShadersFirst } from '@/components/three/shadersFirst';
import { emojiTexture } from '@/components/three/sprites';
import { isNight } from '@/components/towns/sceneOf';
import { campLayout, type Tent, type TentTab } from '@/game/world3d/camp';
import type { City } from '@/game/world3d/landmarks';

import type { SoundScape } from '../biomes/sound';
import type { BiomeId } from '../biomes/world';

import { beam, block, cage, faceted, IRON, mix, puffTexture, smooth, V } from './build';
import { show } from './show';
import { clickSound, crackleSound, whooshSound } from './sounds';
import { CAMP_END } from './things';

/**
 * The home camp, made anew in each place's look: the same plan as the game's research camp
 * (campLayout: five tents round a fire, a stake fence with a gate, a watchtower, a helipad and a
 * flag), with canvas tents on poles and guy ropes, pointed stakes lashed to rails, a stone fire
 * ring with smoke, lanterns on posts, a string of flags, the helicopter, and the things of each
 * tent at its door. "Light the lamps" lights the fire, then the lanterns one by one, then the
 * tents from inside.
 */

const SHOW_HOME: City = {
  kind: 'home',
  x: 0,
  z: 0,
  half: 7,
  gate: { x: 7, z: 0 },
  rect: { minX: -7, maxX: 7, minZ: -7, maxZ: 7 },
};
/** The camp being built: the showcase's, or the game's home moved to the origin. */
let HOME: City = SHOW_HOME;
const atOrigin = (c: City): City => ({
  kind: c.kind,
  x: 0,
  z: 0,
  half: c.half,
  gate: { x: c.gate.x - c.x, z: c.gate.z - c.z },
  rect: { minX: -c.half, maxX: c.half, minZ: -c.half, maxZ: c.half },
});

interface Look {
  ground: RGB;
  wood: RGB;
  /** Canvas faded towards this (sun, dust, ash) by `fade`. */
  dust: RGB;
  fade: number;
  snow: boolean;
}

const LOOKS: Partial<Record<BiomeId, Look>> = {
  forest: {
    ground: [0.42, 0.33, 0.22],
    wood: [0.5, 0.33, 0.19],
    dust: [0.8, 0.76, 0.66],
    fade: 0.15,
    snow: false,
  },
  taiga: {
    ground: [0.36, 0.3, 0.22],
    wood: [0.4, 0.28, 0.18],
    dust: [0.7, 0.7, 0.66],
    fade: 0.25,
    snow: false,
  },
  meadow: {
    ground: [0.5, 0.4, 0.27],
    wood: [0.56, 0.38, 0.22],
    dust: [0.86, 0.82, 0.7],
    fade: 0.1,
    snow: false,
  },
  swamp: {
    ground: [0.3, 0.27, 0.18],
    wood: [0.36, 0.27, 0.17],
    dust: [0.5, 0.52, 0.4],
    fade: 0.3,
    snow: false,
  },
  lake: {
    ground: [0.48, 0.42, 0.32],
    wood: [0.52, 0.38, 0.25],
    dust: [0.82, 0.82, 0.78],
    fade: 0.15,
    snow: false,
  },
  desert: {
    ground: [0.72, 0.52, 0.32],
    wood: [0.6, 0.45, 0.3],
    dust: [0.92, 0.8, 0.6],
    fade: 0.4,
    snow: false,
  },
  rocks: {
    ground: [0.5, 0.47, 0.42],
    wood: [0.5, 0.36, 0.22],
    dust: [0.78, 0.76, 0.72],
    fade: 0.25,
    snow: false,
  },
  snow: {
    ground: [0.74, 0.76, 0.8],
    wood: [0.42, 0.29, 0.18],
    dust: [0.9, 0.92, 0.96],
    fade: 0.15,
    snow: true,
  },
  volcano: {
    ground: [0.24, 0.22, 0.21],
    wood: [0.34, 0.24, 0.16],
    dust: [0.35, 0.33, 0.32],
    fade: 0.35,
    snow: false,
  },
};
const LOOK_DEFAULT: Look = {
  ground: [0.42, 0.33, 0.22],
  wood: [0.5, 0.33, 0.19],
  dust: [0.8, 0.76, 0.66],
  fade: 0.15,
  snow: false,
};

/** The canvas of each tent, so the child tells them apart from afar (as in the game). */
const CANVAS: Record<TentTab, RGB> = {
  quests: [0.85, 0.64, 0.26],
  shop: [0.84, 0.36, 0.29],
  nest: [0.48, 0.71, 0.38],
  work: [0.31, 0.53, 0.78],
  pedia: [0.61, 0.42, 0.77],
};
const SIGN: Record<TentTab, string> = {
  quests: '📋',
  shop: '🏪',
  nest: '🪺',
  work: '🧩',
  pedia: '📖',
};

const ROPE: RGB = [0.78, 0.7, 0.52];
const STONE: RGB = [0.52, 0.5, 0.47];
const SNOW: RGB = [0.94, 0.96, 1];
const HELI: RGB = [0.18, 0.54, 0.35];
const HELI_DARK: RGB = [0.12, 0.22, 0.17];

/** A pointed stake: a slightly crooked log with a cut tip. */
function stake(b: Builder, x: number, z: number, h: number, r: number, wood: RGB, snow: boolean) {
  const lean = (hash2(x * 3, z * 3, 5) - 0.5) * 0.06;
  b.tube(
    [V(x, -0.1, z), V(x + lean, h * 0.5, z), V(x + lean * 2, h, z)],
    r,
    r * 0.88,
    6,
    wood,
    0.75,
  );
  b.tube(
    [V(x + lean * 2, h, z), V(x + lean * 2, h + r * 2.4, z)],
    r * 0.88,
    0.005,
    6,
    snow ? SNOW : mix(wood, [0.85, 0.7, 0.5], 0.4),
    1,
  );
}

/**
 * A ridge tent along its door: canvas sagging a little between the poles, the front open with
 * its flaps tied back, guy ropes to pegs. Built in the tent's own frame (door at +z) and turned.
 */
function tentGeometry(cloth: Builder, wood: Builder, glow: Builder, t: Tent, look: Look) {
  const turn = Math.atan2(t.door.x, t.door.z);
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const place = (x: number, y: number, z: number) => V(t.x + x * c + z * s, y, t.z - x * s + z * c);
  const L = t.door.x !== 0 ? t.w : t.d;
  const W = (t.door.x !== 0 ? t.d : t.w) * 1.05;
  const H = 2.3;
  const canvas = mix(CANVAS[t.tab], look.dust, look.fade);
  const hem = mix(canvas, [0.2, 0.15, 0.1], 0.35);
  const N = 8;
  const M = 6;
  const rows: number[][] = [];
  for (let i = 0; i <= N; i++) {
    const zz = -L / 2 + (i / N) * L;
    const ends = Math.abs((2 * zz) / L);
    const ridge = H - 0.12 * (1 - ends * ends);
    const row: number[] = [];
    for (let k = -M; k <= M; k++) {
      const a = k / M;
      const x = (a * W) / 2;
      const belly = 0.1 * Math.sin(Math.PI * Math.abs(a)) * (1 - ends * ends * 0.6);
      const y = ridge * (1 - Math.abs(a)) - belly;
      const p = place(x, Math.max(0, y), zz);
      const low = Math.abs(a) > 0.86;
      const top = Math.abs(a) < 0.17 && look.snow;
      const col = top ? SNOW : low ? hem : canvas;
      row.push(cloth.vertex(p.x, p.y, p.z, col, 0.8 + 0.25 * (1 - Math.abs(a))));
    }
    rows.push(row);
  }
  for (let i = 0; i < N; i++)
    for (let k = 0; k < 2 * M; k++) {
      const r0 = rows[i] ?? [];
      const r1 = rows[i + 1] ?? [];
      cloth.quad(r0[k] ?? 0, r0[k + 1] ?? 0, r1[k] ?? 0, r1[k + 1] ?? 0);
    }
  // The back: a closed triangle.
  const back = [place(-W / 2, 0, -L / 2), place(W / 2, 0, -L / 2), place(0, H, -L / 2)].map((p) =>
    cloth.vertex(p.x, p.y, p.z, canvas, 0.85),
  );
  cloth.tri(back[0] ?? 0, back[1] ?? 0, back[2] ?? 0);
  // The front: the door is the dark inside (it glows at night); the flaps tied back.
  const fz = L / 2;
  const dw = W * 0.17;
  const doorTop = place(0, H - 0.05, fz - 0.05);
  const inner = [place(-dw, 0, fz - 0.05), place(dw, 0, fz - 0.05), doorTop].map((p) =>
    glow.vertex(p.x, p.y, p.z, [1, 1, 1], 1),
  );
  glow.tri(inner[0] ?? 0, inner[1] ?? 0, inner[2] ?? 0);
  for (const sgn of [-1, 1]) {
    // A side panel from the wall's foot to the door's edge…
    const a = place(sgn * (W / 2), 0, fz);
    const b2 = place(sgn * dw, 0, fz);
    const top = place(0, H, fz);
    const side = [a, b2, top].map((p) => cloth.vertex(p.x, p.y, p.z, canvas, 0.9));
    cloth.tri(side[0] ?? 0, side[1] ?? 0, side[2] ?? 0);
    // …and the flap rolled back against it, a little out from the wall.
    const f1 = place(sgn * dw * 1.1, 0.25, fz + 0.06);
    const f2 = place(sgn * (W * 0.27), 0.35, fz + 0.12);
    const f3 = place(sgn * dw * 0.9, H * 0.72, fz + 0.08);
    const flap = [f1, f2, f3].map((p) =>
      cloth.vertex(p.x, p.y, p.z, mix(canvas, [0, 0, 0], 0.1), 1),
    );
    cloth.tri(flap[0] ?? 0, flap[1] ?? 0, flap[2] ?? 0);
    beam(
      wood,
      place(sgn * dw * 1.6, 0.9, fz + 0.12),
      place(sgn * dw * 1.6, 1.0, fz + 0.12),
      0.03,
      ROPE,
    );
  }
  // Poles at both ends, the ridge pole, ropes and pegs.
  for (const e of [-1, 1]) {
    const foot = place(0, 0, (e * (L + 0.24)) / 2);
    const head = place(0, H + 0.35, (e * (L + 0.24)) / 2);
    wood.tube([foot, head], 0.055, 0.045, 6, look.wood, 0.8);
    const peg = place(0, 0, e * (L / 2 + 1.3));
    beam(wood, place(0, H + 0.2, (e * (L + 0.24)) / 2), peg, 0.012, ROPE);
    beam(wood, peg, peg.clone().setY(0.2), 0.03, look.wood);
    for (const sgn of [-1, 1]) {
      const mid = place(sgn * W * 0.28, H * 0.42, e * L * 0.3);
      const p2 = place(sgn * (W / 2 + 0.8), 0, e * L * 0.32);
      beam(wood, mid, p2, 0.01, ROPE);
      beam(wood, p2, p2.clone().setY(0.18), 0.025, look.wood);
    }
  }
  beam(wood, place(0, H + 0.02, -L / 2 - 0.15), place(0, H + 0.02, L / 2 + 0.15), 0.04, look.wood);
  // The sign: a board on a post by the door.
  const post = place(dw + 0.9, 0, fz + 0.5);
  wood.tube([post, post.clone().setY(1.7)], 0.05, 0.045, 5, look.wood, 0.8);
  const board = place(dw + 0.9, 1.55, fz + 0.53);
  block(
    wood,
    board.x,
    board.y,
    board.z,
    0.62,
    0.42,
    0.05,
    mix(look.wood, [0.9, 0.8, 0.6], 0.35),
    turn,
  );
  return { sign: place(dw + 0.9, 1.56, fz + 0.58), turn, lamp: place(-dw - 0.75, 0, fz + 0.4) };
}

/** A lantern post: a crooked pole with an arm and a lantern hanging from it. */
function lanternPost(b: Builder, foot: Vector3, look: Look): Vector3 {
  b.tube([foot, foot.clone().setY(2.3)], 0.07, 0.055, 6, look.wood, 0.75);
  beam(b, foot.clone().setY(2.2), foot.clone().add(V(0.55, 2.25, 0)), 0.04, look.wood);
  const at = foot.clone().add(V(0.55, 1.78, 0));
  beam(b, at.clone().setY(at.y + 0.47), at.clone().setY(at.y + 0.2), 0.01, IRON);
  cage(b, at);
  return at;
}

/** The watchtower: four legs with braces, a floor with a rail, a roof, a ladder and a lantern. */
function towerGeometry(b: Builder, x: number, z: number, look: Look): Vector3 {
  const h = 3.4;
  const foot = 0.95;
  const head = 0.75;
  const corner = (sx: number, sz: number, y: number) => {
    const k = y / h;
    const r = foot + (head - foot) * k;
    return V(x + sx * r, y, z + sz * r);
  };
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  for (const [sx, sz] of corners)
    b.tube([corner(sx, sz, -0.1), corner(sx, sz, h + 1.4)], 0.09, 0.07, 6, look.wood, 0.75);
  corners.forEach(([sx, sz], i) => {
    const [nx, nz] = corners[(i + 1) % 4] ?? [1, 1];
    beam(b, corner(sx, sz, 0.3), corner(nx, nz, h - 0.3), 0.04, look.wood);
    beam(b, corner(nx, nz, 0.3), corner(sx, sz, h - 0.3), 0.04, look.wood);
    // The rail round the floor.
    beam(b, corner(sx, sz, h + 0.9), corner(nx, nz, h + 0.9), 0.04, look.wood);
  });
  block(b, x, h, z, head * 2 + 0.5, 0.12, head * 2 + 0.5, mix(look.wood, [0.9, 0.75, 0.55], 0.2));
  // A pyramid roof on the legs.
  const top = V(x, h + 2.3, z);
  const roof = look.snow ? SNOW : mix(look.wood, [0.3, 0.2, 0.12], 0.4);
  corners.forEach(([sx, sz], i) => {
    const [nx, nz] = corners[(i + 1) % 4] ?? [1, 1];
    const a = V(x + sx * (head + 0.45), h + 1.35, z + sz * (head + 0.45));
    const c = V(x + nx * (head + 0.45), h + 1.35, z + nz * (head + 0.45));
    b.tri(
      b.vertex(a.x, a.y, a.z, roof, 0.85),
      b.vertex(c.x, c.y, c.z, roof, 0.85),
      b.vertex(top.x, top.y, top.z, roof, 1.1),
    );
  });
  // The ladder up the side that looks into the camp.
  for (const s of [-0.25, 0.25])
    beam(b, V(x - 1.6, 0, z + s - 0.6), V(x - head - 0.05, h, z + s - 0.6), 0.035, look.wood);
  for (let k = 1; k < 9; k++) {
    const f = k / 9;
    const xx = x - 1.6 + (1.6 - head - 0.05) * f;
    beam(b, V(xx, h * f, z - 0.85), V(xx, h * f, z - 0.35), 0.025, look.wood);
  }
  const lamp = V(x + 0.3, h + 1.15, z + 0.3);
  cage(b, lamp);
  return lamp;
}

/** The helicopter on its pad: a round green body with a window, tail, skids; the rotor apart. */
function heliGeometry(b: Builder, x: number, z: number, look: Look) {
  // The pad: a grey disc with a white ring and an H.
  const seg = 28;
  const centre = b.vertex(x, 0.05, z, [0.36, 0.37, 0.4], 1);
  const ring: number[] = [];
  for (let k = 0; k < seg; k++) {
    const a = (k / seg) * Math.PI * 2;
    ring.push(b.vertex(x + Math.cos(a) * 2.1, 0.05, z + Math.sin(a) * 2.1, [0.36, 0.37, 0.4], 1));
  }
  for (let k = 0; k < seg; k++) b.tri(centre, ring[(k + 1) % seg] ?? 0, ring[k] ?? 0);
  for (let k = 0; k < seg; k++) {
    const a = (k / seg) * Math.PI * 2;
    const a2 = ((k + 1) / seg) * Math.PI * 2;
    const p = [
      [1.75, a],
      [1.9, a],
      [1.75, a2],
      [1.9, a2],
    ].map(([r, an]) =>
      b.vertex(
        x + Math.cos(an ?? 0) * (r ?? 0),
        0.07,
        z + Math.sin(an ?? 0) * (r ?? 0),
        [0.95, 0.95, 0.92],
        1,
      ),
    );
    b.quad(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, p[3] ?? 0);
  }
  const white: RGB = [0.95, 0.95, 0.92];
  block(b, x - 0.45, 0.07, z, 0.18, 0.02, 1.2, white);
  block(b, x + 0.45, 0.07, z, 0.18, 0.02, 1.2, white);
  block(b, x, 0.07, z, 0.9, 0.02, 0.18, white);
  // The body: rings along z, round in front and thin to the tail.
  const prof = [
    [-0.95, 0.05],
    [-0.8, 0.45],
    [-0.4, 0.68],
    [0.1, 0.72],
    [0.6, 0.62],
    [0.95, 0.42],
    [1.1, 0.05],
  ] as const;
  const sides = 12;
  const rows: number[][] = [];
  for (const [pz, r] of prof) {
    const row: number[] = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const yy = Math.sin(a) * r * 0.85;
      const xx = Math.cos(a) * r * 0.8;
      // The window: the front upper part.
      const glass = pz > 0.3 && Math.sin(a) > -0.1;
      const stripe = Math.abs(Math.sin(a) + 0.15) < 0.12;
      const col = glass ? ([0.32, 0.45, 0.55] as RGB) : stripe ? white : HELI;
      row.push(
        b.vertex(x + xx, 1.0 + yy, z + 0.2 + pz, col, 0.85 + 0.25 * Math.max(0, Math.sin(a))),
      );
    }
    rows.push(row);
  }
  for (let i = 0; i < rows.length - 1; i++)
    for (let k = 0; k < sides; k++) {
      const r0 = rows[i] ?? [];
      const r1 = rows[i + 1] ?? [];
      b.quad(r0[k] ?? 0, r0[(k + 1) % sides] ?? 0, r1[k] ?? 0, r1[(k + 1) % sides] ?? 0);
    }
  b.tube([V(x, 1.15, z - 0.6), V(x, 1.25, z - 2.6)], 0.2, 0.08, 6, HELI, 0.85);
  block(b, x + 0.06, 1.55, z - 2.55, 0.05, 0.75, 0.35, HELI_DARK);
  block(b, x, 1.25, z - 2.5, 0.8, 0.05, 0.25, HELI_DARK);
  for (const sx of [-0.55, 0.55]) {
    b.tube(
      [V(x + sx, 0.16, z - 0.9), V(x + sx, 0.16, z + 1.1), V(x + sx, 0.3, z + 1.35)],
      0.04,
      0.04,
      5,
      HELI_DARK,
      0.9,
    );
    for (const sz of [-0.4, 0.6])
      beam(b, V(x + sx, 0.16, z + sz), V(x + sx * 0.6, 0.55, z + sz), 0.025, HELI_DARK);
  }
  b.tube([V(x, 1.7, z + 0.25), V(x, 1.95, z + 0.25)], 0.07, 0.06, 6, HELI_DARK, 0.9);
  if (look.snow) {
    // Snow on the tail and the body's top.
    block(b, x, 1.38, z - 1.6, 0.18, 0.05, 1.4, SNOW);
  }
}

/** Things at each tent's door. */
function tentThings(b: Builder, t: Tent, look: Look) {
  const turn = Math.atan2(t.door.x, t.door.z);
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const at = (x: number, z: number) => V(t.front.x + x * c + z * s, 0, t.front.z - x * s + z * c);
  const plank = mix(look.wood, [0.9, 0.78, 0.6], 0.3);
  const box = (p: Vector3, w: number, h: number, d: number, col: RGB, yaw = 0) => {
    block(b, p.x, p.y + h / 2, p.z, w, h, d, col, turn + yaw);
  };
  const barrel = (p: Vector3) => {
    b.tube(
      [p, p.clone().setY(0.45), p.clone().setY(0.9)],
      0.3,
      0.3,
      10,
      mix(look.wood, [0.6, 0.4, 0.2], 0.3),
      0.8,
    );
    for (const y of [0.15, 0.75])
      b.tube([p.clone().setY(y), p.clone().setY(y + 0.05)], 0.315, 0.315, 10, IRON, 1);
    const lid = b.vertex(p.x, 0.9, p.z, plank, 1);
    const rim: number[] = [];
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      rim.push(b.vertex(p.x + Math.cos(a) * 0.3, 0.9, p.z + Math.sin(a) * 0.3, plank, 1));
    }
    for (let k = 0; k < 10; k++) b.tri(lid, rim[k] ?? 0, rim[(k + 1) % 10] ?? 0);
  };
  const crate = (p: Vector3, size: number, yaw: number) => {
    box(p, size, size, size, plank, yaw);
    // Dark slats across its sides.
    box(
      p.clone().setY(size * 0.45),
      size + 0.02,
      0.06,
      size + 0.02,
      mix(plank, [0.2, 0.12, 0.06], 0.5),
      yaw,
    );
  };
  switch (t.tab) {
    case 'quests': {
      // The quest board: two posts, a board, papers pinned all over it.
      const p = at(1.5, -0.3);
      for (const dx of [-0.75, 0.75]) {
        const q = at(1.5 + dx, -0.3);
        b.tube([q, q.clone().setY(2)], 0.06, 0.05, 5, look.wood, 0.8);
      }
      box(p.clone().setY(0.8), 1.6, 1.05, 0.07, plank);
      for (let k = 0; k < 7; k++) {
        const q = at(1.5 + (hash2(k, 1, 7) - 0.5) * 1.25, -0.26);
        const y = 0.95 + hash2(k, 2, 7) * 0.75;
        const tint: RGB = k === 2 ? [1, 0.9, 0.5] : k === 5 ? [0.8, 0.92, 1] : [0.97, 0.95, 0.88];
        block(b, q.x, y, q.z, 0.24, 0.3, 0.015, tint, turn + (hash2(k, 3, 7) - 0.5) * 0.15);
      }
      barrel(at(-1.4, -0.2));
      break;
    }
    case 'shop': {
      // A counter with goods: crates of fruit, hats on a stand, a rolled rug.
      box(at(1.6, 0.2), 1.4, 0.9, 0.55, plank);
      box(at(1.6, 0.2).setY(0.9), 1.5, 0.06, 0.65, mix(plank, [1, 1, 1], 0.15));
      const goods: RGB[] = [
        [0.85, 0.25, 0.2],
        [0.95, 0.75, 0.2],
        [0.35, 0.65, 0.3],
      ];
      goods.forEach((g, k) => {
        const q = at(1.15 + k * 0.45, 0.2);
        b.tube([q.clone().setY(0.96), q.clone().setY(1.18)], 0.16, 0.08, 7, g, 0.85);
      });
      crate(at(-1.5, 0.3), 0.6, 0.3);
      crate(at(-1.6, 0.2).setY(0.6), 0.45, -0.2);
      break;
    }
    case 'nest': {
      // A straw nest with eggs, and a water trough.
      const p = at(1.5, 0.1);
      const straw: RGB = [0.82, 0.68, 0.36];
      const ring: Vector3[] = [];
      for (let k = 0; k <= 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        ring.push(
          p.clone().add(V(Math.cos(a) * 0.55, 0.14 + 0.03 * Math.sin(a * 3), Math.sin(a) * 0.55)),
        );
      }
      b.tube(ring, 0.17, 0.17, 6, straw, 0.8);
      const eggs: RGB[] = [
        [0.95, 0.9, 0.78],
        [0.75, 0.88, 0.8],
        [0.95, 0.85, 0.7],
      ];
      eggs.forEach((e, k) => {
        const q = p.clone().add(V((k - 1) * 0.22, 0.1, (k % 2) * 0.15 - 0.05));
        b.tube([q, q.clone().setY(0.2), q.clone().setY(0.42)], 0.12, 0.06, 8, e, 0.85);
      });
      box(at(-1.5, 0.2), 1.1, 0.35, 0.45, plank);
      box(at(-1.5, 0.2).setY(0.3), 0.95, 0.04, 0.32, [0.35, 0.55, 0.7]);
      break;
    }
    case 'work': {
      // A puzzle table: a map spread out, a lamp, a stool.
      const p = at(1.5, 0.1);
      for (const [dx, dz] of [
        [-0.5, -0.3],
        [0.5, -0.3],
        [0.5, 0.3],
        [-0.5, 0.3],
      ] as const) {
        const q = at(1.5 + dx, 0.1 + dz);
        beam(b, q, q.clone().setY(0.8), 0.04, look.wood);
      }
      box(p.clone().setY(0.8), 1.2, 0.06, 0.8, plank);
      box(p.clone().setY(0.86), 0.8, 0.01, 0.55, [0.95, 0.88, 0.68], 0.1);
      box(at(1.75, 0.0).setY(0.87), 0.08, 0.01, 0.4, [0.75, 0.25, 0.2], 0.6);
      box(at(1.3, 0.25).setY(0.87), 0.2, 0.12, 0.2, [0.31, 0.53, 0.78], 0.3);
      b.tube([at(1.5, 0.9), at(1.5, 0.9).setY(0.5)], 0.2, 0.18, 7, look.wood, 0.8);
      crate(at(-1.5, 0.2), 0.55, 0.2);
      break;
    }
    case 'pedia': {
      // Stacks of books on a crate, and a bench to read on.
      crate(at(1.5, 0.1), 0.6, 0.1);
      const books: RGB[] = [
        [0.7, 0.2, 0.2],
        [0.2, 0.4, 0.7],
        [0.85, 0.7, 0.25],
        [0.3, 0.6, 0.35],
        [0.6, 0.4, 0.7],
      ];
      books.forEach((col, k) => {
        const q = at(1.5 + (k > 2 ? 0.15 : -0.1), 0.1);
        block(b, q.x, 0.65 + (k % 3) * 0.08, q.z, 0.32, 0.07, 0.24, col, turn + k * 0.3);
      });
      b.tube([at(-1.9, 0.3).setY(0.4), at(-0.9, 0.3).setY(0.4)], 0.16, 0.16, 7, look.wood, 0.8);
      for (const dx of [-1.75, -1.05]) beam(b, at(dx, 0.3), at(dx, 0.3).setY(0.3), 0.06, look.wood);
      break;
    }
  }
}

/** The fence round the camp: pointed stakes and two rails, a gate with lanterns and a sign. */
function fenceGeometry(b: Builder, look: Look) {
  const lay = campLayout(HOME);
  for (const r of lay.fence) {
    const alongX = r.maxX - r.minX > r.maxZ - r.minZ;
    const length = alongX ? r.maxX - r.minX : r.maxZ - r.minZ;
    const n = Math.max(2, Math.round(length / 0.42));
    const cx = (r.minX + r.maxX) / 2;
    const cz = (r.minZ + r.maxZ) / 2;
    for (let k = 0; k <= n; k++) {
      const t = -length / 2 + (k * length) / n;
      const x = alongX ? cx + t : cx;
      const z = alongX ? cz : cz + t;
      const h = 1.45 + hash2(x * 2, z * 2, 3) * 0.35;
      stake(b, x, z, h, 0.13 + hash2(x, z, 4) * 0.04, look.wood, look.snow);
    }
    for (const y of [0.55, 1.15]) {
      const a = alongX ? V(r.minX, y, cz) : V(cx, y, r.minZ);
      const e = alongX ? V(r.maxX, y, cz) : V(cx, y, r.maxZ);
      const out = alongX ? V(0, 0, Math.sign(cz) * 0.17) : V(Math.sign(cx) * 0.17, 0, 0);
      b.tube([a.add(out), e.add(out)], 0.06, 0.06, 5, mix(look.wood, [0.85, 0.7, 0.5], 0.2), 0.85);
    }
  }
  // The gate: two tall posts, a beam with a board, and the camp's flag colours on it.
  const gx = HOME.x + HOME.half - 0.15;
  for (const side of [-1, 1]) {
    const p = V(gx, -0.1, side * (lay.gateHalf + 0.15));
    b.tube([p, p.clone().setY(3.4)], 0.2, 0.17, 7, look.wood, 0.75);
    b.tube(
      [p.clone().setY(3.4), p.clone().setY(3.75)],
      0.17,
      0.01,
      7,
      look.snow ? SNOW : look.wood,
      1,
    );
  }
  b.tube(
    [V(gx + 0.1, 3.0, -lay.gateHalf - 0.6), V(gx + 0.1, 3.05, lay.gateHalf + 0.6)],
    0.13,
    0.13,
    6,
    look.wood,
    0.85,
  );
  block(b, gx + 0.25, 2.55, 0, 0.08, 0.6, 2.4, mix(look.wood, [0.9, 0.8, 0.6], 0.35));
  block(b, gx + 0.3, 2.3, 0, 0.02, 0.08, 2.2, [0.25, 0.6, 0.38]);
  if (look.snow) block(b, gx + 0.1, 3.2, 0, 0.3, 0.06, lay.gateHalf * 2 + 1.2, SNOW);
}

/** A string of little flags between two points, hanging in a curve. */
function bunting(b: Builder, a: Vector3, e: Vector3, n: number) {
  const colors: RGB[] = [
    [0.9, 0.3, 0.25],
    [0.98, 0.78, 0.25],
    [0.35, 0.7, 0.4],
    [0.3, 0.55, 0.85],
    [0.65, 0.45, 0.8],
  ];
  const at = (f: number) =>
    a
      .clone()
      .lerp(e, f)
      .add(V(0, -Math.sin(f * Math.PI) * 0.7, 0));
  const pts: Vector3[] = [];
  for (let k = 0; k <= 12; k++) pts.push(at(k / 12));
  for (let k = 0; k < pts.length - 1; k++) beam(b, pts[k] ?? a, pts[k + 1] ?? e, 0.008, ROPE);
  const along = new Vector3().subVectors(e, a).setY(0).normalize();
  for (let k = 1; k < n; k++) {
    const f = k / n;
    const p = at(f);
    const col = colors[k % colors.length] ?? colors[0] ?? ROPE;
    const v = [
      p.clone().addScaledVector(along, -0.13),
      p.clone().addScaledVector(along, 0.13),
      p.clone().add(V(0, -0.32, 0)),
    ].map((q) => b.vertex(q.x, q.y, q.z, col, 1));
    b.tri(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
  }
}

interface Lamp {
  /** Its place among the cores and halos (one draw each for all the lamps). */
  k: number;
  on: number;
}

interface Door {
  /** Its vertices in the one shape of all the tents' insides. */
  from: number;
  count: number;
  on: number;
}

interface Made {
  root: Group;
  lamps: Lamp[];
  cores: InstancedMesh;
  halos: Points;
  doors: Door[];
  doorColor: BufferAttribute;
  flames: Mesh[];
  fireHalo: Sprite;
  fireLight: PointLight;
  smoke: Points;
  sparks: Points;
  rotor: Group;
  flag: Mesh;
  flagBase: Float32Array;
  dispose: () => void;
}

const SMOKE = 36;
const SPARKS = 24;
const FIRE = { on: 0.3, full: 1.6 };
/** When each lantern lights (seconds), then the tents. */
const LAMP_AT = (k: number) => 1.8 + k * 0.42;
const DOOR_AT = (k: number) => 5.6 + k * 0.35;

function make(biome: BiomeId, city: City = SHOW_HOME, inGame = false): Made {
  HOME = atOrigin(city);
  const look = LOOKS[biome] ?? LOOK_DEFAULT;
  const lay = campLayout(HOME);
  const root = new Group();
  const geos: BufferGeometry[] = [];
  const mats: Material[] = [];
  const keep = <G extends BufferGeometry>(g: G) => {
    geos.push(g);
    return g;
  };

  const solid = plantMaterial({
    key: 'look-camp-solid',
    wind: 0,
    windHeight: 1,
    canopy: false,
    doubleSide: true,
  });
  solid.look.value.set(5000, 1, 0, 1);
  mats.push(solid.material);

  // The trampled ground inside the fence, and the path from the gate to the fire.
  const gb = new Builder();
  const seg = 48;
  const mid = gb.vertex(0.6, 0.03, 0, mix(look.ground, [0, 0, 0], 0.08), 1);
  const rim: number[] = [];
  for (let k = 0; k < seg; k++) {
    const a = (k / seg) * Math.PI * 2;
    const r = 6.6 + 0.9 * fbm(Math.cos(a) * 2, Math.sin(a) * 2, 2, 31);
    const sq = Math.min(r, 6.9 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))));
    rim.push(gb.vertex(Math.cos(a) * sq, 0.03, Math.sin(a) * sq, look.ground, 1));
  }
  for (let k = 0; k < seg; k++) gb.tri(mid, rim[(k + 1) % seg] ?? 0, rim[k] ?? 0);
  const path = mix(look.ground, [0, 0, 0], 0.15);
  for (let k = 0; k < 10; k++) {
    const x0 = 1.8 + k * 1.05;
    const w0 = 1.1 + 0.15 * Math.sin(k * 1.7);
    const w1 = 1.1 + 0.15 * Math.sin((k + 1) * 1.7);
    const v = [
      V(x0, 0.04, -w0),
      V(x0, 0.04, w0),
      V(x0 + 1.05, 0.04, -w1),
      V(x0 + 1.05, 0.04, w1),
    ].map((p) => gb.vertex(p.x, p.y, p.z, path, 1));
    gb.quad(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
  }
  root.add(new Mesh(keep(gb.geometry(false)), solid.material));

  // Everything solid in one shape: fence, gate, tents' wood, tower, helicopter, things, flags.
  const b = new Builder();
  const cloth = new Builder();
  fenceGeometry(b, look);
  const lampAt: Vector3[] = [];
  const signs: { at: Vector3; text: string }[] = [];
  const doorGeos: BufferGeometry[] = [];
  for (const t of lay.tents) {
    const glow = new Builder();
    const r = tentGeometry(cloth, b, glow, t, look);
    doorGeos.push(keep(glow.geometry(false)));
    signs.push({ at: r.sign, text: SIGN[t.tab] });
    tentThings(b, t, look);
    lampAt.push(lanternPost(b, r.lamp, look));
  }
  // Lanterns on the gate's posts.
  for (const side of [-1, 1]) {
    const p = V(HOME.half - 0.15 - 0.4, 2.55, side * (lay.gateHalf + 0.15));
    beam(b, p.clone().add(V(0.25, 0.4, 0)), p.clone().add(V(0, 0.4, 0)), 0.03, IRON);
    beam(b, p.clone().setY(p.y + 0.4), p.clone().setY(p.y + 0.2), 0.01, IRON);
    cage(b, p);
    lampAt.push(p);
  }
  lampAt.push(towerGeometry(b, lay.tower.x, lay.tower.z, look));
  heliGeometry(b, lay.helipad.x, lay.helipad.z, look);
  // The fire ring: stones round it, a teepee of logs, two log benches.
  const fire = V(lay.fire.x, 0, lay.fire.z);
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2;
    // Rounded stones: squat lumps, each turned its own way.
    const p = fire.clone().add(V(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72));
    const sz = 0.26 + hash2(k, 1, 9) * 0.08;
    const col = mix(STONE, [0.2, 0.2, 0.2], hash2(k, 2, 9) * 0.4);
    b.tube(
      [p.clone().setY(-0.02), p.clone().setY(sz * 0.35), p.clone().setY(sz * 0.62)],
      sz * 0.55,
      sz * 0.3,
      7,
      col,
      0.75,
    );
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    b.tube(
      [
        fire.clone().add(V(Math.cos(a) * 0.45, 0.02, Math.sin(a) * 0.45)),
        fire.clone().add(V(0, 0.75, 0)),
      ],
      0.07,
      0.04,
      5,
      [0.3, 0.2, 0.12],
      0.5,
    );
  }
  for (const side of [-1, 1]) {
    const p = fire.clone().add(V(0, 0.22, side * 1.55));
    b.tube(
      [p.clone().add(V(-0.75, 0, 0)), p.clone().add(V(0.75, 0, 0))],
      0.2,
      0.19,
      8,
      mix(look.wood, [0.3, 0.2, 0.1], 0.2),
      0.8,
    );
  }
  // The flag pole, and strings of little flags from the tower and the gate to it.
  const flagAt = V(lay.flag.x, 0, lay.flag.z);
  b.tube([flagAt, flagAt.clone().setY(5.2)], 0.06, 0.045, 7, [0.85, 0.85, 0.85], 0.8);
  b.tube([flagAt.clone().setY(5.2), flagAt.clone().setY(5.32)], 0.08, 0.02, 7, [0.95, 0.8, 0.3], 1);
  bunting(b, flagAt.clone().setY(3.6), V(lay.tower.x, 4.5, lay.tower.z), 9);
  bunting(
    b,
    V(HOME.half - 0.15, 3.35, -lay.gateHalf - 0.15),
    V(lay.fire.x, 4.2, lay.fire.z - 3.5),
    10,
  );
  // Crates and barrels by the fence, so the camp looks lived in.
  for (const [x, z, sz, yaw] of [
    [-5.6, -5.6, 0.7, 0.2],
    [-5.0, -5.8, 0.5, -0.3],
    [-5.7, 5.5, 0.65, 0.5],
    [4.6, -2.8, 0.55, 0.1],
  ] as const) {
    block(b, x, sz / 2, z, sz, sz, sz, mix(look.wood, [0.9, 0.78, 0.6], 0.3), yaw);
    block(
      b,
      x,
      sz * 0.45,
      z,
      sz + 0.02,
      0.05,
      sz + 0.02,
      mix(look.wood, [0.2, 0.12, 0.06], 0.4),
      yaw,
    );
  }
  root.add(new Mesh(keep(faceted(b)), solid.material));
  root.add(new Mesh(keep(faceted(cloth)), solid.material));

  // The tents' insides: dark by day, warm when the lamps inside are lit.
  // All of them one shape: each tent's part coloured by itself (one draw).
  let from = 0;
  const doors: Door[] = doorGeos.map((g, k) => {
    const count = g.getAttribute('position').count;
    const d = { from, count, on: DOOR_AT(k) };
    from += count;
    return d;
  });
  const doorGeo = keep(mergeGeometries(doorGeos));
  const doorColor = doorGeo.getAttribute('color') as BufferAttribute;
  doorColor.setUsage(DynamicDrawUsage);
  const doorMat = new MeshBasicMaterial({ vertexColors: true });
  mats.push(doorMat);
  root.add(new Mesh(doorGeo, doorMat));

  // Signs over the tents (emoji, as in the game).
  for (const s of signs) {
    const map = emojiTexture(s.text);
    if (!map) continue;
    const m = new SpriteMaterial({ map, transparent: true, depthWrite: false });
    mats.push(m);
    const sp = new Sprite(m);
    sp.position.copy(s.at);
    sp.scale.setScalar(0.42);
    root.add(sp);
  }
  const gateMap = emojiTexture('🏕️');
  if (gateMap) {
    const m = new SpriteMaterial({ map: gateMap, transparent: true, depthWrite: false });
    mats.push(m);
    const sp = new Sprite(m);
    sp.position.set(HOME.half + 0.4, 2.6, 0);
    sp.scale.setScalar(0.55);
    root.add(sp);
  }

  // Lanterns: a glowing core and a halo each, lit one by one.
  const warmTex = puffTexture(true);
  const coreGeo = keep(new BoxGeometry(0.13, 0.22, 0.13));
  // All the cores one set of copies, all the halos one cloud of points (one draw each).
  const coreMat = new MeshBasicMaterial({ toneMapped: false });
  mats.push(coreMat);
  const cores = new InstancedMesh(coreGeo, coreMat, Math.max(1, lampAt.length));
  cores.count = lampAt.length;
  const one = new Object3D();
  lampAt.forEach((p, k) => {
    one.position.copy(p);
    one.updateMatrix();
    cores.setMatrixAt(k, one.matrix);
    cores.setColorAt(k, new Color(0.1, 0.08, 0.05));
  });
  root.add(cores);
  const haloGeo = keep(new BufferGeometry());
  haloGeo.setAttribute(
    'position',
    new Float32BufferAttribute(
      lampAt.flatMap((p) => [p.x, p.y, p.z]),
      3,
    ),
  );
  haloGeo.setAttribute(
    'color',
    new Float32BufferAttribute(new Float32Array(lampAt.length * 3), 3).setUsage(DynamicDrawUsage),
  );
  // A point's size is twice a sprite's for the same look (it counts half the screen height).
  const haloMat = new PointsMaterial({
    map: warmTex,
    size: 3.4,
    vertexColors: true,
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  mats.push(haloMat);
  const halos = new Points(haloGeo, haloMat);
  root.add(halos);
  const lamps: Lamp[] = lampAt.map((_, k) => ({ k, on: LAMP_AT(k) }));

  // The fire: three flickering flames, a glow, a light, sparks and smoke.
  const flameGeo = keep(new ConeGeometry(0.22, 0.9, 7, 1, true));
  const flameMat = new MeshBasicMaterial({
    color: new Color(2.2, 1.0, 0.3),
    transparent: true,
    opacity: 0.85,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const innerMat = new MeshBasicMaterial({
    color: new Color(2.6, 2.0, 0.8),
    transparent: true,
    opacity: 0.9,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  mats.push(flameMat, innerMat);
  const flames = [0, 1, 2].map((k) => {
    const m = new Mesh(flameGeo, k === 0 ? innerMat : flameMat);
    m.position.set(fire.x + (k - 1) * 0.12, 0.45, fire.z + (k === 1 ? 0.1 : -0.05));
    root.add(m);
    return m;
  });
  const fhm = new SpriteMaterial({
    map: warmTex,
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
    opacity: 0,
  });
  mats.push(fhm);
  const fireHalo = new Sprite(fhm);
  fireHalo.position.set(fire.x, 0.7, fire.z);
  fireHalo.scale.setScalar(3.2);
  root.add(fireHalo);
  const fireLight = new PointLight(new Color(1, 0.6, 0.3), 0, 12, 1.6);
  fireLight.position.set(fire.x, 1.2, fire.z);
  // In the game one shared light serves every fire (fireLight.ts): no light of its own.
  if (!inGame) root.add(fireLight);

  const smokeGeo = keep(new BufferGeometry());
  smokeGeo.setAttribute(
    'position',
    new Float32BufferAttribute(new Float32Array(SMOKE * 3), 3).setUsage(DynamicDrawUsage),
  );
  smokeGeo.setAttribute(
    'color',
    new Float32BufferAttribute(new Float32Array(SMOKE * 4), 4).setUsage(DynamicDrawUsage),
  );
  const smokeMat = new PointsMaterial({
    map: puffTexture(false),
    size: 1.3,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  mats.push(smokeMat);
  const smoke = new Points(smokeGeo, smokeMat);
  smoke.frustumCulled = false;
  root.add(smoke);
  const sparkGeo = keep(new BufferGeometry());
  sparkGeo.setAttribute(
    'position',
    new Float32BufferAttribute(new Float32Array(SPARKS * 3), 3).setUsage(DynamicDrawUsage),
  );
  sparkGeo.setAttribute(
    'color',
    new Float32BufferAttribute(new Float32Array(SPARKS * 3), 3).setUsage(DynamicDrawUsage),
  );
  const sparkMat = new PointsMaterial({
    size: 0.07,
    vertexColors: true,
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  mats.push(sparkMat);
  const sparks = new Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  root.add(sparks);

  // The rotor (turns slowly) and the flag (waves).
  const rb = new Builder();
  block(rb, 0, 0, 0, 4.4, 0.04, 0.2, HELI_DARK);
  block(rb, 0, 0, 0, 0.2, 0.04, 4.4, HELI_DARK);
  const rotor = new Group();
  rotor.add(new Mesh(keep(faceted(rb)), solid.material));
  rotor.position.set(lay.helipad.x, 1.98, lay.helipad.z + 0.25);
  root.add(rotor);
  const fb = new Builder();
  const FW = 10;
  const FH = 6;
  for (let j = 0; j <= FH; j++)
    for (let i = 0; i <= FW; i++) {
      const stripe = j === 3 ? ([0.95, 0.95, 0.9] as RGB) : ([0.2, 0.6, 0.36] as RGB);
      fb.vertex((i / FW) * 1.4, (j / FH) * 0.85, 0, stripe, 1);
    }
  for (let j = 0; j < FH; j++)
    for (let i = 0; i < FW; i++) {
      const a = j * (FW + 1) + i;
      fb.quad(a, a + 1, a + FW + 1, a + FW + 2);
    }
  const flagGeo = keep(fb.geometry(true));
  const flag = new Mesh(flagGeo, solid.material);
  flag.position.set(flagAt.x + 0.05, 4.3, flagAt.z);
  root.add(flag);
  const flagBase = Float32Array.from((flagGeo.getAttribute('position') as BufferAttribute).array);

  return {
    root,
    lamps,
    cores,
    halos,
    doors,
    doorColor,
    flames,
    fireHalo,
    fireLight,
    smoke,
    sparks,
    rotor,
    flag,
    flagBase,
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) {
        const map = (m as Material & { map?: { dispose: () => void } | null }).map;
        map?.dispose();
        m.dispose();
      }
    },
  };
}

/** Poses the camp at show time `t` (the lights) and live time `now` (flames, smoke, wind). */
const lampColor = new Color();

function pose(m: Made, t: number, now: number, fireAt: Vector3, day = state.time === 'day') {
  const fire = smooth(FIRE.on, FIRE.full, t);
  const flick = 0.85 + 0.15 * Math.sin(now * 13) * Math.sin(now * 7.3 + 1);
  m.flames.forEach((f, k) => {
    const s = fire * (k === 0 ? 0.75 : 1) * (0.9 + 0.2 * Math.sin(now * (9 + k * 3) + k));
    f.scale.set(
      Math.max(1e-4, s),
      Math.max(1e-4, s * (1 + 0.25 * Math.sin(now * 11 + k * 2))),
      Math.max(1e-4, s),
    );
    f.position.y = 0.2 + 0.45 * s;
  });
  m.fireHalo.material.opacity = fire * (day ? 0.35 : 0.8) * flick;
  m.fireLight.intensity = fire * 5 * flick;
  // Smoke rises and leans with the wind, growing and fading.
  const sp = m.smoke.geometry.getAttribute('position') as BufferAttribute;
  const sc = m.smoke.geometry.getAttribute('color') as BufferAttribute;
  for (let i = 0; i < SMOKE; i++) {
    const f = (now * 0.12 + i / SMOKE) % 1;
    const h = f * 6;
    sp.setXYZ(
      i,
      fireAt.x + f * f * 2.2 + Math.sin(i * 2.3 + now * 0.5) * 0.25 * f,
      0.9 + h,
      fireAt.z + Math.cos(i * 1.7) * 0.3 * f,
    );
    const g = 0.55 + 0.2 * hash2(i, 1, 4);
    sc.setXYZW(i, g, g, g, fire * 0.45 * Math.sin(Math.PI * f) * (1 - f * 0.4));
  }
  sp.needsUpdate = true;
  sc.needsUpdate = true;
  const kp = m.sparks.geometry.getAttribute('position') as BufferAttribute;
  const kc = m.sparks.geometry.getAttribute('color') as BufferAttribute;
  for (let i = 0; i < SPARKS; i++) {
    const f = (now * 0.5 + hash2(i, 2, 4)) % 1;
    kp.setXYZ(
      i,
      fireAt.x + Math.sin(i * 4.1 + f * 6) * 0.35 * f,
      0.6 + f * 2.6,
      fireAt.z + Math.cos(i * 3.3 + f * 5) * 0.35 * f,
    );
    const k = fire * (1 - f) * 1.6;
    kc.setXYZ(i, k * 1.6, k * 0.8, k * 0.25);
  }
  kp.needsUpdate = true;
  kc.needsUpdate = true;
  // Lanterns and tents light up in turn.
  const hc = m.halos.geometry.getAttribute('color') as BufferAttribute;
  for (const l of m.lamps) {
    const on = smooth(l.on, l.on + 0.25, t);
    lampColor.setRGB(0.1 + 2.3 * on, 0.08 + 1.6 * on, 0.05 + 0.8 * on);
    m.cores.setColorAt(l.k, lampColor);
    // Added light: its strength is the halo's brightness.
    const a = on * (day ? 0.3 : 0.9) * (1 + 0.1 * Math.sin(now * 5 + l.on * 9));
    hc.setXYZ(l.k, a, a, a);
  }
  if (m.cores.instanceColor) m.cores.instanceColor.needsUpdate = true;
  hc.needsUpdate = true;
  for (const d of m.doors) {
    const on = smooth(d.on, d.on + 0.5, t);
    const k = on * (day ? 0.12 : 0.7);
    const r = 0.03 + 0.95 * k;
    const g = 0.025 + 0.6 * k;
    const bl = 0.02 + 0.25 * k;
    for (let i = d.from; i < d.from + d.count; i++) m.doorColor.setXYZ(i, r, g, bl);
  }
  m.doorColor.needsUpdate = true;
  m.rotor.rotation.y = now * 0.5;
  // The flag waves: a travelling wave along it, stronger at the free end.
  const fp = m.flag.geometry.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < fp.count; i++) {
    const x = m.flagBase[i * 3] ?? 0;
    const y = m.flagBase[i * 3 + 1] ?? 0;
    const k = x / 1.4;
    fp.setXYZ(i, x * (1 - 0.06 * k), y - k * k * 0.08, Math.sin(now * 4 - x * 3.2 + y) * 0.18 * k);
  }
  fp.needsUpdate = true;
  m.flag.geometry.computeVertexNormals();
}

export function CampShow({
  biome,
  at,
  sound,
}: {
  biome: BiomeId;
  at: { x: number; y: number; z: number };
  sound: SoundScape;
}) {
  const made = useMemo(() => make(biome), [biome]);
  const fireAt = useMemo(() => {
    const l = campLayout(SHOW_HOME);
    return V(l.fire.x, 0, l.fire.z);
  }, []);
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
      if (show.t >= CAMP_END) {
        show.t = CAMP_END;
        show.playing = false;
      }
    }
    const t = show.t;
    const crossed = (moment: number) => prev < moment && t >= moment && show.playing;
    if (crossed(FIRE.on)) sound.play(whooshSound, 0.8);
    for (const c of [1.2, 2.5, 3.9, 5.1, 6.8]) if (crossed(c)) sound.play(crackleSound, 0.6);
    made.lamps.forEach((l) => {
      if (crossed(l.on)) sound.play(clickSound, 0.5);
    });
    show.label = 0;
    pose(made, t, clock.elapsedTime, fireAt);
  });

  return <primitive object={made.root} position={[at.x, at.y, at.z]} />;
}

/** Lamps and tents light from dusk to dawn; the fire burns all day. */
const gameLit = { t: 0, night: false };
function gameCampFrame(m: Made, dt: number, now: number, fireAt: Vector3) {
  gameLit.night = isNight(frameState.daylight, gameLit.night);
  const want = gameLit.night ? CAMP_END : FIRE.full + 0.1;
  gameLit.t += Math.sign(want - gameLit.t) * Math.min(Math.abs(want - gameLit.t), dt);
  pose(m, gameLit.t, now, fireAt, !gameLit.night);
}

/**
 * The home camp in the game, in the look of its place: built once where campLayout puts it (the
 * hero bumps into the same tents and stakes), its fire warming through the shared fire light.
 */
export function GameCamp({ city, biome, ground }: { city: City; biome: BiomeId; ground: number }) {
  const made = useMemo(() => make(biome, city, true), [biome, city]);
  const fireAt = useMemo(() => {
    const l = campLayout(atOrigin(city));
    return V(l.fire.x, 0, l.fire.z);
  }, [city]);
  useEffect(
    () => addFire({ x: city.x + fireAt.x, y: ground + 0.4, z: city.z + fireAt.z, size: 1 }),
    [city, fireAt, ground],
  );
  useEffect(
    () => () => {
      made.dispose();
    },
    [made],
  );
  // Its shaders are made before it shows (no stop on the way there).
  useShadersFirst(useMemo(() => ({ current: made.root }), [made]));
  useFrame(({ clock }, dt) => {
    gameCampFrame(made, Math.min(dt, 0.1), clock.elapsedTime, fireAt);
  });
  return <primitive object={made.root} name="camp" position={[city.x, ground, city.z]} />;
}
