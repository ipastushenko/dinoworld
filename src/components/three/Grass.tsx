import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Color, InstancedBufferAttribute, Object3D, type InstancedMesh } from 'three';

import { worldRect, type FarmBuilding } from '@/game/farm/layout';
import type { Rect, Vec2 } from '@/game/world3d/geometry';
import type { World } from '@/game/world3d/world';

import { forEachTuft, ringCapacity, ringRows, type GrassRing } from './grassCells';
import { GRASS, GRASS_FAR, grassFarMaterial, grassMaterial } from './shapes';

const COLORS = ['#7cbf4a', '#8bcb52', '#6eaf42', '#a2d05e'].map((c) => new Color(c));
const GREEN = new Color('#6fae45');
/** A new layout is spread over this many frames, so running never stutters. */
const FRAMES_PER_LAYOUT = 6;
const dummy = new Object3D();

interface Layout {
  center: Vec2;
  row: number;
  count: number;
  matrices: Float32Array;
  colors: Float32Array;
}

/**
 * One ring of grass tufts around the hero. The old grass stays until the new layout is
 * ready; the new one is built a few rows per frame.
 */
export function Grass({
  world,
  followRef,
  ring,
  farm,
}: {
  world: World;
  followRef: RefObject<Vec2>;
  ring: GrassRing;
  /** Farm buildings: no grass grows on pens, beds and ponds. */
  farm: readonly FarmBuilding[];
}) {
  const ref = useRef<InstancedMesh>(null);
  const placedAt = useRef<Vec2 | null>(null);
  const placedFarm = useRef<readonly FarmBuilding[] | null>(null);
  const job = useRef<Layout | null>(null);
  const max = useMemo(() => ringCapacity(ring), [ring]);
  // One staging buffer, reused: the new layout is written here, then copied in at once.
  const staging = useMemo(
    () => ({ matrices: new Float32Array(max * 16), colors: new Float32Array(max * 3) }),
    [max],
  );
  const bare = useMemo<Rect[]>(
    () =>
      farm
        .filter((b) => b.kind !== 'tree' && b.kind !== 'flowers' && b.kind !== 'lantern')
        .map((b) => worldRect(world.landmarks.farm, b)),
    [farm, world],
  );

  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(max * 3), 3);
    mesh.count = 0;
    placedAt.current = null;
    job.current = null;
  }, [max]);

  useFrame(() => {
    const mesh = ref.current;
    const hero = followRef.current;
    if (!mesh) return;
    let layout = job.current;
    if (!layout) {
      const last = placedAt.current;
      const sameFarm = placedFarm.current === farm;
      if (sameFarm && last && Math.hypot(last.x - hero.x, last.z - hero.z) < ring.step) return;
      placedFarm.current = farm;
      const center = {
        x: Math.round(hero.x / ring.step) * ring.step,
        z: Math.round(hero.z / ring.step) * ring.step,
      };
      placedAt.current = center;
      layout = {
        center,
        row: -ringRows(ring),
        count: 0,
        matrices: staging.matrices,
        colors: staging.colors,
      };
      job.current = layout;
    }
    const rows = ringRows(ring);
    // The very first layout is done at once, so the game never starts on bare ground.
    const first = mesh.count === 0;
    const perFrame = first ? 2 * rows + 1 : Math.ceil((2 * rows + 1) / FRAMES_PER_LAYOUT);
    const to = Math.min(rows, layout.row + perFrame - 1);
    const { matrices, colors } = layout;
    let count = layout.count;
    forEachTuft(world, ring, layout.center, bare, layout.row, to, (t) => {
      if (count >= max) return;
      dummy.position.set(t.x, t.y - 0.05, t.z);
      dummy.rotation.set(0, t.turn, 0);
      dummy.scale.set(t.size, t.height, t.size);
      dummy.updateMatrix();
      dummy.matrix.toArray(matrices, count * 16);
      (COLORS[Math.floor(t.shade * COLORS.length)] ?? GREEN).toArray(colors, count * 3);
      count++;
    });
    const l = { ...layout, row: to + 1, count };
    job.current = l;
    if (l.row <= rows) return;
    // Ready: swap the new grass in.
    mesh.instanceMatrix.array.set(l.matrices.subarray(0, l.count * 16));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.array.set(l.colors.subarray(0, l.count * 3));
      mesh.instanceColor.needsUpdate = true;
    }
    mesh.count = l.count;
    mesh.computeBoundingSphere();
    job.current = null;
  });

  return (
    <instancedMesh
      ref={ref}
      args={[ring.simple ? GRASS_FAR : GRASS, ring.simple ? grassFarMaterial : grassMaterial, max]}
      receiveShadow
      frustumCulled={false}
    />
  );
}
