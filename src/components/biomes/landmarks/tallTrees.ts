import { Group, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';

import { hash2 } from '@/components/jungle/noise';
import { plantMaterial, type PlantLook } from '@/components/jungle/plantMaterial';

export interface TallTree {
  x: number;
  y: number;
  z: number;
  /** Trunk height and thickness, crown width and depth, metres. */
  height: number;
  thick: number;
  crown: number;
  depth: number;
}

const UP = new Vector3(0, 1, 0);

/**
 * A few giant trees as one big form (an old pine grove, dead swamp trees, a lone tree): trunks
 * (1 m shape stretched) and crowns on their tops, two draws in all.
 */
export function tallTrees(
  key: string,
  trees: readonly TallTree[],
  trunk: BufferGeometry,
  crown: BufferGeometry | null,
  crownLook?: Partial<PlantLook>,
): Group {
  const group = new Group();
  const q = new Quaternion();
  const put = (geo: BufferGeometry, mats: Matrix4[], look: PlantLook) => {
    const m = plantMaterial(look);
    const mesh = new InstancedMesh(geo, m.material, mats.length);
    mats.forEach((mt, i) => {
      mesh.setMatrixAt(i, mt);
    });
    m.look.value.set(5000, 1, 0, 1);
    mesh.frustumCulled = false;
    group.add(mesh);
  };
  put(
    trunk,
    trees.map((t, i) => {
      q.setFromAxisAngle(UP, hash2(i, 3) * 6.28);
      return new Matrix4().compose(
        new Vector3(t.x, t.y - 0.4, t.z),
        q,
        new Vector3(t.thick, t.height, t.thick),
      );
    }),
    { key: `${key}-trunk`, wind: 0, windHeight: 1 },
  );
  if (crown) {
    put(
      crown,
      trees.map((t, i) => {
        q.setFromAxisAngle(UP, hash2(i, 5) * 6.28);
        return new Matrix4().compose(
          new Vector3(t.x, t.y + t.height - t.depth * 0.3, t.z),
          q,
          new Vector3(t.crown, t.depth, t.crown),
        );
      }),
      { key: `${key}-crown`, wind: 0.15, windHeight: 30, lift: 0, ...crownLook },
    );
  }
  return group;
}
