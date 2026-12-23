import {
  CapsuleGeometry,
  Color,
  DoubleSide,
  MeshStandardMaterial,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  SphereGeometry,
  type BufferGeometry,
} from 'three';

import type { DinoColor, Species } from '@/game/types';

import { mergeParts, type Part } from './mergeParts';

interface Palette {
  main: string;
  light: string;
  accent: string;
}

const PALETTES: Record<Species, Palette> = {
  trex: { main: '#6f8f3a', light: '#c9c48a', accent: '#4c6a28' },
  raptor: { main: '#c07a3a', light: '#ecd2a8', accent: '#7a3f1c' },
  spino: { main: '#3f7a72', light: '#b8d4c4', accent: '#c4543a' },
  longneck: { main: '#7f9fba', light: '#d7e2ea', accent: '#5a7690' },
  triceratops: { main: '#b8865a', light: '#efdcb8', accent: '#8a4a2a' },
  ankylo: { main: '#8a8058', light: '#d8cfa8', accent: '#5a5038' },
  ptero: { main: '#b35f5a', light: '#f0c8b8', accent: '#e8b040' },
};

const COLOR_PALETTES: Record<Exclude<DinoColor, 'normal' | 'striped'>, Palette> = {
  gold: { main: '#e8b923', light: '#fff0a0', accent: '#c98a10' },
  white: { main: '#eef2f6', light: '#ffffff', accent: '#a8c8e8' },
};

export function paletteFor(species: Species, color: DinoColor): Palette {
  if (color === 'gold' || color === 'white') return COLOR_PALETTES[color];
  return PALETTES[species];
}

/** Model parts in metres for a dinosaur of size 1; the whole model is then scaled. */
export interface DinoGeometry {
  body: BufferGeometry;
  /** Legs: pivot at the top (hip), geometry hangs down. */
  legs: { geometry: BufferGeometry; x: number; y: number; z: number }[];
  /** Wings (pterodactyl): pivot at the shoulder. */
  wings: { geometry: BufferGeometry; x: number; y: number; z: number; side: -1 | 1 }[];
  /** Height of the top of the head, for the icons above it. */
  top: number;
}

const capsule = (r: number, len: number) => new CapsuleGeometry(r, len, 4, 10);
const sphere = (r: number) => new SphereGeometry(r, 12, 9);
const cone = (r: number, h: number, seg = 8) => new ConeGeometry(r, h, seg);
const HALF_PI = Math.PI / 2;

function eyes(x: number, y: number, z: number): Part[] {
  return [-1, 1].flatMap((side) => [
    { geometry: sphere(0.07), position: [side * x, y, z], color: '#ffffff' } satisfies Part,
    {
      geometry: sphere(0.04),
      position: [side * (x + 0.03), y + 0.01, z + 0.04],
      color: '#1a1a1a',
    } satisfies Part,
  ]);
}

function stripes(p: Palette, along: number[], y: number, r: number): Part[] {
  return along.map((z) => ({
    geometry: new CylinderGeometry(r, r, 0.12, 10, 1, true),
    position: [0, y, z],
    rotation: [HALF_PI, 0, 0],
    color: p.accent,
  }));
}

function leg(r: number, length: number, color: string, foot: string): BufferGeometry {
  return mergeParts([
    { geometry: capsule(r, length - 2 * r), position: [0, -length / 2, 0], color },
    { geometry: sphere(r * 1.2), position: [0, -length + r * 0.6, r * 0.4], color: foot },
  ]);
}

function biped(species: 'trex' | 'raptor' | 'spino', p: Palette, striped: boolean): DinoGeometry {
  const slim = species === 'raptor';
  const r = slim ? 0.26 : 0.38;
  const hip = slim ? 0.85 : 1.0;
  const parts: Part[] = [
    // Body, leaning forward a little.
    {
      geometry: capsule(r, slim ? 0.7 : 0.8),
      position: [0, hip + 0.1, 0.1],
      rotation: [HALF_PI - 0.35, 0, 0],
      color: p.main,
    },
    {
      geometry: capsule(r * 0.8, 0.5),
      position: [0, hip - 0.02, 0.2],
      rotation: [HALF_PI - 0.35, 0, 0],
      color: p.light,
    },
    // Tail.
    {
      geometry: cone(r * 0.85, slim ? 1.5 : 1.6, 10),
      position: [0, hip + 0.05, -0.85],
      rotation: [-HALF_PI - 0.12, 0, 0],
      color: p.main,
    },
    // Neck and head.
    {
      geometry: capsule(r * 0.6, 0.35),
      position: [0, hip + 0.55, 0.55],
      rotation: [0.6, 0, 0],
      color: p.main,
    },
  ];
  const headY = hip + 0.8;
  if (species === 'trex') {
    parts.push(
      {
        geometry: capsule(0.27, 0.5),
        position: [0, headY, 0.85],
        rotation: [HALF_PI, 0, 0],
        color: p.main,
      },
      {
        geometry: capsule(0.2, 0.42),
        position: [0, headY - 0.17, 0.88],
        rotation: [HALF_PI, 0, 0],
        color: p.light,
      },
      ...[-1, 1].map((s): Part => ({
        geometry: capsule(0.05, 0.22),
        position: [s * 0.3, hip + 0.25, 0.48],
        rotation: [0.9, 0, 0],
        color: p.main,
      })),
      ...eyes(0.17, headY + 0.1, 0.95),
    );
  } else if (species === 'raptor') {
    parts.push(
      {
        geometry: capsule(0.15, 0.4),
        position: [0, headY - 0.05, 0.8],
        rotation: [HALF_PI, 0, 0],
        color: p.main,
      },
      {
        geometry: cone(0.08, 0.35, 5),
        position: [0, headY + 0.17, 0.62],
        rotation: [-0.6, 0, 0],
        color: p.accent,
      },
      ...[-1, 1].map((s): Part => ({
        geometry: capsule(0.04, 0.25),
        position: [s * 0.22, hip + 0.15, 0.4],
        rotation: [1.1, 0, 0],
        color: p.main,
      })),
      ...eyes(0.1, headY + 0.03, 0.9),
    );
  } else {
    // Spinosaurus: long snout and a sail on the back.
    parts.push(
      {
        geometry: capsule(0.17, 0.8),
        position: [0, headY, 0.95],
        rotation: [HALF_PI, 0, 0],
        color: p.main,
      },
      {
        geometry: new CircleGeometry(0.75, 16, 0, Math.PI),
        position: [0, hip + 0.3, -0.05],
        rotation: [0, HALF_PI, 0],
        color: p.accent,
      },
      ...[-1, 1].map((s): Part => ({
        geometry: capsule(0.05, 0.25),
        position: [s * 0.3, hip + 0.2, 0.45],
        rotation: [1, 0, 0],
        color: p.main,
      })),
      ...eyes(0.13, headY + 0.1, 0.8),
    );
  }
  if (striped) parts.push(...stripes(p, [-0.2, 0.15, 0.45], hip + 0.12, r * 1.03));
  const legR = slim ? 0.1 : 0.15;
  return {
    body: mergeParts(parts),
    legs: [-1, 1].map((s) => ({
      geometry: leg(legR, hip, p.main, p.accent),
      x: s * (r * 0.75),
      y: hip,
      z: -0.05,
    })),
    wings: [],
    top: headY + 0.3,
  };
}

function quadruped(
  species: 'longneck' | 'triceratops' | 'ankylo',
  p: Palette,
  striped: boolean,
): DinoGeometry {
  const low = species === 'ankylo';
  const r = species === 'longneck' ? 0.55 : low ? 0.5 : 0.48;
  const hip = species === 'longneck' ? 1.2 : low ? 0.55 : 0.75;
  const bodyY = hip + r * 0.55;
  const parts: Part[] = [
    {
      geometry: capsule(r, species === 'longneck' ? 1.0 : 0.8),
      position: [0, bodyY, 0],
      rotation: [HALF_PI, 0, 0],
      color: p.main,
    },
    {
      geometry: capsule(r * 0.85, 0.6),
      position: [0, bodyY - r * 0.3, 0],
      rotation: [HALF_PI, 0, 0],
      color: p.light,
    },
  ];
  let top = bodyY + r;
  if (species === 'longneck') {
    parts.push(
      {
        geometry: new CylinderGeometry(0.16, 0.3, 1.9, 10),
        position: [0, bodyY + 0.9, 1.05],
        rotation: [0.55, 0, 0],
        color: p.main,
      },
      {
        geometry: capsule(0.2, 0.35),
        position: [0, bodyY + 1.8, 1.6],
        rotation: [HALF_PI - 0.2, 0, 0],
        color: p.main,
      },
      {
        geometry: cone(0.4, 2.4, 10),
        position: [0, bodyY - 0.1, -1.7],
        rotation: [-HALF_PI - 0.15, 0, 0],
        color: p.main,
      },
      ...eyes(0.13, bodyY + 1.88, 1.68),
    );
    top = bodyY + 2.1;
  } else if (species === 'triceratops') {
    const headY = bodyY + 0.1;
    parts.push(
      {
        geometry: capsule(0.3, 0.4),
        position: [0, headY, 0.95],
        rotation: [HALF_PI, 0, 0],
        color: p.main,
      },
      {
        geometry: new CylinderGeometry(0.65, 0.65, 0.1, 16),
        position: [0, headY + 0.25, 0.8],
        rotation: [HALF_PI - 0.4, 0, 0],
        color: p.accent,
      },
      ...[-1, 1].map((s): Part => ({
        geometry: cone(0.06, 0.55, 6),
        position: [s * 0.17, headY + 0.3, 1.2],
        rotation: [1.0, 0, 0],
        color: '#f4ecd8',
      })),
      {
        geometry: cone(0.06, 0.3, 6),
        position: [0, headY + 0.05, 1.42],
        rotation: [1.1, 0, 0],
        color: '#f4ecd8',
      },
      {
        geometry: cone(0.35, 1.1, 10),
        position: [0, bodyY, -1.0],
        rotation: [-HALF_PI - 0.1, 0, 0],
        color: p.main,
      },
      ...eyes(0.2, headY + 0.12, 1.15),
    );
    top = headY + 0.8;
  } else {
    // Ankylosaurus: plates on the back and a club on the tail.
    for (let i = 0; i < 6; i++) {
      const z = -0.5 + (i % 3) * 0.5;
      const x = (i < 3 ? -1 : 1) * 0.25;
      parts.push({
        geometry: cone(0.12, 0.3, 5),
        position: [x, bodyY + r * 0.85, z],
        color: p.accent,
      });
    }
    parts.push(
      {
        geometry: cone(0.3, 1.2, 10),
        position: [0, bodyY, -1.1],
        rotation: [-HALF_PI, 0, 0],
        color: p.main,
      },
      { geometry: sphere(0.25), position: [0, bodyY, -1.7], color: p.accent },
      {
        geometry: capsule(0.22, 0.25),
        position: [0, bodyY - 0.05, 0.85],
        rotation: [HALF_PI, 0, 0],
        color: p.main,
      },
      ...eyes(0.15, bodyY + 0.05, 0.98),
    );
  }
  if (striped) parts.push(...stripes(p, [-0.35, 0, 0.35], bodyY, r * 1.03));
  const legR = species === 'longneck' ? 0.17 : 0.13;
  const legs = [-1, 1].flatMap((side) =>
    [-1, 1].map((end) => ({
      geometry: leg(legR, hip, p.main, p.accent),
      x: side * r * 0.65,
      y: hip,
      z: end * (species === 'longneck' ? 0.55 : 0.45),
    })),
  );
  return { body: mergeParts(parts), legs, wings: [], top };
}

function ptero(p: Palette, striped: boolean): DinoGeometry {
  const parts: Part[] = [
    {
      geometry: capsule(0.16, 0.45),
      position: [0, 0.4, 0],
      rotation: [HALF_PI, 0, 0],
      color: p.main,
    },
    {
      geometry: capsule(0.11, 0.25),
      position: [0, 0.55, 0.38],
      rotation: [HALF_PI - 0.3, 0, 0],
      color: p.main,
    },
    {
      geometry: cone(0.07, 0.6, 6),
      position: [0, 0.58, 0.75],
      rotation: [HALF_PI, 0, 0],
      color: p.accent,
    },
    {
      geometry: cone(0.06, 0.45, 5),
      position: [0, 0.66, 0.2],
      rotation: [-HALF_PI + 0.3, 0, 0],
      color: p.accent,
    },
    ...eyes(0.08, 0.62, 0.45),
  ];
  if (striped) parts.push(...stripes(p, [-0.1, 0.15], 0.4, 0.17));
  const wing = (side: -1 | 1) =>
    mergeParts([
      {
        geometry: new ConeGeometry(0.5, 1.4, 3, 1).rotateZ(side * -HALF_PI).scale(1, 0.12, 1),
        position: [side * 0.7, 0, 0],
        color: p.light,
      },
    ]);
  return {
    body: mergeParts(parts),
    legs: [],
    wings: ([-1, 1] as const).map((side) => ({
      geometry: wing(side),
      x: side * 0.12,
      y: 0.45,
      z: 0.05,
      side,
    })),
    top: 0.9,
  };
}

const cache = new Map<string, DinoGeometry>();

export function dinoGeometry(species: Species, color: DinoColor): DinoGeometry {
  const key = `${species}/${color}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const p = paletteFor(species, color);
  const striped = color === 'striped';
  const g =
    species === 'ptero'
      ? ptero(p, striped)
      : species === 'trex' || species === 'raptor' || species === 'spino'
        ? biped(species, p, striped)
        : quadruped(species, p, striped);
  cache.set(key, g);
  return g;
}

const materials = new Map<DinoColor, MeshStandardMaterial>();

/** One material per colour; rare colours glow a little (strong enough for the bloom). */
export function dinoMaterial(color: DinoColor): MeshStandardMaterial {
  const cached = materials.get(color);
  if (cached) return cached;
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: DoubleSide });
  // Rare colours glow a little (strong enough for the bloom).
  if (color === 'gold') {
    m.emissive = new Color('#ffb000');
    m.emissiveIntensity = 0.9;
  } else if (color === 'white') {
    m.emissive = new Color('#9fc8ff');
    m.emissiveIntensity = 0.55;
  }
  materials.set(color, m);
  return m;
}
