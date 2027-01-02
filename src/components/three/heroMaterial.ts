import type { MeshLambertMaterial } from 'three';

import { plantMaterial } from '@/components/jungle/plantMaterial';

let material: MeshLambertMaterial | null = null;

/** One material for every explorer and saddle (vertex colours, the world's toon light). */
export function heroMaterial(): MeshLambertMaterial {
  material ??= plantMaterial({
    key: 'hero-solid',
    wind: 0,
    windHeight: 1,
    canopy: false,
    doubleSide: true,
  }).material;
  return material;
}
