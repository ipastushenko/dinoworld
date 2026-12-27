import { useMemo } from 'react';
import {
  BackSide,
  BoxGeometry,
  Color,
  DoubleSide,
  FrontSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  type Side,
} from 'three';

import { INSTANCED_DEPTH } from './instancedDepth';

/**
 * Tiny things that are never seen but cast shadows: one of every kind (one-sided, two-sided,
 * back-sided; plain, many copies, many coloured copies). The shadow shaders for all of them
 * are built while the world loads, not in the middle of a flight when the first two-sided leaf
 * comes into view. Drawn far away and invisible (nothing written), they cost two tiny draws.
 */
export function ShadowWarmers() {
  const things = useMemo(() => {
    const box = new BoxGeometry(0.001, 0.001, 0.001);
    const out: Object3D[] = [];
    const sides: Side[] = [FrontSide, DoubleSide, BackSide];
    for (const side of sides) {
      // A material each: one shared by plain and copied things makes three work out its
      // shader again at every draw.
      const material = () => new MeshBasicMaterial({ side, colorWrite: false, depthWrite: false });
      const plain = new Mesh(box, material());
      const many = new InstancedMesh(box, material(), 1);
      many.setMatrixAt(0, new Matrix4());
      const coloured = new InstancedMesh(box, material(), 1);
      coloured.setMatrixAt(0, new Matrix4());
      coloured.setColorAt(0, new Color('#fff'));
      many.customDepthMaterial = INSTANCED_DEPTH;
      coloured.customDepthMaterial = INSTANCED_DEPTH;
      for (const t of [plain, many, coloured]) {
        t.castShadow = true;
        t.frustumCulled = false;
        t.position.set(0, -2000, 0);
        out.push(t);
      }
    }
    return out;
  }, []);
  return (
    <group name="shadow-warmers">
      {things.map((t) => (
        <primitive key={t.uuid} object={t} />
      ))}
    </group>
  );
}
