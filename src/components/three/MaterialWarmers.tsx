import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  type Object3D,
  Points,
} from 'three';

import { WARM_LIST, WARM_POINTS } from './warmList';

/** How many frames the warming copies are drawn (the driver finishes a shader at its draw). */
const FRAMES = 4;

/**
 * One tiny triangle far under the ground for every material on the warm list, drawn alone and
 * as copies (plain and coloured), casting a shadow and receiving one or not: all their shaders are built while the world loads. Gone after
 * a few frames.
 */
export function MaterialWarmers() {
  const group = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1e-4, 0, 0, 0, 1e-4, 0], 3));
    g.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.setAttribute('color', new Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
    const out = new Group();
    out.name = 'material-warmers';
    for (const material of WARM_LIST) {
      // Alone, as copies and as coloured copies; in shadow and not (each its own shader).
      for (const receive of [true, false]) {
        const plain = new Mesh(g, material);
        const many = new InstancedMesh(g, material, 1);
        many.setMatrixAt(0, new Matrix4());
        const coloured = new InstancedMesh(g, material, 1);
        coloured.setMatrixAt(0, new Matrix4());
        coloured.setColorAt(0, new Color('#fff'));
        for (const m of [plain, many, coloured]) {
          m.castShadow = true;
          m.receiveShadow = receive;
          m.frustumCulled = false;
          m.position.set(0, -2000, 0);
          out.add(m);
        }
      }
    }
    // Points get a shape of their own: only corners (a normal or a colour would change the key).
    const dots = new BufferGeometry();
    dots.setAttribute('position', new Float32BufferAttribute([0, 0, 0], 3));
    for (const material of WARM_POINTS) {
      const dot = new Points(dots, material);
      dot.frustumCulled = false;
      dot.position.set(0, -2000, 0);
      out.add(dot);
    }
    return out;
  }, []);
  const left = useRef(FRAMES);
  const ref = useRef<Group>(null);
  // Everything already in the scene but out of sight (birds far away, the sparks over a chest)
  // is drawn in those frames too: nothing is left out for being off the screen.
  const unculled = useRef<Object3D[]>([]);
  useFrame(({ scene }) => {
    if (left.current <= 0) return;
    if (left.current === FRAMES)
      scene.traverse((o) => {
        if (o.frustumCulled) {
          o.frustumCulled = false;
          unculled.current.push(o);
        }
      });
    left.current--;
    if (left.current > 0) return;
    if (ref.current) ref.current.visible = false;
    for (const o of unculled.current) o.frustumCulled = true;
    unculled.current = [];
  });
  return <primitive ref={ref} object={group} />;
}
