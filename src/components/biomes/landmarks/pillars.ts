import { Mesh, Vector3, type Object3D } from 'three';

import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder } from '@/components/jungle/plantShapes';

import { pillar } from '../shapes/rocks';

/** The stone pillars, built in place as one shape: one draw. */
export function pillars(
  list: readonly { x: number; y: number; z: number; r: number; height: number; seed: number }[],
): Object3D {
  const b = new Builder();
  for (const p of list) pillar(b, new Vector3(p.x, p.y, p.z), p.r, p.height, p.seed);
  const m = plantMaterial({ key: 'rocks-pillars', wind: 0, windHeight: 1, canopy: false });
  m.look.value.set(5000, 1, 0, 1);
  const mesh = new Mesh(b.geometry(), m.material);
  mesh.frustumCulled = false;
  return mesh;
}
