import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { describe, expect, it } from 'vitest';

import { mergeParts, type Part } from '@/components/three/mergeParts';

/** The old way (a geometry per part, merged by three): the new one must give the same. */
function slowMerge(parts: readonly Part[]): BufferGeometry {
  const geometries = parts.map((p) => {
    const base = p.geometry ? p.geometry.clone() : new BoxGeometry(...(p.size ?? [1, 1, 1]));
    const g = base.index ? base.toNonIndexed() : base;
    g.deleteAttribute('uv');
    const q = new Quaternion().setFromEuler(new Euler(...(p.rotation ?? [0, 0, 0])));
    g.applyMatrix4(new Matrix4().compose(new Vector3(...p.position), q, new Vector3(1, 1, 1)));
    const c = new Color(p.color);
    const count = g.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new BufferAttribute(colors, 3));
    return g;
  });
  return mergeGeometries(geometries);
}

const close = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  expect(a.length).toBe(b.length);
  let worst = 0;
  for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs((a[i] ?? 0) - (b[i] ?? 0)));
  expect(worst).toBeLessThan(1e-5);
};

describe('parts merged into one shape', () => {
  const pillar = new CylinderGeometry(0.3, 0.4, 2, 7);
  const parts: Part[] = [
    { size: [4, 0.2, 3], position: [0, 0.1, 0], color: '#a0522d' },
    { size: [0.2, 2.5, 3], position: [-2, 1.3, 0], rotation: [0, 0, 0.1], color: '#ddd' },
    { size: [4.4, 0.15, 1.8], position: [0, 2.8, -0.8], rotation: [0.6, 0, 0], color: '#7a3' },
    { geometry: pillar, position: [1.5, 1, 1.2], rotation: [0.2, 1, -0.3], color: '#888' },
    { geometry: pillar, position: [-1.5, 1, 1.2], color: '#999' },
  ];

  it('the same corners, faces and colours as the old way', () => {
    const fast = mergeParts(parts);
    const slow = slowMerge(parts);
    for (const name of ['position', 'normal', 'color']) {
      close(fast.getAttribute(name).array, slow.getAttribute(name).array);
    }
    expect(fast.boundingSphere?.radius).toBeGreaterThan(2);
  });

  it('nothing to merge: an empty shape', () => {
    expect(mergeParts([]).getAttribute('position')).toBeUndefined();
  });
});
