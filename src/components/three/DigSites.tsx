import { useEffect, useMemo } from 'react';
import { MeshStandardMaterial } from 'three';

import type { DigSite } from '@/game/arch';
import type { World } from '@/game/world3d/world';

import { mergeParts, type Part } from './mergeParts';

/**
 * The same kind of material as the ground and the walls (the boxes have their own flat
 * normals): no new shader when the first dig site comes into view.
 */
const DIG_MATERIAL = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });

const STAKE = '#8a6236';
const ROPE = '#e8d9a8';
const DIRT = '#6e4a2a';
const DIRT_LIGHT = '#8f6539';
const HANDLE = '#a3743f';
const BLADE = '#9aa0a6';
/** The flag says how hard the dig is: green, yellow, red. */
const FLAG = ['#4caf50', '#f2c14e', '#d9483b'] as const;
/** Half the side of the roped square. */
const HALF = 1.6;

/** One dig site: stakes and a rope round a dug square, heaps of earth, a shovel and a flag. */
function digSiteParts(site: DigSite, height: (x: number, z: number) => number): Part[] {
  const { x, z } = site;
  const g = (dx: number, dz: number) => height(x + dx, z + dz);
  const heights = [g(0, 0), g(-HALF, -HALF), g(HALF, -HALF), g(-HALF, HALF), g(HALF, HALF)];
  // The dug square stands on the highest corner and goes deep: on a slope it is not buried.
  const top = Math.max(...heights) + 0.05;
  const deep = top - Math.min(...heights) + 0.4;
  const parts: Part[] = [
    // The dug square and its darker middle.
    { size: [HALF * 1.8, deep, HALF * 1.8], position: [x, top - deep / 2, z], color: DIRT_LIGHT },
    { size: [HALF * 1.1, deep, HALF * 1.1], position: [x, top + 0.02 - deep / 2, z], color: DIRT },
  ];
  const corners: [number, number][] = [
    [-HALF, -HALF],
    [HALF, -HALF],
    [HALF, HALF],
    [-HALF, HALF],
  ];
  corners.forEach(([dx, dz], i) => {
    const h = g(dx, dz);
    parts.push({ size: [0.09, 0.9, 0.09], position: [x + dx, h + 0.4, z + dz], color: STAKE });
    const [nx, nz] = corners[(i + 1) % 4] ?? [dx, dz];
    const mx = (dx + nx) / 2;
    const mz = (dz + nz) / 2;
    const along = dx === nx;
    parts.push({
      size: along ? [0.03, 0.03, HALF * 2] : [HALF * 2, 0.03, 0.03],
      position: [x + mx, (h + g(nx, nz)) / 2 + 0.72, z + mz],
      color: ROPE,
    });
  });
  // Heaps of dug earth outside the rope.
  const heap = (dx: number, dz: number, s: number, k: number) =>
    parts.push({
      block: k,
      size: [s, s * 0.45, s * 0.8],
      position: [x + dx, g(dx, dz) + s * 0.12, z + dz],
      rotation: [0, k * 0.7, 0],
      color: DIRT,
    });
  heap(HALF + 0.8, 0.4, 0.9, site.id);
  heap(HALF + 0.5, -0.6, 0.6, site.id + 3);
  // The shovel stuck in a heap, leaning.
  const sx = x + HALF + 0.75;
  const sz = z + 0.3;
  const sh = g(HALF + 0.75, 0.3);
  parts.push(
    {
      size: [0.06, 1.1, 0.06],
      position: [sx, sh + 0.75, sz],
      rotation: [0, 0, 0.25],
      color: HANDLE,
    },
    {
      size: [0.28, 0.32, 0.04],
      position: [sx + 0.03, sh + 0.12, sz],
      rotation: [0, 0, 0.25],
      color: BLADE,
    },
    {
      size: [0.24, 0.05, 0.05],
      position: [sx - 0.15, sh + 1.3, sz],
      rotation: [0, 0, 0.25],
      color: HANDLE,
    },
  );
  // The flag on a tall pole, seen from afar.
  const fh = g(-HALF, -HALF);
  const fx = x - HALF - 0.3;
  const fz = z - HALF - 0.3;
  parts.push(
    { size: [0.06, 2.6, 0.06], position: [fx, fh + 1.3, fz], color: STAKE },
    {
      size: [0.7, 0.42, 0.03],
      position: [fx + 0.36, fh + 2.35, fz],
      color: FLAG[site.tier - 1] ?? FLAG[0],
    },
  );
  return parts;
}

/** All open dig sites as one drawing. */
export function DigSites({ world, sites }: { world: World; sites: readonly DigSite[] }) {
  // Only where the sites are matters, not their boards: the key keeps the shape between digs.
  const key = sites.map((s) => `${s.id}:${s.tier}`).join(',');
  const geometry = useMemo(
    () => mergeParts(sites.flatMap((s) => digSiteParts(s, world.height))),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the sites
    [key, world],
  );
  useEffect(
    () => () => {
      geometry.dispose();
    },
    [geometry],
  );
  if (sites.length === 0) return null;
  return (
    <mesh geometry={geometry} material={DIG_MATERIAL} castShadow receiveShadow name="dig-sites" />
  );
}
