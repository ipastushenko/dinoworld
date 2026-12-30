import { Mesh, Vector3, type Object3D } from 'three';

import { plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder } from '@/components/jungle/plantShapes';

import { peak, snowyRock } from '../shapes/snow';

/** The great snowy mountain and the crags, built in place as one shape: one draw. */
export function snowRocks(
  p: { x: number; y: number; z: number; r: number; h: number },
  crags: readonly { x: number; y: number; z: number; r: number; h: number; seed: number }[],
): Object3D {
  const b = new Builder();
  peak(b, new Vector3(p.x, p.y, p.z), p.r, p.h, 4.2);
  for (const c of crags) snowyRock(b, new Vector3(c.x, c.y, c.z), c.r, c.h, c.seed, 0.6);
  const m = plantMaterial({
    key: 'snow-rocks',
    wind: 0,
    windHeight: 1,
    canopy: false,
    doubleSide: true,
  });
  m.look.value.set(5000, 1, 0, 1);
  const mesh = new Mesh(b.geometry(true), m.material);
  mesh.frustumCulled = false;
  return mesh;
}
