import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  SphereGeometry,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  TorusGeometry,
  type Mesh,
} from 'three';

import {
  WALL_HEIGHT,
  fallenSide,
  hasRoof,
  type BoxSpot,
  type Building,
  type BuildingStyle,
  type DebrisSpot,
  type FlaskSpot,
} from '@/game/world3d/chunk';

import { frameState } from './frameState';
import { mergeParts, type Part } from './mergeParts';
import {
  fallenPanel,
  lowestTop,
  overgrowth,
  rafterParts,
  shade,
  wallColumns,
  wallCovers,
  wallTop,
  weathered,
} from './ruinParts';
import { applySeeThrough } from './seeThrough';
import { hash } from './util';

const CENTER_WALL = ['#9aa3a8', '#8d969b', '#a3a9a0'];
const ROOF_PITCH = 1.7;
const EAVE = 0.45;

const wallMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
const propMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

function seed(id: string, salt: number): number {
  let h = salt;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100003;
  return hash(h, salt);
}

const pickOf = (list: readonly string[], b: Building, salt: number) =>
  list[Math.floor(seed(b.id, salt) * list.length)] ?? list[0] ?? '#b9ad96';

type RoofKind = 'gable' | 'flat' | 'thatch' | 'snow' | 'arch' | 'rock' | 'adobe';

/** What each look of an old expedition building is made of. */
interface Look {
  walls: readonly string[];
  floor: string;
  lintel: string;
  roof: RoofKind;
  roofColors: readonly string[];
  ivy: boolean;
}

const LOOKS: Record<BuildingStyle, Look> = {
  forester: {
    walls: ['#8a6a46', '#7d5f3e', '#96744c'],
    floor: '#6a5038',
    lintel: '#4a3320',
    roof: 'gable',
    roofColors: ['#3f5a36', '#4a5e3a', '#5a4a36'],
    ivy: true,
  },
  ranger: {
    walls: ['#7a9064', '#6f8a5a', '#83976b'],
    floor: '#7a6248',
    lintel: '#e5b22a',
    roof: 'gable',
    roofColors: ['#8a3b2e', '#6e4a3a', '#7a5a2f'],
    ivy: false,
  },
  stilt: {
    walls: ['#b39a62', '#a68e58', '#bfa66c'],
    floor: '#7a6040',
    lintel: '#5a4428',
    roof: 'thatch',
    roofColors: ['#c9a85a', '#b8994e', '#d4b466'],
    ivy: true,
  },
  adobe: {
    walls: ['#d9b48a', '#cfa77c', '#e0bd94'],
    floor: '#b89468',
    lintel: '#6b4a2b',
    roof: 'adobe',
    roofColors: ['#c9a07a'],
    ivy: false,
  },
  log: {
    walls: ['#6b4a2b', '#5c3f26', '#73502f'],
    floor: '#5a4030',
    lintel: '#3f2a18',
    roof: 'snow',
    roofColors: ['#f2f6f8'],
    ivy: false,
  },
  cave: {
    walls: ['#7d7a74', '#6f6c66', '#88857e'],
    floor: '#5f5c57',
    lintel: '#4a4742',
    roof: 'rock',
    roofColors: ['#76736d', '#6a6762', '#827f78'],
    ivy: false,
  },
  fieldLab: {
    walls: ['#d8dde0', '#c9cfd3', '#e2e6e8'],
    floor: '#6f7478',
    lintel: '#e5b22a',
    roof: 'flat',
    roofColors: ['#6d7377'],
    ivy: false,
  },
  hangar: {
    walls: ['#6f7a5e', '#66704f', '#788466'],
    floor: '#5f6458',
    lintel: '#3f4538',
    roof: 'arch',
    roofColors: ['#7d8670', '#737c66'],
    ivy: true,
  },
};

/** Centres (with the golden crate) keep their concrete look in every biome. */
const CENTER_LOOK: Look = {
  walls: CENTER_WALL,
  floor: '#6f7478',
  lintel: '#e5b22a',
  roof: 'flat',
  roofColors: ['#6d7377'],
  ivy: true,
};

/** Lost labs: white tiles gone grey, green glass, a broken flat roof, ivy climbing in. */
const LAB_LOOK: Look = {
  walls: ['#e4e8e6', '#d3dad7', '#c8d0cc'],
  floor: '#b9c4c0',
  lintel: '#3f9a6a',
  roof: 'flat',
  roofColors: ['#8d9592'],
  ivy: true,
};

const lookOf = (b: Building): Look =>
  b.kind === 'center' ? CENTER_LOOK : b.kind === 'lab' ? LAB_LOOK : LOOKS[b.style];

function wallParts(b: Building): Part[] {
  const look = lookOf(b);
  const ground = b.floor;
  const doorZ = b.z + (b.doorSide * b.d) / 2;
  const parts: Part[] = [
    { size: [b.w - 0.2, 0.06, b.d - 0.2], position: [b.x, ground + 0.03, b.z], color: look.floor },
  ];
  b.walls.forEach((w, i) => {
    parts.push(...wallColumns(b, w, i, weathered(b, pickOf(look.walls, b, i + 40))));
  });
  for (const side of [-1, 1]) {
    // Windows: dark glass in a frame, where the wall still stands high enough.
    const wx = b.x + (side * b.w) / 2;
    if (!wallCovers(b, wx + side * -0.15, b.z, 0.7) || wallTop(b, wx, b.z, 7000 + side) < 2.1)
      continue;
    const broken = b.decay !== 'wild' || seed(b.id, 30 + side) < 0.5;
    parts.push(
      {
        size: [0.34, 1.0, 1.3],
        position: [wx, ground + 1.5, b.z],
        color: look.lintel,
      },
      {
        size: [0.38, 0.8, 1.1],
        position: [wx, ground + 1.5, b.z],
        color:
          b.kind === 'lab'
            ? '#7fd8a8'
            : broken
              ? '#141a1f'
              : b.style === 'fieldLab'
                ? '#6fb8d8'
                : '#26303a',
      },
    );
    if (b.kind !== 'lab' && b.decay === 'wild' && side === fallenSide(b.id)) {
      // A shutter hangs crooked by one hinge.
      parts.push({
        size: [0.06, 0.95, 0.6],
        position: [wx + side * 0.25, ground + 1.3, b.z + 0.85],
        rotation: [0.5, 0, side * 0.2],
        color: shade(look.lintel, 0.7),
      });
    }
  }
  if (b.decay !== 'ruin') {
    parts.push({
      size: [2.1, 0.25, 0.4],
      position: [b.kind === 'center' ? b.x - b.w / 4 : b.x, ground + 2.15, doorZ],
      rotation: [0, 0, b.decay === 'half' ? fallenSide(b.id) * 0.12 : 0],
      color: weathered(b, look.lintel),
    });
  }
  if (b.kind === 'lab' && look.ivy) {
    // Ivy on the outside of the two side walls.
    b.walls.slice(0, 2).forEach((w, i) => {
      const out = (w.minX + w.maxX) / 2 < b.x ? -1 : 1;
      parts.push({
        size: [0.06, 1.2 + seed(b.id, i + 7) * 0.8, 1.8],
        position: [
          out === -1 ? w.minX - 0.03 : w.maxX + 0.03,
          ground + 0.7 + seed(b.id, i) * 0.4,
          b.z - b.d / 4,
        ],
        color: '#3f7a2a',
      });
    });
  }
  if (b.kind === 'house') parts.push(...styleExtras(b, look));
  if (b.kind === 'lab') parts.push(...labExtras(b));
  parts.push(...overgrowth(b, pickOf(look.walls, b, 40)));
  if (b.decay === 'wild' && b.kind !== 'lab' && lookOf(b).roof === 'gable') {
    parts.push(fallenPanel(b, pickOf(look.roofColors, b, 3)));
  }
  return parts;
}

/** Inside a lost lab: an overturned table, a fallen shelf, broken glass and old papers. */
function labExtras(b: Building): Part[] {
  const g = b.floor;
  const back = b.z - (b.doorSide * b.d) / 2;
  const front = b.z + (b.doorSide * b.d) / 2;
  const inward = (from: number, k: number) => from - b.doorSide * k * (from === back ? -1 : 1);
  const parts: Part[] = [
    // An overturned table in the middle, legs up.
    { size: [1.6, 0.08, 0.8], position: [b.x + 0.6, g + 0.06, b.z], color: '#9aa3a0' },
    ...[-0.7, 0.7].flatMap((dx) =>
      [-0.32, 0.32].map((dz): Part => ({
        size: [0.07, 0.7, 0.07],
        position: [b.x + 0.6 + dx, g + 0.45, b.z + dz],
        color: '#6d7572',
      })),
    ),
    // A shelf fallen against the side wall, with spilled jars.
    {
      size: [0.35, 2.0, 1.4],
      position: [b.x - b.w / 2 + 0.7, g + 0.8, b.z + 0.4],
      rotation: [0, 0, -0.45],
      color: '#7d8682',
    },
    // Old papers on the floor.
    ...[0, 1, 2, 3].map((i): Part => ({
      size: [0.32, 0.01, 0.42],
      position: [
        b.x - 1 + seed(b.id, 80 + i) * 2.4,
        g + 0.07,
        inward(front, 1.2 + seed(b.id, 90 + i) * 2),
      ],
      rotation: [0, seed(b.id, 100 + i) * 3, 0],
      color: '#f1efe4',
    })),
    // Broken glass by the hole in the back wall.
    ...[0, 1, 2, 3, 4].map((i): Part => ({
      size: [0.18, 0.02, 0.12],
      position: [
        b.x + b.w / 8 + 1.1 + (seed(b.id, 110 + i) - 0.5) * 2,
        g + 0.07,
        inward(back, 0.6 + seed(b.id, 120 + i)),
      ],
      rotation: [0, seed(b.id, 130 + i) * 3, 0],
      color: '#bfeedd',
    })),
    // Fallen bricks outside the hole.
    ...[0, 1, 2].map((i): Part => ({
      size: [0.45, 0.25, 0.3],
      position: [b.x + b.w / 8 + 0.5 + i * 0.6, g + 0.13, back - b.doorSide * (0.6 + i * 0.3)],
      rotation: [0, i, 0.2],
      color: '#cfd6d3',
    })),
    // A green cross over the door: it was a lab.
    {
      size: [0.6, 0.18, 0.06],
      position: [b.x, g + 2.5, front + b.doorSide * 0.18],
      color: '#3f9a6a',
    },
    {
      size: [0.18, 0.6, 0.06],
      position: [b.x, g + 2.5, front + b.doorSide * 0.18],
      color: '#3f9a6a',
    },
  ];
  return parts;
}

const post = (x: number, y: number, z: number, h: number, color: string, t = 0.14): Part => ({
  size: [t, h, t],
  position: [x, y + h / 2, z],
  color,
});

/** Things around a building that tell its story: a lookout, a sign, a dig, lanterns... */
function styleExtras(b: Building, look: Look): Part[] {
  const g = b.floor;
  const back = b.z - (b.doorSide * b.d) / 2;
  const front = b.z + (b.doorSide * b.d) / 2;
  const out = (k: number) => b.doorSide * k;
  const parts: Part[] = [];
  switch (b.style) {
    case 'forester': {
      // A small lookout tower behind the house, and a pile of firewood.
      const tx = b.x + b.w / 2 + 1.4;
      const tz = back - out(1.4);
      for (const [dx, dz] of [
        [-0.7, -0.7],
        [0.7, -0.7],
        [-0.7, 0.7],
        [0.7, 0.7],
      ] as const) {
        parts.push(post(tx + dx, g, tz + dz, 5, '#5c3f26'));
      }
      parts.push(
        { size: [1.9, 0.14, 1.9], position: [tx, g + 4.6, tz], color: '#7a5534' },
        { size: [1.9, 0.5, 0.08], position: [tx, g + 4.95, tz - 0.92], color: '#6b4a2b' },
        { size: [1.9, 0.5, 0.08], position: [tx, g + 4.95, tz + 0.92], color: '#6b4a2b' },
        {
          geometry: new ConeGeometry(1.5, 1, 4).rotateY(Math.PI / 4),
          position: [tx, g + 6.2, tz],
          color: look.roofColors[0] ?? '#3f5a36',
        },
      );
      for (let i = 0; i < 3; i++) {
        parts.push({
          geometry: new CylinderGeometry(0.14, 0.14, 1.4, 6).rotateX(Math.PI / 2),
          position: [b.x - b.w / 2 - 0.4, g + 0.15 + i * 0.26, b.z + (i - 1) * 0.3],
          color: i % 2 ? '#8a6a46' : '#7a5534',
        });
      }
      break;
    }
    case 'ranger': {
      // A big ranger sign by the door and a flag pole.
      const sx = b.x + b.w / 2 + 0.9;
      const sz = front + out(1.2);
      parts.push(
        post(sx - 0.7, g, sz, 1.8, '#5c3f26', 0.12),
        post(sx + 0.7, g, sz, 1.8, '#5c3f26', 0.12),
        { size: [1.9, 0.8, 0.1], position: [sx, g + 1.5, sz], color: '#3f6a2e' },
        { size: [1.5, 0.18, 0.12], position: [sx, g + 1.6, sz], color: '#e5b22a' },
        post(b.x - b.w / 2 - 1, g, back, 6, '#c9cfd3', 0.08),
        {
          size: [0.05, 0.6, 1],
          position: [b.x - b.w / 2 - 1, g + 5.6, back + 0.5],
          color: '#3f8a3a',
        },
      );
      break;
    }
    case 'stilt': {
      // Stilts poking up at the corners and a wooden deck in front of the door.
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push(
            post(
              b.x + (sx * b.w) / 2,
              g - 0.8,
              b.z + (sz * b.d) / 2,
              WALL_HEIGHT + 1.4,
              '#5a4428',
              0.24,
            ),
          );
        }
      }
      parts.push({
        size: [b.w * 0.7, 0.14, 1.4],
        position: [b.x, g + 0.1, front + out(0.75)],
        color: '#8a6a46',
      });
      for (const sx of [-1, 1]) {
        parts.push(post(b.x + sx * b.w * 0.33, g - 0.6, front + out(1.4), 0.75, '#5a4428', 0.16));
      }
      break;
    }
    case 'adobe': {
      // A dig site next to the house: a pit with a rope fence, a pick and a bucket.
      const dx = b.x - b.w / 2 - 2.4;
      const dz = b.z;
      parts.push({ size: [2.6, 0.04, 2.2], position: [dx, g + 0.02, dz], color: '#8a6a46' });
      for (const [sx, sz] of [
        [-1.5, -1.3],
        [1.5, -1.3],
        [-1.5, 1.3],
        [1.5, 1.3],
      ] as const) {
        parts.push(post(dx + sx, g, dz + sz, 0.8, '#6b4a2b', 0.08));
      }
      parts.push(
        { size: [3, 0.03, 0.03], position: [dx, g + 0.7, dz - 1.3], color: '#e8d8a8' },
        { size: [3, 0.03, 0.03], position: [dx, g + 0.7, dz + 1.3], color: '#e8d8a8' },
        { size: [0.03, 0.03, 2.6], position: [dx - 1.5, g + 0.7, dz], color: '#e8d8a8' },
        { size: [0.03, 0.03, 2.6], position: [dx + 1.5, g + 0.7, dz], color: '#e8d8a8' },
        {
          size: [0.06, 0.06, 1],
          position: [dx + 0.5, g + 0.1, dz + 0.3],
          rotation: [0, 0.6, 0],
          color: '#7a5534',
        },
        {
          size: [0.5, 0.06, 0.08],
          position: [dx + 0.75, g + 0.1, dz + 0.7],
          rotation: [0, 0.6, 0],
          color: '#8d969b',
        },
        {
          geometry: new CylinderGeometry(0.22, 0.17, 0.35, 8),
          position: [dx - 0.6, g + 0.18, dz - 0.4],
          color: '#5d6a72',
        },
      );
      break;
    }
    case 'log': {
      // Log ends on the walls and a stack of firewood.
      b.walls.forEach((w, wi) => {
        const long = w.maxX - w.minX > w.maxZ - w.minZ;
        const top = lowestTop(b, w, wi);
        for (let y = 0.25; y < top - 0.1; y += 0.42) {
          parts.push({
            size: long
              ? [w.maxX - w.minX + 0.1, 0.12, w.maxZ - w.minZ + 0.08]
              : [w.maxX - w.minX + 0.08, 0.12, w.maxZ - w.minZ + 0.1],
            position: [(w.minX + w.maxX) / 2, g + y, (w.minZ + w.maxZ) / 2],
            color: '#4a3320',
          });
        }
      });
      for (let i = 0; i < 4; i++) {
        parts.push({
          geometry: new CylinderGeometry(0.15, 0.15, 1.2, 6).rotateZ(Math.PI / 2),
          position: [
            b.x + (i % 2 ? 0.2 : -0.2),
            g + 0.15 + Math.floor(i / 2) * 0.28,
            back - out(0.45),
          ],
          color: '#8a6a46',
        });
      }
      break;
    }
    case 'cave': {
      // Boulders around the entrance and two lanterns by the door.
      for (const [sx, sz, r] of [
        [-1, -1, 1.1],
        [1, -1, 0.9],
        [-1, 1, 0.8],
        [1, 1, 1.0],
      ] as const) {
        parts.push({
          geometry: new DodecahedronGeometry(r, 0),
          position: [b.x + (sx * b.w) / 2, g + r * 0.5, b.z + (sz * b.d) / 2],
          color: pickOf(look.roofColors, b, 20 + r * 10),
        });
      }
      for (const sx of [-1.4, 1.4]) {
        parts.push(post(b.x + sx, g, front + out(0.5), 1.7, '#3a332f', 0.08), {
          size: [0.24, 0.3, 0.24],
          position: [b.x + sx, g + 1.85, front + out(0.5)],
          color: '#ffd06a',
        });
      }
      break;
    }
    case 'fieldLab': {
      // A warning stripe along the top, a solar panel and gas tanks.
      parts.push(
        {
          size: [b.w + 0.06, 0.22, 0.06],
          position: [b.x, g + WALL_HEIGHT - 0.2, front],
          color: '#e5b22a',
        },
        {
          size: [b.w + 0.06, 0.22, 0.06],
          position: [b.x, g + WALL_HEIGHT - 0.2, back],
          color: '#e5b22a',
        },
        {
          size: [1.8, 0.06, 1.2],
          position: [b.x + b.w / 2 + 1.3, g + 1.1, b.z],
          rotation: [0, 0, 0.5],
          color: '#24406a',
        },
        post(b.x + b.w / 2 + 1.3, g, b.z, 1, '#8d969b', 0.1),
      );
      for (const k of [-0.5, 0.5]) {
        parts.push({
          geometry: new CylinderGeometry(0.28, 0.28, 1.3, 10),
          position: [b.x - b.w / 2 - 0.5, g + 0.65, b.z + k * 1.4],
          color: k > 0 ? '#c9483a' : '#d8dde0',
        });
      }
      break;
    }
    case 'hangar': {
      // Crates stacked outside.
      for (let i = 0; i < 3; i++) {
        parts.push({
          size: [0.9, 0.9, 0.9],
          position: [
            b.x + b.w / 2 + 1 + (i === 2 ? 0.45 : i * 0.95),
            g + 0.45 + (i === 2 ? 0.9 : 0),
            back - out(0.3),
          ],
          rotation: [0, seed(b.id, i) * 0.4, 0],
          color: '#8a6a3a',
        });
      }
      break;
    }
  }
  return parts;
}

function gableRoofParts(b: Building, pitch: number, broken: boolean): Part[] {
  const look = lookOf(b);
  const color = pickOf(look.roofColors, b, 3);
  const halfD = b.d / 2 + EAVE;
  const slope = Math.hypot(halfD, pitch);
  const tilt = Math.atan2(pitch, halfD);
  const len = b.w + EAVE * 2;
  const panels = 4;
  // Panels are missing: one in a merely old roof, three when the house went wild.
  const holes = new Set<number>();
  const missing =
    b.kind === 'house' && b.decay === 'wild' ? 3 : broken && seed(b.id, 5) < 0.8 ? 1 : 0;
  for (let k = 0; holes.size < missing && k < 20; k++) {
    holes.add(Math.floor(seed(b.id, 7 + k) * panels * 2));
  }
  const top = b.floor + WALL_HEIGHT;
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < panels; i++) {
      if (holes.has(side === -1 ? i : panels + i)) continue;
      parts.push({
        size: [len / panels - 0.04, look.roof === 'thatch' ? 0.3 : 0.12, slope],
        position: [
          b.x - len / 2 + (len / panels) * (i + 0.5),
          top + pitch / 2 - 0.02,
          b.z + (side * halfD) / 2,
        ],
        rotation: [side * tilt, 0, 0],
        color,
      });
    }
  }
  const s = new Shape();
  s.moveTo(-b.d / 2, 0);
  s.lineTo(b.d / 2, 0);
  s.lineTo(0, pitch - 0.08);
  s.closePath();
  const gable = new ShapeGeometry(s);
  for (const end of [-1, 1]) {
    parts.push({
      geometry: gable,
      position: [b.x + (end * b.w) / 2 - end * 0.15, top, b.z],
      rotation: [0, Math.PI / 2, 0],
      color: pickOf(look.walls, b, 41),
    });
  }
  if (look.roof === 'snow') {
    // Dark eaves under the snow.
    for (const side of [-1, 1]) {
      parts.push({
        size: [len, 0.14, 0.2],
        position: [b.x, top + 0.02, b.z + side * (halfD - 0.1)],
        color: '#3f2a18',
      });
    }
  }
  if (look.roof !== 'thatch') {
    parts.push({
      size: [0.5, 1.4, 0.5],
      position: [b.x + b.w * 0.25, top + pitch * 0.75, b.z - halfD * 0.35],
      color: look.roof === 'snow' ? '#6f6c66' : '#7d6e66',
    });
  }
  return parts;
}

function flatRoofParts(b: Building): Part[] {
  const top = b.floor + WALL_HEIGHT + 0.08;
  const gap = 1.4 + seed(b.id, 9) * 2;
  const full = b.w + 0.4;
  const left = full * 0.55;
  const right = full - left - gap;
  const parts: Part[] = [
    {
      size: [left, 0.16, b.d + 0.4],
      position: [b.x - full / 2 + left / 2, top, b.z],
      color: '#6d7377',
    },
    { size: [0.1, 2.4, 0.1], position: [b.x - b.w / 3, top + 1.2, b.z], color: '#9aa0a4' },
  ];
  if (right > 0.3) {
    parts.push({
      size: [right, 0.16, b.d + 0.4],
      position: [b.x + full / 2 - right / 2, top, b.z],
      color: '#6d7377',
    });
  }
  if (b.kind === 'house') {
    // The field lab has a satellite dish.
    parts.push({
      geometry: new SphereGeometry(0.7, 10, 5, 0, Math.PI * 2, 0, Math.PI / 3).rotateX(-0.8),
      position: [b.x - b.w / 3, top + 2.4, b.z],
      color: '#e2e6e8',
    });
  }
  return parts;
}

/** Adobe: a thick flat roof with a low wall around it and wooden beams sticking out. */
function adobeRoofParts(b: Building): Part[] {
  const look = lookOf(b);
  const top = b.floor + WALL_HEIGHT;
  const wall = pickOf(look.walls, b, 40);
  const parts: Part[] = [
    { size: [b.w + 0.2, 0.3, b.d + 0.2], position: [b.x, top + 0.15, b.z], color: wall },
  ];
  for (const side of [-1, 1]) {
    parts.push(
      {
        size: [b.w + 0.2, 0.4, 0.2],
        position: [b.x, top + 0.5, b.z + side * (b.d / 2)],
        color: wall,
      },
      {
        size: [0.2, 0.4, b.d + 0.2],
        position: [b.x + side * (b.w / 2), top + 0.5, b.z],
        color: wall,
      },
    );
  }
  for (let i = 0; i < 5; i++) {
    parts.push({
      geometry: new CylinderGeometry(0.09, 0.09, b.d + 1, 6).rotateX(Math.PI / 2),
      position: [b.x - b.w / 2 + 0.6 + i * ((b.w - 1.2) / 4), top - 0.1, b.z],
      color: '#6b4a2b',
    });
  }
  return parts;
}

/** Cave: a heap of rocks over the room. */
function rockRoofParts(b: Building): Part[] {
  const look = lookOf(b);
  const top = b.floor + WALL_HEIGHT;
  const parts: Part[] = [];
  for (let i = 0; i < 7; i++) {
    const r = 1.4 + seed(b.id, 60 + i) * 1.1;
    const a = (i / 7) * Math.PI * 2;
    const k = i === 0 ? 0 : 0.6;
    parts.push({
      geometry: new DodecahedronGeometry(r, 0).scale(1, 0.6, 1),
      position: [
        b.x + Math.cos(a) * (b.w / 2) * k,
        top + r * 0.3,
        b.z + Math.sin(a) * (b.d / 2) * k,
      ],
      color: pickOf(look.roofColors, b, 70 + i),
    });
  }
  return parts;
}

/** Hangar: a round tin roof. */
function archRoofParts(b: Building): Part[] {
  const look = lookOf(b);
  const top = b.floor + WALL_HEIGHT;
  const r = b.d / 2 + 0.3;
  const parts: Part[] = [
    {
      geometry: new CylinderGeometry(r, r, b.w + 0.6, 14, 1, true, -Math.PI / 2, Math.PI).rotateZ(
        Math.PI / 2,
      ),
      position: [b.x, top - 0.2, b.z],
      color: pickOf(look.roofColors, b, 3),
    },
  ];
  // Ribs over the tin.
  for (let i = 0; i < 4; i++) {
    parts.push({
      geometry: new TorusGeometry(r + 0.03, 0.05, 4, 12, Math.PI).rotateY(Math.PI / 2),
      position: [b.x - b.w / 2 + i * (b.w / 3), top - 0.2, b.z],
      color: '#5a6250',
    });
  }
  // Half-round ends.
  for (const end of [-1, 1]) {
    parts.push({
      geometry: new CircleGeometry(r, 14, 0, Math.PI).rotateY(Math.PI / 2),
      position: [b.x + end * (b.w / 2 + 0.29), top - 0.2, b.z],
      color: pickOf(look.walls, b, 41),
    });
  }
  return parts;
}

function roofParts(b: Building): Part[] {
  if (b.decay === 'half') {
    // A cave keeps some of its rocks at the back; other roofs are down to their rafters.
    if (lookOf(b).roof === 'rock') {
      return rockRoofParts(b).filter((p) => (p.position[2] - b.z) * b.doorSide < 0.5);
    }
    return rafterParts(b);
  }
  switch (lookOf(b).roof) {
    case 'flat':
      return flatRoofParts(b);
    case 'thatch':
      return gableRoofParts(b, 2.4, false);
    case 'snow':
      return gableRoofParts(b, 2.1, false);
    case 'adobe':
      return adobeRoofParts(b);
    case 'rock':
      return rockRoofParts(b);
    case 'arch':
      return archRoofParts(b);
    case 'gable':
      return gableRoofParts(b, ROOF_PITCH, true);
  }
}

function fadeRoof(material: MeshStandardMaterial, mesh: Mesh | null, target: number, dt: number) {
  material.opacity += (target - material.opacity) * Math.min(1, dt * 6);
  material.depthWrite = material.opacity > 0.95;
  if (mesh) mesh.visible = material.opacity > 0.04;
}

/** The roof fades away while the hero is inside, so the camera can look in from above. */
function Roof({ b }: { b: Building }) {
  const geometry = useMemo(() => mergeParts(roofParts(b)), [b]);
  const material = useMemo(() => {
    const m = new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      transparent: true,
      side: DoubleSide,
    });
    m.onBeforeCompile = applySeeThrough;
    return m;
  }, []);
  const ref = useRef<Mesh>(null);
  useFrame((_, dt) => {
    fadeRoof(material, ref.current, frameState.insideBuilding === b.id ? 0 : 1, dt);
  });
  return <mesh ref={ref} geometry={geometry} material={material} castShadow receiveShadow />;
}

export function BuildingView({ b }: { b: Building }) {
  const walls = useMemo(() => mergeParts(wallParts(b)), [b]);
  return (
    <group>
      <mesh geometry={walls} material={wallMaterial} castShadow receiveShadow />
      {hasRoof(b) && <Roof b={b} />}
    </group>
  );
}

const boxGeometry = (full: boolean, gold: boolean) =>
  mergeParts([
    {
      size: [0.9, 0.6, 0.6],
      position: [0, 0.3, 0],
      color: gold ? '#d9a520' : full ? '#9c6b34' : '#5e4630',
    },
    {
      size: [0.92, 0.12, 0.62],
      position: [0, 0.3, 0],
      color: gold ? '#fff2a8' : full ? '#3aa35c' : '#3d3d3d',
    },
    {
      size: [0.92, 0.06, 0.62],
      position: [0, full ? 0.63 : 0.75, full ? 0 : -0.28],
      rotation: [full ? 0 : -1.1, 0, 0],
      color: gold ? '#f0c040' : full ? '#b07b40' : '#5e4630',
    },
  ]);
const BOX_FULL = boxGeometry(true, false);
const BOX_EMPTY = boxGeometry(false, false);
const GOLD_FULL = boxGeometry(true, true);
const GOLD_EMPTY = boxGeometry(false, true);
const goldMaterial = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.3,
  metalness: 0.6,
  emissive: '#ffb000',
  emissiveIntensity: 0.35,
});

export function BoxView({ spot, full, ground }: { spot: BoxSpot; full: boolean; ground: number }) {
  const geometry = spot.gold ? (full ? GOLD_FULL : GOLD_EMPTY) : full ? BOX_FULL : BOX_EMPTY;
  return (
    <group position={[spot.x, ground, spot.z]}>
      <mesh geometry={geometry} material={spot.gold ? goldMaterial : propMaterial} castShadow />
      {full && (
        <mesh position={[0, 0.85, 0]}>
          <octahedronGeometry args={[spot.gold ? 0.18 : 0.13]} />
          <meshStandardMaterial
            color={spot.gold ? '#fff2a8' : '#7dff9a'}
            emissive={spot.gold ? '#ffc020' : '#3dff6a'}
            emissiveIntensity={spot.gold ? 3 : 2.5}
          />
        </mesh>
      )}
    </group>
  );
}

const DEBRIS = mergeParts([
  ...[0, 1, 2, 3].map((i): Part => ({
    size: [1.3, 0.07, 0.22],
    position: [(i - 1.5) * 0.12, 0.08 + i * 0.07, (i % 2) * 0.1],
    rotation: [0, i * 0.7, (i % 2) * 0.15],
    color: i % 2 ? '#a0703c' : '#8a5f33',
  })),
  {
    geometry: new TorusGeometry(0.18, 0.06, 6, 12),
    position: [0.35, 0.35, -0.15],
    rotation: [0.4, 0.3, 0.2],
    color: '#9aa1a8',
  },
]);

/** A pile of old planks and scrap metal that can be taken apart. */
export function DebrisView({ spot, ground }: { spot: DebrisSpot; ground: number }) {
  return (
    <group position={[spot.x, ground, spot.z]} rotation={[0, seed(spot.id, 1) * 6, 0]}>
      <mesh geometry={DEBRIS} material={propMaterial} castShadow />
      <mesh position={[0, 0.75, 0]}>
        <octahedronGeometry args={[0.1]} />
        <meshStandardMaterial color="#ffd27a" emissive="#ffae2a" emissiveIntensity={2.5} />
      </mesh>
    </group>
  );
}

const FLASK_TABLE = mergeParts([
  { size: [1.3, 0.08, 0.8], position: [0, 0.82, 0], color: '#d8dedb' },
  ...[-0.55, 0.55].flatMap((dx) =>
    [-0.32, 0.32].map((dz): Part => ({
      size: [0.07, 0.82, 0.07],
      position: [dx, 0.41, dz],
      color: '#8a9390',
    })),
  ),
  // A stand that holds the flask, and old tubes.
  { size: [0.5, 0.06, 0.5], position: [0, 0.89, 0], color: '#5d6663' },
  { size: [0.08, 0.3, 0.08], position: [0.42, 1.0, 0.2], color: '#cfe9df' },
  { size: [0.08, 0.24, 0.08], position: [0.5, 0.97, -0.15], color: '#cfe9df' },
]);
const flaskGlass = new MeshStandardMaterial({
  color: '#d8fff0',
  transparent: true,
  opacity: 0.32,
  roughness: 0.05,
  metalness: 0.1,
  depthWrite: false,
});
const brokenGlass = new MeshStandardMaterial({ color: '#c8e6da', roughness: 0.3 });
const FLASK_BODY = new CylinderGeometry(0.24, 0.24, 0.62, 16, 1, true);
const FLASK_TOP = new SphereGeometry(0.24, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const FLASK_NECK = new CylinderGeometry(0.08, 0.1, 0.18, 10);
const FLASK_CAP = new CylinderGeometry(0.11, 0.11, 0.06, 10);
const LIQUID = new CylinderGeometry(0.21, 0.21, 0.5, 14);
const BUBBLE = new SphereGeometry(0.025, 6, 4);
/** A tiny dinosaur asleep in the liquid: a body, a head and a tail. */
const SLEEPER = mergeParts([
  { size: [0.16, 0.1, 0.09], position: [0, 0, 0], color: '#2c4a3a' },
  { size: [0.08, 0.07, 0.07], position: [0.1, 0.06, 0], color: '#2c4a3a' },
  {
    size: [0.12, 0.04, 0.04],
    position: [-0.12, -0.02, 0],
    rotation: [0, 0, 0.3],
    color: '#2c4a3a',
  },
]);
const sleeperMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });

/**
 * The flask of a lost lab on its table: green light, bubbles and a tiny dinosaur asleep inside.
 * Opened, it stands empty and dark with its top broken off.
 */
export function FlaskView({
  spot,
  ground,
  opened,
}: {
  spot: FlaskSpot;
  ground: number;
  opened: boolean;
}) {
  const liquid = useRef<MeshStandardMaterial>(null);
  const sleeper = useRef<Mesh>(null);
  const bubbles = useRef<(Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    if (opened) return;
    const t = clock.elapsedTime + seed(spot.id, 3) * 10;
    if (liquid.current) liquid.current.emissiveIntensity = 1.0 + Math.sin(t * 2) * 0.3;
    if (sleeper.current) {
      sleeper.current.position.y = 1.2 + Math.sin(t * 0.9) * 0.03;
      sleeper.current.rotation.y = t * 0.3;
    }
    bubbles.current.forEach((m, i) => {
      if (!m) return;
      const k = (t * 0.35 + i / 5) % 1;
      m.position.set(Math.sin(i * 2.1) * 0.12, 0.98 + k * 0.45, Math.cos(i * 2.1) * 0.12);
    });
  });
  return (
    <group position={[spot.x, ground, spot.z]} rotation={[0, seed(spot.id, 2) * 0.6 - 0.3, 0]}>
      <mesh geometry={FLASK_TABLE} material={propMaterial} castShadow receiveShadow />
      {opened ? (
        <>
          <mesh
            geometry={FLASK_BODY}
            material={brokenGlass}
            position={[0, 1.08, 0]}
            scale={[1, 0.5, 1]}
          />
          {[0, 1, 2].map((i) => (
            <mesh
              key={i}
              position={[0.3 + i * 0.12, 0.88, -0.2 + i * 0.15]}
              rotation={[0, i, 0]}
              material={brokenGlass}
            >
              <boxGeometry args={[0.12, 0.02, 0.08]} />
            </mesh>
          ))}
        </>
      ) : (
        <>
          <mesh geometry={LIQUID} position={[0, 1.17, 0]}>
            <meshStandardMaterial
              ref={liquid}
              color="#5dffa8"
              emissive="#2dff8a"
              emissiveIntensity={1.0}
              transparent
              opacity={0.8}
            />
          </mesh>
          <mesh
            ref={sleeper}
            geometry={SLEEPER}
            material={sleeperMaterial}
            position={[0, 1.2, 0]}
          />
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh
              key={i}
              ref={(m) => {
                bubbles.current[i] = m;
              }}
              geometry={BUBBLE}
            >
              <meshStandardMaterial color="#eafff4" emissive="#aaffd0" emissiveIntensity={0.9} />
            </mesh>
          ))}
          <mesh geometry={FLASK_BODY} material={flaskGlass} position={[0, 1.23, 0]} />
          <mesh geometry={FLASK_TOP} material={flaskGlass} position={[0, 1.54, 0]} />
          <mesh geometry={FLASK_NECK} material={flaskGlass} position={[0, 1.83, 0]} />
          <mesh geometry={FLASK_CAP} position={[0, 1.94, 0]}>
            <meshStandardMaterial color="#3f9a6a" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 2.25, 0]}>
            <octahedronGeometry args={[0.13]} />
            <meshStandardMaterial color="#7dff9a" emissive="#3dff6a" emissiveIntensity={1.2} />
          </mesh>
        </>
      )}
    </group>
  );
}
