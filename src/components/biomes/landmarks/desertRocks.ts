import { Mesh, Vector3, type Object3D } from 'three';

import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder } from '@/components/jungle/plantShapes';

import { archRock, butte } from '../shapes/desert';

/** The arches and buttes, built in place as one shape: one draw. */
export function desertRocks(
  arches: readonly {
    x: number;
    y: number;
    z: number;
    span: number;
    height: number;
    yaw: number;
    seed: number;
  }[],
  buttes: readonly { x: number; y: number; z: number; r: number; height: number; seed: number }[],
): Object3D {
  const b = new Builder();
  for (const a of arches) archRock(b, new Vector3(a.x, a.y, a.z), a.span, a.height, a.yaw, a.seed);
  for (const t of buttes) butte(b, new Vector3(t.x, t.y, t.z), t.r, t.height, t.seed);
  const m = plantMaterial({ key: 'desert-rocks', wind: 0, windHeight: 1, canopy: false });
  m.look.value.set(5000, 1, 0, 1);
  const mesh = new Mesh(b.geometry(), m.material);
  mesh.frustumCulled = false;
  return mesh;
}
