/**
 * The museum's doorways as windows into the next space. Each space (the rotunda, every hall)
 * has its own frame; through a doorway the space beyond is drawn into a picture from the same
 * eye carried into that space's frame, and the doorway shows the picture where it stands on
 * the screen. Only the doorway's part of the screen is drawn (a scissor), and a few pictures
 * are shared by all the doorways in sight.
 */
import {
  HalfFloatType,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type Camera,
  type Vector4,
} from 'three';

import { DOOR, DOOR_HIGH, DOOR_RADIUS, roomToRotunda } from '@/game/museumLayout';

/** A hall's frame in the rotunda's: the matrix taking the hall's points to the rotunda's. */
export function roomMatrix(angle: number, out = new Matrix4()): Matrix4 {
  return out.compose(
    new Vector3(Math.sin(angle) * DOOR_RADIUS, 0, Math.cos(angle) * DOOR_RADIUS),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), angle),
    new Vector3(1, 1, 1),
  );
}

/** The picture in the doorway: the space beyond, read where the pixel is on the screen. */
export function portalMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uMap: { value: null }, uSize: { value: new Vector2(1, 1) } },
    vertexShader: /* glsl */ `
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D uMap;
uniform vec2 uSize;
void main() {
  gl_FragColor = texture2D(uMap, gl_FragCoord.xy / uSize);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}

/**
 * The four corners of a doorway (in its space's frame): on the rotunda's side (`rotunda`
 * true: a little beyond the wall's outer face) or in the hall (a little behind the doorway).
 */
export function doorCorners(angle: number, rotunda: boolean): Vector3[] {
  const z = rotunda ? 0.02 : -0.02;
  return [
    [-DOOR / 2, 0],
    [DOOR / 2, 0],
    [DOOR / 2, DOOR_HIGH],
    [-DOOR / 2, DOOR_HIGH],
  ].map(([x = 0, y = 0]) => {
    if (!rotunda) return new Vector3(x, y, z);
    const p = roomToRotunda(angle, { x, z });
    return new Vector3(p.x, y, p.z);
  });
}

const v = new Vector3();
/**
 * Where a doorway is on the screen (pixels of the drawing buffer, from the bottom left), or
 * null if it is not in sight. Close to the doorway (a corner behind the eye) it is the whole
 * screen.
 */
export function screenRect(
  corners: readonly Vector3[],
  camera: Camera,
  width: number,
  height: number,
  out: Vector4,
): Vector4 | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let behind = 0;
  for (const c of corners) {
    v.copy(c).applyMatrix4(camera.matrixWorldInverse);
    if (v.z > -0.05) {
      behind++;
      continue;
    }
    v.applyMatrix4(camera.projectionMatrix);
    minX = Math.min(minX, v.x);
    maxX = Math.max(maxX, v.x);
    minY = Math.min(minY, v.y);
    maxY = Math.max(maxY, v.y);
  }
  if (behind === corners.length) {
    // All behind: in sight only if the eye is right in the doorway (then it fills the view).
    return null;
  }
  if (behind > 0) {
    minX = -1;
    minY = -1;
    maxX = 1;
    maxY = 1;
  }
  minX = Math.max(-1, minX);
  minY = Math.max(-1, minY);
  maxX = Math.min(1, maxX);
  maxY = Math.min(1, maxY);
  if (minX >= maxX || minY >= maxY) return null;
  const x0 = Math.floor(((minX + 1) / 2) * width);
  const y0 = Math.floor(((minY + 1) / 2) * height);
  const x1 = Math.ceil(((maxX + 1) / 2) * width);
  const y1 = Math.ceil(((maxY + 1) / 2) * height);
  return out.set(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
}

/** The shared pictures (as big as the screen; each frame given to the doorways in sight). */
export class PicturePool {
  readonly list: WebGLRenderTarget[];
  private w = 1;
  private h = 1;
  constructor(count: number) {
    this.list = Array.from(
      { length: count },
      () => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: true }),
    );
  }
  size(w: number, h: number) {
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    for (const rt of this.list) rt.setSize(w, h);
  }
  dispose() {
    for (const rt of this.list) rt.dispose();
  }
}

export { DOOR_RADIUS };
