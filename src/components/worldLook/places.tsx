import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  Sprite,
  SpriteMaterial,
  type BufferGeometry,
  type Material,
  type Vector3,
} from 'three';

import { state } from '@/components/jungle/jungleState';
import { fbm, hash2 } from '@/components/jungle/noise';
import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder, type RGB } from '@/components/jungle/plantShapes';
import { warmLater } from '@/components/three/warmList';
import { SCENE_OF } from '@/components/towns/sceneOf';
import { townMaterial } from '@/components/towns/townMaterial';
import type { MysteryKind, MysterySite } from '@/game/world3d/mystery';

import type { SoundScape } from '../biomes/sound';
import type { BiomeId } from '../biomes/world';

import { beam, block, cage, egg, faceted, IRON, mix, puffTexture, smooth, V } from './build';
import { show } from './show';
import { chirpSound, shineSound, thudSound } from './sounds';
import { PLACES_END } from './things';

/**
 * The world's places, made anew and set round one glade like stations: a lost lab with a dish
 * and glowing flasks, an old explorers' camp, a dig with its strings and tools over a skeleton
 * in the earth, a ring of standing stones with carved signs, the great bones half in the
 * ground, a wild nest of sticks with eggs, a trail of footprints, a little bridge over a brook,
 * and ruins in the place's own stone (mossy in the forest, sandstone half in sand in the
 * desert, grey granite in the rocks).
 *
 * "Explore": the earth in the dig sinks layer by layer and the skeleton comes out; the signs on
 * the standing stones light up one by one; the flasks in the lab bubble brighter.
 */

const LAB = { x: -15, z: -12 };
const CAMP = { x: 15, z: -12 };
const DIG = { x: 0, z: -2 };
const STONES = { x: -17, z: 9 };
const BONES = { x: 17, z: 8 };
const NEST = { x: 7, z: 17 };
const BRIDGE = { x: -4, z: 24 };
const RUINS = { x: 0, z: -26 };

interface RuinLook {
  stone: RGB;
  moss: RGB | null;
  sand: boolean;
}

const RUIN_LOOK: Partial<Record<BiomeId, RuinLook>> = {
  forest: { stone: [0.6, 0.58, 0.52], moss: [0.3, 0.5, 0.2], sand: false },
  meadow: { stone: [0.66, 0.62, 0.56], moss: [0.4, 0.56, 0.26], sand: false },
  desert: { stone: [0.82, 0.62, 0.42], moss: null, sand: true },
  rocks: { stone: [0.56, 0.56, 0.58], moss: [0.62, 0.5, 0.25], sand: false },
};
const RUIN_DEFAULT: RuinLook = { stone: [0.6, 0.58, 0.52], moss: [0.3, 0.5, 0.2], sand: false };

const WOOD: RGB = [0.56, 0.4, 0.26];
const WOOD_DARK: RGB = [0.36, 0.25, 0.16];
const BONE: RGB = [0.92, 0.88, 0.76];
const CANVAS: RGB = [0.78, 0.72, 0.56];
const CONCRETE: RGB = [0.7, 0.7, 0.68];
const EARTH: RGB = [0.5, 0.36, 0.22];
const EARTH_DARK: RGB = [0.38, 0.27, 0.17];
const ROPE: RGB = [0.8, 0.72, 0.52];
const WATER: RGB = [0.3, 0.52, 0.6];
const LEAF: RGB = [0.3, 0.52, 0.22];

/** A bone: a shaft with knobbly ends. */
function bone(b: Builder, a: Vector3, e: Vector3, r: number, col: RGB = BONE) {
  b.tube([a, a.clone().lerp(e, 0.5), e], r, r * 0.85, 7, col, 0.8);
  for (const p of [a, e])
    b.tube(
      [p.clone().add(V(0, -r * 1.3, 0)), p, p.clone().add(V(0, r * 1.3, 0))],
      r * 1.5,
      r * 1.2,
      7,
      col,
      0.85,
    );
}

/** A skeleton lying on its side: spine, ribs, legs, tail and a long skull. */
function skeleton(b: Builder, c: Vector3, scale: number, yaw: number, col: RGB = BONE) {
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const at = (x: number, y: number, z: number) =>
    V(c.x + (x * cs + z * sn) * scale, c.y + y * scale, c.z + (-x * sn + z * cs) * scale);
  const spine: Vector3[] = [];
  for (let k = 0; k <= 14; k++) {
    const t = k / 14;
    spine.push(at(0, 0.5 + Math.sin(t * Math.PI) * 0.35, -3 + t * 6));
  }
  b.tube(spine, 0.12 * scale, 0.05 * scale, 6, col, 0.8);
  for (let k = 0; k < 14; k++) {
    const p = spine[k] ?? spine[0] ?? c;
    block(b, p.x, p.y + 0.12 * scale, p.z, 0.08 * scale, 0.22 * scale, 0.12 * scale, col, yaw);
  }
  for (let k = 0; k < 8; k++) {
    const t = 0.35 + k * 0.05;
    const top = at(0, 0.5 + Math.sin(t * Math.PI) * 0.35, -3 + t * 6);
    for (const s of [-1, 1]) {
      const r = 0.75 - Math.abs(k - 3.5) * 0.08;
      b.tube(
        [top, at(s * r * 0.8, 0.45, -3 + t * 6), at(s * r * 0.5, 0.02, -3 + t * 6 + 0.05)],
        0.05 * scale,
        0.03 * scale,
        5,
        col,
        0.85,
      );
    }
  }
  // The legs folded, the tail along the ground, the skull at the front.
  for (const [z, s] of [
    [-1.2, 1],
    [-1.0, -1],
    [1.3, 1],
    [1.5, -1],
  ] as const) {
    const hip = at(s * 0.3, 0.55, z);
    const knee = at(s * 0.9, 0.2, z + 0.6);
    bone(b, hip, knee, 0.08 * scale, col);
    bone(b, knee, at(s * 1.1, 0.06, z - 0.2), 0.06 * scale, col);
  }
  const tail: Vector3[] = [];
  for (let k = 0; k <= 8; k++)
    tail.push(at(Math.sin(k * 0.5) * 0.4, 0.45 - k * 0.05, -3 - k * 0.45));
  b.tube(tail, 0.1 * scale, 0.02 * scale, 6, col, 0.8);
  const skull = at(0, 0.75, 3.4);
  b.tube([at(0, 0.8, 2.95), skull, at(0, 0.6, 4.2)], 0.28 * scale, 0.1 * scale, 8, col, 0.85);
  block(
    b,
    skull.x,
    skull.y + 0.05 * scale,
    skull.z,
    0.12 * scale,
    0.12 * scale,
    0.12 * scale,
    [0.2, 0.18, 0.15],
    yaw,
  );
  b.tube([at(0, 0.45, 3.0), at(0, 0.42, 4.1)], 0.12 * scale, 0.05 * scale, 6, col, 0.8);
}

/** The lost lab: concrete walls, a flat roof with a dish and a solar panel, a door, flasks. */
function lab(b: Builder, glow: Builder, look: RuinLook): Vector3[] {
  const { x, z } = LAB;
  const w = 6;
  const d = 4.5;
  const h = 3;
  block(b, x, h / 2, z - d / 2, w, h, 0.3, CONCRETE);
  block(b, x - w / 2, h / 2, z, 0.3, h, d, CONCRETE);
  block(b, x + w / 2, h / 2, z, 0.3, h, d, CONCRETE);
  // The front, with a door and a big window.
  block(b, x - 2.1, h / 2, z + d / 2, 1.8, h, 0.3, CONCRETE);
  block(b, x + 1.9, h / 2, z + d / 2, 2.2, h, 0.3, CONCRETE);
  block(b, x - 0.55, 2.6, z + d / 2, 1.3, 0.8, 0.3, CONCRETE);
  block(b, x + 1.9, 1.55, z + d / 2 + 0.16, 1.6, 1, 0.04, [0.2, 0.28, 0.32]);
  block(b, x - 0.55, 1.1, z + d / 2 + 0.1, 1.1, 2.2, 0.08, [0.4, 0.55, 0.62]);
  block(b, x, h + 0.12, z, w + 0.5, 0.25, d + 0.5, mix(CONCRETE, [0.3, 0.3, 0.3], 0.3));
  // A dish on the roof and a tilted solar panel.
  const dc = V(x - 1.4, h + 1.1, z - 0.6);
  b.tube([V(dc.x, h + 0.2, dc.z), dc], 0.08, 0.06, 6, IRON, 0.9);
  b.tube(
    [dc, dc.clone().add(V(0.25, 0.15, 0.25)), dc.clone().add(V(0.5, 0.3, 0.5))],
    0.1,
    0.9,
    14,
    [0.92, 0.92, 0.9],
    0.8,
  );
  beam(b, dc.clone().add(V(0.5, 0.3, 0.5)), dc.clone().add(V(1.0, 0.75, 1.0)), 0.02, IRON);
  const sp = V(x + 1.4, h + 0.7, z);
  for (const s of [-0.6, 0.6])
    beam(b, V(sp.x + s, h + 0.2, sp.z + 0.6), V(sp.x + s, h + 0.85, sp.z + 0.6), 0.04, IRON);
  const panel = [
    V(sp.x - 0.9, h + 0.3, sp.z - 0.7),
    V(sp.x + 0.9, h + 0.3, sp.z - 0.7),
    V(sp.x - 0.9, h + 0.9, sp.z + 0.7),
    V(sp.x + 0.9, h + 0.9, sp.z + 0.7),
  ].map((p) => b.vertex(p.x, p.y, p.z, [0.15, 0.22, 0.45], 1));
  b.quad(panel[0] ?? 0, panel[1] ?? 0, panel[2] ?? 0, panel[3] ?? 0);
  // Vines up the walls (the forest takes it back).
  if (look.moss) {
    for (let k = 0; k < 6; k++) {
      const vx = x - w / 2 + 0.6 + k * 1;
      const pts: Vector3[] = [];
      for (let j = 0; j <= 6; j++)
        pts.push(V(vx + Math.sin(j + k) * 0.2, (j / 6) * (h + 0.2), z + d / 2 + 0.2));
      b.tube(pts, 0.04, 0.03, 4, LEAF, 0.8);
      for (let j = 1; j < 6; j++) {
        const p = pts[j] ?? pts[0] ?? V(0, 0, 0);
        block(b, p.x + 0.1, p.y, p.z + 0.05, 0.22, 0.14, 0.03, mix(LEAF, look.moss, 0.4), k + j);
      }
    }
  }
  // A table outside the door with flasks that glow.
  block(b, x + 2.4, 0.85, z + d / 2 + 1.3, 1.6, 0.08, 0.7, WOOD);
  for (const sx of [-0.7, 0.7])
    for (const sz of [-0.3, 0.3])
      beam(
        b,
        V(x + 2.4 + sx, 0, z + d / 2 + 1.3 + sz),
        V(x + 2.4 + sx, 0.85, z + d / 2 + 1.3 + sz),
        0.03,
        WOOD_DARK,
      );
  const flasks: Vector3[] = [];
  const cols: RGB[] = [
    [0.3, 1, 0.5],
    [0.3, 0.7, 1],
    [1, 0.4, 0.9],
  ];
  cols.forEach((c, k) => {
    const p = V(x + 1.9 + k * 0.5, 0.9, z + d / 2 + 1.3);
    // The glass neck (solid) and the glowing liquid (unlit).
    b.tube([p.clone().setY(1.16), p.clone().setY(1.38)], 0.04, 0.04, 6, [0.85, 0.92, 0.95], 1);
    glow.tube([p, p.clone().setY(1.0), p.clone().setY(1.16)], 0.14, 0.08, 8, c, 1);
    flasks.push(p.clone().setY(1.05));
  });
  return flasks;
}

/** The old explorers' camp: a sagging tent, a cold fire, a crate with a map, a backpack. */
function oldCamp(b: Builder, at: { x: number; z: number } = CAMP) {
  const { x, z } = at;
  const L = 3;
  const W = 2.6;
  const H = 1.8;
  const rows: number[][] = [];
  for (let i = 0; i <= 6; i++) {
    const zz = z - L / 2 + (i / 6) * L;
    const sag = 0.35 * Math.sin((i / 6) * Math.PI);
    const row: number[] = [];
    for (let k = -4; k <= 4; k++) {
      const a = k / 4;
      const y = Math.max(0, (H - sag) * (1 - Math.abs(a)) - 0.12 * Math.sin(Math.PI * Math.abs(a)));
      row.push(
        b.vertex(
          x + (a * W) / 2,
          y,
          zz,
          mix(CANVAS, [0.5, 0.45, 0.35], hash2(i, k, 3) * 0.4),
          0.8 + 0.2 * (1 - Math.abs(a)),
        ),
      );
    }
    rows.push(row);
  }
  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 8; k++)
      b.quad(
        rows[i]?.[k] ?? 0,
        rows[i]?.[k + 1] ?? 0,
        rows[i + 1]?.[k] ?? 0,
        rows[i + 1]?.[k + 1] ?? 0,
      );
  for (const e of [-1, 1])
    beam(b, V(x, 0, z + (e * L) / 2), V(x + 0.1 * e, H, z + (e * L) / 2), 0.04, WOOD_DARK);
  // The cold fire: a ring of stones, black logs.
  const f = V(x - 0.5, 0, z + 3);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const p = f.clone().add(V(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55));
    b.tube(
      [p.clone().setY(-0.02), p.clone().setY(0.1), p.clone().setY(0.18)],
      0.14,
      0.07,
      6,
      [0.5, 0.5, 0.48],
      0.75,
    );
  }
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1;
    b.tube(
      [
        f.clone().add(V(Math.cos(a) * 0.35, 0.05, Math.sin(a) * 0.35)),
        f.clone().add(V(-Math.cos(a) * 0.2, 0.1, -Math.sin(a) * 0.2)),
      ],
      0.06,
      0.05,
      5,
      [0.12, 0.1, 0.09],
      0.7,
    );
  }
  // A crate with a map on it, a backpack and a lantern.
  block(b, x + 1.9, 0.3, z + 2, 0.7, 0.6, 0.6, WOOD, 0.3);
  block(b, x + 1.9, 0.61, z + 2, 0.6, 0.01, 0.45, [0.92, 0.85, 0.62], 0.1);
  block(b, x + 1.75, 0.62, z + 2.05, 0.08, 0.01, 0.3, [0.75, 0.2, 0.18], 0.9);
  b.tube(
    [V(x - 1.8, 0, z + 1.5), V(x - 1.8, 0.35, z + 1.5), V(x - 1.75, 0.65, z + 1.45)],
    0.25,
    0.18,
    8,
    [0.4, 0.5, 0.3],
    0.8,
  );
  block(b, x - 1.8, 0.4, z + 1.73, 0.3, 0.25, 0.08, [0.35, 0.44, 0.26]);
  cage(b, V(x + 1.9, 0.82, z + 2.1));
}

/** The dig: a pit with walls in layers, strings on pegs over it, tools; the earth is apart. */
function dig(b: Builder) {
  const { x, z } = DIG;
  const w = 7;
  const d = 5;
  const depth = 0.9;
  // The pit's walls in bands of earth, and its floor.
  for (const [ax, az, ex, ez] of [
    [-w / 2, -d / 2, w / 2, -d / 2],
    [w / 2, -d / 2, w / 2, d / 2],
    [w / 2, d / 2, -w / 2, d / 2],
    [-w / 2, d / 2, -w / 2, -d / 2],
  ] as const) {
    for (let k = 0; k < 3; k++) {
      const y0 = -depth + (k / 3) * depth;
      const y1 = -depth + ((k + 1) / 3) * depth;
      const col = k % 2 ? EARTH : EARTH_DARK;
      const v = [
        V(x + ax, y0, z + az),
        V(x + ex, y0, z + ez),
        V(x + ax, y1, z + az),
        V(x + ex, y1, z + ez),
      ].map((p) => b.vertex(p.x, p.y + 0.02, p.z, col, 0.8));
      b.quad(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
    }
  }
  const fl = [
    V(x - w / 2, -depth, z - d / 2),
    V(x + w / 2, -depth, z - d / 2),
    V(x - w / 2, -depth, z + d / 2),
    V(x + w / 2, -depth, z + d / 2),
  ].map((p) => b.vertex(p.x, p.y + 0.02, p.z, EARTH_DARK, 0.9));
  b.quad(fl[0] ?? 0, fl[2] ?? 0, fl[1] ?? 0, fl[3] ?? 0);
  // The dig stands on a mound of earth (the land under it cannot be cut): its sloped sides.
  const skirt = [
    [-w / 2 - 0.7, -d / 2 - 0.7],
    [w / 2 + 0.7, -d / 2 - 0.7],
    [w / 2 + 0.7, d / 2 + 0.7],
    [-w / 2 - 0.7, d / 2 + 0.7],
  ] as const;
  skirt.forEach(([ax, az], k) => {
    const [ex, ez] = skirt[(k + 1) % 4] ?? [0, 0];
    const out = 1.3;
    const v = [
      V(x + ax, 0.02, z + az),
      V(x + ex, 0.02, z + ez),
      V(x + ax * (1 + out / Math.abs(ax)), -1.05, z + az * (1 + out / Math.abs(az))),
      V(x + ex * (1 + out / Math.abs(ex)), -1.05, z + ez * (1 + out / Math.abs(ez))),
    ].map((p, i) =>
      b.vertex(
        p.x,
        p.y,
        p.z,
        i < 2 ? EARTH : mix(EARTH, [0.4, 0.5, 0.25], 0.55),
        i < 2 ? 0.95 : 0.7,
      ),
    );
    b.quad(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
  });
  // A rim of dug earth all round, the pegs and the grid of strings.
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2;
    const r = 1 + 0.08 * Math.sin(a * 5);
    const p = V(x + Math.cos(a) * (w / 2 + 0.5) * r, 0, z + Math.sin(a) * (d / 2 + 0.5) * r);
    b.tube(
      [p.clone().setY(-0.05), p.clone().setY(0.18)],
      0.45,
      0.2,
      6,
      mix(EARTH, [0.6, 0.5, 0.35], hash2(k, 1, 9) * 0.5),
      0.8,
    );
  }
  for (let i = 0; i <= 4; i++) {
    const xx = x - w / 2 + (i / 4) * w;
    for (const zz of [z - d / 2 - 0.25, z + d / 2 + 0.25])
      beam(b, V(xx, 0, zz), V(xx, 0.5, zz), 0.03, WOOD);
    beam(b, V(xx, 0.42, z - d / 2 - 0.25), V(xx, 0.42, z + d / 2 + 0.25), 0.008, [0.95, 0.95, 0.9]);
  }
  for (let j = 0; j <= 3; j++) {
    const zz = z - d / 2 + (j / 3) * d;
    for (const xx of [x - w / 2 - 0.25, x + w / 2 + 0.25])
      beam(b, V(xx, 0, zz), V(xx, 0.5, zz), 0.03, WOOD);
    beam(b, V(x - w / 2 - 0.25, 0.42, zz), V(x + w / 2 + 0.25, 0.42, zz), 0.008, [0.95, 0.95, 0.9]);
  }
  // The skeleton in the pit's floor.
  skeleton(b, V(x, -depth - 0.25, z), 0.55, 1.57);
  // Tools: a bucket, a sieve, brushes, a shovel; a tarp on poles over one end.
  b.tube(
    [V(x + w / 2 + 1.2, 0, z - 1), V(x + w / 2 + 1.2, 0.45, z - 1)],
    0.2,
    0.25,
    10,
    [0.3, 0.45, 0.7],
    0.85,
  );
  b.tube(
    [V(x + w / 2 + 1.4, 0.3, z + 1), V(x + w / 2 + 1.4, 0.4, z + 1)],
    0.45,
    0.45,
    12,
    WOOD,
    0.9,
  );
  beam(b, V(x - w / 2 - 1, 0, z + 1.5), V(x - w / 2 - 0.6, 1.4, z + 1.2), 0.03, WOOD);
  block(b, x - w / 2 - 1.05, 0.12, z + 1.55, 0.3, 0.35, 0.05, IRON, 0.5);
  for (let k = 0; k < 3; k++) {
    const p = V(x + w / 2 + 0.7, 0.05, z + 0.2 + k * 0.2);
    beam(b, p, p.clone().add(V(0.35, 0, 0.05)), 0.015, WOOD);
    block(b, p.x + 0.4, 0.06, p.z + 0.05, 0.1, 0.06, 0.05, [0.85, 0.75, 0.5]);
  }
  for (const [px, pz] of [
    [-w / 2 - 0.3, -d / 2 - 0.3],
    [-w / 2 - 0.3, d / 2 + 0.3],
    [-1, -d / 2 - 0.3],
    [-1, d / 2 + 0.3],
  ] as const)
    b.tube([V(x + px, 0, z + pz), V(x + px, 2.2, z + pz)], 0.04, 0.04, 5, WOOD_DARK, 0.8);
  const t = [
    V(x - w / 2 - 0.3, 2.2, z - d / 2 - 0.3),
    V(x - 1, 2.1, z - d / 2 - 0.3),
    V(x - w / 2 - 0.3, 2.2, z + d / 2 + 0.3),
    V(x - 1, 2.1, z + d / 2 + 0.3),
  ].map((p) => b.vertex(p.x, p.y, p.z, [0.3, 0.55, 0.75], 1));
  b.quad(t[0] ?? 0, t[1] ?? 0, t[2] ?? 0, t[3] ?? 0);
}

/** The earth over the skeleton: three slabs that sink away as it is dug. */
function earthGeometry(b: Builder) {
  const w = 6.9;
  const d = 4.9;
  for (let i = 0; i <= 0; i++) {
    const seg = 14;
    const rows: number[][] = [];
    for (let j = 0; j <= seg; j++) {
      const row: number[] = [];
      for (let k = 0; k <= seg; k++) {
        const xx = -w / 2 + (k / seg) * w;
        const zz = -d / 2 + (j / seg) * d;
        const y = 0.05 * fbm(xx, zz, 2, 77);
        row.push(b.vertex(xx, y, zz, mix(EARTH, EARTH_DARK, hash2(j, k, 78) * 0.6), 0.9));
      }
      rows.push(row);
    }
    for (let j = 0; j < seg; j++)
      for (let k = 0; k < seg; k++)
        b.quad(
          rows[j]?.[k] ?? 0,
          rows[j + 1]?.[k] ?? 0,
          rows[j]?.[k + 1] ?? 0,
          rows[j + 1]?.[k + 1] ?? 0,
        );
  }
}

/** A ring of standing stones; the carved signs on them glow (apart). */
function stones(
  b: Builder,
  glow: Builder,
  look: RuinLook,
  at: { x: number; z: number } = STONES,
): Vector3[] {
  const { x, z } = at;
  const out: Vector3[] = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const p = V(x + Math.cos(a) * 4, 0, z + Math.sin(a) * 4);
    const h = 2.4 + hash2(k, 1, 20) * 1;
    const yaw = -a + Math.PI / 2;
    block(
      b,
      p.x,
      h / 2 - 0.1,
      p.z,
      0.9,
      h,
      0.55,
      mix(look.stone, [0.3, 0.3, 0.3], hash2(k, 2, 20) * 0.4),
      yaw,
    );
    block(b, p.x, h - 0.05, p.z, 0.75, 0.3, 0.45, look.moss ?? look.stone, yaw);
    // A sign carved facing the middle: a little spiral of quads.
    const n = V(x - p.x, 0, z - p.z).normalize();
    const side = V(-n.z, 0, n.x);
    const c = p
      .clone()
      .addScaledVector(n, 0.29)
      .setY(h * 0.55);
    for (let s = 0; s < 6; s++) {
      const r = 0.06 + s * 0.04;
      const an = s * 1.4 + k;
      const q = c
        .clone()
        .addScaledVector(side, Math.cos(an) * r)
        .add(V(0, Math.sin(an) * r, 0));
      const v = [
        q.clone().addScaledVector(side, -0.05),
        q.clone().addScaledVector(side, 0.05),
        q
          .clone()
          .addScaledVector(side, -0.05)
          .setY(q.y + 0.08),
        q
          .clone()
          .addScaledVector(side, 0.05)
          .setY(q.y + 0.08),
      ].map((pp) => glow.vertex(pp.x, pp.y, pp.z, [1, 1, 1], 1));
      glow.quad(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 0);
    }
    out.push(c);
  }
  // The flat stone in the middle.
  block(b, x, 0.25, z, 1.8, 0.5, 1.2, look.stone, 0.4);
  return out;
}

/** A wild nest of sticks and mud with four eggs. */
function wildNest(b: Builder, at: { x: number; z: number } = NEST) {
  const c = V(at.x, 0, at.z);
  b.tube([c.clone().setY(-0.05), c.clone().setY(0.3)], 1.4, 1.1, 14, [0.42, 0.32, 0.22], 0.75);
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    const p = c
      .clone()
      .add(V(Math.cos(a) * 1.25, 0.3 + hash2(k, 1, 30) * 0.15, Math.sin(a) * 1.25));
    const t = a + 1.4 + hash2(k, 2, 30);
    beam(
      b,
      p,
      p.clone().add(V(Math.cos(t) * 0.7, 0.05, Math.sin(t) * 0.7)),
      0.03,
      mix(WOOD_DARK, [0.5, 0.4, 0.3], hash2(k, 3, 30)),
    );
  }
  b.tube([c.clone().setY(0.28), c.clone().setY(0.33)], 1.05, 1.05, 14, [0.32, 0.24, 0.16], 1);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.6;
    const p = c.clone().add(V(Math.cos(a) * 0.4, 0.3, Math.sin(a) * 0.4));
    egg(
      b,
      p.add(V(0, 0.2, 0)),
      0.55,
      k % 2 ? [0.9, 0.85, 0.72] : [0.82, 0.88, 0.78],
      1.35 + (k - 1.5) * 0.12,
    );
  }
}

/** A trail of three-toed footprints across the glade (pressed into the ground). */
function trail(b: Builder) {
  for (let k = 0; k < 12; k++) {
    const t = k / 11;
    const x = -26 + t * 52;
    const z = 3 + Math.sin(t * 3) * 2 + (k % 2 ? 0.6 : -0.6);
    const yaw = Math.atan2(52, 6 * Math.cos(t * 3));
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const at = (px: number, pz: number) => V(x + px * c + pz * s, 0.035, z - px * s + pz * c);
    const col: RGB = [0.3, 0.24, 0.17];
    const heel = at(0, -0.1);
    const toes = [at(-0.22, 0.35), at(0, 0.45), at(0.22, 0.35)];
    for (const tp of toes) {
      const v = [
        heel.clone().add(V(-0.06, 0, 0)),
        heel.clone().add(V(0.06, 0, 0)),
        tp.clone().add(V(-0.05, 0, 0)),
        tp.clone().add(V(0.05, 0, 0)),
      ].map((p) => b.vertex(p.x, p.y, p.z, col, 1));
      b.quad(v[1] ?? 0, v[0] ?? 0, v[3] ?? 0, v[2] ?? 0);
    }
    const r: number[] = [];
    const m = b.vertex(heel.x, heel.y, heel.z, col, 1);
    for (let j = 0; j < 8; j++) {
      const a = (j / 8) * Math.PI * 2;
      r.push(b.vertex(heel.x + Math.cos(a) * 0.14, heel.y, heel.z + Math.sin(a) * 0.14, col, 1));
    }
    for (let j = 0; j < 8; j++) b.tri(m, r[(j + 1) % 8] ?? 0, r[j] ?? 0);
  }
  // A tracker's post with a sign at the trail's start.
  b.tube([V(-27, 0, 6), V(-27, 1.6, 6)], 0.05, 0.05, 5, WOOD_DARK, 0.8);
  block(b, -27, 1.45, 6.05, 0.8, 0.4, 0.05, mix(WOOD, [1, 1, 1], 0.3));
}

/** A little bridge of planks on ropes over a brook. */
function bridge(b: Builder, flat: Builder) {
  const { x, z } = BRIDGE;
  // The brook: a band of water with stones along its banks (flat, lit from above).
  const n = 20;
  let prev: number[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const xx = x - 14 + t * 28;
    const zz = z + Math.sin(t * 4) * 1.2;
    const w = 1.5 + Math.sin(t * 7) * 0.2;
    const row = [
      flat.vertex(xx, 0.05, zz - w, WATER, 1),
      flat.vertex(xx, 0.05, zz + w, mix(WATER, [0.4, 0.62, 0.6], 0.3), 1),
    ];
    if (prev.length) flat.quad(prev[0] ?? 0, prev[1] ?? 0, row[0] ?? 0, row[1] ?? 0);
    prev = row;
    for (const s of [-1, 1])
      if (hash2(k, s, 40) > 0.35) {
        const p = V(xx + (hash2(k, s, 41) - 0.5), 0, zz + s * (w + 0.15));
        b.tube(
          [p.clone().setY(-0.05), p.clone().setY(0.12), p.clone().setY(0.2)],
          0.2,
          0.1,
          6,
          [0.55, 0.55, 0.52],
          0.75,
        );
      }
  }
  const zz = z + Math.sin(0.5 * 4) * 1.2;
  for (let k = 0; k <= 12; k++) {
    const t = k / 12;
    const sag = Math.sin(t * Math.PI) * 0.18;
    const p = V(x, 0.45 - sag, zz - 2.4 + t * 4.8);
    block(
      b,
      p.x,
      p.y,
      p.z,
      1.4,
      0.08,
      0.3,
      mix(WOOD, WOOD_DARK, hash2(k, 1, 42) * 0.5),
      hash2(k, 2, 42) * 0.06,
    );
  }
  for (const s of [-0.75, 0.75]) {
    for (const e of [-1, 1])
      b.tube(
        [V(x + s, 0, zz + e * 2.6), V(x + s, 1.3, zz + e * 2.6)],
        0.07,
        0.06,
        6,
        WOOD_DARK,
        0.8,
      );
    const pts: Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      pts.push(V(x + s, 1.15 - Math.sin(t * Math.PI) * 0.25, zz - 2.6 + t * 5.2));
    }
    b.tube(pts, 0.025, 0.025, 4, ROPE, 1);
    for (let k = 1; k < 10; k++) {
      const p = pts[k] ?? pts[0] ?? V(0, 0, 0);
      beam(b, p, V(p.x, 0.45 - Math.sin((k / 10) * Math.PI) * 0.18, p.z), 0.01, ROPE);
    }
  }
}

/** Ruins in the place's own stone: broken columns, an arch, steps, a fallen head. */
function ruins(b: Builder, look: RuinLook) {
  const { x, z } = RUINS;
  const moss = look.moss;
  const col = (px: number, pz: number, h: number, lean: number) => {
    const p = V(x + px, 0, z + pz);
    const top = p.clone().add(V(lean, h, 0));
    b.tube(
      [p.clone().setY(-0.2), p.clone().add(V(lean * 0.5, h * 0.5, 0)), top],
      0.5,
      0.45,
      12,
      look.stone,
      0.75,
    );
    b.tube(
      [p.clone().setY(-0.1), p.clone().setY(0.3)],
      0.65,
      0.62,
      12,
      mix(look.stone, [0.3, 0.3, 0.3], 0.2),
      0.8,
    );
    // A jagged broken top.
    for (let k = 0; k < 5; k++) {
      const a = k * 1.25;
      b.tube(
        [
          top.clone().add(V(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25)),
          top.clone().add(V(Math.cos(a) * 0.2, 0.2 + hash2(k, h, 50) * 0.35, Math.sin(a) * 0.2)),
        ],
        0.2,
        0.02,
        5,
        look.stone,
        1,
      );
    }
    if (moss) block(b, top.x, top.y - 0.15, top.z, 0.95, 0.15, 0.95, moss);
  };
  col(-5, 0, 4.5, 0.1);
  col(-2, 0, 2.2, -0.05);
  col(2, 0, 3.4, 0.15);
  col(5, 0, 1.2, 0);
  // An arch still standing at one end.
  const ax = x + 8.5;
  for (const s of [-1.5, 1.5]) block(b, ax, 2, z + s, 0.9, 4, 0.9, look.stone);
  for (let k = 0; k <= 6; k++) {
    const a = (k / 6) * Math.PI;
    block(
      b,
      ax,
      4 + Math.sin(a) * 1.4,
      z + Math.cos(a) * 1.5,
      0.85,
      0.5,
      0.55,
      mix(look.stone, [0.3, 0.3, 0.3], (k % 2) * 0.15),
      0,
    );
  }
  // Steps up to nothing, a fallen drum of a column and a big stone head.
  for (let k = 0; k < 3; k++)
    block(
      b,
      x,
      0.15 + k * 0.3,
      z - 3 - k * 0.6,
      9 - k * 1.2,
      0.3,
      1.2,
      mix(look.stone, [0.2, 0.2, 0.2], k * 0.08),
    );
  b.tube([V(x - 3, 0.45, z + 3.2), V(x - 0.5, 0.45, z + 3.8)], 0.45, 0.45, 12, look.stone, 0.75);
  const head = V(x + 4.2, 0, z + 3.6);
  block(b, head.x, 0.9, head.z, 1.6, 1.8, 1.4, look.stone, 0.5);
  block(b, head.x - 0.25, 1.1, head.z + 0.72, 0.3, 0.15, 0.08, [0.2, 0.2, 0.2], 0.5);
  block(b, head.x + 0.35, 1.1, head.z + 0.52, 0.3, 0.15, 0.08, [0.2, 0.2, 0.2], 0.5);
  block(b, head.x, 0.6, head.z + 0.7, 0.5, 0.1, 0.08, [0.25, 0.22, 0.2], 0.5);
  if (moss) block(b, head.x, 1.85, head.z, 1.5, 0.12, 1.3, moss, 0.5);
  // Half in the sand in the desert: drifts against them.
  if (look.sand)
    for (const [px, pz, r] of [
      [-5, 0.8, 1.4],
      [2, 0.7, 1.2],
      [4.2, 3.6, 1.6],
      [8.5, 1.5, 1.3],
    ] as const)
      b.tube(
        [V(x + px, -0.1, z + pz), V(x + px, 0.35, z + pz), V(x + px, 0.6, z + pz)],
        r,
        r * 0.4,
        12,
        [0.9, 0.72, 0.48],
        0.9,
      );
  // Blocks scattered about.
  for (let k = 0; k < 8; k++) {
    const p = V(x - 7 + hash2(k, 1, 51) * 14, 0, z + 1 + hash2(k, 2, 51) * 5);
    const s = 0.5 + hash2(k, 3, 51) * 0.5;
    block(
      b,
      p.x,
      s * 0.4,
      p.z,
      s * 1.4,
      s * 0.8,
      s,
      mix(look.stone, [0.3, 0.3, 0.3], hash2(k, 4, 51) * 0.3),
      hash2(k, 5, 51) * 3,
    );
  }
}

interface Made {
  root: Group;
  earth: Mesh;
  signs: MeshBasicMaterial;
  flasks: { halo: Sprite; mat: SpriteMaterial }[];
  flaskMat: MeshBasicMaterial;
  stoneGlows: Sprite[];
  dispose: () => void;
}

const DIG_AT = { from: 0.5, to: 4.5 };
/** The dig's mound: how high its rim stands. */
const DIG_UP = 1;
const SIGNS_AT = (k: number) => 4.8 + k * 0.4;

function make(biome: BiomeId): Made {
  const look = RUIN_LOOK[biome] ?? RUIN_DEFAULT;
  const root = new Group();
  const geos: BufferGeometry[] = [];
  const mats: Material[] = [];
  const keep = <G extends BufferGeometry>(g: G) => {
    geos.push(g);
    return g;
  };
  const solid = plantMaterial({
    key: 'look-places-solid',
    wind: 0,
    windHeight: 1,
    canopy: false,
    doubleSide: true,
  });
  solid.look.value.set(5000, 1, 0, 1);
  mats.push(solid.material);

  const b = new Builder();
  const flat = new Builder();
  const glowB = new Builder();
  const signB = new Builder();
  const flaskAt = lab(b, glowB, look);
  oldCamp(b);
  const digB = new Builder();
  dig(digB);
  const digMesh = new Mesh(keep(faceted(digB)), solid.material);
  digMesh.position.y = DIG_UP;
  root.add(digMesh);
  const stoneAt = stones(b, signB, look);
  skeleton(b, V(BONES.x, -0.35, BONES.z), 1.2, -0.6);
  wildNest(b);
  trail(flat);
  bridge(b, flat);
  ruins(b, look);
  root.add(new Mesh(keep(faceted(b)), solid.material));
  root.add(new Mesh(keep(flat.geometry(false)), solid.material));
  const flaskMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  mats.push(flaskMat);
  root.add(new Mesh(keep(glowB.geometry(false)), flaskMat));
  const signs = new MeshBasicMaterial({ color: new Color(0.25, 0.22, 0.2), toneMapped: false });
  mats.push(signs);
  root.add(new Mesh(keep(signB.geometry(false)), signs));

  const eb = new Builder();
  earthGeometry(eb);
  const earth = new Mesh(keep(faceted(eb)), solid.material);
  earth.position.set(DIG.x, DIG_UP, DIG.z);
  root.add(earth);

  const warm = puffTexture(true);
  const flasks = flaskAt.map((p, k) => {
    const c: [number, number, number] =
      k === 0 ? [0.3, 1, 0.5] : k === 1 ? [0.3, 0.7, 1] : [1, 0.4, 0.9];
    const mat = new SpriteMaterial({
      map: warm,
      color: new Color(...c),
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    });
    mats.push(mat);
    const halo = new Sprite(mat);
    halo.position.copy(p);
    halo.scale.setScalar(0.9);
    root.add(halo);
    return { halo, mat };
  });
  const stoneHalo = new SpriteMaterial({
    map: warm,
    color: new Color(0.5, 0.8, 1),
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  mats.push(stoneHalo);
  const stoneGlows = stoneAt.map((p) => {
    const s = new Sprite(stoneHalo.clone());
    mats.push(s.material);
    s.position.copy(p);
    s.scale.setScalar(1.2);
    root.add(s);
    return s;
  });
  return {
    root,
    earth,
    signs,
    flasks,
    flaskMat,
    stoneGlows,
    dispose: () => {
      for (const g of geos) g.dispose();
      warm.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

function pose(m: Made, t: number, now: number): number {
  const night = state.time === 'night' ? 1 : state.time === 'sunset' ? 0.6 : 0.3;
  // The earth sinks in steps, a layer at a time.
  const dug = smooth(DIG_AT.from, DIG_AT.to, t);
  const steps = Math.floor(dug * 3) / 3 + smooth(0, 1, (dug * 3) % 1) / 3;
  m.earth.position.y = DIG_UP - steps * 1.3;
  m.earth.scale.setScalar(Math.max(1e-4, dug >= 0.999 ? 0 : 1));
  // The signs light one after another; then they all pulse.
  let lit = 0;
  m.stoneGlows.forEach((s, k) => {
    const on = smooth(SIGNS_AT(k), SIGNS_AT(k) + 0.3, t);
    lit = Math.max(lit, on);
    s.material.opacity = on * (0.6 + 0.4 * night) * (0.85 + 0.15 * Math.sin(now * 3 + k));
  });
  m.signs.color.setRGB(0.25 + 1.6 * lit, 0.22 + 2.0 * lit, 0.2 + 2.4 * lit);
  const bubble = 1 + smooth(0, 2, t) * 0.6;
  m.flasks.forEach((f, k) => {
    f.mat.opacity = (0.5 + 0.5 * night) * (0.8 + 0.2 * Math.sin(now * 4 + k * 2));
    f.halo.scale.setScalar(0.9 * bubble);
  });
  m.flaskMat.color.setScalar(0.8 + 0.6 * night);
  return t > SIGNS_AT(6) + 0.3 ? 1 : 0;
}

export function PlacesShow({
  biome,
  at,
  sound,
}: {
  biome: BiomeId;
  at: { x: number; y: number; z: number };
  sound: SoundScape;
}) {
  const made = useMemo(() => make(biome), [biome]);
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
      if (show.t >= PLACES_END) {
        show.t = PLACES_END;
        show.playing = false;
      }
    }
    const t = show.t;
    const crossed = (moment: number) => prev < moment && t >= moment && show.playing;
    for (const s of [1.6, 2.9, 4.2]) if (crossed(s)) sound.play(thudSound, 0.25);
    for (let k = 0; k < 7; k++) if (crossed(SIGNS_AT(k))) sound.play(chirpSound, 0.25);
    if (crossed(SIGNS_AT(6) + 0.3)) sound.play(shineSound, 0.8);
    show.label = pose(made, t, clock.elapsedTime);
  });
  return <primitive object={made.root} position={[at.x, at.y, at.z]} />;
}

interface MysteryShape {
  solid: BufferGeometry;
  signs: BufferGeometry;
}

/** Each kind of mystery place in each look, made once and shared by all its places. */
const mysteryShapes = new Map<string, MysteryShape>();
// Made when the module loads, so the world's warm-up builds their shaders at the start.
const mysteryMats: { solid: Material; signs: MeshBasicMaterial } = {
  solid: townMaterial('places', { doubleSide: true }),
  signs: warmLater(new MeshBasicMaterial({ color: new Color(0.25, 0.22, 0.2), toneMapped: false })),
};

function mysteryShape(kind: MysteryKind, biome: BiomeId): MysteryShape {
  const look = RUIN_LOOK[biome] ?? RUIN_DEFAULT;
  const key = `${kind}:${biome}`;
  const had = mysteryShapes.get(key);
  if (had) return had;
  const b = new Builder();
  const signB = new Builder();
  const at = { x: 0, z: 0 };
  if (kind === 'bones') skeleton(b, V(0, -0.35, 0), 1.2, 0);
  else if (kind === 'stones') stones(b, signB, look, at);
  else if (kind === 'camp') oldCamp(b, at);
  else wildNest(b, at);
  const shape = { solid: faceted(b), signs: signB.geometry(false) };
  mysteryShapes.set(key, shape);
  return shape;
}

/**
 * A mystery place in the wild (mystery.ts) in its new look: a giant skeleton half in the earth,
 * a ring of standing stones with carved signs, an old explorers' camp, or a wild nest of sticks
 * with eggs; in the stone of its place.
 */
export function GameMystery({ site, ground }: { site: MysterySite; ground: number }) {
  const shape = useMemo(() => mysteryShape(site.kind, SCENE_OF[site.biome]), [site]);
  return (
    <group position={[site.x, ground - 0.05, site.z]} rotation={[0, site.angle, 0]}>
      <mesh geometry={shape.solid} material={mysteryMats.solid} castShadow receiveShadow />
      <mesh geometry={shape.signs} material={mysteryMats.signs} />
    </group>
  );
}
