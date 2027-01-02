import {
  AddEquation,
  CustomBlending,
  DataTexture,
  DstColorFactor,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  RGBAFormat,
  ShaderMaterial,
  SrcColorFactor,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from 'three';

import { light } from '../jungleLight';

import type { PrintKind } from './species';

/**
 * Footprints: every dinosaur's prints in one draw. Each print is a flat decal following the
 * ground's slope, its shape taken from a small atlas drawn by code at start (the T-rex's three
 * toes with claw marks, the diplodocus's round hind feet and horseshoe front feet, the
 * pterodactyl's little feet and folded-wing "hands"). The dent is drawn in the shader: a dark
 * floor, the wall facing the sun lit, the other in shade, a rim of pushed-up mud; in wet mud
 * deeper and shinier, with water standing in big ones. Prints fade over 2–3 minutes (longer in
 * mud). A ring buffer of 400: the oldest go first; adding one updates only its own slot.
 */

export const PRINT_KINDS: readonly PrintKind[] = [
  'trex',
  'diploHind',
  'diploFront',
  'pteroFoot',
  'pteroHand',
  'boot',
];
export const CAPACITY = 400;
const CELL = 128;
const COLS = 4;
const ROWS = 2;
/** How long a print lasts, on dry ground and in mud (s). */
export const LIFE_DRY = 150;
export const LIFE_WET = 240;
/** Prints sit this high over the ground (plus a depth offset), so they never flicker. */
export const LIFT = 0.03;

// ---------- the atlas: depth (R) and rim (G) of each shape ----------

const capsule = (
  x: number,
  y: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  r: number,
) => {
  const px = x - ax;
  const py = y - ay;
  const vx = bx - ax;
  const vy = by - ay;
  const t = Math.max(0, Math.min(1, (px * vx + py * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - vx * t, py - vy * t) - r;
};
const circle = (x: number, y: number, cx: number, cy: number, r: number) =>
  Math.hypot(x - cx, y - cy) - r;
const ellipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);
const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** Each shape in [-1, 1]² (y forward): distance (<0 inside) and an extra-deep mark (claws). */
function shape(kind: PrintKind, x: number, y: number): [number, number] {
  switch (kind) {
    case 'trex': {
      let d = ellipse(x, y, 0, -0.42, 0.3, 0.3);
      let claw = 9;
      for (const [tx, ty] of [
        [-0.5, 0.45],
        [0, 0.7],
        [0.5, 0.45],
      ] as const) {
        d = smin(d, capsule(x, y, 0, -0.3, tx, ty, 0.14), 0.12);
        claw = Math.min(claw, capsule(x, y, tx, ty, tx * 1.25, ty + 0.2, 0.035));
      }
      return [Math.min(d, claw), claw];
    }
    case 'diploHind': {
      let d = ellipse(x, y, 0, -0.08, 0.66, 0.74);
      let claw = 9;
      for (const tx of [-0.42, -0.14, 0.14, 0.42]) {
        const t = circle(x, y, tx, 0.62 + 0.1 * (1 - Math.abs(tx) * 2), 0.13);
        d = smin(d, t, 0.1);
        claw = Math.min(claw, t + 0.04);
      }
      return [d, claw];
    }
    case 'diploFront': {
      const outer = ellipse(x, y, 0, 0, 0.62, 0.55);
      const inner = ellipse(x, y, 0, -0.32, 0.42, 0.42);
      return [Math.max(outer, -inner), 9];
    }
    case 'pteroFoot': {
      let d = ellipse(x, y, 0, -0.45, 0.18, 0.3);
      for (const tx of [-0.45, 0, 0.45]) d = smin(d, capsule(x, y, 0, -0.25, tx, 0.65, 0.09), 0.08);
      return [d, 9];
    }
    case 'boot': {
      // The explorer's boot: a sole wide at the toes, a narrow waist, a heel, and the bars of
      // its tread pressed deeper.
      const toe = ellipse(x, y, 0, 0.3, 0.42, 0.5);
      const heel = ellipse(x, y, 0, -0.58, 0.34, 0.3);
      const d = smin(toe, heel, 0.35);
      let bars = 9;
      for (const ty of [0.62, 0.38, 0.14, -0.1, -0.5, -0.68]) {
        bars = Math.min(bars, Math.max(capsule(x, y, -0.3, ty, 0.3, ty, 0.05), d + 0.06));
      }
      return [d, bars];
    }
    case 'pteroHand': {
      let d = ellipse(x, y, 0.1, -0.2, 0.16, 0.42);
      for (const [tx, ty] of [
        [-0.45, 0.45],
        [-0.2, 0.6],
        [0.1, 0.55],
      ] as const) {
        d = smin(d, capsule(x, y, 0.05, 0.05, tx, ty, 0.06), 0.06);
      }
      return [d, 9];
    }
  }
}

export function atlasData(): Uint8Array {
  const W = CELL * COLS;
  const H = CELL * ROWS;
  const data = new Uint8Array(W * H * 4);
  PRINT_KINDS.forEach((kind, k) => {
    const ox = (k % COLS) * CELL;
    const oy = Math.floor(k / COLS) * CELL;
    for (let j = 0; j < CELL; j++) {
      for (let i = 0; i < CELL; i++) {
        // The print fills 80% of its cell; the rest is room for the rim.
        const x = ((i + 0.5) / CELL) * 2.5 - 1.25;
        const y = ((j + 0.5) / CELL) * 2.5 - 1.25;
        const [d, claw] = shape(kind, x, y);
        const depth = Math.min(1, Math.max(0, -d / 0.18)) ** 0.7;
        const deep = claw < 0 ? 1 : 0;
        const rim = Math.max(0, 1 - Math.abs(d - 0.07) / 0.09) * (d > 0 ? 1 : 0);
        const o = ((oy + j) * W + ox + i) * 4;
        data[o] = Math.round(Math.min(1, depth * 0.85 + deep * 0.3) * 255);
        data[o + 1] = Math.round(rim * 255);
        data[o + 3] = 255;
      }
    }
  });
  return data;
}

const VERT = /* glsl */ `
attribute vec4 aPrint; // kind, born, wet, mirror
uniform float uTime;
uniform vec3 uSunDir;
varying vec2 vUv;
varying vec2 vSun;
varying float vFade;
varying float vWet;
#include <fog_pars_vertex>
void main() {
  float kind = aPrint.x;
  float age = uTime - aPrint.y;
  float life = mix(${LIFE_DRY.toFixed(1)}, ${LIFE_WET.toFixed(1)}, aPrint.z);
  vFade = age < 0.0 ? 0.0 : 1.0 - smoothstep(life * 0.55, life, age);
  vWet = aPrint.z;
  vec2 st = uv;
  if (aPrint.w < 0.0) st.x = 1.0 - st.x;
  vUv = (vec2(mod(kind, ${COLS}.0), floor(kind / ${COLS}.0)) + st) / vec2(${COLS}.0, ${ROWS}.0);
  // The sun in the print's own plane, to light the dent's walls.
  vec3 s = normalize(transpose(mat3(instanceMatrix)) * uSunDir);
  // Plane x is the atlas u; plane -z is the atlas v (forward).
  vSun = vec2(s.x, -s.z) * (aPrint.w < 0.0 ? vec2(-1.0, 1.0) : vec2(1.0));
  vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  if (vFade <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <fog_vertex>
}`;

const FRAG = /* glsl */ `
uniform sampler2D uAtlas;
varying vec2 vUv;
varying vec2 vSun;
varying float vFade;
varying float vWet;
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(uAtlas, vUv);
  float depth = t.r;
  float rim = t.g;
  vec2 e = vec2(1.0 / ${CELL * COLS}.0, 1.0 / ${CELL * ROWS}.0);
  float dx = texture2D(uAtlas, vUv + vec2(e.x, 0.0)).r - texture2D(uAtlas, vUv - vec2(e.x, 0.0)).r;
  float dy = texture2D(uAtlas, vUv + vec2(0.0, e.y)).r - texture2D(uAtlas, vUv - vec2(0.0, e.y)).r;
  // The wall nearer the sun slopes away from it and is in shade; the far wall catches the
  // light (two steps, like everything else).
  float slope = dot(vec2(dx, dy), normalize(vSun + 1e-4)) * 6.0;
  float lit = smoothstep(0.05, 0.25, slope) * 0.12 - smoothstep(0.05, 0.25, -slope) * 0.14;
  // 0.5 keeps the ground as it is (the blend doubles it); lower darkens, higher lightens.
  float v = 0.5 - depth * (0.16 + 0.12 * vWet) + rim * 0.07 + lit;
  vec3 c = vec3(v);
  // Water standing in deep wet prints: a bluish, sky-lit puddle.
  float water = vWet * smoothstep(0.55, 0.75, depth);
  c = mix(c, vec3(0.4, 0.46, 0.55), water * 0.8);
  c = mix(vec3(0.5), c, vFade);
  #ifdef USE_FOG
    float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    c = mix(c, vec3(0.5), fogFactor);
  #endif
  if (abs(c.r - 0.5) + abs(c.b - 0.5) < 0.004) discard;
  gl_FragColor = vec4(c, 1.0);
}`;

const _m = new Matrix4();
const _q = new Quaternion();
const _n = new Vector3();
const _f = new Vector3();
const _r = new Vector3();
const _s = new Vector3();
const _p = new Vector3();

export type Ground = (x: number, z: number) => number;

export class Footprints {
  readonly mesh: InstancedMesh;
  private readonly prints: InstancedBufferAttribute;
  private readonly material: ShaderMaterial;
  private next = 0;
  /** How many prints were ever made (the buffer itself never grows). */
  made = 0;

  constructor(
    private readonly ground: Ground,
    private readonly wetAt: Ground,
  ) {
    const g = new PlaneGeometry(1, 1);
    // Flat on the ground; the atlas's v (the print's forward) runs along the plane's -z.
    g.rotateX(-Math.PI / 2);
    const atlas = new DataTexture(atlasData(), CELL * COLS, CELL * ROWS, RGBAFormat);
    atlas.generateMipmaps = true;
    atlas.minFilter = LinearMipmapLinearFilter;
    atlas.magFilter = LinearFilter;
    atlas.needsUpdate = true;
    this.material = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: UniformsUtils.merge([
        UniformsLib.fog,
        { uTime: { value: 0 }, uAtlas: { value: null }, uSunDir: { value: new Vector3() } },
      ]),
      fog: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: DstColorFactor,
      blendDst: SrcColorFactor,
    });
    const u = this.material.uniforms;
    if (u.uAtlas) u.uAtlas.value = atlas;
    if (u.uSunDir) u.uSunDir.value = light.uSunDir.value;
    this.mesh = new InstancedMesh(g, this.material, CAPACITY);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.prints = new InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4);
    this.prints.setUsage(DynamicDrawUsage);
    for (let i = 0; i < CAPACITY; i++) this.prints.setY(i, -1e6);
    g.setAttribute('aPrint', this.prints);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  /** Leaves a print: on the ground, along its slope, facing `yaw` (0 = +z). */
  add(
    kind: PrintKind,
    x: number,
    z: number,
    yaw: number,
    size: number,
    side: number,
    time: number,
  ) {
    const i = this.next;
    this.next = (this.next + 1) % CAPACITY;
    this.made++;
    const e = Math.max(0.3, size * 0.5);
    const y = this.ground(x, z);
    _n.set(
      this.ground(x - e, z) - this.ground(x + e, z),
      2 * e,
      this.ground(x, z - e) - this.ground(x, z + e),
    ).normalize();
    // A little random turn, so a trail doesn't look stamped.
    const a = yaw + Math.sin(x * 12.9 + z * 78.2) * 0.5 * 0.12;
    _f.set(Math.sin(a), 0, Math.cos(a));
    _r.crossVectors(_n, _f).normalize();
    _f.crossVectors(_r, _n).normalize();
    _m.makeBasis(_r.negate(), _n, _f.negate());
    _q.setFromRotationMatrix(_m);
    const s = size * 1.25;
    _m.compose(_p.set(x, y + LIFT, z), _q, _s.set(s, 1, s));
    this.mesh.setMatrixAt(i, _m);
    this.mesh.instanceMatrix.addUpdateRange(i * 16, 16);
    this.mesh.instanceMatrix.needsUpdate = true;
    const wet = Math.max(0, Math.min(1, this.wetAt(x, z)));
    this.prints.setXYZW(i, PRINT_KINDS.indexOf(kind), time, wet, side);
    this.prints.addUpdateRange(i * 4, 4);
    this.prints.needsUpdate = true;
  }

  update(time: number): void {
    const u = this.material.uniforms.uTime;
    if (u) u.value = time;
  }

  /** For tests: where print slot i lies. */
  positionOf(i: number, out: Vector3): Vector3 {
    this.mesh.getMatrixAt(i, _m);
    return out.setFromMatrixPosition(_m);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    (this.material.uniforms.uAtlas?.value as DataTexture | null)?.dispose();
  }
}
