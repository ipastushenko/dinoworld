import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  Vector3,
  type BufferAttribute,
  type BufferGeometry,
  type Material,
} from 'three';

import type { FeedStyle } from '@/components/jungle/creatures/leafBranch';
import { hash2 } from '@/components/jungle/noise';
import { crownMid, crownWidth, trunkRadius } from '@/components/jungle/placement';
import { crownLook, plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder, crownGeometry, trunkGeometry, type RGB } from '@/components/jungle/plantShapes';

import type { SoundScape } from '../biomes/sound';

import { show } from './show';
import { chopSound, creakSound, splitSound, thudSound } from './sounds';
import { CHOP_END } from './things';

/**
 * Chopping a tree, shown step by step on a clock (`show.t`, seconds), so every moment can be
 * looked at again: five blows of the axe with chips flying, the trunk creaks and the tree falls,
 * leaves and dust burst where it lands, it splits into a stack of planks, the stump sinks and a
 * young tree grows up in its place over three days. The same clock drives the sounds.
 */

const HEIGHT = 10;
/** Where the cut is, above the ground. */
const CUT = 0.45;
const HITS = [0.4, 1.2, 2.0, 2.8, 3.6];
const STRIKE = 0.12;
const FALL_START = 4.4;
const FALL_END = 6.0;
const SPLIT = 8.0;
const SINK = [10, 11] as const;
const GROW = [11, 18] as const;

const ease = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));

interface TreeParts {
  tree: Group;
  crownR: number;
  trunkR: number;
  leaf: RGB;
  materials: Material[];
  geometries: BufferGeometry[];
}

/** A tree of the biome (its own crown), its foot at the origin; the bark and leaves 2 draws. */
function makeTree(style: FeedStyle | undefined): TreeParts {
  const bark = plantMaterial({ key: `look-${style?.key ?? 'tree'}-bark`, wind: 0, windHeight: 1 });
  const leaves = plantMaterial({
    ...crownLook(`look-${style?.key ?? 'tree'}-crown`),
    windHeight: HEIGHT,
    lift: 0,
    crown: false,
    wind: 0.05,
  });
  bark.look.value.set(5000, 1, 0, 1);
  leaves.look.value.set(5000, 1, 0, 1);
  const trunk = trunkGeometry(8, 0);
  const crown = style ? style.crown() : crownGeometry(7, 2, 0);
  const d = trunkRadius(HEIGHT, 1) * 2;
  trunk.scale(d, HEIGHT * 0.85, d);
  trunk.translate(0, -0.3, 0);
  const s = crownWidth(HEIGHT, 1) / 2.2;
  crown.scale(s, s * 0.95, s);
  crown.rotateY(1.3);
  crown.translate(0, crownMid(HEIGHT) * 0.97, 0);
  const tree = new Group();
  tree.add(new Mesh(trunk, bark.material), new Mesh(crown, leaves.material));
  // The leaves' colour, for the leaves that burst off where it lands.
  const c = crown.getAttribute('color') as BufferAttribute | undefined;
  const leaf: RGB = c ? [c.getX(0), c.getY(0), c.getZ(0)] : [0.3, 0.5, 0.2];
  return {
    tree,
    crownR: s,
    trunkR: d / 2,
    leaf,
    materials: [bark.material, leaves.material],
    geometries: [trunk, crown],
  };
}

const BARK: RGB = [0.36, 0.27, 0.2];
const WOOD: RGB = [0.86, 0.7, 0.48];
const RING: RGB = [0.68, 0.5, 0.32];

/** The stump: a short piece of trunk with the fresh cut on top, its year rings showing. */
function stumpGeometry(r: number): BufferGeometry {
  const b = new Builder();
  const sides = 12;
  const base = b.pos.length / 3;
  for (const [y, k] of [
    [-0.3, 1.18],
    [CUT, 1],
  ] as const) {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const rr = r * k * (1 + 0.05 * Math.sin(a * 3));
      b.vertex(Math.cos(a) * rr, y, Math.sin(a) * rr, BARK, y < 0 ? 0.6 : 0.95);
    }
  }
  for (let i = 0; i < sides; i++) {
    const a = base + i;
    const c = base + ((i + 1) % sides);
    b.quad(a, c, a + sides, c + sides);
  }
  // The cut: rings from the middle out.
  const rings = 4;
  let prev: number[] = [b.vertex(0, CUT + 0.01, 0, WOOD, 1.1)];
  for (let k = 1; k <= rings; k++) {
    const ring: number[] = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const rr = (r * 0.98 * k) / rings;
      ring.push(
        b.vertex(Math.cos(a) * rr, CUT + 0.01, Math.sin(a) * rr, k % 2 ? RING : WOOD, 1.05),
      );
    }
    for (let i = 0; i < sides; i++) {
      const n = (i + 1) % sides;
      if (prev.length === 1) b.tri(prev[0] ?? 0, ring[n] ?? 0, ring[i] ?? 0);
      else b.quad(prev[i] ?? 0, prev[n] ?? 0, ring[i] ?? 0, ring[n] ?? 0);
    }
    prev = ring;
  }
  return b.geometry(false);
}

/** A stack of planks (4 boards), each a long flat box. */
function planksGeometry(): BufferGeometry {
  const b = new Builder();
  const box = (cx: number, cy: number, cz: number, w: number, h: number, d: number, c: RGB) => {
    const v: number[] = [];
    for (const y of [cy - h / 2, cy + h / 2])
      for (const [x, z] of [
        [cx - w / 2, cz - d / 2],
        [cx + w / 2, cz - d / 2],
        [cx + w / 2, cz + d / 2],
        [cx - w / 2, cz + d / 2],
      ] as const)
        v.push(b.vertex(x, y, z, c, y > cy ? 1.05 : 0.75));
    const [a0, a1, a2, a3, b0, b1, b2, b3] = v as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    b.quad(b0, b1, b3, b2);
    b.quad(a0, b0, a1, b1);
    b.quad(a1, b1, a2, b2);
    b.quad(a2, b2, a3, b3);
    b.quad(a3, b3, a0, b0);
  };
  const tones: RGB[] = [WOOD, [0.8, 0.64, 0.42], [0.9, 0.76, 0.54], [0.78, 0.6, 0.4]];
  for (let i = 0; i < 4; i++) {
    const layer = Math.floor(i / 2);
    box(
      0,
      0.06 + layer * 0.12,
      (i % 2 ? 0.17 : -0.17) + layer * 0.03,
      2.2,
      0.1,
      0.3,
      tones[i] ?? WOOD,
    );
  }
  return b.geometry(false);
}

/** The axe: a wooden handle along -z from its grip (the origin) and an iron head at the end. */
function axeGeometry(length: number): BufferGeometry {
  const b = new Builder();
  const handle: RGB = [0.55, 0.38, 0.22];
  const iron: RGB = [0.5, 0.52, 0.56];
  const edge: RGB = [0.82, 0.84, 0.88];
  b.tube(
    [new Vector3(0, 0, 0.15), new Vector3(0, 0.02, -length * 0.5), new Vector3(0, 0, -length)],
    0.03,
    0.026,
    6,
    handle,
    0.85,
  );
  // The head: a wedge across the handle's end, its edge toward -x (the side that bites).
  const z = -length;
  const v = [
    b.vertex(0.05, 0.08, z - 0.04, iron, 0.9),
    b.vertex(0.05, -0.08, z - 0.04, iron, 0.8),
    b.vertex(0.05, 0.08, z + 0.04, iron, 0.9),
    b.vertex(0.05, -0.08, z + 0.04, iron, 0.8),
    b.vertex(-0.22, 0.13, z, edge, 1.1),
    b.vertex(-0.22, -0.13, z, edge, 1),
  ] as const;
  b.quad(v[0], v[2], v[1], v[3]);
  b.quad(v[0], v[4], v[2], v[4]);
  b.tri(v[0], v[4], v[2]);
  b.tri(v[1], v[3], v[5]);
  b.quad(v[0], v[1], v[4], v[5]);
  b.quad(v[3], v[2], v[5], v[4]);
  return b.geometry(false);
}

interface Bits {
  t0: Float32Array;
  life: Float32Array;
  p: Float32Array;
  v: Float32Array;
  size: Float32Array;
  /** 0 chip (falls fast), 1 leaf (flutters down), 2 dust (rises, grows). */
  kind: Uint8Array;
}

/** Every flying bit of the show, made once: chips at each blow, leaves and dust where it lands. */
function makeBits(trunkR: number, crownR: number, landX: number): Bits {
  const list: [number, number, number, number, number, number, number, number, number, number][] =
    [];
  HITS.forEach((h, k) => {
    for (let i = 0; i < 8; i++) {
      const a = (hash2(k, i, 1) - 0.5) * 2.2 + Math.PI / 2;
      const s = 2 + hash2(k, i, 2) * 2.5;
      list.push([
        h + STRIKE,
        1.4,
        0,
        CUT + 0.3,
        trunkR,
        Math.cos(a) * s * 0.5,
        1.5 + hash2(k, i, 3) * 2,
        Math.sin(a) * s,
        0.06 + hash2(k, i, 4) * 0.05,
        0,
      ]);
    }
  });
  for (let i = 0; i < 30; i++) {
    const a = hash2(i, 5, 1) * Math.PI * 2;
    const r = Math.sqrt(hash2(i, 6, 1)) * crownR;
    list.push([
      FALL_END,
      3 + hash2(i, 7, 1) * 1.5,
      landX + Math.cos(a) * r * 0.8,
      crownR * 0.6,
      Math.sin(a) * r,
      Math.cos(a) * 0.8,
      1.2 + hash2(i, 8, 1) * 2,
      Math.sin(a) * 0.8,
      0.14,
      1,
    ]);
  }
  for (let i = 0; i < 12; i++) {
    const x = 1 + (i / 11) * (landX + crownR);
    list.push([
      FALL_END + 0.05,
      2.2,
      x,
      0.3,
      (hash2(i, 9, 1) - 0.5) * 1.5,
      (hash2(i, 10, 1) - 0.5) * 0.6,
      0.5,
      (hash2(i, 11, 1) - 0.5) * 0.6,
      0.5,
      2,
    ]);
  }
  for (let i = 0; i < 18; i++) {
    const x = 0.5 + (i / 17) * landX;
    list.push([
      SPLIT,
      1.2,
      x,
      0.6,
      (hash2(i, 12, 1) - 0.5) * 0.6,
      (hash2(i, 13, 1) - 0.5) * 2,
      2 + hash2(i, 14, 1) * 2,
      (hash2(i, 15, 1) - 0.5) * 2,
      0.07,
      0,
    ]);
  }
  const n = list.length;
  const bits: Bits = {
    t0: new Float32Array(n),
    life: new Float32Array(n),
    p: new Float32Array(n * 3),
    v: new Float32Array(n * 3),
    size: new Float32Array(n),
    kind: new Uint8Array(n),
  };
  list.forEach(([t0, life, px, py, pz, vx, vy, vz, size, kind], i) => {
    bits.t0[i] = t0;
    bits.life[i] = life;
    bits.p.set([px, py, pz], i * 3);
    bits.v.set([vx, vy, vz], i * 3);
    bits.size[i] = size;
    bits.kind[i] = kind;
  });
  return bits;
}

/** Puts every part of the show where it is at moment `t`. */
function pose(m: Made, t: number): number {
  // The axe: a fast swing in, a short stop in the wood, a slow pull back; away when it falls.
  let swing = 1.3;
  for (const h of HITS) {
    const u = t - h;
    if (u >= 0 && u < 0.8) {
      swing =
        u < STRIKE
          ? 1.3 * (1 - u / STRIKE)
          : u < STRIKE + 0.12
            ? 0
            : 1.3 * ease((u - STRIKE - 0.12) / 0.56);
    }
  }
  m.grip.rotation.y = swing;
  m.grip.rotation.z = -0.25 * (swing / 1.3);
  // Hidden by size, never by `visible`: then its shader is made with the rest while loading.
  m.grip.scale.setScalar(t < 4.1 || t >= CHOP_END ? 1 : 0.0001);

  // The tree: shaking at each blow, leaning, falling faster and faster, a bounce on landing.
  let shake = 0;
  for (const h of HITS) {
    const u = t - h - STRIKE;
    if (u > 0) shake += 0.015 * Math.exp(-u * 7) * Math.sin(u * 45);
  }
  let angle = 0;
  if (t >= 3.9 && t < FALL_START) angle = 0.07 * ((t - 3.9) / (FALL_START - 3.9));
  else if (t >= FALL_START && t < FALL_END) {
    const u = (t - FALL_START) / (FALL_END - FALL_START);
    angle = 0.07 + (m.rest - 0.07) * u * u;
  } else if (t >= FALL_END) {
    const u = t - FALL_END;
    angle = m.rest - (u < 0.5 ? 0.06 * Math.sin((u / 0.5) * Math.PI) : 0);
  }
  const growing = t >= GROW[0];
  m.fallen.rotation.z = growing ? 0 : -(angle + shake);
  // Splitting into planks: the tree shrinks away, the stack pops up.
  const split = clamp01((t - SPLIT) / 0.5);
  const grown = ease(clamp01((t - GROW[0]) / (GROW[1] - GROW[0])));
  const size = growing ? 0.04 + 0.96 * grown : 1 - split;
  m.fallen.scale.setScalar(Math.max(size, 0.001));
  m.fallen.position.y = growing ? 0 : CUT;
  m.tree.position.y = growing ? 0 : -CUT;
  const pop = clamp01((t - SPLIT - 0.3) / 0.35);
  m.planks.scale.setScalar(
    Math.max(0.001, t < SPLIT + 0.3 ? 0 : pop * (1 + 0.15 * Math.sin(pop * Math.PI))),
  );
  if (t >= CHOP_END) m.planks.scale.setScalar(0.0001);
  // The stump: there from the first fall to when it sinks, before the young tree comes up.
  const sink = clamp01((t - SINK[0]) / (SINK[1] - SINK[0]));
  m.stump.scale.setScalar(t >= FALL_START && t < SINK[1] ? 1 : 0.0001);
  m.stump.position.y = -sink * 0.9;

  // The bits, all from the clock: where each one is now, or folded away.
  const b = m.bits;
  for (let i = 0; i < b.t0.length; i++) {
    const age = t - (b.t0[i] ?? 0);
    const life = b.life[i] ?? 1;
    if (age < 0 || age >= life) {
      dummy.scale.setScalar(0);
    } else {
      const k = b.kind[i];
      const g = k === 0 ? 9 : k === 1 ? 1.4 : -0.3;
      const drag = k === 1 ? 0.5 : 1;
      const o = i * 3;
      const x =
        (b.p[o] ?? 0) + (b.v[o] ?? 0) * age * drag + (k === 1 ? Math.sin(age * 3 + i) * 0.3 : 0);
      const y = Math.max(0.03, (b.p[o + 1] ?? 0) + (b.v[o + 1] ?? 0) * age - 0.5 * g * age * age);
      const z = (b.p[o + 2] ?? 0) + (b.v[o + 2] ?? 0) * age * drag;
      dummy.position.set(x, y, z);
      dummy.rotation.set(age * 5 + i, age * 3, i);
      const fade = 1 - age / life;
      const s = (b.size[i] ?? 0.1) * (k === 2 ? 1 + age * 1.5 : 1) * (0.3 + 0.7 * fade);
      dummy.scale.set(s, k === 1 ? s * 0.15 : s, k === 0 ? s * 0.6 : s);
    }
    dummy.updateMatrix();
    m.flying.setMatrixAt(i, dummy.matrix);
  }
  m.flying.instanceMatrix.needsUpdate = true;
  return growing && t < GROW[1] ? 1 + Math.min(2, Math.floor(grown * 3)) : 0;
}

const dummy = new Object3D();
const CHIP = [0.9, 0.74, 0.5] as const;
const DUST = [0.62, 0.56, 0.46] as const;

interface Made {
  fallen: Group;
  tree: Group;
  stump: Mesh;
  planks: Mesh;
  grip: Group;
  flying: InstancedMesh;
  bits: Bits;
  rest: number;
}

export function ChopShow({
  style,
  at,
  sound,
}: {
  style: FeedStyle | undefined;
  at: { x: number; y: number; z: number };
  sound: SoundScape;
}) {
  const made = useMemo(() => {
    const parts = makeTree(style);
    const fallen = new Group();
    fallen.position.y = CUT;
    parts.tree.position.y = -CUT;
    fallen.add(parts.tree);
    // It comes to rest on its crown: not quite flat.
    const rest = Math.PI / 2 - Math.asin(Math.min(0.9, (parts.crownR * 0.55) / crownMid(HEIGHT)));
    const landX = Math.sin(rest) * crownMid(HEIGHT);

    const wood = plantMaterial({ key: 'look-wood', wind: 0, windHeight: 1, canopy: false });
    wood.look.value.set(5000, 1, 0, 1);
    const stump = new Mesh(stumpGeometry(parts.trunkR * 1.04), wood.material);
    const planks = new Mesh(planksGeometry(), wood.material);
    planks.position.set(1.6, 0, 2.2);
    planks.rotation.y = 0.35;
    const axeLen = 0.95;
    const axe = new Mesh(axeGeometry(axeLen), wood.material);
    const grip = new Group();
    grip.position.set(-0.15, 0.95, parts.trunkR + axeLen);
    grip.add(axe);

    const bits = makeBits(parts.trunkR, parts.crownR, landX);
    const bitMat = new MeshLambertMaterial();
    const bitGeo = new BoxGeometry(1, 0.35, 1);
    const flying = new InstancedMesh(bitGeo, bitMat, bits.t0.length);
    flying.frustumCulled = false;
    for (let i = 0; i < bits.t0.length; i++) {
      const k = bits.kind[i];
      const c = k === 1 ? parts.leaf : k === 2 ? DUST : CHIP;
      flying.setColorAt(i, new Color(c[0], c[1], c[2]));
    }
    const root = new Group();
    root.add(fallen, stump, planks, grip, flying);
    return {
      root,
      fallen,
      tree: parts.tree,
      stump,
      planks,
      grip,
      flying,
      bits,
      rest,
      dispose: () => {
        for (const g of parts.geometries) g.dispose();
        for (const m of parts.materials) m.dispose();
        stump.geometry.dispose();
        planks.geometry.dispose();
        axe.geometry.dispose();
        wood.material.dispose();
        bitGeo.dispose();
        bitMat.dispose();
      },
    };
  }, [style]);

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
      if (show.t >= CHOP_END) {
        show.t = CHOP_END;
        show.playing = false;
      }
    }
    const t = show.t;
    const crossed = (moment: number) => prev < moment && t >= moment && show.playing;
    for (const h of HITS) if (crossed(h + STRIKE)) sound.play(chopSound, 1);
    if (crossed(3.9)) sound.play(creakSound, 1);
    if (crossed(FALL_END)) sound.play(thudSound, 1);
    if (crossed(SPLIT)) sound.play(splitSound, 1);

    show.label = pose(made, t);
  });

  return <primitive object={made.root} position={[at.x, at.y, at.z]} />;
}
