import {
  BoxGeometry,
  BufferGeometry,
  BufferAttribute,
  Color,
  Euler,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface Part {
  /** Box size, or a ready geometry. */
  size?: [number, number, number];
  geometry?: BufferGeometry;
  position: [number, number, number];
  rotation?: [number, number, number];
  color: string;
}

const matrix = new Matrix4();
const quaternion = new Quaternion();
const euler = new Euler();
const scale = new Vector3(1, 1, 1);
const position = new Vector3();
const color = new Color();

/** Merges many coloured parts into one geometry, so they are drawn in a single call. */
export function mergeParts(parts: readonly Part[]): BufferGeometry {
  // Nothing left (a roof whose every beam fell in): an empty geometry.
  if (parts.length === 0) return new BufferGeometry();
  const geometries = parts.map((p) => {
    const base = p.geometry ? p.geometry.clone() : new BoxGeometry(...(p.size ?? [1, 1, 1]));
    const g = base.index ? base.toNonIndexed() : base;
    g.deleteAttribute('uv');
    euler.set(...(p.rotation ?? [0, 0, 0]));
    quaternion.setFromEuler(euler);
    position.set(...p.position);
    g.applyMatrix4(matrix.compose(position, quaternion, scale));
    color.set(p.color);
    const count = g.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([color.r, color.g, color.b], i * 3);
    g.setAttribute('color', new BufferAttribute(colors, 3));
    return g;
  });
  const merged = mergeGeometries(geometries);
  merged.computeBoundingSphere();
  return merged;
}
