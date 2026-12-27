import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  SphereGeometry,
  MeshStandardMaterial,
  TorusGeometry,
  type Mesh,
} from 'three';

import {
  WALL_HEIGHT,
  fallenSide,
  hasRoof,
  type BoxSpot,
  type Building,
  type DebrisSpot,
  type FlaskSpot,
} from '@/game/world3d/chunk';

import {
  ancientExtras,
  domeTop,
  doorway,
  flagstones,
  niche,
  stoneBeams,
  STONES,
  stoneWall,
  templeTop,
  tintStone,
  openTop,
} from './ancientParts';
import { frameState } from './frameState';
import { mergeParts, type Part } from './mergeParts';
import { designRuin } from './ruinDesign';
import {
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

const lookOf = (b: Building): Look => (b.kind === 'lab' ? LAB_LOOK : CENTER_LOOK);

/** An ancient stone ruin (every old house): blocks, niches, a doorway, columns, carvings. */
function ancientWallParts(b: Building): Part[] {
  const design = designRuin(b.id, b.style, b.decay);
  const stone = tintStone(STONES[b.style], design);
  const g = b.floor;
  const parts: Part[] = [...flagstones(b, stone)];
  b.walls.forEach((w, i) => {
    parts.push(...stoneWall(b, w, i, stone, design.masonry));
  });
  for (const side of [-1, 1]) {
    const wx = b.x + (side * b.w) / 2;
    if (!wallCovers(b, wx + side * -0.15, b.z, 0.7) || wallTop(b, wx, b.z, 7000 + side) < 2.1)
      continue;
    parts.push(...niche(wx, g + 1.25, b.z + (b.doorSide * b.d) / 6, false, stone));
  }
  parts.push(...doorway(b, stone, design), ...ancientExtras(b, stone, design));
  parts.push(...overgrowth(b, stone.blocks[0] ?? '#8f8f84'));
  return parts;
}

/** What is left of an ancient roof: stone beams and slabs, or the jungle temple's steps. */
function ancientRoofParts(b: Building): Part[] {
  const design = designRuin(b.id, b.style, b.decay);
  const stone = tintStone(STONES[b.style], design);
  if (b.style === 'cave') {
    const rocks = rockRoofParts(b);
    return b.decay === 'half'
      ? rocks.filter((p) => (p.position[2] - b.z) * b.doorSide < 0.5)
      : rocks;
  }
  switch (design.top) {
    case 'temple':
      return templeTop(b, stone);
    case 'dome':
      return domeTop(b, stone);
    case 'open':
      return openTop(b, stone);
    case 'beams':
      return stoneBeams(b, stone);
  }
}

function wallParts(b: Building): Part[] {
  if (b.kind === 'house') return ancientWallParts(b);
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
  if (b.kind === 'lab') parts.push(...labExtras(b));
  parts.push(...overgrowth(b, pickOf(look.walls, b, 40)));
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

/** Cave: a heap of rocks over the room. */
function rockRoofParts(b: Building): Part[] {
  const look = { roofColors: STONES[b.style].blocks };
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

function roofParts(b: Building): Part[] {
  if (b.kind === 'house') return ancientRoofParts(b);
  // Centres and lost labs: a broken flat concrete roof.
  return b.decay === 'half' ? rafterParts(b) : flatRoofParts(b);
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
    // One pass: three draws a see-through two-sided thing twice (back, then front) and works out
    // its shader again each time, for every roof in view and every frame.
    m.forceSinglePass = true;
    return m;
  }, []);
  const ref = useRef<Mesh>(null);
  useFrame((_, dt) => {
    fadeRoof(material, ref.current, frameState.insideBuilding === b.id ? 0 : 1, dt);
  });
  return (
    <mesh
      ref={ref}
      geometry={geometry}
      material={material}
      castShadow
      receiveShadow
      matrixAutoUpdate={false}
    />
  );
}

export function BuildingView({ b }: { b: Building }) {
  const walls = useMemo(() => mergeParts(wallParts(b)), [b]);
  return (
    <group>
      <mesh
        geometry={walls}
        material={wallMaterial}
        castShadow
        receiveShadow
        matrixAutoUpdate={false}
      />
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
