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

import { SPECIES } from '@/game/species';
import type { DinoColor, Species } from '@/game/types';

import { LOOKS, mixLook, type Feature, type Look, type Palette } from './dinoLooks';
import { landLightPatch } from './landLight';
import { mergeParts, type Part } from './mergeParts';

const COLOR_PALETTES: Partial<Record<DinoColor, Palette>> = {
  black: { main: '#26262c', light: '#4a4a55', accent: '#9a40c0' },
  rainbow: { main: '#ff6a5a', light: '#fff3a8', accent: '#5a8aff' },
  crystal: { main: '#a8ecff', light: '#ffffff', accent: '#d4b8ff' },
  glow: { main: '#7dff8a', light: '#eaffe0', accent: '#30ffd0' },
};

const RAINBOW = ['#ff4a4a', '#ffa03a', '#ffe14a', '#4ad65a', '#4aa8ff', '#9a5aff'];

/** Hue and saturation of a rare colour; how a species' lightness maps into it. */
interface Tint {
  h: number;
  s: number;
  /** Lightness = base + species lightness × scale. */
  base: number;
  scale: number;
}
const DERIVED: Partial<Record<DinoColor, { main: Tint; light: Tint; accent: Tint }>> = {
  // Gold: bright gold body, pale gold belly, dark bronze crests, plates and spots.
  gold: {
    main: { h: 0.12, s: 0.78, base: 0.26, scale: 0.55 },
    light: { h: 0.13, s: 0.85, base: 0.45, scale: 0.4 },
    accent: { h: 0.075, s: 0.72, base: 0.14, scale: 0.45 },
  },
  // White: snow body with a cold touch, pure white belly, ice-blue crests and spots.
  white: {
    main: { h: 0.58, s: 0.16, base: 0.8, scale: 0.16 },
    light: { h: 0.58, s: 0.08, base: 0.92, scale: 0.06 },
    accent: { h: 0.56, s: 0.6, base: 0.42, scale: 0.35 },
  },
};

const hsl = { h: 0, s: 0, l: 0 };
const tinted = new Color();
function tint(color: string, t: Tint): string {
  new Color(color).getHSL(hsl);
  // A little of the species' own hue stays, so two golden kinds are not quite the same gold.
  const h = t.h + Math.sin(hsl.h * Math.PI * 2) * 0.012;
  tinted.setHSL(h, t.s, Math.min(0.97, t.base + hsl.l * t.scale));
  return `#${tinted.getHexString()}`;
}

export function paletteFor(look: Look, color: DinoColor): Palette {
  const d = DERIVED[color];
  if (d) {
    const p = look.palette;
    return {
      main: tint(p.main, d.main),
      light: tint(p.light, d.light),
      accent: tint(p.accent, d.accent),
    };
  }
  return COLOR_PALETTES[color] ?? look.palette;
}

/** Eye colour (iris) of a rare colour; others keep plain black eyes. */
const IRIS: Partial<Record<DinoColor, string>> = { gold: '#e07a10', white: '#5ab4ff' };

/** The look of a species, or of a lab kind (body + parts). */
export const lookOf = (species: Species, parts?: Species): Look =>
  parts ? mixLook(LOOKS[species], LOOKS[parts]) : LOOKS[species];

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

/**
 * Up close (the detailed model) the shapes are rounder and carry small parts: jaws, nostrils,
 * brows, teeth, toes and claws, a glint in the eye. Set only while a model is being built.
 */
let fine = false;
const capsule = (r: number, len: number) =>
  fine ? new CapsuleGeometry(r, len, 6, 16) : new CapsuleGeometry(r, len, 4, 10);
const sphere = (r: number) => (fine ? new SphereGeometry(r, 18, 12) : new SphereGeometry(r, 12, 9));
const cone = (r: number, h: number, seg = 8) => new ConeGeometry(r, h, fine ? seg + 4 : seg);
const HALF_PI = Math.PI / 2;

/** Eyes up on bumps (crocodiles, frogs): then the head has no eyes of its own. */
let bumpEyes = false;

function eyes(iris: string | undefined, eyeX: number, y: number, z: number): Part[] {
  if (bumpEyes) return [];
  // The rounder head of the detailed model is a little fuller: the eyes sit a little out.
  const x = fine ? eyeX * 1.1 + 0.01 : eyeX;
  return [-1, 1].flatMap((side): Part[] => [
    { geometry: sphere(0.07), position: [side * x, y, z], color: '#ffffff' },
    ...(iris
      ? [
          {
            geometry: sphere(0.048),
            position: [side * (x + 0.024), y + 0.008, z + 0.032],
            color: iris,
          } satisfies Part,
        ]
      : []),
    {
      geometry: sphere(iris ? 0.03 : 0.04),
      position: [side * (x + (iris ? 0.036 : 0.03)), y + 0.01, z + (iris ? 0.048 : 0.04)],
      color: '#1a1a1a',
    },
    // Up close: a glint of light in the eye.
    ...(fine
      ? [
          {
            geometry: sphere(0.012),
            position: [side * (x + 0.05), y + 0.035, z + 0.062],
            color: '#ffffff',
          } satisfies Part,
        ]
      : []),
  ]);
}

/**
 * Up close: a lower jaw under the snout (with teeth for meat-eaters), two nostrils at its tip
 * and a brow ridge over each eye. `w` is the head's half width, `snout` the tip of the snout.
 */
function faceDetail(
  f: Omit<Frame, 'headTop'>,
  w: number,
  y: number,
  z: number,
  snout: number,
  eyeX: number,
  eyeY: number,
  eyeZ: number,
): Part[] {
  if (!fine) return [];
  const along: [number, number, number] = [HALF_PI + 0.12, 0, 0];
  const jawLen = Math.max(0.1, snout - z) * 0.75;
  const parts: Part[] = [
    {
      geometry: capsule(w * 0.5, jawLen),
      position: [0, y - w * 0.5, z + jawLen * 0.2],
      rotation: along,
      color: f.p.light,
    },
    ...[-1, 1].map((s): Part => ({
      geometry: sphere(w * 0.12),
      position: [s * w * 0.32, y + w * 0.32, snout - w * 0.08],
      color: '#2a2220',
    })),
    ...[-1, 1].map((s): Part => ({
      geometry: capsule(0.025, 0.09),
      position: [s * (eyeX * 1.1 + 0.01), eyeY + 0.075, eyeZ - 0.01],
      rotation: [HALF_PI, 0, s * 0.25],
      color: f.p.main,
    })),
  ];
  if (f.predator) {
    const n = 5;
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        parts.push({
          geometry: cone(0.02, 0.08, 4),
          position: [s * w * 0.5 * (1 - t * 0.3), y - w * 0.3, z + jawLen * 0.2 + t * jawLen * 0.9],
          rotation: [Math.PI, 0, 0],
          color: IVORY,
        });
      }
    }
  }
  return parts;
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
  const toes: Part[] = fine
    ? [-1, 0, 1].flatMap((t): Part[] => [
        {
          geometry: capsule(r * 0.32, r * 0.7),
          position: [t * r * 0.55, -length + r * 0.3, r * 1.05],
          rotation: [HALF_PI, t * 0.35, 0],
          color: foot,
        },
        {
          geometry: cone(r * 0.2, r * 0.55, 4),
          position: [t * r * 0.7, -length + r * 0.25, r * 1.75],
          rotation: [HALF_PI + 0.3, 0, 0],
          color: IVORY,
        },
      ])
    : [];
  // A knee: the leg is a little thicker half way down.
  const knee: Part[] = fine
    ? [{ geometry: sphere(r * 1.08), position: [0, -length * 0.45, r * 0.15], color }]
    : [];
  return mergeParts([
    { geometry: capsule(r, length - 2 * r), position: [0, -length / 2, 0], color },
    ...knee,
    { geometry: sphere(r * 1.2), position: [0, -length + r * 0.6, r * 0.4], color: foot },
    ...toes,
  ]);
}

/** Where the parts of a body are, so features know where to go. */
interface Frame {
  look: Look;
  p: Palette;
  /** Middle of the body. */
  bodyY: number;
  bodyZ: number;
  /** Top of the back over the middle. */
  backY: number;
  headY: number;
  headZ: number;
  headTop: number;
  tailEnd: [number, number];
  /** Where the arms hang (bipeds). */
  shoulder: [number, number];
  /** Colour of the iris (rare colours), or plain black eyes. */
  iris?: string | undefined;
  /** A meat-eater: teeth show up close. */
  predator?: boolean;
}

const IVORY = '#f4ecd8';

function head(f: Omit<Frame, 'headTop'>, kind: Look['head']): { parts: Part[]; top: number } {
  const { headY: y, headZ: z, p } = f;
  const along: [number, number, number] = [HALF_PI, 0, 0];
  switch (kind) {
    case 'big':
      return {
        parts: [
          { geometry: capsule(0.27, 0.5), position: [0, y, z], rotation: along, color: p.main },
          {
            geometry: capsule(0.2, 0.42),
            position: [0, y - 0.17, z + 0.03],
            rotation: along,
            color: p.light,
          },
          ...eyes(f.iris, 0.17, y + 0.1, z + 0.1),
          ...faceDetail(f, 0.27, y, z, z + 0.52, 0.17, y + 0.1, z + 0.1),
        ],
        top: y + 0.3,
      };
    case 'long':
      return {
        parts: [
          {
            geometry: capsule(0.17, 0.8),
            position: [0, y, z + 0.1],
            rotation: along,
            color: p.main,
          },
          ...eyes(f.iris, 0.13, y + 0.1, z - 0.05),
          ...faceDetail(f, 0.17, y, z + 0.1, z + 0.67, 0.13, y + 0.1, z - 0.05),
        ],
        top: y + 0.25,
      };
    case 'duck':
      return {
        parts: [
          { geometry: capsule(0.18, 0.4), position: [0, y, z], rotation: along, color: p.main },
          { size: [0.3, 0.08, 0.32], position: [0, y - 0.08, z + 0.35], color: p.light },
          ...eyes(f.iris, 0.13, y + 0.08, z),
          ...faceDetail(f, 0.18, y, z, z + 0.38, 0.13, y + 0.08, z),
        ],
        top: y + 0.22,
      };
    case 'beak':
      return {
        parts: [
          { geometry: capsule(0.14, 0.3), position: [0, y, z], rotation: along, color: p.main },
          {
            geometry: cone(0.1, 0.32, 6),
            position: [0, y - 0.02, z + 0.34],
            rotation: along,
            color: p.accent,
          },
          ...eyes(f.iris, 0.1, y + 0.06, z + 0.02),
          ...faceDetail(f, 0.14, y, z, z + 0.29, 0.1, y + 0.06, z + 0.02),
        ],
        top: y + 0.18,
      };
    case 'dome':
      return {
        parts: [
          { geometry: capsule(0.17, 0.3), position: [0, y, z], rotation: along, color: p.main },
          { geometry: sphere(0.24), position: [0, y + 0.15, z - 0.05], color: p.accent },
          ...[-1, 0, 1].map((s): Part => ({
            geometry: cone(0.04, 0.12, 5),
            position: [s * 0.15, y + 0.12, z - 0.25],
            rotation: [-0.8, 0, 0],
            color: IVORY,
          })),
          ...eyes(f.iris, 0.12, y + 0.06, z + 0.08),
          ...faceDetail(f, 0.17, y, z, z + 0.32, 0.12, y + 0.06, z + 0.08),
        ],
        top: y + 0.4,
      };
    case 'small':
      return {
        parts: [
          { geometry: capsule(0.13, 0.25), position: [0, y, z], rotation: along, color: p.main },
          ...eyes(f.iris, 0.09, y + 0.06, z + 0.05),
          ...faceDetail(f, 0.13, y, z, z + 0.25, 0.09, y + 0.06, z + 0.05),
        ],
        top: y + 0.2,
      };
    case 'box':
      return {
        parts: [
          { geometry: capsule(0.3, 0.4), position: [0, y, z], rotation: along, color: p.main },
          ...eyes(f.iris, 0.2, y + 0.12, z + 0.2),
          ...faceDetail(f, 0.3, y, z, z + 0.5, 0.2, y + 0.12, z + 0.2),
        ],
        top: y + 0.35,
      };
    default:
      return {
        parts: [
          {
            geometry: capsule(0.15, 0.4),
            position: [0, y - 0.05, z - 0.05],
            rotation: along,
            color: p.main,
          },
          ...eyes(f.iris, 0.1, y + 0.03, z + 0.05),
          ...faceDetail(f, 0.15, y - 0.05, z - 0.05, z + 0.3, 0.1, y + 0.03, z + 0.05),
        ],
        top: y + 0.2,
      };
  }
}

/** Positions along the back, from the shoulders to the start of the tail. */
const alongBack = (f: Frame, n: number, extra = 0): number[] => {
  const front = f.bodyZ + f.look.len / 2 + f.look.r * 0.3;
  const back = f.bodyZ - f.look.len / 2 - f.look.r * 0.5 - extra;
  return Array.from({ length: n }, (_, i) => front + ((back - front) * i) / Math.max(1, n - 1));
};

function feature(f: Frame, kind: Feature): Part[] {
  const { p, headY: hy, headZ: hz, backY, bodyY, look } = f;
  const r = look.r;
  const [ty, tz] = f.tailEnd;
  switch (kind) {
    case 'horns':
      return [
        ...[-1, 1].map((s): Part => ({
          geometry: cone(0.06, 0.55, 6),
          position: [s * 0.17, hy + 0.3, hz + 0.25],
          rotation: [1.0, 0, 0],
          color: IVORY,
        })),
        {
          geometry: cone(0.06, 0.3, 6),
          position: [0, hy + 0.05, hz + 0.47],
          rotation: [1.1, 0, 0],
          color: IVORY,
        },
      ];
    case 'noseHorn':
      return [
        {
          geometry: cone(0.09, 0.65, 6),
          position: [0, hy + 0.2, hz + 0.42],
          rotation: [0.5, 0, 0],
          color: IVORY,
        },
      ];
    case 'browHorns':
      return [-1, 1].map((s) => ({
        geometry: cone(0.05, 0.2, 5),
        position: [s * 0.14, hy + 0.27, hz - 0.02],
        rotation: [0, 0, -s * 0.35],
        color: p.accent,
      }));
    case 'frill':
    case 'smallFrill':
      return [
        {
          geometry: new CylinderGeometry(
            kind === 'frill' ? 0.65 : 0.4,
            kind === 'frill' ? 0.65 : 0.4,
            0.1,
            16,
          ),
          position: [0, hy + 0.25, hz - 0.15],
          rotation: [HALF_PI - 0.4, 0, 0],
          color: p.accent,
        },
      ];
    case 'spikeFrill':
      return [
        {
          geometry: new CylinderGeometry(0.5, 0.5, 0.1, 16),
          position: [0, hy + 0.25, hz - 0.15],
          rotation: [HALF_PI - 0.4, 0, 0],
          color: p.accent,
        },
        ...[-1.2, -0.6, 0, 0.6, 1.2].map((a): Part => ({
          geometry: cone(0.06, 0.5, 5),
          position: [Math.sin(a) * 0.62, hy + 0.3 + Math.cos(a) * 0.55, hz - 0.35],
          rotation: [-0.4, 0, -a],
          color: IVORY,
        })),
      ];
    case 'sail':
      return [
        {
          geometry: new CircleGeometry(0.75 * (r / 0.38), 16, 0, Math.PI),
          position: [0, backY - 0.15, f.bodyZ - 0.1],
          rotation: [0, HALF_PI, 0],
          color: p.accent,
        },
      ];
    case 'crest':
      return [
        {
          geometry: cone(0.08, 0.38, 5),
          position: [0, f.headTop - 0.02, hz - 0.18],
          rotation: [-0.6, 0, 0],
          color: p.accent,
        },
      ];
    case 'doubleCrest':
      return [-1, 1].map((s) => ({
        geometry: new CircleGeometry(0.24, 10, 0, Math.PI),
        position: [s * 0.07, f.headTop - 0.08, hz - 0.02],
        rotation: [0, HALF_PI, 0],
        color: p.accent,
      }));
    case 'tubeCrest':
      return [
        {
          geometry: capsule(0.07, 0.75),
          position: [0, hy + 0.32, hz - 0.35],
          rotation: [-0.95, 0, 0],
          color: p.accent,
        },
      ];
    case 'fanCrest':
      return [
        {
          geometry: new CircleGeometry(0.26, 12, 0, Math.PI),
          position: [0, f.headTop - 0.08, hz - 0.05],
          color: p.accent,
        },
      ];
    case 'plates':
      return alongBack(f, 7, look.tail * 0.35).map((z, i) => {
        const mid = 1 - Math.abs(i - 3) / 4;
        return {
          geometry: cone(0.2 + mid * 0.1, 0.35 + mid * 0.3, 4).scale(0.25, 1, 1),
          position: [(i % 2 ? 1 : -1) * 0.07, backY + 0.1 + mid * 0.1, z],
          color: p.accent,
        };
      });
    case 'thagomizer':
      return [-1, 1].flatMap((s) =>
        [0, 0.3].map((dz): Part => ({
          geometry: cone(0.05, 0.5, 5),
          position: [s * 0.18, ty + 0.15, tz + 0.2 + dz],
          rotation: [0, 0, -s * 0.9],
          color: IVORY,
        })),
      );
    case 'club':
      return [{ geometry: sphere(0.25), position: [0, ty + 0.05, tz], color: p.accent }];
    case 'armor':
      return alongBack(f, 4).flatMap((z) =>
        [-1, 1].map((s): Part => ({
          geometry: cone(0.12, 0.3, 5),
          position: [s * r * 0.5, backY - 0.08, z],
          color: p.accent,
        })),
      );
    case 'shoulderSpikes':
      return [-1, 1].flatMap((s) =>
        [0, -0.3].map((dz, i): Part => ({
          geometry: cone(0.08, i === 0 ? 0.55 : 0.35, 5),
          position: [s * r * 1.05, bodyY + 0.05, f.bodyZ + look.len / 2 + dz],
          rotation: [0.4, 0, -s * 1.3],
          color: IVORY,
        })),
      );
    case 'claws': {
      const [sy, sz] = f.shoulder;
      return [-1, 1].flatMap((s) => [
        {
          geometry: capsule(0.06, 0.4),
          position: [s * r * 0.8, sy - 0.1, sz + 0.12],
          rotation: [0.9, 0, 0],
          color: p.main,
        } satisfies Part,
        ...[-0.06, 0, 0.06].map((dx): Part => ({
          geometry: cone(0.03, 0.32, 4),
          position: [s * r * 0.8 + dx, sy - 0.35, sz + 0.35],
          rotation: [2.4, 0, 0],
          color: IVORY,
        })),
      ]);
    }
    case 'thumbs': {
      const [sy, sz] = f.shoulder;
      return [-1, 1].map((s) => ({
        geometry: cone(0.04, 0.16, 5),
        position: [s * r * 0.8, sy - 0.12, sz + 0.25],
        color: IVORY,
      }));
    }
    case 'feathers':
      return [
        ...[-0.4, 0, 0.4].map((a): Part => ({
          geometry: cone(0.07, 0.35, 4),
          position: [Math.sin(a) * 0.1, ty, tz - 0.1],
          rotation: [-HALF_PI, a, 0],
          color: p.accent,
        })),
        ...alongBack(f, 3).map((z): Part => ({
          geometry: cone(0.05, 0.2, 4),
          position: [0, backY + 0.02, z],
          rotation: [-0.8, 0, 0],
          color: p.light,
        })),
      ];
    case 'tailVane':
      return [
        {
          geometry: cone(0.14, 0.3, 4).scale(1, 1, 0.2),
          position: [0, ty, tz - 0.1],
          rotation: [-HALF_PI, 0, 0],
          color: p.accent,
        },
      ];
    case 'dorsalFin':
      return [
        {
          geometry: cone(0.2, 0.4, 4).scale(0.2, 1, 1),
          position: [0, backY + 0.12, f.bodyZ - 0.05],
          rotation: [-0.4, 0, 0],
          color: p.main,
        },
      ];
    case 'tailFin':
      return [-1, 1].map((s) => ({
        geometry: cone(0.18, 0.5, 4).scale(0.2, 1, 1),
        position: [0, ty + s * 0.2, tz],
        rotation: [s > 0 ? -0.6 : Math.PI + 0.6, 0, 0],
        color: p.main,
      }));
    case 'tinyArms':
      return [];
    case 'shell':
      return [
        {
          geometry: sphere(r * 1.45).scale(1.05, 0.5, 1.25),
          position: [0, f.bodyY + r * 0.35, f.bodyZ],
          color: p.accent,
        },
        {
          geometry: new CylinderGeometry(r * 1.5, r * 1.55, 0.08, 14).scale(1, 1, 1.2),
          position: [0, f.bodyY + r * 0.3, f.bodyZ],
          color: p.light,
        },
        // Ridges along the shell.
        ...[-0.5, 0, 0.5].map((dz): Part => ({
          geometry: sphere(r * 0.22).scale(1, 0.5, 1.6),
          position: [0, f.bodyY + r * 1.05, f.bodyZ + dz * r],
          color: p.main,
        })),
      ];
    case 'ears':
      return [-1, 1].map((s): Part => ({
        geometry: sphere(0.08).scale(1, 1.2, 0.5),
        position: [s * 0.1, hy + 0.14, hz - 0.08],
        color: p.accent,
      }));
    case 'eyeBumps': {
      // Eyes sitting up on top of the head, so they peek out of the water.
      const top = f.headTop - 0.02;
      const x = look.head === 'box' ? 0.17 : 0.11;
      const bumps = [-1, 1].map((s): Part => ({
        geometry: sphere(0.1),
        position: [s * x, top, hz - 0.02],
        color: p.main,
      }));
      bumpEyes = false;
      try {
        return [...bumps, ...eyes(f.iris, x, top + 0.05, hz + 0.02)];
      } finally {
        bumpEyes = true;
      }
    }
  }
}

function pattern(f: Frame, color: DinoColor): Part[] {
  const { look, p, bodyY, bodyZ } = f;
  const half = look.len / 2;
  if (color === 'striped') {
    return stripes(
      p,
      [-half * 0.6, 0, half * 0.6].map((z) => z + bodyZ),
      bodyY,
      look.r * 1.03,
    );
  }
  if (color === 'rainbow') {
    return RAINBOW.map((c, i) => ({
      geometry: new CylinderGeometry(look.r * 1.03, look.r * 1.03, 0.1, 10, 1, true),
      position: [0, bodyY, bodyZ - half + (i / (RAINBOW.length - 1)) * look.len],
      rotation: [HALF_PI, 0, 0],
      color: c,
    }));
  }
  if (color === 'gold') return goldCoins(f);
  if (color === 'white') return frost(f);
  if (color === 'spotted') {
    return Array.from({ length: 10 }, (_, i): Part => {
      const a = 0.5 + (i % 3) * 0.7;
      const side = i % 2 ? 1 : -1;
      const z = bodyZ - half + ((i * 0.37) % 1) * look.len;
      return {
        geometry: sphere(look.r * 0.22).scale(1, 1, 0.5),
        position: [side * Math.cos(a) * look.r * 0.98, bodyY + Math.sin(a) * look.r * 0.9, z],
        rotation: [0, side * HALF_PI, 0],
        color: p.accent,
      };
    });
  }
  return [];
}

/** Golden: shiny round scales like coins along the back and the sides. */
function goldCoins(f: Frame): Part[] {
  const { look, p, bodyY, bodyZ } = f;
  const half = look.len / 2;
  return Array.from({ length: 14 }, (_, i): Part => {
    const a = 0.95 + (i % 3) * 0.6;
    const side = i % 2 ? 1 : -1;
    const z = bodyZ - half * 0.9 + ((i * 0.53) % 1) * look.len * 0.9;
    return {
      geometry: sphere(look.r * 0.16).scale(1, 1, 0.35),
      position: [side * Math.cos(a) * look.r * 0.99, bodyY + Math.sin(a) * look.r * 0.93, z],
      rotation: [0, side * (HALF_PI - (a - HALF_PI) * 0.6), 0],
      color: p.light,
    };
  });
}

/** White: frost lines across the back and little ice spikes along the spine. */
function frost(f: Frame): Part[] {
  const { look, p, bodyY, bodyZ, backY } = f;
  const half = look.len / 2;
  const lines: Part[] = [-0.55, -0.15, 0.25, 0.6].map((k) => ({
    geometry: new CylinderGeometry(
      look.r * 1.02,
      look.r * 1.02,
      0.05,
      12,
      1,
      true,
      Math.PI - 1.1,
      2.2,
    ),
    position: [0, bodyY, bodyZ + k * half * 1.6],
    rotation: [HALF_PI, 0, 0],
    color: p.accent,
  }));
  const spikes: Part[] = Array.from({ length: 5 }, (_, i) => ({
    geometry: cone(look.r * 0.09, look.r * (0.35 + (i % 2) * 0.15), 5),
    position: [0, backY + look.r * 0.12, bodyZ - half * 0.7 + (i / 4) * half * 1.4],
    rotation: [0, i * 0.7, (i % 2 ? 1 : -1) * 0.12],
    color: '#e6f7ff',
  }));
  return [...lines, ...spikes];
}

function arms(f: Frame): Part[] {
  const features = f.look.features;
  if (features.includes('claws')) return [];
  const tiny = features.includes('tinyArms');
  const [sy, sz] = f.shoulder;
  return [-1, 1].map((s) => ({
    geometry: capsule(tiny ? 0.04 : 0.05, tiny ? 0.12 : 0.25),
    position: [s * f.look.r * 0.8, sy, sz],
    rotation: [tiny ? 0.9 : 1.05, 0, 0],
    color: f.p.main,
  }));
}

function finish(f: Frame, body: Part[], color: DinoColor): Part[] {
  f.iris = IRIS[color];
  f.predator = predatorNow;
  const h = head(f, f.look.head);
  const frame = { ...f, headTop: h.top };
  return [
    ...body,
    ...h.parts,
    ...f.look.features.flatMap((k) => feature(frame, k)),
    ...pattern(frame, color),
  ];
}

function biped(look: Look, p: Palette, color: DinoColor): DinoGeometry {
  const { r, len, hip, neck, tail } = look;
  const bodyY = hip + 0.1;
  const bodyZ = 0.1;
  const headY = hip + 0.8 + neck * 0.7;
  const headZ = 0.85 + neck * 0.3 + (len - 0.8) * 0.4;
  const lean: [number, number, number] = [HALF_PI - 0.35, 0, 0];
  const frame: Frame = {
    look,
    p,
    bodyY,
    bodyZ,
    backY: bodyY + r,
    headY,
    headZ,
    headTop: headY,
    tailEnd: [hip + 0.05 - tail * 0.12, -0.05 - tail],
    shoulder: [hip + 0.2, 0.45 + (len - 0.8) * 0.3],
  };
  const body: Part[] = [
    { geometry: capsule(r, len), position: [0, bodyY, bodyZ], rotation: lean, color: p.main },
    {
      geometry: capsule(r * 0.8, len * 0.6),
      position: [0, hip - 0.02, 0.2],
      rotation: lean,
      color: p.light,
    },
    {
      geometry: cone(r * 0.85, tail, 10),
      position: [0, hip + 0.05, -0.05 - tail / 2],
      rotation: [-HALF_PI - 0.12, 0, 0],
      color: p.main,
    },
    {
      geometry: capsule(r * 0.6, 0.35 + neck * 0.6),
      position: [0, hip + 0.55 + neck * 0.35, 0.55 + neck * 0.15 + (len - 0.8) * 0.3],
      rotation: [0.6 - neck * 0.2, 0, 0],
      color: p.main,
    },
    ...arms(frame),
  ];
  const parts = finish(frame, body, color);
  const legR = 0.05 + r * 0.26;
  return {
    body: mergeParts(parts),
    legs: [-1, 1].map((s) => ({
      geometry: leg(legR, hip, p.main, p.accent),
      x: s * (r * 0.75),
      y: hip,
      z: -0.05,
    })),
    wings: [],
    top: Math.max(headY + 0.3, ...topOf(look, frame)),
  };
}

/** Tall crests stick out above the head. */
const topOf = (look: Look, f: Frame) =>
  look.features.includes('tubeCrest') || look.features.includes('frill') ? [f.headY + 0.7] : [];

function quadruped(look: Look, p: Palette, color: DinoColor): DinoGeometry {
  const { r, len, hip, neck, tail } = look;
  const bodyY = hip + r * 0.55;
  const front = len / 2;
  let headY: number;
  let headZ: number;
  const neckParts: Part[] = [];
  if (neck >= 1) {
    const k = neck / 1.9;
    neckParts.push({
      geometry: new CylinderGeometry(0.16, 0.3, neck, 10),
      position: [0, bodyY + neck * 0.47, front + 0.55 * k],
      rotation: [0.55, 0, 0],
      color: p.main,
    });
    headY = bodyY + neck * 0.95;
    headZ = front + 1.1 * k;
  } else if (neck > 0) {
    neckParts.push({
      geometry: capsule(r * 0.45, 0.3 + neck * 0.5),
      position: [0, bodyY + 0.2 + neck * 0.3, front + r * 0.6],
      rotation: [0.7, 0, 0],
      color: p.main,
    });
    headY = bodyY + 0.35 + neck * 0.6;
    headZ = front + r + 0.25;
  } else {
    headY = bodyY + (look.hip < 0.6 ? -0.05 : 0.1);
    headZ = front + r + 0.1;
  }
  const frame: Frame = {
    look,
    p,
    bodyY,
    bodyZ: 0,
    backY: bodyY + r,
    headY,
    headZ,
    headTop: headY,
    tailEnd: [bodyY - 0.05 - tail * 0.12, -(front + tail - 0.1)],
    shoulder: [bodyY, front],
  };
  const body: Part[] = [
    {
      geometry: capsule(r, len),
      position: [0, bodyY, 0],
      rotation: [HALF_PI, 0, 0],
      color: p.main,
    },
    {
      geometry: capsule(r * 0.85, len * 0.7),
      position: [0, bodyY - r * 0.3, 0],
      rotation: [HALF_PI, 0, 0],
      color: p.light,
    },
    {
      geometry: cone(r * 0.75, tail, 10),
      position: [0, bodyY - 0.05, -(front + tail / 2 - 0.1)],
      rotation: [-HALF_PI - 0.12, 0, 0],
      color: p.main,
    },
    ...neckParts,
  ];
  const parts = finish(frame, body, color);
  const legR = 0.06 + r * 0.2;
  const legs = [-1, 1].flatMap((side) =>
    [-1, 1].map((end) => ({
      geometry: leg(legR, hip, p.main, p.accent),
      x: side * r * 0.65,
      y: hip,
      z: end * (front + 0.05),
    })),
  );
  return {
    body: mergeParts(parts),
    legs,
    wings: [],
    top: Math.max(headY + 0.3, bodyY + r + 0.2, ...topOf(look, frame)),
  };
}

function flyer(look: Look, p: Palette, color: DinoColor): DinoGeometry {
  const k = look.r / 0.16;
  const neck = look.neck;
  const headY = 0.58 + neck * 0.35;
  const headZ = 0.55 + neck * 0.3;
  const frame: Frame = {
    look: { ...look, r: 0.16, len: 0.45 },
    p,
    bodyY: 0.4,
    bodyZ: 0,
    backY: 0.56,
    headY,
    headZ,
    headTop: headY,
    tailEnd: [0.38, -0.75],
    shoulder: [0.4, 0.2],
  };
  const body: Part[] = [
    {
      geometry: capsule(0.16, 0.45),
      position: [0, 0.4, 0],
      rotation: [HALF_PI, 0, 0],
      color: p.main,
    },
    {
      geometry: capsule(0.11, 0.25 + neck * 0.4),
      position: [0, 0.5 + neck * 0.15, 0.32 + neck * 0.12],
      rotation: [HALF_PI - 0.3 - neck * 0.5, 0, 0],
      color: p.main,
    },
  ];
  if (look.features.includes('tailVane')) {
    body.push({
      geometry: new CylinderGeometry(0.02, 0.04, 0.6, 5),
      position: [0, 0.38, -0.5],
      rotation: [HALF_PI, 0, 0],
      color: p.main,
    });
  }
  const parts = finish(frame, body, color);
  const wing = (side: -1 | 1) =>
    mergeParts([
      {
        geometry: new ConeGeometry(0.5, 1.4, 3, 1).rotateZ(side * -HALF_PI).scale(1, 0.12, 1),
        position: [side * 0.7, 0, 0],
        color: look.features.includes('feathers') ? p.accent : p.light,
      },
    ]).scale(k, k, k);
  return {
    body: mergeParts(parts).scale(k, k, k),
    legs: [],
    wings: ([-1, 1] as const).map((side) => ({
      geometry: wing(side),
      x: side * 0.12 * k,
      y: 0.45 * k,
      z: 0.05 * k,
      side,
    })),
    top: (headY + 0.3) * k,
  };
}

/** Sea reptiles: a body that floats, flippers instead of legs. */
function swimmer(look: Look, p: Palette, color: DinoColor): DinoGeometry {
  const { r, len, neck, tail } = look;
  const bodyY = 0.3;
  const front = len / 2;
  const neckParts: Part[] = [];
  let headY = bodyY + 0.05;
  let headZ = front + r + 0.15;
  if (neck >= 1) {
    neckParts.push({
      geometry: new CylinderGeometry(0.11, 0.22, neck, 8),
      position: [0, bodyY + 0.15 + neck * 0.35, front + r * 0.3 + neck * 0.3],
      rotation: [0.75, 0, 0],
      color: p.main,
    });
    headY = bodyY + 0.2 + neck * 0.72;
    headZ = front + r * 0.3 + neck * 0.62;
  }
  const frame: Frame = {
    look,
    p,
    bodyY,
    bodyZ: 0,
    backY: bodyY + r * 0.8,
    headY,
    headZ,
    headTop: headY,
    tailEnd: [bodyY, -(front + tail)],
    shoulder: [bodyY, front],
  };
  const body: Part[] = [
    {
      geometry: capsule(r, len).scale(1, 0.8, 1),
      position: [0, bodyY, 0],
      rotation: [HALF_PI, 0, 0],
      color: p.main,
    },
    {
      geometry: capsule(r * 0.8, len * 0.8).scale(1, 0.6, 1),
      position: [0, bodyY - r * 0.3, 0],
      rotation: [HALF_PI, 0, 0],
      color: p.light,
    },
    {
      geometry: cone(r * 0.6, tail, 8),
      position: [0, bodyY, -(front + tail / 2)],
      rotation: [-HALF_PI, 0, 0],
      color: p.main,
    },
    ...neckParts,
  ];
  const parts = finish(frame, body, color);
  const flipper = (side: number) =>
    mergeParts([
      {
        geometry: capsule(0.09, 0.45).scale(1, 1, 0.35),
        position: [side * 0.2, -0.15, 0],
        rotation: [0, 0, side * 1.1],
        color: p.main,
      },
    ]);
  const legs = [-1, 1].flatMap((side) =>
    [-1, 1].map((end) => ({
      geometry: flipper(side),
      x: side * r * 0.8,
      y: bodyY,
      z: end * len * 0.38,
    })),
  );
  return {
    body: mergeParts(parts),
    legs,
    wings: [],
    top: Math.max(headY + 0.3, bodyY + r + 0.3),
  };
}

/** Builds a dinosaur's model from its look. */
let predatorNow = false;

function buildBy(look: Look, p: Palette, color: DinoColor): DinoGeometry {
  switch (look.stance) {
    case 'biped':
      return biped(look, p, color);
    case 'quad':
      return quadruped(look, p, color);
    case 'flyer':
      return flyer(look, p, color);
    case 'swimmer':
      return swimmer(look, p, color);
  }
}

/** How a model is built: up close (detailed) or simple, and whether it has teeth. */
export interface BuildOptions {
  detail?: boolean;
  predator?: boolean;
  skin?: Skin;
}

export function buildDino(
  look: Look,
  p: Palette,
  color: DinoColor,
  opts: BuildOptions = {},
): DinoGeometry {
  fine = opts.detail === true;
  predatorNow = opts.predator === true;
  bumpEyes = look.features.includes('eyeBumps');
  try {
    const g = buildBy(look, p, color);
    paintSkin(g.body, p, opts.skin ?? 'plain');
    for (const l of g.legs) paintSkin(l.geometry, p, 'plain');
    return g;
  } finally {
    fine = false;
    predatorNow = false;
    bumpEyes = false;
  }
}

/** The pattern on a species' skin, painted into the colours of its body. */
export type Skin = 'plain' | 'stripes' | 'spots' | 'saddle';

const SKINS: Partial<Record<Species, Skin>> = {
  trex: 'saddle',
  raptor: 'stripes',
  spino: 'stripes',
  longneck: 'saddle',
  triceratops: 'spots',
  ankylo: 'spots',
  iguanodon: 'stripes',
  gallimimus: 'stripes',
  maiasaura: 'spots',
  stegosaurus: 'spots',
  allosaurus: 'stripes',
  deinonychus: 'stripes',
  troodon: 'spots',
  styraco: 'saddle',
  protocera: 'spots',
  oviraptor: 'stripes',
  carno: 'saddle',
  argentino: 'saddle',
  paraso: 'stripes',
  baryonyx: 'spots',
  edmonto: 'saddle',
  diplodocus: 'stripes',
  compy: 'stripes',
  dilopho: 'stripes',
  cryolopho: 'saddle',
  leaellyna: 'spots',
  edmontonia: 'spots',
  therizino: 'stripes',
  giganoto: 'saddle',
  deinosuchus: 'spots',
  tyrannotitan: 'stripes',
  pachy: 'spots',
  mosa: 'saddle',
  koolasuchus: 'spots',
  beelzebufo: 'spots',
  amargasaurus: 'stripes',
  kentrosaurus: 'spots',
  utahraptor: 'stripes',
  ceratosaurus: 'saddle',
  megalosaurus: 'stripes',
  corythosaurus: 'stripes',
  lambeosaurus: 'spots',
  chasmosaurus: 'spots',
  hypsilophodon: 'stripes',
  yutyrannus: 'stripes',
  suchomimus: 'spots',
  ouranosaurus: 'stripes',
  sauropelta: 'spots',
  euoplocephalus: 'spots',
  brachiosaurus: 'saddle',
  apatosaurus: 'saddle',
  camarasaurus: 'spots',
  saltasaurus: 'spots',
  coelophysis: 'stripes',
  herrerasaurus: 'stripes',
  dakotaraptor: 'stripes',
  albertosaurus: 'saddle',
  daspletosaurus: 'stripes',
  tarbosaurus: 'saddle',
  majungasaurus: 'spots',
  concavenator: 'stripes',
  shunosaurus: 'spots',
  mamenchisaurus: 'stripes',
  centrosaurus: 'spots',
  pentaceratops: 'saddle',
  einiosaurus: 'stripes',
  minmi: 'spots',
  gastonia: 'spots',
  tenontosaurus: 'stripes',
  sarcosuchus: 'spots',
  simosuchus: 'spots',
  metoposaurus: 'spots',
  palaeosaniwa: 'spots',
};

export const skinOf = (species: Species): Skin => SKINS[species] ?? 'plain';

const skinMain = new Color();
const skinAccent = new Color();
const skinColor = new Color();

function skinHash(x: number, y: number, z: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

/**
 * Paints the skin: a lighter belly and a darker back on every body, and the species' pattern
 * (stripes across the back, spots, or a dark saddle) on its main colour.
 */
function paintSkin(geo: BufferGeometry, p: Palette, skin: Skin): void {
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const col = geo.getAttribute('color');
  skinMain.set(p.main);
  skinAccent.set(p.accent);
  for (let i = 0; i < pos.count; i++) {
    skinColor.setRGB(col.getX(i), col.getY(i), col.getZ(i));
    const sum = skinColor.r + skinColor.g + skinColor.b;
    // Eyes, teeth and claws keep their colours.
    if (sum > 2.6 || sum < 0.06) continue;
    const ny = nor.getY(i);
    const isMain =
      Math.abs(skinColor.r - skinMain.r) +
        Math.abs(skinColor.g - skinMain.g) +
        Math.abs(skinColor.b - skinMain.b) <
      0.02;
    if (isMain && ny > 0.15) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (skin === 'stripes' && Math.sin(z * 11 + y * 3) > 0.35)
        skinColor.lerp(skinAccent, 0.45 * Math.min(1, (ny - 0.15) * 3));
      else if (
        skin === 'spots' &&
        skinHash(Math.floor(x * 7), Math.floor(y * 7), Math.floor(z * 7)) > 0.72
      )
        skinColor.lerp(skinAccent, 0.5);
      else if (skin === 'saddle' && ny > 0.45 && Math.abs(z) < 0.45) skinColor.multiplyScalar(0.72);
    }
    // Light belly, darker back.
    skinColor.multiplyScalar(ny < 0 ? 1 - ny * 0.12 : 1 - ny * 0.1);
    col.setXYZ(i, skinColor.r, skinColor.g, skinColor.b);
  }
  col.needsUpdate = true;
}

const cache = new Map<string, DinoGeometry>();

export function dinoGeometry(
  species: Species,
  color: DinoColor,
  parts?: Species,
  detail = false,
): DinoGeometry {
  const key = `${species}/${color}/${parts ?? ''}/${detail ? 'd' : 's'}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const look = lookOf(species, parts);
  const g = buildDino(look, paletteFor(look, color), color, {
    detail,
    predator: SPECIES[species].predator,
    skin: skinOf(species),
  });
  cache.set(key, g);
  return g;
}

/** Is the detailed model already built (switching to it then costs nothing)? */
export const detailReady = (species: Species, color: DinoColor, parts?: Species): boolean =>
  cache.has(`${species}/${color}/${parts ?? ''}/d`);

const waiting: [Species, DinoColor, Species | undefined][] = [];

/**
 * Builds the detailed model ahead, when the browser is idle (one at a time), so a dinosaur
 * coming near never stops a frame.
 */
export function prepareDetail(species: Species, color: DinoColor, parts?: Species): void {
  if (detailReady(species, color, parts)) return;
  if (waiting.some(([s, c, p]) => s === species && c === color && p === parts)) return;
  waiting.push([species, color, parts]);
  if (waiting.length === 1) idle(buildNext);
}

function buildNext() {
  const next = waiting[0];
  if (!next) return;
  dinoGeometry(next[0], next[1], next[2], true);
  waiting.shift();
  if (waiting.length > 0) idle(buildNext);
}

const idle = (f: () => void) => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(f, { timeout: 500 });
  else setTimeout(f, 30);
};

const materials = new Map<DinoColor, MeshStandardMaterial>();

/** One material per colour; rare colours glow a little (strong enough for the bloom). */
export function dinoMaterial(color: DinoColor): MeshStandardMaterial {
  const cached = materials.get(color);
  if (cached) return cached;
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: DoubleSide });
  // Rare colours glow a little (strong enough for the bloom).
  if (color === 'gold') {
    // Metal: shiny, with dark gold in the shadows.
    m.emissive = new Color('#ff9a00');
    m.emissiveIntensity = 0.55;
    m.metalness = 0.5;
    m.roughness = 0.35;
  } else if (color === 'white') {
    // Snow: matt, a faint cold light.
    m.emissive = new Color('#9fc8ff');
    m.emissiveIntensity = 0.22;
    m.roughness = 0.9;
  } else if (color === 'crystal') {
    m.emissive = new Color('#5ab8ff');
    m.emissiveIntensity = 0.45;
    m.roughness = 0.12;
    m.metalness = 0.35;
  } else if (color === 'glow') {
    m.emissive = new Color('#3aff7a');
    m.emissiveIntensity = 1.1;
  } else if (color === 'rainbow') {
    m.emissive = new Color('#ffffff');
    m.emissiveIntensity = 0.12;
  } else if (color === 'black') {
    m.emissive = new Color('#4a1870');
    m.emissiveIntensity = 0.12;
  }
  // Only the coloured skin glows: black pupils stay black, so the eyes show on every colour.
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb;',
    );
    // Scales: a fine diamond pattern on the skin, only up close (eyes, teeth and claws stay
    // smooth).
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDinoPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vDinoPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDinoPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  {
    float near = 1.0 - smoothstep(7.0, 16.0, length(vViewPosition));
    float bright = dot(vColor.rgb, vec3(1.0));
    if (near > 0.01 && bright < 2.6 && bright > 0.06) {
      vec3 q = vDinoPos * 28.0;
      float a = sin(q.z + sin(q.y * 0.5) * 1.5) * sin(q.y + q.x * 0.7);
      float edge = smoothstep(0.0, 0.3, abs(a));
      diffuseColor.rgb *= mix(1.0, 0.8 + 0.2 * edge, near);
    }
  }`,
      );
    landLightPatch(shader);
  };
  m.customProgramCacheKey = () => 'dino-skin-glow-by-colour';
  materials.set(color, m);
  return m;
}
