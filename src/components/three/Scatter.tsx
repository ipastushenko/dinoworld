import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Color, Object3D, type InstancedMesh } from 'three';

import type { Vec2 } from '@/game/world3d/geometry';
import type { World } from '@/game/world3d/world';

import { FAMILIES, floraShape } from './flora/catalog';
import { floraMediumMaterial, floraSmallMaterial } from './flora/materials';
import {
  forEachScattered,
  keepOut,
  scatterRows,
  type ScatterCache,
  type ScatterClass,
  type Scattered,
} from './flora/scatter';
import { INSTANCED_DEPTH } from './instancedDepth';

export interface ScatterField {
  /** Things are laid out this far around the hero (they melt away before it, see the fade). */
  radius: number;
  /** The share of things kept (weaker levels have fewer). */
  density: number;
  /** The field is laid out again after the hero walks this far. */
  step: number;
}

/** A new layout is spread over this many frames. */
const FRAMES_PER_LAYOUT = 10;
const CACHE_LIMIT = 300_000;
const dummy = new Object3D();
const color = new Color();
/** Meshes already set up (a ref callback runs again on every render). */
const seen = new WeakSet<InstancedMesh>();

interface Staging {
  count: number;
  matrices: number[];
  colors: number[];
}

interface Layout {
  center: Vec2;
  row: number;
  parts: Staging[];
}

/** Copies a finished layout into the meshes. */
function show(meshes: readonly (InstancedMesh | null)[], parts: Staging[]) {
  parts.forEach((p, i) => {
    const mesh = meshes[i];
    if (!mesh) return;
    mesh.instanceMatrix.array.set(p.matrices);
    mesh.instanceMatrix.needsUpdate = true;
    if (p.count > 0) {
      // The first colour makes the colour buffer; then all are copied in at once.
      mesh.setColorAt(0, color.setRGB(p.colors[0] ?? 1, p.colors[1] ?? 1, p.colors[2] ?? 1));
      if (mesh.instanceColor) {
        mesh.instanceColor.array.set(p.colors);
        mesh.instanceColor.needsUpdate = true;
      }
    }
    mesh.count = p.count;
    mesh.visible = p.count > 0;
    if (p.count > 0) mesh.computeBoundingSphere();
  });
}
/**
 * Things scattered around the hero (see flora/scatter.ts): one instanced mesh per shape for
 * the whole field, so hundreds of shapes cost one draw call each, not one per chunk. Like the
 * grass, the old layout stays until the new one is ready.
 */
export function Scatter({
  world,
  followRef,
  cls,
  field,
  shadows = true,
}: {
  world: World;
  followRef: RefObject<Vec2>;
  cls: ScatterClass;
  field: ScatterField;
  /** Mid-sized things cast shadows (only on "Beautiful": each shape is one more call). */
  shadows?: boolean;
}) {
  const shapes = useMemo(
    () =>
      FAMILIES.filter((f) => f.cls === cls).flatMap((f) =>
        Array.from({ length: f.variants }, (_, v) => ({ family: f.id, variant: v })),
      ),
    [cls],
  );
  const index = useMemo(
    () => new Map(shapes.map((s, i) => [`${s.family}/${s.variant}`, i])),
    [shapes],
  );
  const [caps, setCaps] = useState(() => shapes.map(() => 64));
  const meshes = useRef<(InstancedMesh | null)[]>([]);
  const job = useRef<Layout | null>(null);
  const ready = useRef<Staging[] | null>(null);
  const placedAt = useRef<Vec2 | null>(null);
  const cache = useRef<ScatterCache>(new Map());
  const out = useMemo(() => keepOut(world), [world]);

  useEffect(() => {
    cache.current = new Map();
    placedAt.current = null;
    job.current = null;
  }, [world, field]);

  useFrame(() => {
    // A finished layout waiting for bigger meshes (they were just made).
    const done = ready.current;
    if (done) {
      if (done.every((p, i) => p.count <= (meshes.current[i]?.instanceMatrix.count ?? 0))) {
        ready.current = null;
        show(meshes.current, done);
      }
      return;
    }
    const hero = followRef.current;
    let layout = job.current;
    if (!layout) {
      const last = placedAt.current;
      if (last && Math.hypot(last.x - hero.x, last.z - hero.z) < field.step) return;
      const center = { x: hero.x, z: hero.z };
      placedAt.current = center;
      layout = {
        center,
        row: -scatterRows(cls, field.radius),
        parts: shapes.map(() => ({ count: 0, matrices: [], colors: [] })),
      };
      if (cache.current.size > CACHE_LIMIT) cache.current = new Map();
    }
    const rows = scatterRows(cls, field.radius);
    const first = meshes.current.every((m) => !m || m.count === 0);
    const perFrame = first ? 2 * rows + 1 : Math.ceil((2 * rows + 1) / FRAMES_PER_LAYOUT);
    const to = Math.min(rows, layout.row + perFrame - 1);
    const { parts } = layout;
    forEachScattered(
      world,
      cls,
      layout.center,
      field.radius,
      field.density,
      layout.row,
      to,
      (s: Scattered) => {
        const i = index.get(`${s.family}/${s.variant}`);
        const p = i === undefined ? undefined : parts[i];
        if (!p) return;
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(
          Math.cos(s.tiltTurn) * s.tilt,
          s.turn,
          Math.sin(s.tiltTurn) * s.tilt,
          'YXZ',
        );
        dummy.scale.setScalar(s.size);
        dummy.updateMatrix();
        p.matrices.push(...dummy.matrix.elements);
        const k = 0.88 + s.shade * 0.24;
        color.setRGB(k * (0.97 + s.rank * 0.06), k, k * (1.03 - s.rank * 0.06));
        p.colors.push(color.r, color.g, color.b);
        p.count++;
      },
      cache.current,
      out,
    );
    job.current = { ...layout, row: to + 1 };
    if (to < rows) return;
    job.current = null;
    // Bigger meshes first where the field has grown past them.
    const grow = parts.map((p, i) =>
      Math.max(caps[i] ?? 0, p.count > (caps[i] ?? 0) ? Math.ceil(p.count * 1.5) : 0),
    );
    if (grow.some((n, i) => n !== caps[i])) {
      ready.current = parts;
      setCaps(grow);
      return;
    }
    show(meshes.current, parts);
  });

  const medium = cls === 'medium';
  return (
    <>
      {shapes.map((s, i) => (
        <instancedMesh
          // A new size is a new mesh (its buffers are made for that many copies).
          key={`${s.family}/${s.variant}/${caps[i]}`}
          ref={(m) => {
            meshes.current[i] = m;
            // A new mesh starts empty (not its full size of copies at the world's middle).
            if (m && !seen.has(m)) {
              seen.add(m);
              m.count = 0;
              m.visible = false;
            }
          }}
          args={[
            floraShape(s.family, s.variant),
            medium ? floraMediumMaterial : floraSmallMaterial,
            caps[i] ?? 64,
          ]}
          castShadow={medium && shadows}
          receiveShadow
          customDepthMaterial={INSTANCED_DEPTH}
          matrixAutoUpdate={false}
        />
      ))}
    </>
  );
}
