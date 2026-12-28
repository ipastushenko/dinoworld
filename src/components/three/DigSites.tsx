import { useEffect, useMemo } from 'react';
import {
  CylinderGeometry,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';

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

const BONE = '#e6dcc2';
const BONE_OLD = '#cfc19c';
const CLAY = '#b4643a';
const CLAY_DARK = '#8e4a2b';
const STONE = '#9a978f';
const STONE_DARK = '#6f6c66';
const CRATE = '#9c7448';
const CRATE_DARK = '#7a5733';
const MESH = '#c9c2ae';
const BRISTLE = '#3b2f25';
const SIGN = '#d9c49a';

// Low shapes shared by every site (merged into the one drawing, so they cost no draw calls).
const SHAFT = new CylinderGeometry(0.09, 0.11, 1.3, 6);
const KNOB = new SphereGeometry(0.16, 6, 4);
const RIB = new CylinderGeometry(0.04, 0.05, 1.1, 5);
const SPINE = new CylinderGeometry(0.15, 0.15, 0.16, 7);
const RING = new TorusGeometry(0.32, 0.035, 4, 12);
const MESH_DISC = new CylinderGeometry(0.31, 0.31, 0.01, 12);
const SHELL = new TorusGeometry(0.14, 0.045, 4, 10);

/** A square of earth `half` across each way that follows the ground, `lift` above it. */
function earth(half: number, g: (dx: number, dz: number) => number, lift: number) {
  const n = 6;
  const plane = new PlaneGeometry(half * 2, half * 2, n, n).rotateX(-Math.PI / 2);
  const pos = plane.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setY(i, g(pos.getX(i), pos.getZ(i)) + lift);
  plane.computeVertexNormals();
  return plane;
}

/** A number from 0 to 1 for this site and this thing: the same every time. */
const dice = (id: number, k: number) => {
  const v = Math.sin(id * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Old things lying round a dig: bones sticking out of the earth (a long bone, a row of ribs,
 * a skull and some vertebrae, some of them in the pit itself), broken pots, a stone with a
 * shell in it, a crate of finds with a sieve against it, brushes and a small sign.
 */
function antiquityParts(site: DigSite, g: (dx: number, dz: number) => number): Part[] {
  const { x, z } = site;
  const parts: Part[] = [];
  // Each site turns its things a little by its own angle, so no two look alike (each thing
  // keeps its own side: the heaps and the shovel at angle 0, the flag at 3.9).
  const turn = (dice(site.id, 0) - 0.5) * 0.7;
  const at = (r: number, a: number): [number, number] => [
    Math.cos(a + turn) * r,
    Math.sin(a + turn) * r,
  ];

  // A long bone, half in the earth, leaning out of the pit.
  {
    const [dx, dz] = at(0.55, 0.4);
    const h = g(dx, dz);
    const lean = 0.9;
    const yaw = turn + 0.4;
    const ex = Math.cos(yaw) * Math.sin(lean) * 0.65;
    const ez = Math.sin(yaw) * Math.sin(lean) * 0.65;
    parts.push(
      {
        geometry: SHAFT,
        position: [x + dx, h + 0.12, z + dz],
        rotation: [0, -yaw, lean],
        color: BONE,
      },
      {
        geometry: KNOB,
        position: [x + dx + ex, h + 0.12 + Math.cos(lean) * 0.65, z + dz + ez],
        color: BONE,
      },
      {
        geometry: KNOB,
        position: [x + dx + ex * 0.85, h + 0.16 + Math.cos(lean) * 0.65, z + dz + ez * 0.85 + 0.13],
        color: BONE,
      },
    );
  }
  // A row of ribs curving out of the floor of the pit.
  for (let i = 0; i < 4; i++) {
    const [dx, dz] = at(0.75, 2.4 + i * 0.3);
    parts.push({
      geometry: RIB,
      position: [x + dx, g(dx, dz) + 0.25, z + dz],
      rotation: [0.5, turn + 2.4 + i * 0.3, 0.35],
      color: i % 2 ? BONE_OLD : BONE,
    });
  }
  // A skull and a few vertebrae just outside the rope, half in the grass.
  {
    const [dx, dz] = at(HALF + 0.6, 3.2);
    const h = g(dx, dz);
    // The skull lies along the rope: a worn head with a long snout, two eye holes, the jaw
    // still half in the earth and a few teeth showing.
    const face = turn + 3.2 + Math.PI / 2;
    const fx = Math.cos(face);
    const fz = Math.sin(face);
    const put = (u: number, v: number, y: number): [number, number, number] => [
      x + dx + fx * u - fz * v,
      h + y,
      z + dz + fz * u + fx * v,
    ];
    const yaw: [number, number, number] = [0, -face, 0];
    parts.push(
      {
        block: site.id + 5,
        size: [0.6, 0.5, 0.56],
        position: put(0, 0, 0.2),
        rotation: yaw,
        color: BONE,
      },
      {
        block: site.id + 6,
        size: [0.62, 0.3, 0.38],
        position: put(0.55, 0, 0.13),
        rotation: [0, -face, -0.08],
        color: BONE,
      },
      { size: [0.17, 0.15, 0.05], position: put(0.1, 0.27, 0.3), rotation: yaw, color: STONE_DARK },
      {
        size: [0.17, 0.15, 0.05],
        position: put(0.1, -0.27, 0.3),
        rotation: yaw,
        color: STONE_DARK,
      },
      { size: [0.06, 0.06, 0.05], position: put(0.8, 0.12, 0.2), rotation: yaw, color: STONE_DARK },
      {
        size: [0.06, 0.06, 0.05],
        position: put(0.8, -0.12, 0.2),
        rotation: yaw,
        color: STONE_DARK,
      },
      { size: [0.85, 0.1, 0.42], position: put(0.35, 0, 0.01), rotation: yaw, color: BONE_OLD },
    );
    for (let t = 0; t < 4; t++)
      for (const side of [-1, 1])
        parts.push({
          size: [0.05, 0.12, 0.05],
          position: put(0.38 + t * 0.12, side * 0.16, 0.04),
          rotation: yaw,
          color: BONE,
        });
    for (let i = 0; i < 3; i++) {
      const [vx, vz] = at(HALF + 1.1 + i * 0.3, 3.2 + 0.1 * i);
      parts.push({
        geometry: SPINE,
        position: [x + vx, g(vx, vz) + 0.04, z + vz],
        rotation: [Math.PI / 2, 0, turn + 3.2 + 0.3 * i],
        color: BONE_OLD,
      });
    }
  }
  // Broken pots: curved sherds of red clay on the earth heaps' side.
  for (let i = 0; i < 4; i++) {
    const [dx, dz] = at(HALF + 0.35 + dice(site.id, i + 1) * 0.6, 4.9 + i * 0.3);
    parts.push({
      size: [0.3 + 0.12 * dice(site.id, i + 9), 0.04, 0.22],
      position: [x + dx, g(dx, dz) + 0.02, z + dz],
      rotation: [0.2 * (i - 1.5), turn + i * 1.3, 0.25],
      color: i % 2 ? CLAY : CLAY_DARK,
    });
  }
  // A flat stone with a shell (an ammonite) pressed into it.
  {
    const [dx, dz] = at(HALF + 0.8, 1.5);
    const h = g(dx, dz);
    parts.push(
      {
        block: site.id + 11,
        size: [0.85, 0.22, 0.65],
        position: [x + dx, h + 0.06, z + dz],
        rotation: [0, turn, 0],
        color: STONE,
      },
      {
        geometry: SHELL,
        position: [x + dx, h + 0.19, z + dz],
        rotation: [Math.PI / 2, 0, 0],
        color: STONE_DARK,
      },
    );
  }
  // A crate of finds with a sieve leaning on it, and two brushes on its lid.
  {
    const [dx, dz] = at(HALF + 0.9, 2.45);
    const h = g(dx, dz);
    const cx = x + dx;
    const cz = z + dz;
    const yaw = turn + 2.45;
    parts.push(
      { size: [0.7, 0.4, 0.5], position: [cx, h + 0.2, cz], rotation: [0, -yaw, 0], color: CRATE },
      {
        size: [0.72, 0.05, 0.08],
        position: [cx, h + 0.3, cz],
        rotation: [0, -yaw, 0],
        color: CRATE_DARK,
      },
      {
        size: [0.72, 0.05, 0.08],
        position: [cx, h + 0.12, cz],
        rotation: [0, -yaw, 0],
        color: CRATE_DARK,
      },
      // Bones in the open crate.
      { geometry: KNOB, position: [cx, h + 0.42, cz], color: BONE },
      {
        size: [0.4, 0.06, 0.07],
        position: [cx, h + 0.42, cz],
        rotation: [0, -yaw + 0.5, 0],
        color: BONE_OLD,
      },
    );
    const sx = cx + Math.cos(yaw) * 0.5;
    const sz = cz + Math.sin(yaw) * 0.5;
    parts.push(
      {
        geometry: RING,
        position: [sx, h + 0.32, sz],
        rotation: [0.35, -yaw + Math.PI / 2, 0],
        color: CRATE_DARK,
      },
      {
        geometry: MESH_DISC,
        position: [sx, h + 0.32, sz],
        rotation: [Math.PI / 2 + 0.35, 0, -yaw + Math.PI / 2],
        color: MESH,
      },
    );
    // Two brushes beside the crate.
    for (let i = 0; i < 2; i++) {
      const bx = cx - Math.sin(yaw) * (0.42 + i * 0.12);
      const bz = cz + Math.cos(yaw) * (0.42 + i * 0.12);
      parts.push(
        {
          size: [0.26, 0.03, 0.03],
          position: [bx, g(bx - x, bz - z) + 0.03, bz],
          rotation: [0, -yaw + i * 0.4, 0],
          color: HANDLE,
        },
        {
          size: [0.08, 0.05, 0.06],
          position: [
            bx + Math.cos(yaw + i * 0.4) * 0.16,
            g(bx - x, bz - z) + 0.03,
            bz + Math.sin(yaw + i * 0.4) * 0.16,
          ],
          rotation: [0, -yaw + i * 0.4, 0],
          color: BRISTLE,
        },
      );
    }
  }
  // A small sign on a post by the rope.
  {
    const [dx, dz] = at(HALF + 0.3, 4.45);
    const h = g(dx, dz);
    parts.push(
      { size: [0.06, 0.8, 0.06], position: [x + dx, h + 0.4, z + dz], color: STAKE },
      {
        size: [0.5, 0.3, 0.04],
        position: [x + dx, h + 0.82, z + dz],
        rotation: [0, -(turn + 4.45) + Math.PI / 2, 0],
        color: SIGN,
      },
    );
  }
  return parts;
}

/** One dig site: stakes and a rope round a dug square, heaps of earth, a shovel and a flag. */
function digSiteParts(site: DigSite, height: (x: number, z: number) => number): Part[] {
  const { x, z } = site;
  const g = (dx: number, dz: number) => height(x + dx, z + dz);
  // The dug earth lies on the ground like a blanket, on a slope too (no box standing out of
  // the hill), with the darker middle a little above it.
  const parts: Part[] = [
    { geometry: earth(HALF * 0.9, g, 0.05), position: [x, 0, z], color: DIRT_LIGHT },
    { geometry: earth(HALF * 0.55, g, 0.08), position: [x, 0, z], color: DIRT },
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
  return [...parts, ...antiquityParts(site, g)];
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
