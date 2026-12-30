import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Sprite,
  SpriteMaterial,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';

import { fbm, hash2 } from '@/components/jungle/noise';
import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder, type RGB } from '@/components/jungle/plantShapes';

import type { SoundScape } from '../biomes/sound';
import type { BiomeId } from '../biomes/world';

import { beam, block, box, crystal } from './build';
import { show } from './show';
import { pickSound, splitSound } from './sounds';
import { MINE_END } from './things';

/**
 * A mine in a rock: outside, a craggy hill with a mouth framed in timber, a lantern over it,
 * rails coming out to a cart full of ore and a pile of it. Inside, a tunnel with a bend, held up
 * by timber frames, lit by lanterns, to a hall with veins of ore in its walls; a pickaxe digs one
 * vein out (sparks and grit), the lump of ore flies into the cart, and over a day the vein grows
 * back. The inside is lit only by its lanterns (baked into its colours) and a little daylight at
 * the mouth: one unlit draw, so it stays dark whatever the sun does outside.
 */

/** The hill: its middle (from the stage), radius and height. */
const HILL = { z: -14, r: 16, h: 13 } as const;
/** The tunnel's way, from outside the mouth to the hall (local metres; floor at 0). */
const WAY = [
  new Vector3(0, 0, 3.2),
  new Vector3(0, 0, -4),
  new Vector3(-1.5, 0, -9),
  new Vector3(-4, 0, -13),
  new Vector3(-6, 0, -17),
];
/** Where the mouth is (the timber frame). */
const MOUTH_Z = 1.6;

const HITS = [0.5, 1.3, 2.1, 2.9];
const STRIKE = 0.12;
const FLY = [3.15, 3.8] as const;
const REGROW = [5, 11] as const;

const ease = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));

/** The rock's colours by biome: [rock, dark rock, top (snow, moss or ash)]. */
const ROCK: Partial<Record<BiomeId, [RGB, RGB, RGB]>> = {
  rocks: [
    [0.6, 0.58, 0.55],
    [0.44, 0.42, 0.4],
    [0.46, 0.54, 0.3],
  ],
  snow: [
    [0.52, 0.54, 0.58],
    [0.38, 0.4, 0.44],
    [0.95, 0.96, 0.98],
  ],
  volcano: [
    [0.24, 0.22, 0.21],
    [0.15, 0.14, 0.14],
    [0.32, 0.3, 0.28],
  ],
  desert: [
    [0.78, 0.5, 0.32],
    [0.62, 0.38, 0.24],
    [0.84, 0.6, 0.4],
  ],
};
const ROCK_DEFAULT: [RGB, RGB, RGB] = [
  [0.55, 0.52, 0.48],
  [0.4, 0.38, 0.35],
  [0.42, 0.52, 0.28],
];

const TIMBER: RGB = [0.5, 0.36, 0.22];
const TIMBER_DARK: RGB = [0.36, 0.25, 0.15];
const IRON: RGB = [0.42, 0.42, 0.45];
const ORE: RGB = [0.3, 0.33, 0.4];
const ORE_BRIGHT: RGB = [0.62, 0.7, 0.85];
const GOLD: RGB = [1, 0.8, 0.32];

/** The way as points every metre, with how far along it each one is. */
function wayPoints(): { p: Vector3[]; d: number[] } {
  const p: Vector3[] = [];
  const d: number[] = [];
  let along = 0;
  for (let i = 0; i < WAY.length - 1; i++) {
    const a = WAY[i] ?? new Vector3();
    const b = WAY[i + 1] ?? a;
    const len = a.distanceTo(b);
    const n = Math.max(1, Math.round(len * 2));
    for (let k = 0; k < n; k++) {
      p.push(a.clone().lerp(b, k / n));
      d.push(along + (len * k) / n);
    }
    along += len;
  }
  p.push((WAY[WAY.length - 1] ?? new Vector3()).clone());
  d.push(along);
  return { p, d };
}

/** The hill's height at a distance from its middle (steep in front, where the mouth is). */
const hillAt = (r: number, a: number, seed: number) => {
  const t = clamp01(1 - (r / HILL.r) ** 2);
  // Crags: sharp ridges standing out of the dome.
  const ridge = (1 - Math.abs(fbm(Math.cos(a) * 3 + seed, r / 5 + Math.sin(a) * 3, 3, 32))) ** 3;
  return (
    HILL.h *
    t ** 0.38 *
    (1 + 0.18 * fbm(Math.cos(a) * 2 + seed, Math.sin(a) * 2, 2, 31) + 0.35 * ridge * t)
  );
};

/** The hill, with a hole where the tunnel goes in; lit like the plants. */
function hillGeometry(colors: [RGB, RGB, RGB], seed: number): BufferGeometry {
  const b = new Builder();
  const rings = 18;
  const sides = 72;
  const ids: number[][] = [];
  const at: Vector3[][] = [];
  for (let i = 0; i <= rings; i++) {
    const r = HILL.r * (1 - i / rings) + 0.01;
    const row: number[] = [];
    const prow: Vector3[] = [];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const rough = 1 + 0.16 * fbm(k * 0.35 + seed, i * 0.45, 3, 33);
      const x = Math.sin(a) * r * rough;
      const z = HILL.z + Math.cos(a) * r * rough;
      const y = i === 0 ? -1.2 : hillAt(r, a, seed);
      const top = y > HILL.h * 0.75 + 1.5 * fbm(x / 6, z / 6, 2, 34);
      const dark = fbm(x / 4, y / 3 + z / 4, 2, 35) > 0.15;
      const c = top ? colors[2] : dark ? colors[1] : colors[0];
      row.push(b.vertex(x, y, z, c, 0.75 + 0.3 * (y / HILL.h)));
      prow.push(new Vector3(x, y, z));
    }
    ids.push(row);
    at.push(prow);
  }
  const mid = new Vector3();
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      const a = ids[i]?.[k] ?? 0;
      const c = ids[i]?.[n] ?? 0;
      const a2 = ids[i + 1]?.[k] ?? 0;
      const c2 = ids[i + 1]?.[n] ?? 0;
      // The hole: faces in front, low down, over the tunnel's width.
      mid
        .copy(at[i]?.[k] ?? mid)
        .add(at[i]?.[n] ?? mid)
        .add(at[i + 1]?.[k] ?? mid)
        .add(at[i + 1]?.[n] ?? mid)
        .multiplyScalar(0.25);
      if (mid.z > HILL.z + 6 && Math.abs(mid.x) < 2.8 && mid.y < 6.5) continue;
      b.quad(a, c, a2, c2);
    }
  }
  // The rock face round the mouth: a craggy wall with the doorway cut out, closing the hill.
  const cols = 28;
  const rows = 20;
  const grid: number[][] = [];
  for (let j = 0; j <= rows; j++) {
    const row: number[] = [];
    for (let k = 0; k <= cols; k++) {
      const x = -7 + (k / cols) * 14;
      const y = -0.6 + (j / rows) * 10.5;
      // Lower at the sides, so it melts into the hill.
      const top = 10 - Math.abs(x) * 0.9;
      const yy = Math.min(y, top);
      const bump = 0.45 * fbm(x / 1.6 + seed, yy / 1.6, 3, 36);
      const z = MOUTH_Z - 0.35 - Math.abs(x) * 0.25 - Math.max(0, yy - 4) * 0.35 + bump;
      const dark = fbm(x / 2, yy / 2, 2, 37) > 0.1;
      row.push(b.vertex(x, yy, z, dark ? colors[1] : colors[0], 0.8 + 0.25 * (yy / 10)));
    }
    grid.push(row);
  }
  for (let j = 0; j < rows; j++) {
    for (let k = 0; k < cols; k++) {
      const x = -7 + ((k + 0.5) / cols) * 14;
      const y = -0.6 + ((j + 0.5) / rows) * 10.5;
      if (Math.abs(x) < 1.85 && y < 3.4) continue;
      b.quad(
        grid[j]?.[k] ?? 0,
        grid[j]?.[k + 1] ?? 0,
        grid[j + 1]?.[k] ?? 0,
        grid[j + 1]?.[k + 1] ?? 0,
      );
    }
  }
  return b.geometry();
}

/** The tunnel's cross-section at a place: half width, wall height, arch height. */
const section = (u: number): [number, number, number] => {
  const hall = clamp01((u - 0.78) / 0.2);
  return [1.7 + 2.6 * hall, 2.1 + 1.1 * hall, 1.1 + 1.2 * hall];
};

interface Lantern {
  p: Vector3;
}

/** Light from the lanterns and the mouth, baked into the inside's colours. */
function bake(b: Builder, lanterns: readonly Lantern[], from: number): void {
  const warm = [1, 0.74, 0.44];
  for (let i = from; i < b.pos.length / 3; i++) {
    const x = b.pos[i * 3] ?? 0;
    const y = b.pos[i * 3 + 1] ?? 0;
    const z = b.pos[i * 3 + 2] ?? 0;
    let lr = 0.06;
    let lg = 0.06;
    let lb = 0.07;
    for (const l of lanterns) {
      const d2 = (x - l.p.x) ** 2 + (y - l.p.y) ** 2 + (z - l.p.z) ** 2;
      const k = 2.4 / (1 + d2 / 3);
      lr += (warm[0] ?? 1) * k;
      lg += (warm[1] ?? 1) * k;
      lb += (warm[2] ?? 1) * k;
    }
    // Daylight coming in at the mouth.
    const day = clamp01(1 - (MOUTH_Z - z) / 7) * 0.7;
    lr += day;
    lg += day;
    lb += day * 1.05;
    // Soft roll-off, so things right by a lantern glow instead of turning white.
    const soft = (l: number) => l / (1 + l * 0.35);
    b.col[i * 3] = (b.col[i * 3] ?? 0) * soft(lr) * 1.35;
    b.col[i * 3 + 1] = (b.col[i * 3 + 1] ?? 0) * soft(lg) * 1.35;
    b.col[i * 3 + 2] = (b.col[i * 3 + 2] ?? 0) * soft(lb) * 1.35;
  }
}

interface Inside {
  geometry: BufferGeometry;
  lanterns: Lantern[];
  /** The vein that is dug, its foot and the way it points (out of the wall). */
  vein: { at: Vector3; out: Vector3 };
  cart: Vector3;
  cartYaw: number;
}

/** The tunnel and the hall, their timber, rails and veins, lit by the lanterns. */
function insideGeometry(colors: [RGB, RGB, RGB], seed: number): Inside {
  const b = new Builder();
  const { p, d } = wayPoints();
  const total = d[d.length - 1] ?? 1;
  const ARCH = 14;
  const rings: number[][] = [];
  const dir = new Vector3();
  const side = new Vector3();
  const lanterns: Lantern[] = [];
  const frames: { at: Vector3; side: Vector3; hw: number; wall: number }[] = [];
  p.forEach((c, i) => {
    const next = p[Math.min(p.length - 1, i + 1)] ?? c;
    const prev = p[Math.max(0, i - 1)] ?? c;
    dir.subVectors(next, prev).normalize();
    side.set(-dir.z, 0, dir.x);
    const u = (d[i] ?? 0) / total;
    const [hw, wall, arch] = section(u);
    const ring: number[] = [];
    // Floor left → up the left wall → over the arch → down the right wall → floor right.
    const pts: [number, number][] = [
      [-hw, 0.03],
      [-hw, wall * 0.3],
      [-hw, wall * 0.6],
      [-hw, wall],
    ];
    for (let k = 1; k < ARCH; k++) {
      const a = Math.PI - (k / ARCH) * Math.PI;
      pts.push([Math.cos(a) * hw, wall + Math.sin(a) * arch]);
    }
    pts.push([hw, wall], [hw, wall * 0.6], [hw, wall * 0.3], [hw, 0.03]);
    pts.forEach(([s, y], k) => {
      const floor = y < 0.05;
      const n = floor ? 0 : 0.22 * fbm((d[i] ?? 0) * 0.6 + k, y * 0.7, 2, 41 + seed);
      const x = c.x + side.x * s * (1 + n);
      const z = c.z + side.z * s * (1 + n);
      const dark = fbm(x / 2.5, y / 2 + z / 2.5, 2, 42) > 0.1;
      const col = floor ? ([0.34, 0.28, 0.22] as RGB) : dark ? colors[1] : colors[0];
      // Strata and blotches, so the rock reads as rock in the lanterns' light.
      const strata = 0.85 + 0.25 * Math.sin(y * 5 + fbm(x, z, 2, 43) * 3);
      const blot = 0.8 + 0.4 * (fbm(x * 1.3, y * 1.3 + z * 1.3, 2, 44) * 0.5 + 0.5);
      ring.push(b.vertex(x, y + (floor ? 0 : n * 0.5), z, col, floor ? blot : strata * blot));
    });
    rings.push(ring);
    // A timber frame every 2.5 m (not in the hall) and a lantern on every other one.
    const along = d[i] ?? 0;
    if (along > 1.5 && u < 0.78 && along % 2.5 < 0.25)
      frames.push({ at: c.clone(), side: side.clone(), hw: hw - 0.2, wall });
  });
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i] ?? [];
    const r1 = rings[i + 1] ?? [];
    for (let k = 0; k < r0.length - 1; k++)
      b.quad(r0[k] ?? 0, r0[k + 1] ?? 0, r1[k] ?? 0, r1[k + 1] ?? 0);
    // The floor across.
    b.quad(r0[r0.length - 1] ?? 0, r0[0] ?? 0, r1[r1.length - 1] ?? 0, r1[0] ?? 0);
  }
  // The hall's far wall.
  const last = rings[rings.length - 1] ?? [];
  const endC = p[p.length - 1] ?? new Vector3();
  const endDir = new Vector3().subVectors(endC, p[p.length - 2] ?? endC).normalize();
  // Closed by rings of rough rock bulging away, so it has no smooth fan in the middle.
  const centre = new Vector3(endC.x + endDir.x * 1.5, 2.3, endC.z + endDir.z * 1.5);
  let prevRing = last;
  for (let j = 1; j <= 4; j++) {
    const t = j / 5;
    const ring = last.map((v, k) => {
      const at = new Vector3(b.pos[v * 3] ?? 0, b.pos[v * 3 + 1] ?? 0, b.pos[v * 3 + 2] ?? 0);
      at.lerp(centre, t);
      const bump = 0.6 * fbm(k * 0.9 + j * 1.7, j * 1.3, 2, 45 + seed);
      at.addScaledVector(endDir, bump + Math.sin(t * Math.PI * 0.5) * 0.6);
      const shade = 0.75 + 0.4 * (fbm(at.x * 1.3, at.y * 1.3, 2, 46) * 0.5 + 0.5);
      return b.vertex(at.x, at.y, at.z, (j + k) % 3 === 0 ? colors[0] : colors[1], shade);
    });
    for (let k = 0; k < ring.length; k++) {
      const k2 = (k + 1) % ring.length;
      b.quad(prevRing[k] ?? 0, prevRing[k2] ?? 0, ring[k] ?? 0, ring[k2] ?? 0);
    }
    prevRing = ring;
  }
  const capMid = b.vertex(
    centre.x + endDir.x * 0.9,
    centre.y,
    centre.z + endDir.z * 0.9,
    colors[1],
    0.9,
  );
  for (let k = 0; k < prevRing.length; k++)
    b.tri(capMid, prevRing[k] ?? 0, prevRing[(k + 1) % prevRing.length] ?? 0);

  frames.forEach((f, n) => {
    const up = new Vector3(0, 1, 0);
    const l = f.at.clone().addScaledVector(f.side, -f.hw);
    const r = f.at.clone().addScaledVector(f.side, f.hw);
    beam(b, l, l.clone().addScaledVector(up, f.wall + 0.25), 0.13, TIMBER);
    beam(b, r, r.clone().addScaledVector(up, f.wall + 0.25), 0.13, TIMBER);
    const top = f.wall + 0.3;
    beam(b, l.clone().setY(top), r.clone().setY(top), 0.15, TIMBER_DARK);
    if (n % 2 === 1)
      lanterns.push({
        p: f.at
          .clone()
          .addScaledVector(f.side, f.hw - 0.25)
          .setY(f.wall + 0.05),
      });
  });
  // Lanterns in the hall, and two great timber posts holding up a beam across it.
  const hallSide = new Vector3(-endDir.z, 0, endDir.x);
  const hallMid = endC.clone().addScaledVector(endDir, -2.4);
  for (const sgn of [-1, 1]) {
    const foot = hallMid.clone().addScaledVector(hallSide, sgn * 2.6);
    beam(b, foot, foot.clone().setY(3.6), 0.2, TIMBER);
    beam(
      b,
      foot.clone().setY(2.9),
      foot
        .clone()
        .setY(3.5)
        .addScaledVector(hallSide, -sgn * 0.9),
      0.1,
      TIMBER_DARK,
    );
  }
  beam(
    b,
    hallMid.clone().addScaledVector(hallSide, -3.2).setY(3.7),
    hallMid.clone().addScaledVector(hallSide, 3.2).setY(3.7),
    0.22,
    TIMBER_DARK,
  );
  lanterns.push(
    { p: endC.clone().addScaledVector(hallSide, -3.2).addScaledVector(endDir, -1).setY(2.6) },
    { p: endC.clone().addScaledVector(hallSide, 3.2).addScaledVector(endDir, -2).setY(2.6) },
  );

  // Rails and sleepers, inside only (the mouth on).
  for (let i = 0; i < p.length - 2; i++) {
    const a = p[i] ?? new Vector3();
    const c = p[i + 1] ?? a;
    if (a.z > MOUTH_Z) continue;
    dir.subVectors(c, a).normalize();
    side.set(-dir.z, 0, dir.x);
    for (const s of [-0.45, 0.45])
      beam(
        b,
        a.clone().addScaledVector(side, s).setY(0.14),
        c.clone().addScaledVector(side, s).setY(0.14),
        0.035,
        IRON,
      );
    beam(
      b,
      a.clone().addScaledVector(side, -0.7).setY(0.06),
      a.clone().addScaledVector(side, 0.7).setY(0.06),
      0.07,
      TIMBER_DARK,
    );
  }

  // Veins in the hall's walls: clusters of ore, one of them gold.
  const hall = endC.clone().addScaledVector(endDir, -2.5);
  const [hw, wall] = section(1);
  for (let v = 0; v < 6; v++) {
    const sgn = v % 2 ? 1 : -1;
    const at = hall
      .clone()
      .addScaledVector(endDir, -1.5 + Math.floor(v / 2) * 1.6)
      .addScaledVector(hallSide, sgn * (hw * 0.95))
      .setY(0.8 + hash2(v, 1, 5) * (wall - 0.6));
    const out = hallSide.clone().multiplyScalar(-sgn);
    const c = v === 3 ? GOLD : ORE;
    for (let k = 0; k < 6; k++) {
      const o = new Vector3(
        (hash2(v, k, 6) - 0.5) * 0.7,
        (hash2(v, k, 7) - 0.5) * 0.6,
        (hash2(v, k, 8) - 0.5) * 0.7,
      );
      crystal(
        b,
        at.clone().add(o),
        out.clone().add(o.clone().multiplyScalar(0.8)),
        0.16 + hash2(v, k, 9) * 0.14,
        k === 0 ? ORE_BRIGHT : c,
        v * 7 + k,
      );
    }
  }
  bake(b, lanterns, 0);
  // The dug vein: on the far wall, at chest height.
  const vein = {
    at: endC.clone().addScaledVector(endDir, 0.9).setY(1.4),
    out: endDir.clone().multiplyScalar(-1),
  };
  const cartAt = endC.clone().addScaledVector(endDir, -1.7);
  return {
    geometry: b.geometry(false),
    lanterns,
    vein,
    cart: cartAt,
    cartYaw: Math.atan2(endDir.x, endDir.z),
  };
}

/** A mine cart: a tapered iron tub on four wheels; `ore` puts a heap of ore in it. */
function cartGeometry(b: Builder, at: Vector3, yaw: number, ore: boolean, lit: boolean): void {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const local = (x: number, y: number, z: number) =>
    new Vector3(at.x + c * x + s * z, at.y + y, at.z - s * x + c * z);
  const u = new Vector3(c, 0, -s);
  const w = new Vector3(s, 0, c);
  const v = new Vector3(0, 1, 0);
  // The tub: bottom, four sides leaning out.
  box(
    b,
    local(0, 0.42, 0),
    u.clone().multiplyScalar(0.5),
    v.clone().multiplyScalar(0.05),
    w.clone().multiplyScalar(0.7),
    IRON,
  );
  for (const sx of [-1, 1])
    beam(
      b,
      local(sx * 0.52, 0.45, -0.72),
      local(sx * 0.62, 1.0, -0.82).add(w.clone().multiplyScalar(0)),
      0.04,
      IRON,
    );
  for (const sx of [-1, 1]) {
    box(
      b,
      local(sx * 0.57, 0.72, 0),
      u.clone().multiplyScalar(0.04),
      v.clone().multiplyScalar(0.3),
      w.clone().multiplyScalar(0.78),
      lit ? [0.5, 0.36, 0.24] : IRON,
    );
  }
  for (const sz of [-1, 1]) {
    box(
      b,
      local(0, 0.72, sz * 0.76),
      u.clone().multiplyScalar(0.6),
      v.clone().multiplyScalar(0.3),
      w.clone().multiplyScalar(0.04),
      lit ? [0.46, 0.33, 0.22] : IRON,
    );
  }
  // Wheels: short thick discs as boxes turned along the rails.
  for (const sx of [-0.45, 0.45])
    for (const sz of [-0.45, 0.45])
      box(
        b,
        local(sx, 0.2, sz),
        u.clone().multiplyScalar(0.05),
        v.clone().multiplyScalar(0.17),
        w.clone().multiplyScalar(0.17),
        [0.2, 0.2, 0.22],
      );
  if (ore)
    for (let k = 0; k < 9; k++) {
      const o = local(
        (hash2(k, 1, 3) - 0.5) * 0.8,
        1.0 + hash2(k, 2, 3) * 0.12,
        (hash2(k, 3, 3) - 0.5) * 1.2,
      );
      crystal(b, o, new Vector3(0, 1, 0), 0.16 + hash2(k, 4, 3) * 0.08, k === 4 ? GOLD : ORE, k);
    }
}

/** A pickaxe: handle along -z from the grip (origin), the double-pointed iron head at its end. */
function pickGeometry(): BufferGeometry {
  const b = new Builder();
  const len = 1.15;
  b.tube(
    [new Vector3(0, 0, 0.15), new Vector3(0, 0, -len)],
    0.045,
    0.04,
    6,
    [0.55, 0.38, 0.22],
    0.85,
  );
  const head = new Vector3(0, 0, -len);
  for (const sgn of [-1, 1]) {
    const pts = [
      head.clone(),
      head.clone().add(new Vector3(0, sgn * 0.3, 0.04)),
      head.clone().add(new Vector3(0, sgn * 0.4, 0.14)),
    ];
    b.tube(pts, 0.075, 0.012, 5, [0.62, 0.64, 0.68], 0.8);
  }
  return b.geometry();
}

/** A lantern: a small iron cage round a glowing core. */
function lanternCage(b: Builder, at: Vector3): void {
  block(b, at.x, at.y + 0.17, at.z, 0.22, 0.04, 0.22, [0.15, 0.15, 0.16]);
  block(b, at.x, at.y - 0.17, at.z, 0.22, 0.04, 0.22, [0.15, 0.15, 0.16]);
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const)
    beam(
      b,
      new Vector3(at.x + sx * 0.1, at.y - 0.17, at.z + sz * 0.1),
      new Vector3(at.x + sx * 0.1, at.y + 0.17, at.z + sz * 0.1),
      0.012,
      [0.15, 0.15, 0.16],
    );
  beam(
    b,
    new Vector3(at.x, at.y + 0.19, at.z),
    new Vector3(at.x, at.y + 0.4, at.z),
    0.01,
    [0.15, 0.15, 0.16],
  );
}

/** A soft round glow (a lantern's halo). */
function glowTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,220,160,1)');
    r.addColorStop(0.25, 'rgba(255,170,80,0.5)');
    r.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }
  return new CanvasTexture(c);
}

interface Made {
  root: Group;
  pick: Group;
  vein: Mesh;
  cartOre: Mesh;
  flying: InstancedMesh;
  lump: Mesh;
  veinAt: Vector3;
  cartAt: Vector3;
  dispose: () => void;
}

const dummy = new Object3D();

function make(biome: BiomeId): Made {
  const colors = ROCK[biome] ?? ROCK_DEFAULT;
  const seed = biome.length * 1.3;
  const root = new Group();
  const geos: BufferGeometry[] = [];
  const mats: Material[] = [];

  // Outside: the hill, the timber frame, rails and a full cart, the ore pile, the lantern's cage.
  const rock = plantMaterial({
    key: 'look-mine-rock',
    wind: 0,
    windHeight: 1,
    canopy: false,
    doubleSide: true,
  });
  rock.look.value.set(5000, 1, 0, 1);
  const hill = hillGeometry(colors, seed);
  geos.push(hill);
  mats.push(rock.material);
  root.add(new Mesh(hill, rock.material));

  const wood = plantMaterial({ key: 'look-mine-wood', wind: 0, windHeight: 1, canopy: false });
  wood.look.value.set(5000, 1, 0, 1);
  mats.push(wood.material);
  const ob = new Builder();
  const fz = MOUTH_Z;
  beam(ob, new Vector3(-2, -0.2, fz), new Vector3(-1.9, 3.5, fz), 0.2, TIMBER);
  beam(ob, new Vector3(2, -0.2, fz), new Vector3(1.9, 3.5, fz), 0.2, TIMBER);
  beam(ob, new Vector3(-2.6, 3.55, fz), new Vector3(2.6, 3.55, fz), 0.24, TIMBER_DARK);
  beam(ob, new Vector3(-1.2, 3.3, fz + 0.05), new Vector3(-2.6, 1.9, fz + 0.05), 0.1, TIMBER_DARK);
  lanternCage(ob, new Vector3(0, 3.0, fz + 0.45));
  beam(
    ob,
    new Vector3(0, 3.55, fz + 0.2),
    new Vector3(0, 3.42, fz + 0.45),
    0.02,
    [0.15, 0.15, 0.16],
  );
  // Rails out of the mouth to the cart.
  for (let z = fz; z < 9; z += 0.7) {
    beam(ob, new Vector3(-0.7, 0.06, z), new Vector3(0.7, 0.06, z), 0.07, TIMBER_DARK);
  }
  for (const s of [-0.45, 0.45])
    beam(ob, new Vector3(s, 0.14, fz - 0.5), new Vector3(s, 0.14, 9.2), 0.035, IRON);
  cartGeometry(ob, new Vector3(0, 0, 7.4), 0, true, true);
  // A heap of ore by the rails, and a sign post of timber.
  for (let k = 0; k < 14; k++)
    crystal(
      ob,
      new Vector3(
        2.4 + (hash2(k, 1, 8) - 0.5) * 1.4,
        0.1 + hash2(k, 2, 8) * 0.25,
        6 + (hash2(k, 3, 8) - 0.5) * 1.2,
      ),
      new Vector3(hash2(k, 4, 8) - 0.5, 1, hash2(k, 5, 8) - 0.5),
      0.22 + hash2(k, 6, 8) * 0.12,
      k % 5 === 0 ? ORE_BRIGHT : ORE,
      k,
    );
  beam(ob, new Vector3(-3.2, 0, 4), new Vector3(-3.2, 1.8, 4), 0.07, TIMBER);
  block(ob, -3.2, 1.6, 4.05, 1.1, 0.45, 0.06, [0.62, 0.46, 0.3], 0);
  const outside = ob.geometry(false);
  geos.push(outside);
  root.add(new Mesh(outside, wood.material));

  // Inside: one unlit shape with its light baked in.
  const inside = insideGeometry(colors, seed);
  geos.push(inside.geometry);
  const dark = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  mats.push(dark);
  root.add(new Mesh(inside.geometry, dark));

  // The lanterns' cores and halos (inside and the one at the mouth).
  const glowTex = glowTexture();
  const halo = new SpriteMaterial({
    map: glowTex,
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  const core = new MeshBasicMaterial({ color: new Color(2.4, 1.7, 0.9), toneMapped: false });
  const coreGeo = new BoxGeometry(0.12, 0.22, 0.12);
  mats.push(halo, core);
  geos.push(coreGeo);
  const cages = new Builder();
  for (const l of [...inside.lanterns, { p: new Vector3(0, 3.0, fz + 0.45) }]) {
    const m = new Mesh(coreGeo, core);
    m.position.copy(l.p);
    root.add(m);
    const s = new Sprite(halo);
    s.position.copy(l.p);
    s.scale.setScalar(1.6);
    root.add(s);
    if (l.p.z < fz) lanternCage(cages, l.p);
  }
  const cageGeo = cages.geometry(false);
  geos.push(cageGeo);
  const cageMat = new MeshBasicMaterial({ vertexColors: true });
  mats.push(cageMat);
  root.add(new Mesh(cageGeo, cageMat));

  // The cart in the hall (unlit like the rest inside) and its growing heap of ore.
  const cb = new Builder();
  cartGeometry(cb, inside.cart, inside.cartYaw, false, false);
  bake(cb, inside.lanterns, 0);
  const cartGeo = cb.geometry(false);
  geos.push(cartGeo);
  root.add(new Mesh(cartGeo, dark));
  const oreB = new Builder();
  for (let k = 0; k < 9; k++)
    crystal(
      oreB,
      new Vector3(
        (hash2(k, 1, 3) - 0.5) * 0.8,
        0.95 + hash2(k, 2, 3) * 0.12,
        (hash2(k, 3, 3) - 0.5) * 1.2,
      ),
      new Vector3(hash2(k, 5, 3) - 0.5, 0.6, hash2(k, 6, 3) - 0.5),
      0.16 + hash2(k, 4, 3) * 0.08,
      k % 4 === 0 ? ORE_BRIGHT : ORE,
      k,
    );
  bake(
    oreB,
    inside.lanterns.map((l) => ({ p: l.p.clone().sub(inside.cart) })),
    0,
  );
  const cartOreGeo = oreB.geometry(false);
  geos.push(cartOreGeo);
  const cartOre = new Mesh(cartOreGeo, dark);
  cartOre.position.copy(inside.cart);
  cartOre.rotation.y = inside.cartYaw;
  root.add(cartOre);

  // The vein that is dug: its own shape, so it can shrink and grow back.
  const vb = new Builder();
  for (let k = 0; k < 8; k++) {
    const o = new Vector3(
      (hash2(k, 1, 11) - 0.5) * 0.9,
      (hash2(k, 2, 11) - 0.5) * 0.7,
      (hash2(k, 3, 11) - 0.5) * 0.3,
    );
    crystal(
      vb,
      o,
      inside.vein.out.clone().add(o),
      0.38 + hash2(k, 4, 11) * 0.22,
      k % 3 === 0 ? ORE_BRIGHT : ORE,
      k,
    );
  }
  bake(
    vb,
    inside.lanterns.map((l) => ({ p: l.p.clone().sub(inside.vein.at) })),
    0,
  );
  const veinGeo = vb.geometry(false);
  geos.push(veinGeo);
  const vein = new Mesh(veinGeo, dark);
  vein.position.copy(inside.vein.at);
  root.add(vein);
  const lump = new Mesh(veinGeo, dark);
  lump.scale.setScalar(0.0001);
  root.add(lump);

  // The pickaxe, held over the vein.
  const pickGeo = pickGeometry();
  geos.push(pickGeo);
  const pickMat = new MeshBasicMaterial({ vertexColors: true });
  mats.push(pickMat);
  const pickMesh = new Mesh(pickGeo, pickMat);
  const pick = new Group();
  pick.add(pickMesh);
  pick.position.copy(inside.vein.at).addScaledVector(inside.vein.out, 1.05).setY(2.0);
  pick.rotation.order = 'YXZ';
  pick.rotation.y = Math.atan2(inside.vein.out.x, inside.vein.out.z);
  root.add(pick);

  // Sparks and grit.
  const bitGeo = new BoxGeometry(1, 1, 1);
  const bitMat = new MeshBasicMaterial({ color: new Color(1, 1, 1), toneMapped: false });
  geos.push(bitGeo);
  mats.push(bitMat);
  const flying = new InstancedMesh(bitGeo, bitMat, HITS.length * 14);
  flying.frustumCulled = false;
  for (let i = 0; i < flying.count; i++) {
    const spark = i % 14 < 8;
    flying.setColorAt(
      i,
      spark
        ? new Color(3, 2, 0.8)
        : new Color(colors[1][0] * 0.5, colors[1][1] * 0.5, colors[1][2] * 0.5),
    );
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    flying.setMatrixAt(i, dummy.matrix);
  }
  root.add(flying);

  return {
    root,
    pick,
    vein,
    cartOre,
    flying,
    lump,
    veinAt: inside.vein.at.clone(),
    cartAt: inside.cart.clone(),
    dispose: () => {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
      glowTex.dispose();
    },
  };
}

/** Everything of the show where it is at moment `t`; returns the label to show (0 none). */
function pose(m: Made, t: number, out: Vector3): number {
  // The pick: raised high, a fast blow down into the vein, a short stop, pulled back up.
  let swing = -1.1;
  for (const h of HITS) {
    const u = t - h;
    if (u >= 0 && u < 0.8)
      swing =
        u < STRIKE
          ? -1.1 + 1.75 * (u / STRIKE)
          : u < STRIKE + 0.12
            ? 0.65
            : 0.65 - 1.75 * ease((u - STRIKE - 0.12) / 0.56);
  }
  m.pick.rotation.x = swing;
  m.pick.scale.setScalar(t < 3.4 || t >= MINE_END ? 1 : 0.0001);
  // The vein: smaller after each blow; it grows back over the day.
  const blows = HITS.filter((h) => t >= h + STRIKE).length;
  const regrow = ease(clamp01((t - REGROW[0]) / (REGROW[1] - REGROW[0])));
  const vs = t >= REGROW[0] ? regrow : 1 - blows * 0.25;
  m.vein.scale.setScalar(Math.max(0.0001, vs));
  // The lump of ore: out of the wall, in an arc into the cart.
  const f = clamp01((t - FLY[0]) / (FLY[1] - FLY[0]));
  if (t >= FLY[0] && t < FLY[1]) {
    out.copy(m.veinAt).lerp(m.cartAt, f);
    out.y = m.veinAt.y + (1.2 - m.veinAt.y) * f + Math.sin(f * Math.PI) * 1.4;
    m.lump.position.copy(out);
    m.lump.scale.setScalar(0.5);
    m.lump.rotation.set(f * 6, f * 4, 0);
  } else m.lump.scale.setScalar(0.0001);
  // The cart's heap: grows when the lump lands.
  m.cartOre.scale.setScalar(Math.max(0.0001, t >= FLY[1] && t < MINE_END ? 1 : 0.55));

  // Sparks fly bright and fast, grit falls; all from the clock.
  for (let i = 0; i < m.flying.count; i++) {
    const h = HITS[Math.floor(i / 14)] ?? 0;
    const k = i % 14;
    const spark = k < 8;
    const age = t - h - STRIKE;
    const life = spark ? 0.45 : 0.9;
    if (age < 0 || age >= life) {
      dummy.scale.setScalar(0);
    } else {
      const a = hash2(i, 1, 21) * Math.PI * 2;
      const sp = spark ? 3 + hash2(i, 2, 21) * 3 : 1 + hash2(i, 3, 21);
      const vx = Math.cos(a) * sp * 0.6;
      const vz = Math.sin(a) * sp * 0.6;
      const vy = spark ? 1 + hash2(i, 4, 21) * 2 : 0.5;
      dummy.position.set(
        m.veinAt.x + vx * age,
        Math.max(0.05, m.veinAt.y + vy * age - 4.9 * age * age),
        m.veinAt.z + vz * age,
      );
      const s = spark ? 0.035 * (1 - age / life) : 0.06;
      dummy.scale.set(s, s, spark ? s * 3 : s);
      dummy.lookAt(m.veinAt);
    }
    dummy.updateMatrix();
    m.flying.setMatrixAt(i, dummy.matrix);
  }
  m.flying.instanceMatrix.needsUpdate = true;
  return t >= REGROW[0] && t < REGROW[1] ? 1 : 0;
}

export function MineShow({
  biome,
  at,
  sound,
}: {
  biome: BiomeId;
  at: { x: number; y: number; z: number };
  sound: SoundScape;
}) {
  const made = useMemo(() => make(biome), [biome]);
  const tmp = useMemo(() => new Vector3(), []);
  useEffect(
    () => () => {
      made.dispose();
    },
    [made],
  );

  useFrame((_, dt) => {
    const prev = show.t;
    if (show.playing) {
      show.t += Math.min(dt, 0.1);
      if (show.t >= MINE_END) {
        show.t = MINE_END;
        show.playing = false;
      }
    }
    const t = show.t;
    const crossed = (moment: number) => prev < moment && t >= moment && show.playing;
    for (const h of HITS) if (crossed(h + STRIKE)) sound.play(pickSound, 1);
    if (crossed(FLY[1])) sound.play(splitSound, 0.7);
    show.label = pose(made, t, tmp);
  });

  return <primitive object={made.root} position={[at.x, at.y, at.z]} />;
}
