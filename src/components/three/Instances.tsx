import { useLayoutEffect, useRef } from 'react';
import type { BufferGeometry, InstancedMesh, Material } from 'three';
import { Object3D } from 'three';

import { INSTANCED_DEPTH } from './instancedDepth';
import type { Placement } from './placement';

const dummy = new Object3D();

/** One instanced mesh with a shared geometry and material. */
export function Instances({
  items,
  geometry,
  material,
  castShadow = true,
  receiveShadow = true,
}: {
  items: readonly Placement[];
  geometry: BufferGeometry;
  material: Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(p.sx, p.sy, p.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, p.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  if (items.length === 0) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      customDepthMaterial={INSTANCED_DEPTH}
      // The copies stand still: their own matrices hold the places, the mesh itself never moves.
      matrixAutoUpdate={false}
    />
  );
}
