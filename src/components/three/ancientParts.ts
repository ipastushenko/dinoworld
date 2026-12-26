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

const pick = (list: readonly string[], k: number) =>
  list[Math.floor(k * list.length)] ?? list[0] ?? '#8f8f84';
const ROW = 0.52;
const BLOCK = 0.9;

/** One wall as big uneven stone blocks in rows, each row shifted, with dark seams between. */
export function stoneWall(b: Building, w: Rect, index: number, stone: Stone): Part[] {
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

/** A carved slab on the outside of a wall: a dinosaur, or a spiral. */
export function carving(
  x: number,
  y: number,
  z: number,
  out: number,
  alongX: boolean,
  stone: Stone,
  dino: boolean,
): Part[] {
  const turn = alongX ? (out > 0 ? 0 : Math.PI) : out > 0 ? Math.PI / 2 : -Math.PI / 2;
  const slab: Part = {
    size: alongX ? [1.3, 0.85, 0.08] : [0.08, 0.85, 1.3],
    position: [x, y, z],
    color: shade(stone.carving, 0.85),
  };
  const ox = alongX ? 0 : out * 0.05;
  const oz = alongX ? out * 0.05 : 0;
  return [
    slab,
    dino
      ? {
          geometry: DINO_SHAPE.clone().rotateY(turn),
          position: [x + ox, y - 0.3, z + oz],
          color: stone.carving,
        }
      : {
          geometry: new TorusGeometry(0.26, 0.04, 4, 16, Math.PI * 1.6).rotateY(turn),
          position: [x + ox, y, z + oz],
          color: stone.carving,
        },
  ];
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

/** The doorway: two jambs, a heavy lintel, steps and a stone head on each side. */
export function doorway(b: Building, stone: Stone): Part[] {
  const g = b.floor;
  const out = b.doorSide;
  const z = b.z + (out * b.d) / 2;
  const color = pick(stone.blocks, seed(b.id, 3));
  const parts: Part[] = [
    {
      size: [0.5, WALL_HEIGHT + 0.2, 0.75],
      position: [b.x - 1.15, g + (WALL_HEIGHT + 0.2) / 2, z],
      color: shade(color, 1.05),
    },
    {
      size: [0.5, WALL_HEIGHT + 0.2, 0.75],
      position: [b.x + 1.15, g + (WALL_HEIGHT + 0.2) / 2, z],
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
    parts.push(
      {
        size: [3.0, 0.45, 0.85],
        position: [b.x, g + WALL_HEIGHT - 0.05, z],
        rotation: [0, 0, b.decay === 'half' ? fallenSide(b.id) * 0.06 : 0],
        color: shade(color, 1.08),
      },
      // A carved band on the lintel.
      {
        size: [2.2, 0.12, 0.05],
        position: [b.x, g + WALL_HEIGHT - 0.05, z + out * 0.44],
        color: stone.carving,
      },
    );
  } else {
    // The lintel fell and lies broken by the steps.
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
  for (const side of [-1, 1])
    parts.push(...guardHead(b.x + side * 1.9, g - 0.1, z + out * 0.9, out, shade(color, 1.1)));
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

/** What each biome adds around its ruin. */
export function ancientExtras(b: Building, stone: Stone): Part[] {
  const g = b.floor;
  const out = b.doorSide;
  const front = b.z + (out * b.d) / 2;
  const back = b.z - (out * b.d) / 2;
  const color = pick(stone.blocks, seed(b.id, 6));
  const parts: Part[] = [];
  const lean = fallenSide(b.id);
  // Columns along the front: whole ones at the corners, broken ones as it falls apart,
  // and drums of a fallen one on the ground.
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
  parts.push(
    ...fallenColumn(
      b.x + lean * (b.w / 2 + 1.6),
      g,
      front + out * 2.6,
      0.4 + seed(b.id, 12),
      0.3,
      color,
    ),
  );
  // Carved slabs: a dinosaur on one side wall, a spiral on the other.
  for (const side of [-1, 1]) {
    const x = b.x + side * (b.w / 2 + 0.06);
    const zc = b.z - out * b.d * 0.15;
    if (wallTop(b, x, zc, 7100 + side) < 1.9) continue;
    parts.push(...carving(x, g + 1.35, zc, side, false, stone, side === 1));
  }
  switch (b.style) {
    case 'stilt': {
      // The jungle temple stands on a platform, with a big stone head half in the leaves.
      parts.push({
        size: [b.w + 1.4, 0.3, b.d + 1.4],
        position: [b.x, g - 0.12, b.z],
        color: shade(color, 0.85),
      });
      parts.push(
        ...guardHead(
          b.x - lean * (b.w / 2 + 2.4),
          g - 0.2,
          back - out * 0.5,
          out,
          shade(color, 1.1),
        ).map(scaleUp(b.x - lean * (b.w / 2 + 2.4), g - 0.2, back - out * 0.5, 1.6)),
      );
      break;
    }
    case 'adobe': {
      // A colonnade beside it, and a great statue's head half buried in the sand.
      const cx = b.x - b.w / 2 - 2.2;
      for (let i = 0; i < 4; i++) {
        const z = b.z - b.d / 2 + (b.d / 3) * i;
        const broken = seed(b.id, 20 + i) < 0.45;
        parts.push(
          ...column(
            cx,
            g,
            z,
            broken ? 1 + seed(b.id, 25 + i) * 1.5 : 3.4,
            0.3,
            shade(color, 1.04),
            broken,
          ),
        );
      }
      if (seed(b.id, 30) < 0.6)
        parts.push({ size: [0.6, 0.4, b.d + 0.4], position: [cx, g + 3.55, b.z - b.d / 6], color });
      const hx = b.x + b.w / 2 + 3;
      const hz = b.z + out * 1.5;
      parts.push(
        {
          geometry: new SphereGeometry(1.1, 10, 7).scale(1, 1.15, 1),
          position: [hx, g + 0.5, hz],
          color: shade(color, 1.05),
        },
        {
          size: [0.36, 0.14, 0.1],
          position: [hx - 0.38, g + 0.85, hz + out * 1.0],
          color: '#3b2f22',
        },
        {
          size: [0.36, 0.14, 0.1],
          position: [hx + 0.38, g + 0.85, hz + out * 1.0],
          color: '#3b2f22',
        },
        {
          size: [0.25, 0.4, 0.3],
          position: [hx, g + 0.55, hz + out * 1.08],
          color: shade(color, 0.9),
        },
        {
          geometry: new DodecahedronGeometry(1.4, 0).scale(1.6, 0.35, 1.2),
          position: [hx, g + 0.05, hz],
          color: '#e0c89a',
        },
      );
      break;
    }
    case 'log': {
      // A round tower at a back corner, its top broken, with frost on it.
      const tx = b.x - lean * (b.w / 2);
      const tz = back;
      const h = 4 + seed(b.id, 40) * 1.5;
      parts.push(
        {
          geometry: new CylinderGeometry(1.25, 1.4, h, 12),
          position: [tx, g + h / 2, tz],
          color: shade(color, 0.95),
        },
        {
          geometry: new CylinderGeometry(1.32, 1.32, 0.12, 12),
          position: [tx, g + h * 0.55, tz],
          color: shade(color, 0.8),
        },
        {
          geometry: new CylinderGeometry(1.15, 1.25, 0.25, 12),
          position: [tx, g + h + 0.05, tz],
          color: '#f2f6f8',
        },
        ...niche(tx + lean * -1.1, g + 2.2, tz, false, stone),
      );
      break;
    }
    case 'cave': {
      // The doorway is cut into the rock: boulders all around it.
      for (const [sx, sz, r] of [
        [-1, -1, 1.2],
        [1, -1, 1.0],
        [-1, 1, 0.9],
        [1, 1, 1.1],
      ] as const)
        parts.push({
          geometry: new DodecahedronGeometry(r, 0),
          position: [b.x + (sx * b.w) / 2, g + r * 0.5, b.z + (sz * b.d) / 2],
          color: pick(stone.blocks, seed(b.id, 50 + r)),
        });
      break;
    }
    case 'fieldLab': {
      // Black basalt pillars, six-sided, standing in a group.
      for (let i = 0; i < 6; i++) {
        const a = seed(b.id, 60 + i) * Math.PI * 2;
        const r = b.w / 2 + 1.6 + seed(b.id, 66 + i) * 1.4;
        const h = 0.8 + seed(b.id, 72 + i) * 2.4;
        parts.push({
          geometry: new CylinderGeometry(0.35, 0.38, h, 6),
          position: [b.x + Math.cos(a) * r, g + h / 2, b.z + Math.sin(a) * r * 0.8],
          color: shade(color, 0.9 + seed(b.id, 78 + i) * 0.2),
        });
      }
      break;
    }
    case 'hangar': {
      // A shrine in a ring of standing stones.
      const n = 9;
      const r = Math.max(b.w, b.d) / 2 + 3;
      for (let i = 0; i < n; i++) {
        if (seed(b.id, 80 + i) < 0.2) continue;
        const a = (i / n) * Math.PI * 2 + 0.3;
        const h = 1.8 + seed(b.id, 90 + i) * 1.2;
        const fallen = seed(b.id, 100 + i) < 0.2;
        parts.push({
          size: [0.7, h, 0.45],
          position: [b.x + Math.cos(a) * r, g + (fallen ? 0.25 : h / 2), b.z + Math.sin(a) * r],
          rotation: fallen ? [Math.PI / 2, -a, 0] : [0, -a, 0],
          color: shade(color, 0.9 + seed(b.id, 110 + i) * 0.2),
        });
      }
      break;
    }
    case 'ranger': {
      // A standing stone with a carving in front of the hall.
      const sx = b.x + b.w / 2 + 1.4;
      const sz = front + out * 1.6;
      parts.push(
        {
          size: [0.8, 2.4, 0.4],
          position: [sx, g + 1.2, sz],
          rotation: [0, 0.2, 0.04],
          color: shade(color, 1.02),
        },
        ...carving(sx, g + 1.4, sz + out * 0.2, out, true, stone, true).slice(1),
      );
      break;
    }
    case 'forester': {
      // A free-standing arch: all that is left of a gate.
      const ax = b.x - lean * (b.w / 2 + 2.6);
      const az = front + out * 2.4;
      parts.push(
        { size: [0.55, 2.6, 0.55], position: [ax - 1, g + 1.3, az], color },
        { size: [0.55, 2.6, 0.55], position: [ax + 1, g + 1.3, az], color },
        {
          geometry: new TorusGeometry(1, 0.27, 4, 10, Math.PI),
          position: [ax, g + 2.6, az],
          color: shade(color, 1.05),
        },
      );
      break;
    }
  }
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
      });
    }
  return parts;
}
