import { Mesh, Vector3, type Object3D } from 'three';

import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder } from '@/components/jungle/plantShapes';

import { deadTree } from '../shapes/swamp';

/** The dead trees, built in place as one shape (one draw), swaying a very little. */
export function deadTrees(
  trees: readonly { x: number; y: number; z: number; height: number; seed: number }[],
): Object3D {
  const b = new Builder();
  for (const t of trees) deadTree(b, new Vector3(t.x, t.y, t.z), t.height, t.seed);
  const m = plantMaterial({ key: 'swamp-dead-trees', wind: 0, windHeight: 1 });
  m.look.value.set(5000, 1, 0, 1);
  const mesh = new Mesh(b.geometry(), m.material);
  mesh.frustumCulled = false;
  return mesh;
}
