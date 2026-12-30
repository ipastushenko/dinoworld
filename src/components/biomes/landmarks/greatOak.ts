import { Group, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';

import { hash2 } from '@/components/jungle/noise';
import { crownLook, plantMaterial } from '@/components/jungle/plantMaterial';
import { Builder, crownGeometry, type RGB } from '@/components/jungle/plantShapes';

import { tinted } from '../shapes/common';

const BARK: RGB = [0.46, 0.38, 0.3];
const UP = new Vector3(0, 1, 0);

/**
 * The greatest oak: a short, very thick trunk that splits into five big limbs reaching out and
 * up, each holding a heap of leaves; together a crown about 34 m wide, the top 23 m up. Seen
 * from all over the forest above the other crowns. Built once; drawn as two meshes.
 */
export function greatOak(x: number, y: number, z: number, height: number, crown: number): Group {
  const b = new Builder();
  const trunk: Vector3[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    trunk.push(new Vector3(Math.sin(t * 2) * 0.3, t * height, Math.cos(t * 1.6) * 0.25));
  }
  b.tube(trunk, 2.8, 1.8, 12, BARK, 0.6);
  // Flared roots at the foot.
  for (let k = 0; k < 12; k++) {
    b.pos[k * 3] = (b.pos[k * 3] ?? 0) * 1.5;
    b.pos[k * 3 + 2] = (b.pos[k * 3 + 2] ?? 0) * 1.5;
  }
  const tips: Vector3[] = [];
  const limbs = 5;
  for (let l = 0; l < limbs; l++) {
    const a = (l / limbs) * Math.PI * 2 + hash2(l, 1) * 0.6;
    const reach = crown * (0.55 + hash2(l, 2) * 0.25);
    const rise = height * (0.6 + hash2(l, 3) * 0.5);
    const from = height * (0.7 + hash2(l, 4) * 0.25);
    const pts: Vector3[] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      // Out first, then bending up: a limb carrying its weight.
      const out = reach * Math.pow(t, 0.8);
      const up = from + rise * t * t + Math.sin(t * Math.PI) * 1.2;
      pts.push(new Vector3(Math.cos(a) * out, up, Math.sin(a) * out));
    }
    b.tube(pts, 1.3, 0.4, 8, BARK, 0.75);
    tips.push(pts[6] ?? new Vector3());
    tips.push(pts[4] ?? new Vector3());
  }
  const wood = b.geometry();

  const group = new Group();
  const put = (geo: BufferGeometry, mats: Matrix4[], look: Parameters<typeof plantMaterial>[0]) => {
    const m = plantMaterial(look);
    const mesh = new InstancedMesh(geo, m.material, mats.length);
    mats.forEach((mt, i) => {
      mesh.setMatrixAt(i, mt);
    });
    m.look.value.set(5000, 1, 0, 1);
    mesh.frustumCulled = false;
    group.add(mesh);
  };
  put(wood, [new Matrix4().makeTranslation(x, y - 0.5, z)], {
    key: 'great-oak-wood',
    wind: 0,
    windHeight: 1,
  });
  // Leaf heaps round each limb's end and middle, and one on top.
  const leaves = tinted(crownGeometry(9, 2, 0), [0.6, 0.84, 0.4]);
  const turn = new Quaternion();
  const heaps: Matrix4[] = tips.map((p, i) => {
    const sc = (i % 2 === 0 ? 12 + hash2(i, 7) * 3 : 9) * (crown / 17);
    turn.setFromAxisAngle(UP, hash2(i, 8) * 6.28);
    return new Matrix4().compose(
      new Vector3(x + p.x, y + p.y + 1.5, z + p.z),
      turn,
      new Vector3(sc, sc * 0.7, sc),
    );
  });
  heaps.push(
    new Matrix4().compose(
      new Vector3(x, y + height * 1.9, z),
      turn.identity(),
      new Vector3(crown, crown * 0.6, crown),
    ),
  );
  put(leaves, heaps, { ...crownLook('great-oak-leaves'), crown: false, canopy: false });
  return group;
}
