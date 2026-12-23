import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  DoubleSide,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  TorusGeometry,
  type Mesh,
} from 'three';

import { WALL_HEIGHT, type BoxSpot, type Building, type DebrisSpot } from '@/game/world3d/chunk';

import { frameState } from './frameState';
import { mergeParts, type Part } from './mergeParts';
import { applySeeThrough } from './seeThrough';
import { hash } from './util';

const HOUSE_WALL = ['#b9a88c', '#a89a80', '#c4b393', '#9e8f78'];
const CENTER_WALL = ['#9aa3a8', '#8d969b', '#a3a9a0'];
const ROOF_COLORS = ['#8a3b2e', '#6e4a3a', '#5d5d66', '#7a5a2f'];
const ROOF_PITCH = 1.7;
const EAVE = 0.45;

const wallMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
const propMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

function seed(id: string, salt: number): number {
  let h = salt;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100003;
  return hash(h, salt);
}

function wallParts(b: Building): Part[] {
  const palette = b.kind === 'center' ? CENTER_WALL : HOUSE_WALL;
  const ground = b.floor;
  const doorZ = b.z + (b.doorSide * b.d) / 2;
  const parts: Part[] = [
    {
      size: [b.w - 0.2, 0.06, b.d - 0.2],
      position: [b.x, ground + 0.03, b.z],
      color: b.kind === 'center' ? '#6f7478' : '#7a6248',
    },
  ];
  b.walls.forEach((w, i) => {
    parts.push({
      size: [w.maxX - w.minX, WALL_HEIGHT, w.maxZ - w.minZ],
      position: [(w.minX + w.maxX) / 2, ground + WALL_HEIGHT / 2, (w.minZ + w.maxZ) / 2],
      color: palette[Math.floor(seed(b.id, i + 40) * palette.length)] ?? '#b9ad96',
    });
  });
  for (const side of [-1, 1]) {
    // Windows: dark glass in a wooden frame.
    parts.push(
      {
        size: [0.34, 1.0, 1.3],
        position: [b.x + (side * b.w) / 2, ground + 1.5, b.z],
        color: '#5a3d22',
      },
      {
        size: [0.38, 0.8, 1.1],
        position: [b.x + (side * b.w) / 2, ground + 1.5, b.z],
        color: '#26303a',
      },
    );
  }
  parts.push({
    size: [2.1, 0.25, 0.4],
    position: [b.kind === 'center' ? b.x - b.w / 4 : b.x, ground + 2.15, doorZ],
    color: b.kind === 'center' ? '#e5b22a' : '#5a3d22',
  });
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
  return parts;
}

function gableRoofParts(b: Building): Part[] {
  const color = ROOF_COLORS[Math.floor(seed(b.id, 3) * ROOF_COLORS.length)] ?? '#8a3b2e';
  const halfD = b.d / 2 + EAVE;
  const slope = Math.hypot(halfD, ROOF_PITCH);
  const tilt = Math.atan2(ROOF_PITCH, halfD);
  const len = b.w + EAVE * 2;
  const panels = 4;
  // One panel may be missing: an old broken roof.
  const hole = seed(b.id, 5) < 0.8 ? Math.floor(seed(b.id, 7) * panels * 2) : -1;
  const top = b.floor + WALL_HEIGHT;
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < panels; i++) {
      if ((side === -1 ? i : panels + i) === hole) continue;
      parts.push({
        size: [len / panels - 0.04, 0.12, slope],
        position: [
          b.x - len / 2 + (len / panels) * (i + 0.5),
          top + ROOF_PITCH / 2 - 0.02,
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
  s.lineTo(0, ROOF_PITCH - 0.08);
  s.closePath();
  const gable = new ShapeGeometry(s);
  for (const end of [-1, 1]) {
    parts.push({
      geometry: gable,
      position: [b.x + (end * b.w) / 2 - end * 0.15, top, b.z],
      rotation: [0, Math.PI / 2, 0],
      color: '#a08a6c',
    });
  }
  parts.push({
    size: [0.5, 1.4, 0.5],
    position: [b.x + b.w * 0.25, top + ROOF_PITCH * 0.75, b.z - halfD * 0.35],
    color: '#7d6e66',
  });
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
  return parts;
}

function fadeRoof(material: MeshStandardMaterial, mesh: Mesh | null, target: number, dt: number) {
  material.opacity += (target - material.opacity) * Math.min(1, dt * 6);
  material.depthWrite = material.opacity > 0.95;
  if (mesh) mesh.visible = material.opacity > 0.04;
}

/** The roof fades away while the hero is inside, so the camera can look in from above. */
function Roof({ b }: { b: Building }) {
  const geometry = useMemo(
    () => mergeParts(b.kind === 'house' ? gableRoofParts(b) : flatRoofParts(b)),
    [b],
  );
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
      <Roof b={b} />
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
