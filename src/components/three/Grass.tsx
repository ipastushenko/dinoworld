import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import { Color, Object3D, type InstancedMesh } from 'three';

import { worldRect, type FarmBuilding } from '@/game/farm/layout';
import type { Rect, Vec2 } from '@/game/world3d/geometry';
import { WATER_LEVEL } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { GRASS, grassMaterial } from './shapes';
import { hash } from './util';

const CELL = 0.7;
const MOVE_STEP = 6;
const COLORS = ['#7cbf4a', '#8bcb52', '#6eaf42', '#a2d05e'].map((c) => new Color(c));
const DENSITY = { meadow: 1, forest: 0.7, pine: 0.35, rocky: 0.12, lake: 0 } as const;
const dummy = new Object3D();
const GREEN = new Color('#6fae45');

/**
 * Grass tufts in a circle around the hero. Each world cell always gets the same tuft, so the
 * grass does not jump when the circle moves along with the hero.
 */
export function Grass({
  world,
  followRef,
  radius,
  farm,
}: {
  world: World;
  followRef: RefObject<Vec2>;
  radius: number;
  /** Farm buildings: no grass grows on pens, beds and ponds. */
  farm: readonly FarmBuilding[];
}) {
  const ref = useRef<InstancedMesh>(null);
  const placedAt = useRef<Vec2 | null>(null);
  const placedFarm = useRef<readonly FarmBuilding[] | null>(null);
  const max = useMemo(() => Math.ceil(Math.PI * (radius / CELL) ** 2), [radius]);
  const bare = useMemo<Rect[]>(
    () =>
      farm
        .filter((b) => b.kind !== 'tree' && b.kind !== 'flowers' && b.kind !== 'lantern')
        .map((b) => worldRect(world.landmarks.farm, b)),
    [farm, world],
  );

  useFrame(() => {
    const mesh = ref.current;
    const hero = followRef.current;
    const last = placedAt.current;
    const sameFarm = placedFarm.current === farm;
    if (!mesh || (sameFarm && last && Math.hypot(last.x - hero.x, last.z - hero.z) < MOVE_STEP))
      return;
    placedFarm.current = farm;
    const cx = Math.round(hero.x / MOVE_STEP) * MOVE_STEP;
    const cz = Math.round(hero.z / MOVE_STEP) * MOVE_STEP;
    placedAt.current = { x: cx, z: cz };
    let n = 0;
    const cells = Math.ceil(radius / CELL);
    for (let i = -cells; i <= cells && n < max; i++) {
      for (let j = -cells; j <= cells && n < max; j++) {
        const r2 = (i * i + j * j) / (cells * cells);
        if (r2 > 1) continue;
        // Thinner towards the edge, so the circle of grass has no sharp border.
        const fade = r2 < 0.4 ? 1 : 1 - (r2 - 0.4) / 0.6;
        const gx = Math.round(cx / CELL) + i;
        const gz = Math.round(cz / CELL) + j;
        const x = (gx + hash(gx, gz)) * CELL;
        const z = (gz + hash(gz, gx)) * CELL;
        const y = world.height(x, z);
        if (y < WATER_LEVEL + 0.9) continue;
        if (hash(gx * 3.1, gz * 7.7) > DENSITY[world.biome(x, z, y)] * fade) continue;
        if (world.roadDistance({ x, z }) < 2.3 || world.buildingAt({ x, z })) continue;
        if (bare.some((r) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ)) continue;
        const s = 0.45 + hash(gx, gz * 2.3) * 0.4;
        dummy.position.set(x, y - 0.05, z);
        dummy.rotation.set(0, hash(gx * 1.7, gz) * 6.3, 0);
        dummy.scale.set(s, s * (0.8 + hash(gz, gx * 5.1) * 0.6), s);
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        mesh.setColorAt(n, COLORS[Math.floor(hash(gx * 9.3, gz * 1.1) * COLORS.length)] ?? GREEN);
        n++;
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  });

  return (
    <instancedMesh
      ref={ref}
      args={[GRASS, grassMaterial, max]}
      receiveShadow
      frustumCulled={false}
    />
  );
}
