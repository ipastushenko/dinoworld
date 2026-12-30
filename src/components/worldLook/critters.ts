import { Group, Mesh, type BufferGeometry, type Material, type Vector3 } from 'three';

import { Builder, type RGB } from '@/components/jungle/plantShapes';

import type { BiomeId } from '../biomes/world';

import { ball, beam, lathe, mix, smooth, V } from './build';

/**
 * Small animals, two kinds for each place: hedgehogs and squirrels in the forest, squirrels and
 * a fox in the taiga, hares and quails on the meadow, frogs and turtles in the swamp, ducks and
 * frogs by the lake, lizards and meerkats in the desert, white hares and white foxes in the
 * snow, marmots and grey lizards in the rocks, dark lizards and toads by the volcano. Each one
 * is a little round model on its own, and runs, hops or waddles round its own spot and stops
 * to look about.
 */

export type CritterKind =
  | 'hare'
  | 'snowHare'
  | 'squirrel'
  | 'hedgehog'
  | 'frog'
  | 'toad'
  | 'turtle'
  | 'duck'
  | 'quail'
  | 'lizard'
  | 'rockLizard'
  | 'fireLizard'
  | 'meerkat'
  | 'fox'
  | 'snowFox'
  | 'marmot';

export const CRITTERS: Record<BiomeId, [CritterKind, CritterKind]> = {
  forest: ['hedgehog', 'squirrel'],
  taiga: ['squirrel', 'fox'],
  meadow: ['hare', 'quail'],
  swamp: ['frog', 'turtle'],
  lake: ['duck', 'frog'],
  desert: ['lizard', 'meerkat'],
  snow: ['snowHare', 'snowFox'],
  rocks: ['marmot', 'rockLizard'],
  volcano: ['fireLizard', 'toad'],
};

type Motion = 'hop' | 'scurry' | 'waddle' | 'sitUp';
interface Way {
  motion: Motion;
  /** Metres a cycle goes round its spot; seconds a cycle lasts; hops in it; hop height. */
  step: number;
  period: number;
  hops: number;
  high: number;
  size: number;
}

const WAY: Record<CritterKind, Way> = {
  hare: { motion: 'hop', step: 2.4, period: 3.2, hops: 4, high: 0.22, size: 1.4 },
  snowHare: { motion: 'hop', step: 2.4, period: 3.2, hops: 4, high: 0.22, size: 1.4 },
  squirrel: { motion: 'hop', step: 1.8, period: 2.4, hops: 6, high: 0.12, size: 1.5 },
  hedgehog: { motion: 'scurry', step: 1.2, period: 3.5, hops: 0, high: 0, size: 1.4 },
  frog: { motion: 'hop', step: 1.2, period: 3, hops: 2, high: 0.18, size: 1.6 },
  toad: { motion: 'hop', step: 0.9, period: 3.6, hops: 2, high: 0.1, size: 1.6 },
  turtle: { motion: 'waddle', step: 0.5, period: 5, hops: 0, high: 0, size: 1.5 },
  duck: { motion: 'waddle', step: 1.4, period: 3.6, hops: 0, high: 0, size: 1.5 },
  quail: { motion: 'scurry', step: 1.6, period: 2.6, hops: 0, high: 0, size: 1.5 },
  lizard: { motion: 'scurry', step: 2.2, period: 2.4, hops: 0, high: 0, size: 1.6 },
  rockLizard: { motion: 'scurry', step: 2.2, period: 2.4, hops: 0, high: 0, size: 1.6 },
  fireLizard: { motion: 'scurry', step: 2.2, period: 2.4, hops: 0, high: 0, size: 1.6 },
  meerkat: { motion: 'sitUp', step: 1.4, period: 3.4, hops: 0, high: 0, size: 1.5 },
  fox: { motion: 'scurry', step: 3.2, period: 3.4, hops: 0, high: 0, size: 1.3 },
  snowFox: { motion: 'scurry', step: 3.2, period: 3.4, hops: 0, high: 0, size: 1.3 },
  marmot: { motion: 'sitUp', step: 1.2, period: 4, hops: 0, high: 0, size: 1.4 },
};

const DARK: RGB = [0.08, 0.07, 0.07];
const PINK: RGB = [0.9, 0.55, 0.55];

function eyes(b: Builder, x: number, y: number, z: number, r: number) {
  for (const s of [-1, 1]) {
    ball(b, V(s * x, y, z), r, r, r * 0.8, DARK, 6);
    ball(b, V(s * x + r * 0.3, y + r * 0.35, z + r * 0.6), r * 0.3, r * 0.3, r * 0.2, [1, 1, 1], 5);
  }
}

function hare(b: Builder, c: RGB) {
  const belly = mix(c, [1, 1, 1], 0.55);
  ball(b, V(0, 0.14, 0), 0.1, 0.11, 0.16, c, 12);
  ball(b, V(0, 0.11, 0.03), 0.08, 0.08, 0.12, belly, 10);
  for (const s of [-1, 1]) {
    ball(b, V(s * 0.07, 0.1, -0.07), 0.05, 0.08, 0.09, c, 8);
    ball(b, V(s * 0.04, 0.03, 0.12), 0.025, 0.04, 0.03, c, 6);
    ball(b, V(s * 0.035, 0.37, 0.09), 0.025, 0.1, 0.035, c, 8);
    ball(b, V(s * 0.035, 0.37, 0.1), 0.012, 0.075, 0.02, PINK, 6);
  }
  ball(b, V(0, 0.25, 0.14), 0.07, 0.07, 0.08, c, 12);
  eyes(b, 0.045, 0.27, 0.19, 0.016);
  ball(b, V(0, 0.24, 0.215), 0.014, 0.012, 0.01, PINK, 6);
  ball(b, V(0, 0.17, -0.17), 0.045, 0.045, 0.04, [0.97, 0.97, 0.97], 8);
}

function squirrel(b: Builder) {
  const c: RGB = [0.72, 0.36, 0.15];
  ball(b, V(0, 0.1, 0), 0.06, 0.08, 0.08, c, 10);
  ball(b, V(0, 0.09, 0.03), 0.045, 0.06, 0.05, [0.92, 0.82, 0.65], 8);
  ball(b, V(0, 0.18, 0.07), 0.05, 0.05, 0.055, c, 10);
  eyes(b, 0.032, 0.195, 0.11, 0.012);
  for (const s of [-1, 1])
    lathe(
      b,
      V(s * 0.03, 0.22, 0.06),
      [
        [0, 0.015],
        [0.04, 0],
      ],
      4,
      c,
    );
  // The big bushy tail curling up behind.
  const tail = [
    [0, 0.1, -0.09, 0.045],
    [0, 0.18, -0.15, 0.06],
    [0, 0.28, -0.15, 0.065],
    [0, 0.35, -0.1, 0.06],
    [0, 0.37, -0.04, 0.045],
  ] as const;
  for (const [x, y, z, r] of tail) ball(b, V(x, y, z), r, r, r, mix(c, [0.9, 0.5, 0.25], 0.3), 8);
}

function hedgehog(b: Builder) {
  const spikes: RGB = [0.35, 0.27, 0.2];
  ball(b, V(0, 0.08, 0), 0.11, 0.09, 0.14, spikes, 12);
  for (let k = 0; k < 46; k++) {
    const a = k * 2.4;
    const h = (k % 9) / 9;
    const n = V(Math.cos(a) * (1 - h * 0.6), 0.25 + h * 0.75, Math.sin(a) * 0.9 - 0.25).normalize();
    const p = V(n.x * 0.1, 0.08 + n.y * 0.08, n.z * 0.13);
    beam(
      b,
      p,
      p.clone().add(n.multiplyScalar(0.06)),
      0.012,
      mix(spikes, [0.85, 0.8, 0.7], (k % 3) * 0.25),
    );
  }
  ball(b, V(0, 0.06, 0.12), 0.055, 0.05, 0.07, [0.85, 0.72, 0.55], 10);
  ball(b, V(0, 0.06, 0.19), 0.015, 0.014, 0.012, DARK, 6);
  eyes(b, 0.03, 0.09, 0.16, 0.012);
}

function frog(b: Builder, c: RGB) {
  ball(b, V(0, 0.05, 0), 0.07, 0.05, 0.08, c, 10);
  ball(b, V(0, 0.035, 0.02), 0.06, 0.035, 0.07, mix(c, [1, 1, 0.8], 0.5), 8);
  for (const s of [-1, 1]) {
    ball(b, V(s * 0.035, 0.095, 0.05), 0.025, 0.025, 0.025, mix(c, [1, 1, 1], 0.2), 8);
    ball(b, V(s * 0.04, 0.1, 0.07), 0.012, 0.014, 0.01, DARK, 6);
    ball(b, V(s * 0.07, 0.03, -0.04), 0.04, 0.025, 0.06, c, 8);
    ball(b, V(s * 0.05, 0.015, 0.06), 0.02, 0.015, 0.025, c, 6);
  }
}

function turtle(b: Builder) {
  const shell: RGB = [0.36, 0.42, 0.2];
  const skin: RGB = [0.5, 0.55, 0.32];
  ball(b, V(0, 0.02, 0), 0.13, 0.09, 0.16, shell, 12, { cap: 0.5 });
  for (const [x, z] of [
    [0, 0],
    [0.07, 0.06],
    [-0.07, 0.06],
    [0.07, -0.06],
    [-0.07, -0.06],
  ] as const)
    ball(
      b,
      V(x, 0.075 - Math.abs(x) * 0.25, z),
      0.045,
      0.02,
      0.05,
      mix(shell, [0.65, 0.55, 0.25], 0.4),
      6,
    );
  lathe(
    b,
    V(0, 0.015, 0),
    [
      [0, 0.135],
      [0.012, 0.135],
    ],
    14,
    [0.55, 0.45, 0.25],
    { sz: 1.2 },
  );
  ball(b, V(0, 0.05, 0.19), 0.04, 0.035, 0.05, skin, 8);
  eyes(b, 0.025, 0.065, 0.225, 0.01);
  for (const [x, z] of [
    [0.1, 0.09],
    [-0.1, 0.09],
    [0.1, -0.09],
    [-0.1, -0.09],
  ] as const)
    ball(b, V(x, 0.02, z), 0.03, 0.02, 0.035, skin, 6);
}

function duck(b: Builder) {
  const body: RGB = [0.6, 0.58, 0.52];
  ball(b, V(0, 0.12, 0), 0.09, 0.08, 0.14, body, 12);
  ball(b, V(0, 0.15, -0.13), 0.05, 0.05, 0.06, mix(body, DARK, 0.4), 8);
  for (const s of [-1, 1]) ball(b, V(s * 0.07, 0.14, -0.01), 0.03, 0.05, 0.1, [0.45, 0.4, 0.35], 8);
  ball(b, V(0, 0.19, 0.09), 0.045, 0.05, 0.045, [0.95, 0.95, 0.93], 8);
  ball(b, V(0, 0.26, 0.1), 0.055, 0.055, 0.06, [0.15, 0.45, 0.25], 10);
  eyes(b, 0.035, 0.28, 0.13, 0.01);
  ball(b, V(0, 0.25, 0.165), 0.03, 0.012, 0.045, [0.95, 0.65, 0.15], 8);
  for (const s of [-1, 1]) ball(b, V(s * 0.04, 0.01, 0.03), 0.03, 0.01, 0.04, [0.95, 0.6, 0.15], 6);
}

function quail(b: Builder) {
  const c: RGB = [0.55, 0.42, 0.3];
  ball(b, V(0, 0.08, 0), 0.07, 0.07, 0.09, c, 10);
  for (let k = 0; k < 6; k++)
    ball(
      b,
      V(Math.sin(k * 2) * 0.05, 0.1 + (k % 2) * 0.02, -0.05 + k * 0.02),
      0.012,
      0.012,
      0.012,
      [0.95, 0.92, 0.85],
      5,
    );
  ball(b, V(0, 0.15, 0.07), 0.04, 0.04, 0.045, mix(c, DARK, 0.3), 8);
  ball(b, V(0, 0.13, 0.1), 0.03, 0.025, 0.02, [0.95, 0.95, 0.92], 6);
  eyes(b, 0.025, 0.16, 0.1, 0.009);
  ball(b, V(0, 0.145, 0.115), 0.01, 0.008, 0.02, DARK, 5);
  beam(b, V(0, 0.18, 0.08), V(0, 0.24, 0.12), 0.008, DARK);
  ball(b, V(0, 0.245, 0.125), 0.015, 0.015, 0.012, DARK, 5);
  for (const s of [-1, 1])
    beam(b, V(s * 0.025, 0.04, 0), V(s * 0.025, 0, 0.01), 0.008, [0.75, 0.5, 0.3]);
}

function lizard(b: Builder, c: RGB, spots: RGB) {
  const chain = [
    [0.14, 0.03, 0.035],
    [0.06, 0.04, 0.045],
    [-0.02, 0.04, 0.045],
    [-0.1, 0.035, 0.035],
    [-0.17, 0.03, 0.026],
    [-0.24, 0.025, 0.018],
    [-0.3, 0.02, 0.012],
    [-0.35, 0.018, 0.008],
  ] as const;
  chain.forEach(([z, y, r], k) => {
    const x = Math.sin(k * 0.9) * 0.012;
    ball(b, V(x, y, z), r, r * 0.7, r * 1.4, c, 8);
    if (k > 0 && k < 5) ball(b, V(x + 0.01, y + r * 0.6, z), r * 0.35, r * 0.2, r * 0.35, spots, 5);
  });
  ball(b, V(0, 0.035, 0.19), 0.03, 0.022, 0.045, c, 8);
  eyes(b, 0.025, 0.05, 0.19, 0.009);
  for (const [z, s] of [
    [0.09, 1],
    [0.09, -1],
    [-0.06, 1],
    [-0.06, -1],
  ] as const) {
    beam(b, V(s * 0.03, 0.03, z), V(s * 0.08, 0.01, z + 0.02 * s), 0.01, c);
    ball(b, V(s * 0.085, 0.006, z + 0.03 * s), 0.014, 0.005, 0.014, c, 5);
  }
}

function meerkat(b: Builder) {
  const c: RGB = [0.78, 0.65, 0.45];
  ball(b, V(0, 0.18, 0), 0.06, 0.14, 0.06, c, 10);
  ball(b, V(0, 0.16, 0.03), 0.045, 0.1, 0.04, mix(c, [1, 1, 1], 0.35), 8);
  ball(b, V(0, 0.36, 0.02), 0.045, 0.045, 0.055, c, 10);
  ball(b, V(0, 0.35, 0.075), 0.02, 0.018, 0.03, mix(c, DARK, 0.3), 6);
  for (const s of [-1, 1]) {
    ball(b, V(s * 0.025, 0.37, 0.06), 0.016, 0.014, 0.01, mix(c, DARK, 0.7), 6);
    ball(b, V(s * 0.045, 0.39, 0.0), 0.012, 0.012, 0.008, mix(c, DARK, 0.5), 5);
    beam(b, V(s * 0.04, 0.26, 0.04), V(s * 0.035, 0.2, 0.07), 0.012, c);
    ball(b, V(s * 0.03, 0.02, 0.03), 0.025, 0.02, 0.04, c, 6);
  }
  eyes(b, 0.025, 0.375, 0.065, 0.008);
  beam(b, V(0, 0.08, -0.05), V(0, 0.005, -0.18), 0.015, mix(c, DARK, 0.2));
}

function fox(b: Builder, c: RGB) {
  const white: RGB = [0.96, 0.95, 0.92];
  const legs: RGB = c[2] > 0.8 ? mix(c, DARK, 0.1) : [0.2, 0.12, 0.08];
  ball(b, V(0, 0.22, 0), 0.08, 0.085, 0.2, c, 12);
  ball(b, V(0, 0.19, 0.08), 0.06, 0.06, 0.1, white, 8);
  ball(b, V(0, 0.3, 0.24), 0.07, 0.06, 0.075, c, 10);
  ball(b, V(0, 0.27, 0.32), 0.03, 0.028, 0.06, white, 8);
  ball(b, V(0, 0.28, 0.38), 0.012, 0.012, 0.01, DARK, 5);
  eyes(b, 0.035, 0.32, 0.29, 0.011);
  for (const s of [-1, 1]) {
    lathe(
      b,
      V(s * 0.04, 0.34, 0.22),
      [
        [0, 0.03],
        [0.08, 0],
      ],
      4,
      c,
      { sz: 0.5 },
    );
    for (const z of [0.12, -0.12])
      beam(b, V(s * 0.045, 0.17, z), V(s * 0.045, 0, z + 0.01), 0.018, legs);
  }
  const tail = [
    [0.2, -0.2, 0.05],
    [0.16, -0.3, 0.065],
    [0.12, -0.4, 0.06],
    [0.1, -0.48, 0.045],
  ] as const;
  tail.forEach(([y, z, r], k) => {
    ball(b, V(0, y, z), r, r, r * 1.2, k === 3 ? white : c, 8);
  });
}

function marmot(b: Builder) {
  const c: RGB = [0.5, 0.41, 0.3];
  ball(b, V(0, 0.13, 0), 0.11, 0.13, 0.12, c, 12);
  ball(b, V(0, 0.12, 0.05), 0.08, 0.1, 0.08, mix(c, [1, 0.9, 0.7], 0.35), 8);
  ball(b, V(0, 0.28, 0.06), 0.07, 0.065, 0.07, mix(c, DARK, 0.1), 10);
  ball(b, V(0, 0.26, 0.12), 0.03, 0.025, 0.025, mix(c, [1, 1, 1], 0.4), 6);
  ball(b, V(0, 0.27, 0.135), 0.012, 0.01, 0.008, DARK, 5);
  eyes(b, 0.04, 0.3, 0.11, 0.011);
  for (const s of [-1, 1]) {
    ball(b, V(s * 0.055, 0.33, 0.03), 0.018, 0.016, 0.01, mix(c, DARK, 0.3), 5);
    beam(b, V(s * 0.06, 0.2, 0.08), V(s * 0.05, 0.14, 0.12), 0.018, c);
    ball(b, V(s * 0.05, 0.02, 0.05), 0.035, 0.02, 0.05, mix(c, DARK, 0.2), 6);
  }
  beam(b, V(0, 0.06, -0.1), V(0, 0.03, -0.2), 0.03, mix(c, DARK, 0.3));
}

function build(kind: CritterKind): Builder {
  const b = new Builder();
  switch (kind) {
    case 'hare':
      hare(b, [0.6, 0.47, 0.33]);
      break;
    case 'snowHare':
      hare(b, [0.93, 0.94, 0.96]);
      break;
    case 'squirrel':
      squirrel(b);
      break;
    case 'hedgehog':
      hedgehog(b);
      break;
    case 'frog':
      frog(b, [0.35, 0.62, 0.2]);
      break;
    case 'toad':
      frog(b, [0.42, 0.33, 0.24]);
      break;
    case 'turtle':
      turtle(b);
      break;
    case 'duck':
      duck(b);
      break;
    case 'quail':
      quail(b);
      break;
    case 'lizard':
      lizard(b, [0.8, 0.6, 0.33], [0.55, 0.35, 0.18]);
      break;
    case 'rockLizard':
      lizard(b, [0.48, 0.54, 0.44], [0.3, 0.35, 0.28]);
      break;
    case 'fireLizard':
      lizard(b, [0.2, 0.15, 0.14], [0.95, 0.45, 0.1]);
      break;
    case 'meerkat':
      meerkat(b);
      break;
    case 'fox':
      fox(b, [0.85, 0.42, 0.15]);
      break;
    case 'snowFox':
      fox(b, [0.94, 0.94, 0.96]);
      break;
    case 'marmot':
      marmot(b);
      break;
  }
  return b;
}

export interface Critter {
  kind: CritterKind;
  mesh: Mesh;
  home: Vector3;
  radius: number;
  phase: number;
  dir: number;
}

export interface Critters {
  group: Group;
  list: Critter[];
  dispose: () => void;
}

/** Four of each of the place's two kinds, round the given spots (alternating kinds). */
export function makeCritters(biome: BiomeId, homes: readonly Vector3[], mat: Material): Critters {
  const group = new Group();
  const kinds = CRITTERS[biome];
  const geos = new Map<CritterKind, BufferGeometry>();
  const list = homes.map((home, k): Critter => {
    const kind = k % 2 ? kinds[1] : kinds[0];
    let g = geos.get(kind);
    if (!g) {
      g = build(kind).geometry(true);
      geos.set(kind, g);
    }
    const mesh = new Mesh(g, mat);
    mesh.scale.setScalar(WAY[kind].size);
    group.add(mesh);
    return { kind, mesh, home, radius: 0.9 + (k % 3) * 0.5, phase: k * 0.37, dir: k % 2 ? 1 : -1 };
  });
  return {
    group,
    list,
    dispose: () => {
      for (const g of geos.values()) g.dispose();
    },
  };
}

/** Each frame: round its spot in bursts, hopping, scurrying or waddling, then a look about. */
export function poseCritter(c: Critter, now: number) {
  const w = WAY[c.kind];
  const cyc = now / w.period + c.phase;
  const whole = Math.floor(cyc);
  const f = cyc - whole;
  const move = smooth(0, 0.6, f);
  const arc = w.step / c.radius;
  const a = c.dir * (whole + move) * arc + c.phase * 7;
  const m = c.mesh;
  m.position.set(c.home.x + Math.cos(a) * c.radius, 0, c.home.z + Math.sin(a) * c.radius);
  // Facing the way it goes round; at rest it looks about.
  const yaw = Math.atan2(-Math.sin(a) * c.dir, Math.cos(a) * c.dir);
  const still = 1 - smooth(0.55, 0.65, f) * (1 - smooth(0.92, 1, f));
  const lookAbout = (1 - still) * Math.sin(f * 18) * 0.5;
  m.rotation.set(0, yaw + lookAbout, 0);
  const going = f < 0.6;
  switch (w.motion) {
    case 'hop':
      m.position.y = going ? Math.abs(Math.sin(Math.PI * move * w.hops)) * w.high : 0;
      m.rotation.x = going ? -Math.cos(Math.PI * move * w.hops) * 0.25 : 0;
      break;
    case 'scurry':
      m.position.y = going ? Math.abs(Math.sin(now * 30)) * 0.01 : 0;
      m.rotation.z = going ? Math.sin(now * 30) * 0.05 : 0;
      break;
    case 'waddle':
      m.rotation.z = going ? Math.sin(now * 9) * 0.12 : 0;
      break;
    case 'sitUp': {
      // Stopping, it sits up on its hind legs and looks about.
      const up = smooth(0.6, 0.7, f) * (1 - smooth(0.9, 1, f));
      m.rotation.x = -0.15 * up;
      m.scale.set(w.size, w.size * (1 + 0.25 * up), w.size);
      m.position.y = going ? Math.abs(Math.sin(now * 20)) * 0.012 : 0;
      break;
    }
  }
}
