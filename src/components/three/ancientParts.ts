/**
 * The old ruins are ancient stone buildings, far older than the expedition: walls of big
 * uneven blocks, narrow arched niches instead of windows, a doorway with a heavy lintel,
 * steps and stone dinosaur heads, columns (standing, broken and fallen), carved slabs with
 * dinosaurs and spirals, and stone beams instead of a roof. Each biome has its own stone and
 * its own touch: a stepped temple in the jungle, a colonnade and a buried statue in the
 * desert, a round tower in the snow, standing stones around a shrine...
 *
 * Only the look changes: the walls that stop the hero, the doors, crates and piles come from
 * chunk.ts as before.
 */
import {
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  ExtrudeGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
} from 'three';

import { WALL_HEIGHT, fallenSide, type Building, type BuildingStyle } from '@/game/world3d/chunk';
import type { Rect } from '@/game/world3d/geometry';

import type { Part } from './mergeParts';
import type { Extra, Masonry, Motif, RuinDesign, Slot } from './ruinDesign';
import { shade, wallTop } from './ruinParts';
import { hash } from './util';

function seed(id: string, salt: number): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100003;
  return hash(h, salt);
}

/** The stone of each biome's ruins, and what grows or lies on its top. */
export interface Stone {
  blocks: readonly string[];
  /** Carvings are a lighter stone. */
  carving: string;
  cap: string | null;
}

export const STONES: Record<BuildingStyle, Stone> = {
  // Meadows and forests: an overgrown hall of grey-green stone.
  forester: {
    blocks: ['#8f8f84', '#85877c', '#9a998c', '#7f8277'],
    carving: '#c9c6b4',
    cap: '#4f8a34',
  },
  ranger: {
    blocks: ['#a39e8e', '#968f80', '#ada897', '#8e8a7c'],
    carving: '#d6d0bc',
    cap: '#4f8a34',
  },
  // The jungle: a stepped temple of green stone.
  stilt: {
    blocks: ['#7d8a6e', '#71806a', '#879377', '#6b7a62'],
    carving: '#b9c4a0',
    cap: '#3f7a2a',
  },
  // The desert: sandstone.
  adobe: { blocks: ['#d4b07c', '#c9a571', '#ddb987', '#c09a66'], carving: '#efd6a8', cap: null },
  // The snow: dark stone with frost.
  log: { blocks: ['#6c6f74', '#62666b', '#777a7f', '#5c6065'], carving: '#a9adb2', cap: '#f2f6f8' },
  // The rocks: a doorway cut in the cliff.
  cave: {
    blocks: ['#7d7a74', '#6f6c66', '#88857e', '#77736c'],
    carving: '#b5b0a5',
    cap: '#5f8d38',
  },
  // The volcano: black basalt.
  fieldLab: {
    blocks: ['#3e3a38', '#36322f', '#48433f', '#403a36'],
    carving: '#7a6f66',
    cap: '#2a2624',
  },
  // Rarely, anywhere: a shrine of pale limestone.
  hangar: {
    blocks: ['#b7b2a2', '#aca797', '#c2bdad', '#a39f90'],
    carving: '#e6e1d0',
    cap: '#4f8a34',
  },
};

/** The biome's stone in this ruin's own shade. */
export function tintStone(stone: Stone, design: RuinDesign): Stone {
  const t = design.tint;
  if (!t) return stone;
  return {
    blocks: stone.blocks.map((c) => shade(c, 1, t.color, t.mix)),
    carving: shade(stone.carving, 1, t.color, t.mix * 0.6),
    cap: stone.cap,
  };
}

const pick = (list: readonly string[], k: number) =>
  list[Math.floor(k * list.length)] ?? list[0] ?? '#8f8f84';
/** Height of a row and length of a block for each way of laying the stones. */
const MASONRY: Record<Masonry, { row: number; block: number }> = {
  ashlar: { row: 0.52, block: 0.9 },
  big: { row: 0.8, block: 1.45 },
  bricks: { row: 0.36, block: 0.62 },
};

/** One wall as big uneven stone blocks in rows, each row shifted, with dark seams between. */
export function stoneWall(
  b: Building,
  w: Rect,
  index: number,
  stone: Stone,
  masonry: Masonry = 'ashlar',
): Part[] {
  const { row: ROW, block: BLOCK } = MASONRY[masonry];
  const g = b.floor;
  const along = w.maxX - w.minX >= w.maxZ - w.minZ;
  const len = along ? w.maxX - w.minX : w.maxZ - w.minZ;
  const thick = along ? w.maxZ - w.minZ : w.maxX - w.minX;
  const start = along ? w.minX : w.minZ;
  const mid = along ? (w.minZ + w.maxZ) / 2 : (w.minX + w.maxX) / 2;
  const parts: Part[] = [];
  const at = (t: number): [number, number] => (along ? [start + t, mid] : [mid, start + t]);
  const n = Math.max(1, Math.round(len / 0.45));
  const tops = Array.from({ length: n }, (_, i) => {
    const [x, z] = at((len / n) * (i + 0.5));
    return wallTop(b, x, z, index * 97 + i);
  });
  const topAt = (t: number) =>
    tops[Math.min(n - 1, Math.max(0, Math.floor((t / len) * n)))] ?? WALL_HEIGHT;
  // The mortar behind the blocks, a little thinner: it shows in the seams.
  for (let i = 0; i < n; i++) {
    const h = tops[i] ?? WALL_HEIGHT;
    const [x, z] = at((len / n) * (i + 0.5));
    const seg = len / n + 0.01;
    parts.push({
      size: along ? [seg, h - 0.04, thick - 0.1] : [thick - 0.1, h - 0.04, seg],
      position: [x, g + (h - 0.04) / 2, z],
      color: shade(stone.blocks[0] ?? '#888', 0.55),
    });
  }
  for (let row = 0; row * ROW < WALL_HEIGHT; row++) {
    const y0 = row * ROW;
    let t = row % 2 === 0 ? 0 : -BLOCK / 2;
    let k = 0;
    while (t < len) {
      const k0 = Math.max(0, t);
      const size = BLOCK * (0.75 + seed(b.id, index * 1000 + row * 50 + k) * 0.5);
      const k1 = Math.min(len, t + size);
      t += size;
      k++;
      if (k1 - k0 < 0.12) continue;
      const top = Math.min(topAt(k0 + 0.05), topAt(k1 - 0.05));
      if (top <= y0 + 0.08) continue;
      const h = Math.min(ROW, top - y0) - 0.05;
      const s = seed(b.id, index * 777 + row * 31 + k);
      // Now and then a block is missing (only from a ruin's top rows, never the bottom one).
      if (row > 0 && b.decay !== 'wild' && s > 0.93) continue;
      const [x, z] = at((k0 + k1) / 2);
      const bulge = (s - 0.5) * 0.05;
      parts.push({
        size: along ? [k1 - k0 - 0.05, h, thick + bulge] : [thick + bulge, h, k1 - k0 - 0.05],
        position: [x, g + y0 + h / 2 + 0.02, z],
        color: shade(pick(stone.blocks, s), 0.92 + s * 0.14),
        // Worn, chipped stone (a few shapes, never two the same next to each other).
        block: Math.floor(s * 997) + k,
      });
      if (
        stone.cap &&
        top - y0 <= ROW &&
        seed(b.id, 900 + index * 50 + k) < (b.decay === 'wild' ? 0.15 : 0.4)
      )
        parts.push({
          size: along ? [k1 - k0, 0.07, thick + 0.08] : [thick + 0.08, 0.07, k1 - k0],
          position: [x, g + top + 0.02, z],
          color: stone.cap,
        });
    }
  }
  return parts;
}

/** A narrow arched niche cut into a wall (where the old houses had windows). */
export function niche(x: number, y: number, z: number, alongX: boolean, stone: Stone): Part[] {
  const dark = '#1f1d1a';
  const turn = alongX ? 0 : Math.PI / 2;
  return [
    { size: alongX ? [0.5, 1.0, 0.42] : [0.42, 1.0, 0.5], position: [x, y, z], color: dark },
    {
      geometry: new CylinderGeometry(0.25, 0.25, 0.42, 10, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2)
        .rotateX(Math.PI / 2)
        .rotateY(turn),
      position: [x, y + 0.5, z],
      color: dark,
    },
    // A frame of lighter stone around it.
    {
      geometry: new TorusGeometry(0.33, 0.07, 4, 10, Math.PI).rotateY(turn),
      position: [x, y + 0.5, z],
      color: stone.carving,
    },
  ];
}

/** A dinosaur seen from the side (a long-neck), for carved slabs. */
const DINO_SHAPE = (() => {
  const s = new Shape();
  s.moveTo(-0.6, 0.12);
  s.lineTo(-0.3, 0.2);
  s.lineTo(-0.15, 0.32);
  s.lineTo(0.18, 0.32);
  s.lineTo(0.3, 0.42);
  s.lineTo(0.42, 0.62);
  s.lineTo(0.55, 0.66);
  s.lineTo(0.55, 0.58);
  s.lineTo(0.45, 0.55);
  s.lineTo(0.36, 0.3);
  s.lineTo(0.3, 0.12);
  s.lineTo(0.3, -0.05);
  s.lineTo(0.2, -0.05);
  s.lineTo(0.18, 0.08);
  s.lineTo(-0.08, 0.08);
  s.lineTo(-0.1, -0.05);
  s.lineTo(-0.2, -0.05);
  s.lineTo(-0.22, 0.1);
  s.closePath();
  return new ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false });
})();

/** A carved slab on the outside of a wall: a dinosaur, a spiral, the sun or a paw print. */
export function carving(
  x: number,
  y: number,
  z: number,
  out: number,
  alongX: boolean,
  stone: Stone,
  motif: Motif,
): Part[] {
  const turn = alongX ? (out > 0 ? 0 : Math.PI) : out > 0 ? Math.PI / 2 : -Math.PI / 2;
  const slab: Part = {
    size: alongX ? [1.3, 0.85, 0.08] : [0.08, 0.85, 1.3],
    position: [x, y, z],
    color: shade(stone.carving, 0.85),
  };
  const ox = alongX ? 0 : out * 0.05;
  const oz = alongX ? out * 0.05 : 0;
  // Offsets along the slab's face (sideways and up).
  const at = (side: number, up: number): [number, number, number] =>
    alongX ? [x + ox + side, y + up, z + oz] : [x + ox, y + up, z + oz + side];
  const bit = (side: number, up: number, w: number, h: number): Part => ({
    size: alongX ? [w, h, 0.05] : [0.05, h, w],
    position: at(side, up),
    color: stone.carving,
  });
  switch (motif) {
    case 'dino':
      return [
        slab,
        {
          geometry: DINO_SHAPE.clone().rotateY(turn),
          position: [x + ox, y - 0.3, z + oz],
          color: stone.carving,
        },
      ];
    case 'spiral':
      return [
        slab,
        {
          geometry: new TorusGeometry(0.26, 0.04, 4, 16, Math.PI * 1.6).rotateY(turn),
          position: [x + ox, y, z + oz],
          color: stone.carving,
        },
        {
          geometry: new TorusGeometry(0.12, 0.035, 4, 12, Math.PI * 1.4).rotateY(turn),
          position: [x + ox, y, z + oz],
          color: stone.carving,
        },
      ];
    case 'sun': {
      const rays: Part[] = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        rays.push({
          ...bit(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.06, 0.06),
          size: alongX ? [0.07, 0.07, 0.05] : [0.05, 0.07, 0.07],
        });
      }
      return [
        slab,
        {
          geometry: new CylinderGeometry(0.15, 0.15, 0.05, 12).rotateX(Math.PI / 2).rotateY(turn),
          position: at(0, 0),
          color: stone.carving,
        },
        ...rays,
      ];
    }
    case 'paw':
      return [
        slab,
        bit(0, -0.12, 0.26, 0.2),
        bit(-0.18, 0.12, 0.08, 0.22),
        bit(0, 0.18, 0.08, 0.24),
        bit(0.18, 0.12, 0.08, 0.22),
      ];
  }
}

/** A column: a base, the shaft (maybe broken) and a capital on a whole one. */
export function column(
  x: number,
  y: number,
  z: number,
  h: number,
  r: number,
  color: string,
  broken: boolean,
): Part[] {
  const parts: Part[] = [
    { size: [r * 2.6, 0.22, r * 2.6], position: [x, y + 0.11, z], color: shade(color, 0.9) },
    {
      geometry: new CylinderGeometry(r * 0.92, r, h - 0.4, 10),
      position: [x, y + 0.22 + (h - 0.4) / 2, z],
      color,
    },
  ];
  if (!broken)
    parts.push({
      size: [r * 2.6, 0.22, r * 2.6],
      position: [x, y + h - 0.07, z],
      color: shade(color, 0.9),
    });
  else
    parts.push({
      geometry: new ConeGeometry(r * 0.92, 0.3, 7),
      position: [x, y + h - 0.03, z],
      rotation: [0.3, 0, 0.2],
      color,
    });
  return parts;
}

/** Drums of a fallen column, lying in a row on the ground. */
export function fallenColumn(
  x: number,
  y: number,
  z: number,
  angle: number,
  r: number,
  color: string,
): Part[] {
  return [0, 1, 2].map((i) => ({
    geometry: new CylinderGeometry(r, r, 0.75, 10).rotateZ(Math.PI / 2).rotateY(angle),
    position: [x + Math.cos(angle) * i * 0.85, y + r, z - Math.sin(angle) * i * 0.85],
    rotation: [0, (i - 1) * 0.12, 0],
    color: shade(color, 0.95 - i * 0.04),
  }));
}

/** A stone dinosaur head guarding a doorway, looking out. */
function guardHead(x: number, y: number, z: number, out: number, color: string): Part[] {
  return [
    { size: [0.6, 0.9, 0.6], position: [x, y + 0.45, z], color: shade(color, 0.85) },
    {
      geometry: new SphereGeometry(0.34, 8, 6).scale(1, 0.85, 1.1),
      position: [x, y + 1.15, z],
      color,
    },
    {
      geometry: new SphereGeometry(0.2, 7, 5).scale(1, 0.7, 1.6),
      position: [x, y + 1.08, z + out * 0.38],
      color,
    },
    { size: [0.12, 0.07, 0.07], position: [x - 0.14, y + 1.25, z + out * 0.27], color: '#1f1d1a' },
    { size: [0.12, 0.07, 0.07], position: [x + 0.14, y + 1.25, z + out * 0.27], color: '#1f1d1a' },
    {
      geometry: new ConeGeometry(0.08, 0.3, 5),
      position: [x - 0.18, y + 1.45, z - out * 0.05],
      rotation: [-out * 0.4, 0, 0.3],
      color,
    },
    {
      geometry: new ConeGeometry(0.08, 0.3, 5),
      position: [x + 0.18, y + 1.45, z - out * 0.05],
      rotation: [-out * 0.4, 0, -0.3],
      color,
    },
  ];
}

/** A tall four-sided stone needle with a pointed top. */
function obelisk(x: number, y: number, z: number, h: number, color: string): Part[] {
  return [
    { size: [0.75, 0.35, 0.75], position: [x, y + 0.17, z], color: shade(color, 0.88) },
    {
      geometry: new CylinderGeometry(0.17, 0.3, h, 4).rotateY(Math.PI / 4),
      position: [x, y + 0.35 + h / 2, z],
      color,
    },
    {
      geometry: new ConeGeometry(0.24, 0.38, 4).rotateY(Math.PI / 4),
      position: [x, y + 0.35 + h + 0.19, z],
      color: shade(color, 1.1),
    },
  ];
}

/** A stone bowl for a fire long gone out, on a pedestal. */
function brazier(x: number, y: number, z: number, color: string): Part[] {
  return [
    {
      geometry: new CylinderGeometry(0.2, 0.3, 0.95, 8),
      position: [x, y + 0.47, z],
      color: shade(color, 0.92),
    },
    {
      geometry: new CylinderGeometry(0.45, 0.26, 0.32, 10),
      position: [x, y + 1.1, z],
      color: shade(color, 1.05),
    },
    {
      geometry: new CylinderGeometry(0.36, 0.36, 0.05, 10),
      position: [x, y + 1.24, z],
      color: '#3a332d',
    },
  ];
}

/** Whatever stands on both sides of the door. */
function guardPair(b: Building, kind: RuinDesign['guards'], color: string, z: number): Part[] {
  const g = b.floor;
  const out = b.doorSide;
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    const x = b.x + side * 1.9;
    if (kind === 'heads') parts.push(...guardHead(x, g - 0.1, z, out, shade(color, 1.1)));
    else if (kind === 'obelisks') parts.push(...obelisk(x, g - 0.15, z, 2.1, shade(color, 1.08)));
    else if (kind === 'braziers') parts.push(...brazier(x, g - 0.1, z, color));
  }
  return parts;
}

/**
 * The entrance: two jambs with a heavy lintel, a round arch, or stones stepping in towards
 * the top; steps up to it, and its guards on both sides.
 */
export function doorway(b: Building, stone: Stone, design?: RuinDesign): Part[] {
  const g = b.floor;
  const out = b.doorSide;
  const z = b.z + (out * b.d) / 2;
  const color = pick(stone.blocks, seed(b.id, 3));
  const entrance = design?.entrance ?? 'lintel';
  const jamb = entrance === 'arch' ? WALL_HEIGHT - 0.9 : WALL_HEIGHT + 0.2;
  const parts: Part[] = [
    {
      size: [0.5, jamb, 0.75],
      position: [b.x - 1.15, g + jamb / 2, z],
      color: shade(color, 1.05),
    },
    {
      size: [0.5, jamb, 0.75],
      position: [b.x + 1.15, g + jamb / 2, z],
      color: shade(color, 1.05),
    },
    // Steps up to the door.
    {
      size: [2.8, 0.14, 0.6],
      position: [b.x, g + 0.03, z + out * 0.55],
      color: shade(color, 0.92),
    },
    {
      size: [3.4, 0.14, 0.6],
      position: [b.x, g - 0.08, z + out * 1.05],
      color: shade(color, 0.86),
    },
  ];
  if (b.decay !== 'ruin') {
    const tilt = b.decay === 'half' ? fallenSide(b.id) * 0.06 : 0;
    if (entrance === 'lintel')
      parts.push(
        {
          size: [3.0, 0.45, 0.85],
          position: [b.x, g + WALL_HEIGHT - 0.05, z],
          rotation: [0, 0, tilt],
          color: shade(color, 1.08),
        },
        // A carved band on the lintel.
        {
          size: [2.2, 0.12, 0.05],
          position: [b.x, g + WALL_HEIGHT - 0.05, z + out * 0.44],
          color: stone.carving,
        },
      );
    else if (entrance === 'arch')
      parts.push(
        {
          geometry: new TorusGeometry(1.15, 0.3, 5, 12, Math.PI).scale(1, 1, 2.4),
          position: [b.x, g + jamb, z],
          rotation: [0, 0, tilt],
          color: shade(color, 1.08),
        },
        // The keystone, lighter and carved.
        {
          size: [0.42, 0.5, 0.8],
          position: [b.x, g + jamb + 1.2, z],
          color: stone.carving,
        },
      );
    else
      parts.push(
        {
          size: [3.0, 0.38, 0.85],
          position: [b.x, g + WALL_HEIGHT - 0.1, z],
          rotation: [0, 0, tilt],
          color: shade(color, 1.06),
        },
        {
          size: [2.0, 0.36, 0.8],
          position: [b.x, g + WALL_HEIGHT + 0.26, z],
          color: shade(color, 1.0),
        },
        {
          size: [1.0, 0.34, 0.75],
          position: [b.x, g + WALL_HEIGHT + 0.6, z],
          color: shade(color, 1.1),
        },
        {
          size: [0.36, 0.2, 0.06],
          position: [b.x, g + WALL_HEIGHT + 0.6, z + out * 0.39],
          color: stone.carving,
        },
      );
  } else {
    // What held the top fell and lies broken by the steps.
    parts.push(
      {
        size: [1.5, 0.42, 0.8],
        position: [b.x - 0.8, g + 0.2, z + out * 1.9],
        rotation: [0, 0.4, 0.1],
        color,
      },
      {
        size: [1.3, 0.42, 0.8],
        position: [b.x + 1.0, g + 0.2, z + out * 2.1],
        rotation: [0, -0.3, -0.12],
        color,
      },
    );
  }
  // With a portico the guards stand in front of its columns.
  const guardZ = z + out * (design?.portico === 4 ? 2.6 : 0.9);
  parts.push(...guardPair(b, design?.guards ?? 'heads', color, guardZ));
  return parts;
}

/** Stone beams laid across the top instead of a roof, some of them fallen in. */
export function stoneBeams(b: Building, stone: Stone): Part[] {
  const top = b.floor + WALL_HEIGHT;
  const parts: Part[] = [];
  const n = Math.max(3, Math.round(b.w / 1.1));
  const lean = fallenSide(b.id);
  for (let i = 0; i < n; i++) {
    const x = b.x - b.w / 2 + 0.4 + ((b.w - 0.8) / (n - 1)) * i;
    const s = seed(b.id, 40 + i);
    // Over the fallen corner of a half-ruin the beams are gone.
    if (b.decay === 'half' && lean * (x - b.x) > b.w * 0.2) continue;
    if (s < (b.decay === 'wild' ? 0.15 : 0.35)) continue;
    parts.push({
      size: [0.55, 0.35, b.d + 0.3],
      position: [x, top + 0.17, b.z],
      color: shade(pick(stone.blocks, s), 0.95 + s * 0.1),
    });
  }
  if (b.decay === 'wild') {
    // A whole house has slabs on the beams, and a low stepped top.
    const slabs = Math.max(2, Math.round(b.w / 2));
    for (let i = 0; i < slabs; i++) {
      if (seed(b.id, 70 + i) < 0.3) continue;
      parts.push({
        size: [b.w / slabs - 0.06, 0.16, b.d * 0.8],
        position: [b.x - b.w / 2 + (b.w / slabs) * (i + 0.5), top + 0.42, b.z],
        color: shade(pick(stone.blocks, seed(b.id, 80 + i)), 0.9),
      });
    }
  }
  return parts;
}

/** The jungle temple's roof: two steps of stone and a little shrine on top. */
export function templeTop(b: Building, stone: Stone): Part[] {
  const top = b.floor + WALL_HEIGHT;
  const c = pick(stone.blocks, seed(b.id, 5));
  return [
    { size: [b.w + 0.3, 0.45, b.d + 0.3], position: [b.x, top + 0.22, b.z], color: shade(c, 0.95) },
    { size: [b.w * 0.72, 0.5, b.d * 0.72], position: [b.x, top + 0.7, b.z], color: c },
    { size: [b.w * 0.42, 0.9, b.d * 0.42], position: [b.x, top + 1.4, b.z], color: shade(c, 1.05) },
    { size: [b.w * 0.5, 0.18, b.d * 0.5], position: [b.x, top + 1.94, b.z], color: shade(c, 0.9) },
    {
      size: [0.5, 0.6, 0.06],
      position: [b.x, top + 1.35, b.z + b.doorSide * (b.d * 0.21 + 0.02)],
      color: '#1f1d1a',
    },
  ];
}

/** A dome on a low drum; a half-fallen ruin keeps only part of it. */
export function domeTop(b: Building, stone: Stone): Part[] {
  const top = b.floor + WALL_HEIGHT;
  const c = pick(stone.blocks, seed(b.id, 7));
  const r = Math.min(b.w, b.d) * 0.42;
  const half = b.decay === 'half';
  const parts: Part[] = [
    { size: [b.w + 0.2, 0.35, b.d + 0.2], position: [b.x, top + 0.17, b.z], color: shade(c, 0.92) },
    {
      geometry: new CylinderGeometry(r * 1.02, r * 1.05, 0.6, 16),
      position: [b.x, top + 0.65, b.z],
      color: shade(c, 0.98),
    },
    {
      // A broken dome: a gap on its fallen side.
      geometry: new SphereGeometry(
        r,
        16,
        8,
        half ? Math.PI * 0.35 : 0,
        half ? Math.PI * 1.3 : Math.PI * 2,
        0,
        Math.PI / 2,
      ).rotateY(fallenSide(b.id) > 0 ? 0 : Math.PI),
      position: [b.x, top + 0.95, b.z],
      color: c,
    },
  ];
  if (!half)
    parts.push({
      geometry: new ConeGeometry(0.22, 0.6, 6),
      position: [b.x, top + 0.95 + r + 0.25, b.z],
      color: stone.carving,
    });
  if (stone.cap)
    parts.push({
      geometry: new SphereGeometry(r * 1.01, 16, 4, 0, Math.PI * 2, 0, Math.PI / 7),
      position: [b.x, top + 0.95, b.z],
      color: stone.cap,
    });
  return parts;
}

/** An open top: only a stone cornice runs round what is left of the walls. */
export function openTop(b: Building, stone: Stone): Part[] {
  if (b.decay !== 'wild') return [];
  const top = b.floor + WALL_HEIGHT;
  const c = shade(pick(stone.blocks, seed(b.id, 8)), 1.06);
  return [
    { size: [b.w + 0.3, 0.22, 0.75], position: [b.x, top + 0.11, b.z - b.d / 2], color: c },
    { size: [b.w + 0.3, 0.22, 0.75], position: [b.x, top + 0.11, b.z + b.d / 2], color: c },
    { size: [0.75, 0.22, b.d], position: [b.x - b.w / 2, top + 0.11, b.z], color: c },
    { size: [0.75, 0.22, b.d], position: [b.x + b.w / 2, top + 0.11, b.z], color: c },
  ];
}

/** Where a thing around the ruin stands, and which way is "out" from the ruin there. */
export function slotAt(
  b: Building,
  slot: Slot,
): { x: number; z: number; outX: number; outZ: number } {
  const out = b.doorSide;
  const front = b.z + (out * b.d) / 2;
  const back = b.z - (out * b.d) / 2;
  const lean = fallenSide(b.id);
  switch (slot) {
    case 'left':
      return { x: b.x - b.w / 2 - 2.6, z: b.z, outX: -1, outZ: 0 };
    case 'right':
      return { x: b.x + b.w / 2 + 2.6, z: b.z, outX: 1, outZ: 0 };
    case 'back':
      return { x: b.x + lean * 0.8, z: back - out * 2.6, outX: 0, outZ: -out };
    case 'frontLeft':
      return { x: b.x - b.w / 2 - 1.6, z: front + out * 2.8, outX: 0, outZ: out };
    case 'frontRight':
      return { x: b.x + b.w / 2 + 1.6, z: front + out * 2.8, outX: 0, outZ: out };
    case 'around':
      return { x: b.x, z: b.z, outX: 0, outZ: out };
  }
}

/** A carved slab standing upright on its own. */
function stele(
  x: number,
  g: number,
  z: number,
  outX: number,
  outZ: number,
  stone: Stone,
  motif: Motif,
  color: string,
): Part[] {
  const alongX = outX === 0;
  const out = alongX ? outZ : outX;
  return [
    {
      size: alongX ? [1.1, 2.1, 0.3] : [0.3, 2.1, 1.1],
      position: [x, g + 1.05, z],
      color: shade(color, 1.02),
    },
    {
      size: alongX ? [1.3, 0.3, 0.5] : [0.5, 0.3, 1.3],
      position: [x, g + 0.15, z],
      color: shade(color, 0.85),
    },
    ...carving(
      alongX ? x : x + out * 0.13,
      g + 1.3,
      alongX ? z + out * 0.13 : z,
      out,
      alongX,
      stone,
      motif,
    ).slice(1),
  ];
}

/** One thing around the ruin, in its place. */
function extraParts(
  b: Building,
  stone: Stone,
  design: RuinDesign,
  kind: Extra,
  slot: Slot,
): Part[] {
  const g = b.floor;
  const out = b.doorSide;
  const color = pick(stone.blocks, seed(b.id, 6));
  const { x, z, outX, outZ } = slotAt(b, slot);
  const angle = Math.atan2(outX, outZ);
  const k = seed(b.id, 1000 + kind.length * 7 + slot.length);
  switch (kind) {
    case 'colonnade': {
      // A row of columns along that side, some broken, maybe with a beam left on top.
      const alongZ = outX !== 0;
      const n = alongZ ? 4 : 3;
      const span = alongZ ? b.d : b.w * 0.8;
      const parts: Part[] = [];
      for (let i = 0; i < n; i++) {
        const t = -span / 2 + (span / (n - 1)) * i;
        const broken = seed(b.id, 20 + i) < 0.45;
        parts.push(
          ...column(
            alongZ ? x : x + t,
            g,
            alongZ ? z + t : z,
            broken ? 1 + seed(b.id, 25 + i) * 1.5 : 3.4,
            0.3,
            shade(color, 1.04),
            broken,
          ),
        );
      }
      if (seed(b.id, 30) < 0.6)
        parts.push({
          size: alongZ ? [0.6, 0.4, span * 0.6] : [span * 0.6, 0.4, 0.6],
          position: [alongZ ? x : x - span / 5, g + 3.55, alongZ ? z - span / 5 : z],
          color,
        });
      return parts;
    }
    case 'fallenColumn':
      return fallenColumn(x, g, z, 0.4 + k * 2, 0.3, color);
    case 'buriedHead':
      return [
        {
          geometry: new SphereGeometry(1.1, 10, 7).scale(1, 1.15, 1),
          position: [x, g + 0.5, z],
          color: shade(color, 1.05),
        },
        {
          size: [0.36, 0.14, 0.1],
          position: [x - 0.38, g + 0.85, z + out * 1.0],
          color: '#3b2f22',
        },
        {
          size: [0.36, 0.14, 0.1],
          position: [x + 0.38, g + 0.85, z + out * 1.0],
          color: '#3b2f22',
        },
        {
          size: [0.25, 0.4, 0.3],
          position: [x, g + 0.55, z + out * 1.08],
          color: shade(color, 0.9),
        },
        {
          geometry: new DodecahedronGeometry(1.4, 0).scale(1.6, 0.35, 1.2),
          position: [x, g + 0.05, z],
          color: b.style === 'adobe' ? '#e0c89a' : shade(color, 0.8),
        },
      ];
    case 'giantHead':
      return guardHead(x, g - 0.2, z, out, shade(color, 1.1)).map(scaleUp(x, g - 0.2, z, 1.6));
    case 'arch':
      // A free-standing arch: all that is left of a gate.
      return [
        {
          size: [0.55, 2.6, 0.55],
          position: [x - Math.cos(angle), g + 1.3, z + Math.sin(angle)],
          color,
        },
        {
          size: [0.55, 2.6, 0.55],
          position: [x + Math.cos(angle), g + 1.3, z - Math.sin(angle)],
          color,
        },
        {
          geometry: new TorusGeometry(1, 0.27, 4, 10, Math.PI).rotateY(angle),
          position: [x, g + 2.6, z],
          color: shade(color, 1.05),
        },
      ];
    case 'standingStone':
      return [
        {
          size: outX === 0 ? [0.8, 2.4, 0.4] : [0.4, 2.4, 0.8],
          position: [x, g + 1.2, z],
          rotation: [0, 0.2 * (k - 0.5), 0.04],
          color: shade(color, 1.02),
        },
        ...carving(
          outX === 0 ? x : x + outX * 0.22,
          g + 1.4,
          outX === 0 ? z + outZ * 0.22 : z,
          outX === 0 ? outZ : outX,
          outX === 0,
          stone,
          design.motif,
        ).slice(1),
      ];
    case 'obelisk':
      return obelisk(x, g - 0.1, z, 2.8 + k * 1.2, shade(color, 1.06));
    case 'altar':
      // A stone table for offerings, with a bowl and a carved band.
      return [
        { size: [1.6, 0.25, 1.1], position: [x, g + 0.12, z], color: shade(color, 0.85) },
        { size: [1.2, 0.7, 0.8], position: [x, g + 0.6, z], color },
        { size: [1.5, 0.16, 1.0], position: [x, g + 1.02, z], color: shade(color, 1.08) },
        {
          geometry: new CylinderGeometry(0.28, 0.18, 0.2, 10),
          position: [x, g + 1.2, z],
          color: shade(color, 0.95),
        },
        {
          size: outX === 0 ? [0.9, 0.1, 0.05] : [0.05, 0.1, 0.9],
          position: [x + outX * 0.41, g + 0.62, z + outZ * 0.41],
          color: stone.carving,
        },
      ];
    case 'wallStub': {
      // A piece of an old wall, its top broken off step by step.
      const parts: Part[] = [];
      const alongX = outX === 0;
      for (let row = 0; row < 4; row++)
        for (let i = 0; i < 4 - row; i++) {
          const s = seed(b.id, 1200 + row * 10 + i);
          if (row > 0 && s < 0.2) continue;
          const t = -1.4 + i * 0.95 + (row % 2) * 0.45 + (k > 0.5 ? 0 : row * 0.1);
          parts.push({
            size: alongX ? [0.88, 0.5, 0.6] : [0.6, 0.5, 0.88],
            position: [alongX ? x + t : x, g + 0.27 + row * 0.52, alongX ? z : z + t],
            color: shade(pick(stone.blocks, s), 0.92 + s * 0.14),
          });
        }
      return parts;
    }
    case 'stele':
      return stele(x, g, z, outX, outZ, stone, design.motif, color);
    case 'stoneRing': {
      // Standing stones in a ring round the whole ruin.
      const parts: Part[] = [];
      const n = 9;
      const r = Math.max(b.w, b.d) / 2 + 3;
      for (let i = 0; i < n; i++) {
        if (seed(b.id, 80 + i) < 0.2) continue;
        const a = (i / n) * Math.PI * 2 + 0.3;
        const px = b.x + Math.cos(a) * r;
        const pz = b.z + Math.sin(a) * r;
        // Not in front of the door.
        if ((pz - b.z) * out > b.d / 2 && Math.abs(px - b.x) < 2.2) continue;
        const h = 1.8 + seed(b.id, 90 + i) * 1.2;
        const fallen = seed(b.id, 100 + i) < 0.2;
        parts.push({
          size: [0.7, h, 0.45],
          position: [px, g + (fallen ? 0.25 : h / 2), pz],
          rotation: fallen ? [Math.PI / 2, -a, 0] : [0, -a, 0],
          color: shade(color, 0.9 + seed(b.id, 110 + i) * 0.2),
        });
      }
      return parts;
    }
    case 'basalt': {
      // Black six-sided pillars standing in groups.
      const parts: Part[] = [];
      for (let i = 0; i < 6; i++) {
        const a = seed(b.id, 60 + i) * Math.PI * 2;
        const px = b.x + Math.cos(a) * (b.w / 2 + 1.6 + seed(b.id, 66 + i) * 1.4);
        const pz = b.z + Math.sin(a) * (b.d / 2 + 1.6 + seed(b.id, 66 + i) * 1.4);
        if ((pz - b.z) * out > b.d / 2 && Math.abs(px - b.x) < 2.2) continue;
        const h = 0.8 + seed(b.id, 72 + i) * 2.4;
        parts.push({
          geometry: new CylinderGeometry(0.35, 0.38, h, 6),
          position: [px, g + h / 2, pz],
          color: shade(color, 0.9 + seed(b.id, 78 + i) * 0.2),
        });
      }
      return parts;
    }
    case 'boulders':
      // Big rocks at the corners, as if the ruin was cut into the cliff.
      return (
        [
          [-1, -1, 1.2],
          [1, -1, 1.0],
          [-1, 1, 0.9],
          [1, 1, 1.1],
        ] as const
      ).map(([sx, sz, r]) => ({
        geometry: new DodecahedronGeometry(r, 0),
        position: [b.x + (sx * b.w) / 2, g + r * 0.5, b.z + (sz * b.d) / 2] as [
          number,
          number,
          number,
        ],
        color: pick(stone.blocks, seed(b.id, 50 + r)),
      }));
  }
}

/** A tower at a back corner: round or square, its top broken, maybe frosty or mossy. */
function tower(b: Building, stone: Stone, side: number, shape: RuinDesign['towerShape']): Part[] {
  const g = b.floor;
  const tx = b.x + side * (b.w / 2);
  const tz = b.z - (b.doorSide * b.d) / 2;
  const color = pick(stone.blocks, seed(b.id, 40 + side));
  const h = (b.decay === 'ruin' ? 3 : 4) + seed(b.id, 41 + side) * 1.5;
  const round = shape === 'round';
  const parts: Part[] = [
    round
      ? {
          geometry: new CylinderGeometry(1.25, 1.4, h, 12),
          position: [tx, g + h / 2, tz],
          color: shade(color, 0.95),
        }
      : { size: [2.4, h, 2.4], position: [tx, g + h / 2, tz], color: shade(color, 0.95) },
    // A band of carved stone half way up, and the broken top.
    round
      ? {
          geometry: new CylinderGeometry(1.32, 1.32, 0.12, 12),
          position: [tx, g + h * 0.55, tz],
          color: shade(color, 0.8),
        }
      : { size: [2.55, 0.12, 2.55], position: [tx, g + h * 0.55, tz], color: shade(color, 0.8) },
  ];
  if (b.decay === 'wild')
    parts.push(
      round
        ? {
            geometry: new ConeGeometry(1.5, 1.4, 12),
            position: [tx, g + h + 0.7, tz],
            color: shade(color, 1.05),
          }
        : {
            geometry: new ConeGeometry(1.8, 1.4, 4).rotateY(Math.PI / 4),
            position: [tx, g + h + 0.7, tz],
            color: shade(color, 1.05),
          },
    );
  else if (stone.cap)
    parts.push(
      round
        ? {
            geometry: new CylinderGeometry(1.15, 1.25, 0.25, 12),
            position: [tx, g + h + 0.05, tz],
            color: stone.cap,
          }
        : { size: [2.3, 0.25, 2.3], position: [tx, g + h + 0.05, tz], color: stone.cap },
    );
  parts.push(...niche(tx + side * (round ? 1.1 : 1.21), g + 2.2, tz, false, stone));
  return parts;
}

/**
 * Everything around the walls, as this ruin's design says: columns or a portico in front,
 * carved slabs, towers, a stone plinth, and its things around it.
 */
export function ancientExtras(b: Building, stone: Stone, design: RuinDesign): Part[] {
  const g = b.floor;
  const out = b.doorSide;
  const front = b.z + (out * b.d) / 2;
  const color = pick(stone.blocks, seed(b.id, 6));
  const parts: Part[] = [];
  const lean = fallenSide(b.id);
  // Columns: at the front corners, or a portico of four with a beam over them.
  if (design.portico === 2)
    for (const side of [-1, 1]) {
      const x = b.x + side * (b.w / 2 + 0.05);
      const broken = b.decay === 'ruin' || (b.decay === 'half' && side === lean);
      parts.push(
        ...column(
          x,
          g,
          front + out * 0.25,
          broken ? 1.2 + seed(b.id, 10 + side) : WALL_HEIGHT + 0.35,
          0.32,
          shade(color, 1.05),
          broken,
        ),
      );
    }
  if (design.portico === 4) {
    const pz = front + out * 1.6;
    const inner = Math.max(1.55, b.w / 6 + 0.4);
    const xs = [-b.w / 2, -inner, inner, b.w / 2];
    xs.forEach((dx, i) => {
      const broken =
        b.decay === 'ruin' ? i !== 1 : b.decay === 'half' && Math.sign(dx) === lean && i % 3 === 0;
      parts.push(
        ...column(
          b.x + dx,
          g - 0.05,
          pz,
          broken ? 1 + seed(b.id, 14 + i) * 1.4 : WALL_HEIGHT + 0.35,
          0.3,
          shade(color, 1.05),
          broken,
        ),
      );
    });
    // The floor of the portico, and its beam if it still stands.
    parts.push({
      size: [b.w + 0.8, 0.14, 2.2],
      position: [b.x, g - 0.04, front + out * 1.25],
      color: shade(color, 0.88),
    });
    if (b.decay === 'wild')
      parts.push({
        size: [b.w + 0.9, 0.42, 0.75],
        position: [b.x, g + WALL_HEIGHT + 0.5, pz],
        color: shade(color, 1.08),
      });
  }
  // A stone plinth: one or two wide steps under the whole ruin.
  for (let i = 0; i < design.plinth; i++) {
    const grow = 1.0 + i * 1.2;
    parts.push({
      size: [b.w + grow, 0.3, b.d + grow + (design.portico === 4 ? 2.4 : 0)],
      position: [b.x, g - 0.15 - i * 0.28, b.z + (design.portico === 4 ? out * 1.2 : 0)],
      color: shade(color, 0.86 - i * 0.05),
    });
  }
  // Carved slabs: the side walls first, then the back.
  const other: Motif = design.motif === 'dino' ? 'spiral' : 'dino';
  const spots: { x: number; z: number; out: number; alongX: boolean }[] = [
    { x: b.x - (b.w / 2 + 0.06), z: b.z - out * b.d * 0.15, out: -1, alongX: false },
    { x: b.x + (b.w / 2 + 0.06), z: b.z - out * b.d * 0.15, out: 1, alongX: false },
    { x: b.x + lean * b.w * 0.2, z: b.z - out * (b.d / 2 + 0.06), out: -out, alongX: true },
  ];
  spots.slice(0, design.carvings).forEach((c, i) => {
    if (wallTop(b, c.x, c.z, 7100 + i) < 1.9) return;
    parts.push(
      ...carving(c.x, g + 1.35, c.z, c.out, c.alongX, stone, i === 1 ? other : design.motif),
    );
  });
  if (design.towers === 'one') parts.push(...tower(b, stone, -lean, design.towerShape));
  if (design.towers === 'two')
    for (const side of [-1, 1]) parts.push(...tower(b, stone, side, design.towerShape));
  for (const e of design.extras) parts.push(...extraParts(b, stone, design, e.kind, e.slot));
  return parts;
}

/** Makes a group of parts bigger around a point (for a giant head). */
const scaleUp =
  (cx: number, cy: number, cz: number, k: number) =>
  (p: Part): Part => ({
    ...p,
    ...(p.size
      ? { size: [p.size[0] * k, p.size[1] * k, p.size[2] * k] as [number, number, number] }
      : {}),
    ...(p.geometry ? { geometry: p.geometry.clone().scale(k, k, k) } : {}),
    position: [
      cx + (p.position[0] - cx) * k,
      cy + (p.position[1] - cy) * k,
      cz + (p.position[2] - cz) * k,
    ],
  });

/** A ruin's floor: big flagstones. */
export function flagstones(b: Building, stone: Stone): Part[] {
  const parts: Part[] = [];
  const nx = Math.max(2, Math.round(b.w / 1.6));
  const nz = Math.max(2, Math.round(b.d / 1.6));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const s = seed(b.id, 200 + i * 17 + j);
      if (s < 0.12) continue;
      parts.push({
        size: [b.w / nx - 0.08, 0.08, b.d / nz - 0.08],
        position: [
          b.x - b.w / 2 + (b.w / nx) * (i + 0.5),
          b.floor + 0.04,
          b.z - b.d / 2 + (b.d / nz) * (j + 0.5),
        ],
        color: shade(pick(stone.blocks, s), 0.75 + s * 0.15),
        block: Math.floor(s * 991) + i + j,
      });
    }
  return parts;
}

/** Where the bowls of a ruin's braziers are (their fire burns there at night). */
export function brazierSpots(b: Building, design: RuinDesign): [number, number, number][] {
  if (design.guards !== 'braziers') return [];
  const out = b.doorSide;
  const z = b.z + (out * b.d) / 2 + out * (design.portico === 4 ? 2.6 : 0.9);
  return [-1, 1].map((side) => [b.x + side * 1.9, b.floor - 0.1 + 1.27, z]);
}

/**
 * Stones fallen from a ruin: worn blocks lying around the outside of the walls (never in front
 * of the door), more of them the more it has fallen apart. They are low: one walks over them.
 */
export function rubble(b: Building, stone: Stone): Part[] {
  const parts: Part[] = [];
  const n =
    (b.decay === 'ruin' ? 8 : b.decay === 'half' ? 6 : 4) + Math.floor(seed(b.id, 1500) * 4);
  for (let i = 0; i < n; i++) {
    const s = seed(b.id, 1510 + i);
    // A side of the building other than the door's, and a place along it.
    const side = Math.floor(seed(b.id, 1530 + i) * 3);
    const along = (seed(b.id, 1550 + i) - 0.5) * 0.9;
    const off = 0.5 + seed(b.id, 1570 + i) * 1.3;
    const back = -b.doorSide;
    const [x, z] =
      side === 0
        ? [b.x + along * b.w, b.z + back * (b.d / 2 + off)]
        : [b.x + (side === 1 ? -1 : 1) * (b.w / 2 + off), b.z + along * b.d];
    const size = 0.22 + s * 0.35;
    parts.push({
      size: [size * (1.1 + s * 0.6), size * 0.7, size],
      position: [x, b.floor + size * 0.25, z],
      rotation: [s * 0.6 - 0.3, seed(b.id, 1590 + i) * 6, s * 0.5 - 0.25],
      color: shade(pick(stone.blocks, s), 0.85 + s * 0.15),
      block: i * 3 + 1,
    });
  }
  return parts;
}
