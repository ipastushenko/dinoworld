import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Color, InstancedBufferAttribute, Object3D, type InstancedMesh } from 'three';

import { worldRect, type FarmBuilding } from '@/game/farm/layout';
import type { Rect, Vec2 } from '@/game/world3d/geometry';
import type { FarmPlot } from '@/game/world3d/landmarks';
import type { World } from '@/game/world3d/world';

import {
  fieldCapacity,
  fieldRows,
  forEachTuft,
  type GrassField,
  type GrassLook,
  type Tuft,
  type TuftCache,
} from './grassCells';
import { GRASS, GRASS_FAR, grassFarMaterial, grassMaterial } from './shapes';

const COLORS: Record<GrassLook, Color[]> = {
  green: ['#7cbf4a', '#8bcb52', '#6eaf42', '#a2d05e'].map((c) => new Color(c)),
  jungle: ['#3f8f2c', '#2f7d27', '#4c9a32', '#357f2a'].map((c) => new Color(c)),
  dry: ['#c9b46a', '#d6c27a', '#b9a55a', '#c2a85f'].map((c) => new Color(c)),
};
const GREEN = new Color('#6fae45');
/** A new layout is spread over this many frames, so running never stutters. */
const FRAMES_PER_LAYOUT = 12;
/** Cells kept in the cache before it is emptied (a few layouts' worth). */
const CACHE_LIMIT = 200_000;
const dummy = new Object3D();

/** Instances of one mesh while a layout is being built. */
interface Part {
  count: number;
  matrices: Float32Array;
  colors: Float32Array;
}

interface Layout {
  center: Vec2;
  row: number;
  near: Part;
  far: Part;
}

const part = (max: number): Part => ({
  count: 0,
  matrices: new Float32Array(max * 16),
  colors: new Float32Array(max * 3),
});

function put(p: Part, max: number, t: Tuft) {
  if (p.count >= max) return;
  dummy.position.set(t.x, t.y - 0.05, t.z);
  dummy.rotation.set(0, t.turn, 0);
  dummy.scale.set(t.size, t.height, t.size);
  dummy.updateMatrix();
  dummy.matrix.toArray(p.matrices, p.count * 16);
  (COLORS[t.look][Math.floor(t.shade * 4)] ?? GREEN).toArray(p.colors, p.count * 3);
  p.count++;
}

function show(mesh: InstancedMesh, p: Part) {
  mesh.instanceMatrix.array.set(p.matrices.subarray(0, p.count * 16));
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) {
    mesh.instanceColor.array.set(p.colors.subarray(0, p.count * 3));
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.count = p.count;
}

/**
 * Even grass all around the hero. Near tufts are full tufts with wind; far ones are the
 * same tufts in the same places, drawn cheaply. The old grass stays until the new layout
 * is ready; the new one is built a few rows per frame.
 */
export function Grass({
  world,
  followRef,
  field,
  farm,
  plot,
}: {
  world: World;
  followRef: RefObject<Vec2>;
  field: GrassField;
  /** Farm buildings: no grass grows on pens, beds and ponds. */
  farm: readonly FarmBuilding[];
  /** The farm as big as it has grown (buildings count their cells from its corner). */
  plot: FarmPlot;
}) {
  const nearRef = useRef<InstancedMesh>(null);
  const farRef = useRef<InstancedMesh>(null);
  const placedAt = useRef<Vec2 | null>(null);
  const placedFarm = useRef<readonly FarmBuilding[] | null>(null);
  const job = useRef<Layout | null>(null);
  const max = useMemo(
    () => ({ near: fieldCapacity(field, 'near'), far: fieldCapacity(field, 'far') }),
    [field],
  );
  // Staging buffers, reused: the new layout is written here, then copied in at once.
  const staging = useRef<{ near: Part; far: Part } | null>(null);
  // Cells already asked of the world: walking on only asks about the new ones.
  const cache = useRef<TuftCache>(new Map());
  const bare = useMemo<Rect[]>(
    () =>
      farm
        .filter((b) => b.kind !== 'tree' && b.kind !== 'flowers' && b.kind !== 'lantern')
        .map((b) => worldRect(plot, b)),
    [farm, plot],
  );

  useEffect(() => {
    for (const [mesh, n] of [
      [nearRef.current, max.near],
      [farRef.current, max.far],
    ] as const) {
      if (!mesh) continue;
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
      mesh.count = 0;
    }
    staging.current = { near: part(max.near), far: part(max.far) };
    cache.current = new Map();
    placedAt.current = null;
    job.current = null;
  }, [max, world]);

  useFrame(() => {
    const nearMesh = nearRef.current;
    const farMesh = farRef.current;
    const hero = followRef.current;
    const buffers = staging.current;
    if (!nearMesh || !farMesh || !buffers) return;
    let layout = job.current;
    if (!layout) {
      const last = placedAt.current;
      const sameFarm = placedFarm.current === farm;
      if (sameFarm && last && Math.hypot(last.x - hero.x, last.z - hero.z) < field.step) return;
      placedFarm.current = farm;
      const center = {
        x: Math.round(hero.x / field.step) * field.step,
        z: Math.round(hero.z / field.step) * field.step,
      };
      placedAt.current = center;
      buffers.near.count = 0;
      buffers.far.count = 0;
      layout = { center, row: -fieldRows(field), near: buffers.near, far: buffers.far };
      if (cache.current.size > CACHE_LIMIT) cache.current = new Map();
    }
    const rows = fieldRows(field);
    // The very first layout is done at once, so the game never starts on bare ground.
    const first = nearMesh.count === 0 && farMesh.count === 0;
    const perFrame = first ? 2 * rows + 1 : Math.ceil((2 * rows + 1) / FRAMES_PER_LAYOUT);
    const to = Math.min(rows, layout.row + perFrame - 1);
    const { near, far } = layout;
    forEachTuft(
      world,
      field,
      layout.center,
      bare,
      layout.row,
      to,
      (t, isFar) => {
        if (isFar) put(far, max.far, t);
        else put(near, max.near, t);
      },
      cache.current,
    );
    const next = { ...layout, row: to + 1 };
    job.current = next;
    if (next.row <= rows) return;
    // Ready: swap the new grass in, both parts in the same frame.
    show(nearMesh, near);
    show(farMesh, far);
    job.current = null;
  });

  return (
    <>
      <instancedMesh
        ref={nearRef}
        args={[GRASS, grassMaterial, max.near]}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={farRef}
        args={[GRASS_FAR, grassFarMaterial, max.far]}
        receiveShadow
        frustumCulled={false}
      />
    </>
  );
}
