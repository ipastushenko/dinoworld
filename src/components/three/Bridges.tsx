import { useMemo } from 'react';

import type { Bridge } from '@/game/world3d/bridges';
import { WATER_LEVEL } from '@/game/world3d/noise';

import { mergeParts, type Part } from './mergeParts';

/** The road over a river is held at this height: the deck lies on it. */
const DECK_Y = WATER_LEVEL + 0.8;
const WIDTH = 4.2;

interface BridgePart {
  size: [number, number, number];
  at: [number, number, number];
  color: string;
}

/** The parts of one bridge, along +z, the deck's top at 0. */
function bridgeParts(length: number): BridgePart[] {
  const parts: BridgePart[] = [];
  const half = length / 2;
  const planks = Math.max(2, Math.round(length / 0.55));
  for (let i = 0; i < planks; i++) {
    const z = -half + (i + 0.5) * (length / planks);
    parts.push({
      size: [WIDTH, 0.12, (length / planks) * 0.92],
      at: [0, -0.01, z],
      color: i % 3 === 0 ? '#7a5a38' : i % 3 === 1 ? '#8b6a45' : '#836240',
    });
  }
  for (const side of [-1, 1]) {
    // Beams under the planks, piles down into the water, posts and a hand rail.
    parts.push({ size: [0.3, 0.3, length], at: [side * 1.5, -0.22, 0], color: '#5e4329' });
    parts.push({ size: [0.12, 0.12, length], at: [side * 2.0, 1.0, 0], color: '#6d4e30' });
    parts.push({ size: [0.08, 0.08, length], at: [side * 2.0, 0.55, 0], color: '#6d4e30' });
    const posts = Math.max(2, Math.round(length / 2.4) + 1);
    for (let i = 0; i < posts; i++) {
      const z = -half + (i * length) / (posts - 1);
      parts.push({ size: [0.16, 1.1, 0.16], at: [side * 2.0, 0.5, z], color: '#5e4329' });
      if (i % 2 === 0)
        parts.push({ size: [0.32, 2.6, 0.32], at: [side * 1.7, -1.35, z], color: '#4e3822' });
    }
  }
  return parts;
}

/** Every bridge of the world in one geometry: one draw call for all of them. */
export function Bridges({ bridges }: { bridges: readonly Bridge[] }) {
  const geometry = useMemo(() => {
    const parts: Part[] = [];
    for (const b of bridges) {
      const cos = Math.cos(b.angle);
      const sin = Math.sin(b.angle);
      for (const p of bridgeParts(b.length)) {
        const [lx, ly, lz] = p.at;
        parts.push({
          size: p.size,
          color: p.color,
          position: [b.x + lx * cos + lz * sin, DECK_Y + 0.05 + ly, b.z - lx * sin + lz * cos],
          rotation: [0, b.angle, 0],
        });
      }
    }
    return mergeParts(parts);
  }, [bridges]);
  if (bridges.length === 0) return null;
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={0.9} />
    </mesh>
  );
}
