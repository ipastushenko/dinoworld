/**
 * Old expedition buildings fall apart (see `Decay` in chunk.ts): broken wall tops, moss,
 * hanging vines, cracks, bricks and beams on the ground, bushes and trees growing inside,
 * and what each biome adds (snow on the walls, sand drifts, soot, puddles, boulders).
 * Everything here is only for the eye; the walls that stop the hero come from chunk.ts.
 */
import { Color, CylinderGeometry, CircleGeometry, ConeGeometry, DodecahedronGeometry } from 'three';

import { WALL_HEIGHT, fallenSide, type Building } from '@/game/world3d/chunk';
import type { Rect } from '@/game/world3d/geometry';

import type { Part } from './mergeParts';
import { hash } from './util';

function seed(id: string, salt: number): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100003;
  return hash(h, salt);
}

const tmp = new Color();
/** A colour made darker (k < 1), or mixed towards another colour. */
export function shade(color: string, k: number, towards?: string, mix = 0): string {
  tmp.set(color).multiplyScalar(k);
  if (towards) tmp.lerp(new Color(towards), mix);
  return `#${tmp.getHexString()}`;
}

/** How weathered the walls look: darker and greener the more they fell apart. */
export function weathered(b: Building, color: string): string {
  if (b.kind === 'lab') return color;
  const k = b.decay === 'wild' ? 0.9 : b.decay === 'half' ? 0.84 : 0.78;
  if (b.style === 'fieldLab') return shade(color, k, '#2e2a28', 0.25);
  if (b.style === 'log' || b.style === 'adobe') return shade(color, k);
  return shade(color, k, '#4f6a3a', 0.18);
}

const frontZ = (b: Building) => b.z + (b.doorSide * b.d) / 2;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** The fallen front corner of a building. */
export const fallenCorner = (b: Building) => ({
  x: b.x + (fallenSide(b.id) * b.w) / 2,
  z: frontZ(b),
});

/** How high the wall stands at a point along it (only for the eye). */
export function wallTop(b: Building, x: number, z: number, k: number): number {
  const jitter = seed(b.id, 300 + k) - 0.5;
  switch (b.decay) {
    case 'wild':
      // A few stones gone from the top.
      return seed(b.id, 500 + k) < 0.15
        ? WALL_HEIGHT - 0.2 - seed(b.id, 600 + k) * 0.4
        : WALL_HEIGHT;
    case 'half': {
      const c = fallenCorner(b);
      const t = clamp01(Math.hypot(x - c.x, z - c.z) / (b.d * 0.95));
      return Math.max(0.35, Math.min(WALL_HEIGHT, 0.5 + t * 2.2 + jitter * 0.5));
    }
    case 'ruin': {
      const wave = 0.5 + 0.5 * Math.sin(x * 0.9 + z * 1.3 + seed(b.id, 9) * 6);
      return Math.max(0.35, 0.45 + wave * 1.2 + jitter * 0.45);
    }
  }
}

/** Snow, sand or moss on the broken tops of the walls. */
function capColor(b: Building): string | null {
  if (b.style === 'log') return '#f2f6f8';
  if (b.style === 'adobe') return null;
  if (b.style === 'fieldLab') return '#3a3330';
  return '#4f8a34';
}

/** One wall drawn as narrow columns, each as high as `wallTop` says: a broken top edge. */
export function wallColumns(b: Building, w: Rect, index: number, color: string): Part[] {
  const g = b.floor;
  const along = w.maxX - w.minX >= w.maxZ - w.minZ;
  const len = along ? w.maxX - w.minX : w.maxZ - w.minZ;
  if (b.kind === 'lab') {
    return [
      {
        size: [w.maxX - w.minX, WALL_HEIGHT, w.maxZ - w.minZ],
        position: [(w.minX + w.maxX) / 2, g + WALL_HEIGHT / 2, (w.minZ + w.maxZ) / 2],
        color,
      },
    ];
  }
  const n = Math.max(1, Math.round(len / 0.45));
  const step = len / n;
  const cap = capColor(b);
  const parts: Part[] = [];
  for (let i = 0; i < n; i++) {
    const cx = along ? w.minX + step * (i + 0.5) : (w.minX + w.maxX) / 2;
    const cz = along ? (w.minZ + w.maxZ) / 2 : w.minZ + step * (i + 0.5);
    const k = index * 97 + i;
    const h = wallTop(b, cx, cz, k);
    const thick = along ? w.maxZ - w.minZ : w.maxX - w.minX;
    // Neighbouring stones are not all the same colour.
    const c = seed(b.id, 700 + k) < 0.25 ? shade(color, 0.9) : color;
    parts.push({
      size: along ? [step + 0.01, h, thick] : [thick, h, step + 0.01],
      position: [cx, g + h / 2, cz],
      color: c,
    });
    const moss = b.decay === 'wild' ? 0.08 : b.decay === 'half' ? 0.3 : 0.45;
    if (cap && (seed(b.id, 800 + k) < moss || (cap === '#f2f6f8' && b.decay !== 'wild'))) {
      parts.push({
        size: along ? [step + 0.04, 0.07, thick + 0.06] : [thick + 0.06, 0.07, step + 0.04],
        position: [cx, g + h + 0.03, cz],
        color: cap,
      });
    }
  }
  return parts;
}

/** Does a wall still stand at this point, with `room` of wall left on both sides along it? */
export const wallCovers = (b: Building, x: number, z: number, room: number) =>
  b.walls.some((w) => {
    const along = w.maxX - w.minX >= w.maxZ - w.minZ;
    const e = 0.05;
    return along
      ? x >= w.minX + room && x <= w.maxX - room && z >= w.minZ - e && z <= w.maxZ + e
      : z >= w.minZ + room && z <= w.maxZ - room && x >= w.minX - e && x <= w.maxX + e;
  });

const BUSH = new DodecahedronGeometry(1, 0);
const ROCK = new DodecahedronGeometry(1, 0);
const TUFT = new ConeGeometry(0.12, 0.7, 4);
const TRUNK = new CylinderGeometry(0.14, 0.22, 3.4, 6);
const BEAM = new CylinderGeometry(0.11, 0.11, 2.6, 6).rotateX(Math.PI / 2);
const PUDDLE = new CircleGeometry(1, 12).rotateX(-Math.PI / 2);

/** Where a wall faces outwards, and a point just outside it. */
function outside(b: Building, w: Rect, t: number, off: number) {
  const along = w.maxX - w.minX >= w.maxZ - w.minZ;
  if (along) {
    const out = (w.minZ + w.maxZ) / 2 < b.z ? -1 : 1;
    return {
      x: w.minX + (w.maxX - w.minX) * t,
      z: (out === -1 ? w.minZ : w.maxZ) + out * off,
      along,
    };
  }
  const out = (w.minX + w.maxX) / 2 < b.x ? -1 : 1;
  return {
    x: (out === -1 ? w.minX : w.maxX) + out * off,
    z: w.minZ + (w.maxZ - w.minZ) * t,
    along,
  };
}

/** Vines, cracks, rubble, plants and the biome's own touches. */
/** The colour of a glowing crack: the wall material makes this one colour glow. */
export const LAVA_CRACK = '#ff6a14';

export function overgrowth(b: Building, wallColor: string): Part[] {
  if (b.kind === 'lab') return [];
  const g = b.floor;
  const parts: Part[] = [];
  const s = (k: number) => seed(b.id, 1000 + k);
  const walls = b.walls;
  // Vines need rain: none in the desert, on the volcano or in the snow.
  const lush = b.style === 'stilt' ? 2 : ['adobe', 'fieldLab', 'log'].includes(b.style) ? 0 : 1;

  // Vines hanging down the outside of the walls.
  const vines = (b.decay === 'ruin' ? 3 : 5) * lush;
  for (let i = 0; i < vines; i++) {
    const w = walls[Math.floor(s(i) * walls.length)];
    if (!w) continue;
    const p = outside(b, w, 0.15 + s(i + 20) * 0.7, 0.04);
    const top = wallTop(b, p.x, p.z, 4000 + i);
    const len = Math.min(top - 0.1, 0.8 + s(i + 40) * 1.4);
    if (len < 0.3) continue;
    parts.push({
      size: p.along ? [0.28 + s(i + 60) * 0.3, len, 0.05] : [0.05, len, 0.28 + s(i + 60) * 0.3],
      position: [p.x, g + top - len / 2, p.z],
      color: i % 3 === 0 ? '#2f6a24' : '#3f7a2a',
    });
    if (b.style !== 'stilt') continue;
    // In the jungle the vines are thick with leaves, and roots grip the foot of the wall.
    const ox = p.along ? 0 : 0.06 * Math.sign(p.x - b.x);
    const oz = p.along ? 0.06 * Math.sign(p.z - b.z) : 0;
    for (let k = 0; k * 0.32 < len; k++) {
      const side = k % 2 ? 1 : -1;
      parts.push({
        size: [0.2, 0.05, 0.13],
        position: [
          p.x + (p.along ? side * 0.16 : ox * (1 + s(i * 7 + k) * 2)),
          g + top - 0.15 - k * 0.32,
          p.z + (p.along ? oz * (1 + s(i * 7 + k) * 2) : side * 0.16),
        ],
        rotation: [0.4 * side, s(i * 11 + k) * 3, 0.3],
        color: k % 3 === 0 ? '#4f9a34' : '#3a8a2c',
      });
    }
    for (let r = 0; r < 2; r++) {
      const off = (r - 0.5) * 0.5;
      parts.push({
        size: p.along ? [0.08, 0.08, 0.7] : [0.7, 0.08, 0.08],
        position: [p.x + (p.along ? off : ox * 4), g + 0.12, p.z + (p.along ? oz * 4 : off)],
        rotation: p.along ? [-0.5, 0, 0] : [0, 0, 0.5],
        color: '#5a4430',
      });
    }
  }

  // Cracks in the plaster (standing walls only).
  if (b.decay !== 'ruin') {
    const cracks = b.style === 'adobe' ? 6 : b.style === 'fieldLab' ? 7 : 3;
    for (let i = 0; i < cracks; i++) {
      const w = walls[Math.floor(s(100 + i) * walls.length)];
      if (!w) continue;
      const p = outside(b, w, 0.2 + s(120 + i) * 0.6, 0.02);
      const top = wallTop(b, p.x, p.z, 4100 + i);
      if (top < 1.4) continue;
      parts.push({
        size: p.along ? [0.04, 0.9, 0.03] : [0.03, 0.9, 0.04],
        position: [p.x, g + 0.6 + s(140 + i) * (top - 1.5), p.z],
        rotation: p.along ? [0, 0, (s(160 + i) - 0.5) * 1.2] : [(s(160 + i) - 0.5) * 1.2, 0, 0],
        // On the volcano the cracks glow with the heat under the ground.
        color: b.style === 'fieldLab' ? LAVA_CRACK : shade(wallColor, 0.45),
      });
    }
  }

  // Bricks and a beam fallen around the broken corner, more of them in a ruin.
  if (b.decay !== 'wild') {
    const c = fallenCorner(b);
    const bricks = b.decay === 'ruin' ? 12 : 8;
    for (let i = 0; i < bricks; i++) {
      // A ruin scatters them all along its walls; a half-ruin around its fallen corner.
      const w = b.decay === 'ruin' ? walls[Math.floor(s(200 + i) * walls.length)] : null;
      const base = w ? outside(b, w, s(220 + i), 0.5 + s(240 + i)) : c;
      parts.push({
        size: [0.42, 0.2, 0.26],
        position: [
          base.x + (s(260 + i) - 0.5) * 2.2,
          g + 0.1 + (i % 3 === 0 ? 0.18 : 0),
          base.z + (s(280 + i) - 0.5) * 2.2,
        ],
        rotation: [0, s(300 + i) * 3, (s(320 + i) - 0.5) * 0.5],
        color: shade(wallColor, 0.8 + s(340 + i) * 0.2),
      });
    }
    // A roof beam that fell and leans against the broken wall.
    parts.push({
      geometry: BEAM,
      position: [c.x - fallenSide(b.id) * 1.1, g + 0.6, c.z - b.doorSide * 0.9],
      rotation: [0.45, fallenSide(b.id) * 0.8, 0],
      color: '#5c4a36',
    });
  }

  // Something green growing inside, at the front corner that still stands.
  const side = -fallenSide(b.id);
  const px = b.x + side * (b.w / 2 - 1.0);
  const pz = frontZ(b) - b.doorSide * 1.0;
  if (b.decay === 'ruin') {
    // A young tree has grown up through where the floor was.
    parts.push(
      { geometry: TRUNK, position: [px, g + 1.7, pz], color: '#5c4329' },
      {
        geometry: BUSH.clone().scale(1.3, 1.0, 1.3),
        position: [px, g + 3.7, pz],
        color: b.style === 'log' ? '#2f5a3a' : '#3f7a2a',
      },
      {
        geometry: BUSH.clone().scale(0.9, 0.8, 0.9),
        position: [px + 0.6, g + 4.4, pz - 0.3],
        color: '#4a8a32',
      },
    );
  } else {
    parts.push(
      {
        geometry: BUSH.clone().scale(0.6, 0.5, 0.6),
        position: [px, g + 0.35, pz],
        color: '#3f7a2a',
      },
      {
        geometry: BUSH.clone().scale(0.45, 0.4, 0.45),
        position: [px + side * -0.5, g + 0.3, pz + b.doorSide * -0.4],
        color: '#4a8a32',
      },
    );
  }
  // Grass in the cracks of the floor.
  const tufts = b.decay === 'wild' ? 3 : 7;
  for (let i = 0; i < tufts; i++) {
    parts.push({
      geometry: TUFT,
      position: [
        b.x + (s(400 + i) - 0.5) * (b.w - 1.4),
        g + 0.35,
        b.z + (s(420 + i) - 0.5) * (b.d - 1.4),
      ],
      rotation: [(s(440 + i) - 0.5) * 0.4, 0, (s(460 + i) - 0.5) * 0.4],
      color: '#5a8a3a',
    });
  }

  // What the biome adds.
  const c = fallenCorner(b);
  switch (b.style) {
    case 'stilt':
      // A puddle of swamp water in front of the house.
      parts.push({
        geometry: PUDDLE.clone().scale(1.6, 1, 1.1),
        position: [b.x - side * 1.5, g + 0.03, frontZ(b) + b.doorSide * 2.6],
        color: '#3d5a46',
      });
      break;
    case 'adobe':
      // Sand drifted against the walls and into the broken corner.
      for (let i = 0; i < 3; i++) {
        const w = walls[Math.floor(s(500 + i) * walls.length)];
        const p = w ? outside(b, w, 0.3 + s(520 + i) * 0.4, 0.3) : c;
        parts.push({
          geometry: ROCK.clone().scale(1.2, 0.35, 0.8),
          position: [p.x, g + 0.05, p.z],
          color: '#e0c89a',
        });
      }
      break;
    case 'log':
      // A snow drift in the room.
      parts.push({
        geometry: ROCK.clone().scale(1.4, 0.4, 1.0),
        position: [c.x - fallenSide(b.id) * 1.4, g + 0.08, c.z - b.doorSide * 1.2],
        color: '#eef3f6',
      });
      break;
    case 'fieldLab':
      // Soot marks and dark lava stones around it.
      for (let i = 0; i < 3; i++) {
        const w = walls[Math.floor(s(560 + i) * walls.length)];
        if (!w) continue;
        const p = outside(b, w, 0.3 + s(580 + i) * 0.4, 0.02);
        parts.push({
          size: p.along ? [0.9, 0.8, 0.03] : [0.03, 0.8, 0.9],
          position: [p.x, g + 0.7, p.z],
          color: '#2e2a28',
        });
        const q = outside(b, w, s(600 + i), 1.2);
        parts.push({
          geometry: ROCK.clone().scale(0.5, 0.35, 0.45),
          position: [q.x, g + 0.15, q.z],
          color: '#3a2f2c',
        });
      }
      break;
    case 'cave':
      // Boulders that rolled in through the broken corner.
      if (b.decay !== 'wild') {
        parts.push({
          geometry: ROCK.clone().scale(0.8, 0.6, 0.7),
          position: [c.x - fallenSide(b.id) * 0.9, g + 0.35, c.z - b.doorSide * 0.8],
          color: '#76736d',
        });
      }
      break;
    default:
      break;
  }
  return parts;
}

/**
 * What is left of the roof of a half-ruin: the ridge beam and the rafters over the back half
 * of the room, with gaps where some fell down.
 */
export function rafterParts(b: Building): Part[] {
  const g = b.floor + WALL_HEIGHT;
  const pitch = 1.5;
  const half = b.d / 2;
  const backSign = -b.doorSide;
  const tilt = Math.atan2(pitch, half);
  const slope = Math.hypot(half, pitch);
  const parts: Part[] = [];
  // The ridge beam, broken short on the fallen side.
  const lean = fallenSide(b.id);
  const ridge = b.w * 0.75;
  parts.push({
    size: [ridge, 0.16, 0.16],
    position: [b.x - lean * (b.w - ridge) * 0.5, g + pitch - 0.3, b.z],
    color: '#5c4a36',
  });
  const n = Math.max(3, Math.round(b.w / 1.4));
  for (let i = 0; i < n; i++) {
    const x = b.x - b.w / 2 + (b.w / (n - 1)) * i;
    // The rafters near the fallen corner are gone.
    if (lean * (x - b.x) > b.w * 0.25) continue;
    if (seed(b.id, 900 + i) < 0.2) continue;
    parts.push({
      size: [0.12, 0.12, slope],
      position: [x, g + pitch / 2 - 0.3, b.z + (backSign * half) / 2],
      rotation: [backSign * tilt, 0, 0],
      color: '#6b5640',
    });
  }
  // A few roof panels still hang on at the back.
  const look = Math.floor(seed(b.id, 950) * 3);
  for (let i = 0; i < 2; i++) {
    parts.push({
      size: [1.2, 0.08, slope * 0.6],
      position: [
        b.x - lean * (b.w * 0.15 + i * 1.3),
        g + pitch * 0.3 - 0.3,
        b.z + backSign * half * 0.65,
      ],
      rotation: [backSign * tilt, 0, (look - 1) * 0.05],
      color: '#6e5a48',
    });
  }
  return parts;
}
