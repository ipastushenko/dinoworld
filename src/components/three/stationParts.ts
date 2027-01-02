import { CylinderGeometry, SphereGeometry } from 'three';

import { WALL_HEIGHT, fallenSide, type Building } from '@/game/world3d/chunk';

import type { Part } from './mergeParts';
import { shade, wallTop } from './ruinParts';
import { hash } from './util';

/**
 * The stations and the lost labs in the showcases' look (see Buildings.tsx for their walls and
 * rooms): a stone footing under the walls, round log posts at the corners, a plank porch with
 * an awning at a station's door and a ribbed tin roof over it; a lab gets a parapet round its
 * flat roof with a green skylight, an aerial with a dish, and a water tank on legs with a pipe
 * into the wall. The layout (walls, door, rooms) stays as the chunk made it.
 */

function seed(id: string, salt: number): number {
  let h = salt;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100003;
  return hash(h, salt);
}

const POST = new CylinderGeometry(0.16, 0.18, 1, 8);
const PIPE = new CylinderGeometry(0.07, 0.07, 1, 6);
const TANK = new CylinderGeometry(0.62, 0.62, 1.3, 12);
const TANK_TOP = new SphereGeometry(0.62, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2);
const DISH = new SphereGeometry(0.55, 10, 4, 0, Math.PI * 2, 0, Math.PI / 3);

const LOG = '#6b4a2e';
const PLANK = '#9a7048';
const FOOTING = '#6c6760';
const TIN = ['#a4553b', '#93492f'];
const TIN_WILD_GREEN = ['#5d7f5a', '#4e6e4c'];
const IRON = '#4a4e52';

const frontZ = (b: Building) => b.z + (b.doorSide * b.d) / 2;
const backZ = (b: Building) => b.z - (b.doorSide * b.d) / 2;
/** Where a station's door is along its front (see Buildings.tsx: the lintel over it). */
const doorX = (b: Building) => (b.kind === 'center' ? b.x - b.w / 4 : b.x);

/** A stone footing a little wider than the walls: it stays when the walls fall. */
function footing(b: Building): Part[] {
  return b.walls.map((w) => ({
    size: [w.maxX - w.minX + 0.18, 0.32, w.maxZ - w.minZ + 0.18] as [number, number, number],
    position: [(w.minX + w.maxX) / 2, b.floor + 0.14, (w.minZ + w.maxZ) / 2] as [
      number,
      number,
      number,
    ],
    color: FOOTING,
  }));
}

/** Round log posts at the corners, as high as the wall still stands there. */
function cornerPosts(b: Building): Part[] {
  const parts: Part[] = [];
  let k = 0;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = b.x + (sx * b.w) / 2;
      const z = b.z + (sz * b.d) / 2;
      const h = Math.min(WALL_HEIGHT + 0.12, wallTop(b, x, z, 4000 + k++) + 0.12);
      parts.push({
        geometry: POST,
        position: [x, b.floor + h / 2, z],
        color: LOG,
        scale: [1, h, 1],
      });
    }
  return parts;
}

/** A plank porch before a station's door, with an awning on two posts (fallen in a ruin). */
function porch(b: Building): Part[] {
  const out = b.doorSide;
  const x = doorX(b);
  const z = frontZ(b) + out * 0.95;
  const g = b.floor;
  const parts: Part[] = [];
  for (let i = 0; i < 6; i++) {
    parts.push({
      size: [0.44, 0.09, 1.7],
      position: [x - 1.4 + 0.23 + i * 0.47, g + 0.1, z],
      rotation: [0, (seed(b.id, 60 + i) - 0.5) * 0.04, 0],
      color: shade(PLANK, 0.9 + seed(b.id, 70 + i) * 0.18),
    });
  }
  if (b.decay === 'ruin') {
    // The awning lies on the porch.
    parts.push({
      size: [3.0, 0.08, 1.8],
      position: [x + 0.2, g + 0.3, z + out * 0.3],
      rotation: [out * 0.15, 0.3, 0.12],
      color: TIN[1] ?? '#93492f',
    });
    return parts;
  }
  const lean = b.decay === 'half' ? fallenSide(b.id) * 0.18 : 0;
  for (const s of [-1, 1]) {
    const h = b.decay === 'half' && s === fallenSide(b.id) ? 1.85 : 2.55;
    parts.push({
      geometry: POST,
      size: [1, 1, 1],
      position: [x + s * 1.3, g + h / 2, z + out * 0.7],
      color: LOG,
      scale: [1, h, 1],
    });
  }
  parts.push({
    size: [3.2, 0.08, 2.0],
    position: [x, g + 2.62, z + out * 0.05],
    rotation: [-out * 0.2, 0, lean],
    color: TIN[0] ?? '#a4553b',
  });
  return parts;
}

/**
 * A station's roof: ribbed tin on two slopes over a ridge along its length, boarded gables,
 * a gap where a few sheets blew off. Green with age on the wild ones of the damp lands.
 */
export function stationRoof(b: Building): Part[] {
  const top = b.floor + WALL_HEIGHT + 0.05;
  const half = b.d / 2 + 0.45;
  const rise = 1.35;
  const tilt = Math.atan2(rise, half);
  const slope = Math.hypot(half, rise);
  const colours = seed(b.id, 11) < 0.35 ? TIN_WILD_GREEN : TIN;
  const rib = 0.5;
  const n = Math.max(4, Math.round((b.w + 0.8) / rib));
  const step = (b.w + 0.8) / n;
  const gapAt = Math.floor(seed(b.id, 12) * (n - 3)) + 1;
  const gapSide = seed(b.id, 13) < 0.5 ? -1 : 1;
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      if (side === gapSide && i >= gapAt && i < gapAt + 2) continue;
      parts.push({
        size: [step * 0.96, 0.09, slope],
        position: [
          b.x - (b.w + 0.8) / 2 + step * (i + 0.5),
          top + rise / 2,
          b.z + (side * half) / 2,
        ],
        rotation: [side * tilt, 0, 0],
        color: colours[i % 2] ?? '#a4553b',
      });
    }
  }
  // The ridge cap and the boarded gables.
  parts.push({
    size: [b.w + 0.9, 0.16, 0.34],
    position: [b.x, top + rise + 0.02, b.z],
    color: shade(colours[1] ?? '#93492f', 0.8),
  });
  for (const sx of [-1, 1]) {
    for (let r = 0; r < 4; r++) {
      const y = top + 0.18 + r * 0.32;
      const wide = (b.d + 0.2) * (1 - (r + 0.5) / 4.2);
      parts.push({
        size: [0.1, 0.3, wide],
        position: [b.x + (sx * b.w) / 2, y, b.z],
        color: shade(PLANK, 0.85 + 0.1 * (r % 2)),
      });
    }
  }
  return parts;
}

/**
 * A lab's flat roof: a slab with a low parapet, a skylight of green glass, an aerial with a
 * dish. Broken open on the fallen side when the lab is in ruins (no roof then at all).
 */
export function labRoof(b: Building): Part[] {
  const top = b.floor + WALL_HEIGHT + 0.08;
  const W = b.w + 0.3;
  const D = b.d + 0.3;
  const slab = '#c9d0cd';
  const parts: Part[] = [
    { size: [W, 0.16, D], position: [b.x, top, b.z], color: '#9aa3a0' },
    // The parapet.
    { size: [W, 0.34, 0.16], position: [b.x, top + 0.24, b.z - D / 2 + 0.08], color: slab },
    { size: [W, 0.34, 0.16], position: [b.x, top + 0.24, b.z + D / 2 - 0.08], color: slab },
    { size: [0.16, 0.34, D], position: [b.x - W / 2 + 0.08, top + 0.24, b.z], color: slab },
    { size: [0.16, 0.34, D], position: [b.x + W / 2 - 0.08, top + 0.24, b.z], color: slab },
    // The skylight: a frame and green glass.
    { size: [1.7, 0.3, 1.7], position: [b.x + b.w * 0.15, top + 0.22, b.z], color: '#dfe5e2' },
    { size: [1.45, 0.34, 1.45], position: [b.x + b.w * 0.15, top + 0.24, b.z], color: '#6fcf9f' },
  ];
  // The aerial: a mast, two cross bars and a dish looking at the sky.
  const mx = b.x - b.w * 0.3;
  const mz = b.z - b.doorSide * b.d * 0.25;
  parts.push(
    { geometry: PIPE, position: [mx, top + 1.3, mz], color: IRON, scale: [1, 2.6, 1] },
    { size: [0.9, 0.05, 0.05], position: [mx, top + 2.1, mz], color: IRON },
    { size: [0.6, 0.05, 0.05], position: [mx, top + 2.45, mz], color: IRON },
    {
      geometry: DISH,
      size: [1, 1, 1],
      position: [mx + 0.6, top + 0.55, mz],
      rotation: [0, 0, -0.9],
      color: '#e6eae8',
    },
  );
  return parts;
}

/** Outside a lab: a water tank on legs by its back corner and a pipe into the wall. */
function labYard(b: Building): Part[] {
  const side = -fallenSide(b.id);
  const x = b.x + side * (b.w / 2 + 1.05);
  const z = backZ(b) + b.doorSide * 1.1;
  const g = b.floor;
  const parts: Part[] = [
    { geometry: TANK, position: [x, g + 1.55, z], color: '#8fa3a8' },
    { geometry: TANK_TOP, position: [x, g + 2.2, z], color: '#7d9095' },
    { size: [1.5, 0.08, 1.5], position: [x, g + 0.88, z], color: IRON },
    // A pipe from the tank into the wall, and one down to a tap.
    {
      geometry: PIPE,
      size: [1, 1, 1],
      position: [x - side * 0.75, g + 1.9, z],
      rotation: [0, 0, Math.PI / 2],
      color: IRON,
      scale: [1, 0.9, 1],
    },
  ];
  for (const dx of [-0.5, 0.5])
    for (const dz of [-0.5, 0.5])
      parts.push({
        geometry: PIPE,
        position: [x + dx, g + 0.45, z + dz],
        color: IRON,
        scale: [1, 0.9, 1],
      });
  return parts;
}

/** The new parts of a station or a lab (not of the old houses: they are ancient ruins). */
export function stationParts(b: Building): Part[] {
  if (b.kind === 'house') return [];
  const parts = [...footing(b), ...cornerPosts(b)];
  if (b.kind === 'center') parts.push(...porch(b));
  else parts.push(...labYard(b));
  return parts;
}
