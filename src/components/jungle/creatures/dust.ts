import {
  Color,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  ShaderMaterial,
} from 'three';

import { live } from '../timeOfDay';

/**
 * Puffs under heavy feet: a ring of puffs, each a cluster of soft blobs that burst out low,
 * rise a little and fade. Dry ground gives dust; mud gives dark clods thrown higher. One draw;
 * all motion is in the vertex shader from the puff's start time, and a new puff writes one slot.
 */

const SLOTS = 24;
const BLOBS = 14;
const LIFE = 1.6;

const VERT = /* glsl */ `
attribute float aBlob;
attribute vec2 aCorner;
attribute vec4 aPuff; // x, y, z, start time
attribute vec2 aKind; // size, wet (0 dust, 1 mud)
attribute vec3 aTint; // the colour of this puff, or r < 0: the usual dust and mud
uniform float uTime;
varying vec2 vUv;
varying float vAlpha;
varying float vWet;
varying float vShade;
varying vec3 vTint;

float h1(float n) { return fract(sin(n * 12.9898 + 78.233) * 43758.5453); }

void main() {
  float age = uTime - aPuff.w;
  float seed = aBlob * 7.13 + aPuff.w * 3.7;
  float life = ${LIFE.toFixed(2)} * (0.7 + 0.3 * h1(seed + 5.0));
  vWet = aKind.y;
  vTint = aTint;
  if (age < 0.0 || age > life) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  float t = age / life;
  float a = h1(seed) * 6.2832;
  vec2 out2 = vec2(cos(a), sin(a));
  float size = aKind.x;
  // Dust rolls out along the ground and swells; mud is thrown up and falls back.
  float reach = size * (0.6 + 0.8 * h1(seed + 1.0)) * (1.0 - exp(-age * 4.0));
  vec3 p = aPuff.xyz + vec3(out2.x * reach, 0.0, out2.y * reach);
  float up = mix(0.25 + 0.4 * h1(seed + 2.0), 1.4 + 1.2 * h1(seed + 2.0), vWet);
  p.y += mix(size * up * (1.0 - exp(-age * 2.0)), up * age - 4.9 * age * age, vWet) + 0.05;
  float r = size * mix(0.25 + 0.35 * t + 0.15 * h1(seed + 3.0), 0.07 + 0.04 * h1(seed + 3.0), vWet);
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  view.xy += aCorner * r;
  gl_Position = projectionMatrix * view;
  vUv = aCorner;
  vAlpha = mix(smoothstep(0.0, 0.08, t) * pow(1.0 - t, 1.6) * 0.75, step(-0.02, p.y - aPuff.y), vWet);
  vShade = 0.75 + 0.35 * h1(seed + 4.0);
}
`;

const FRAG = /* glsl */ `
uniform vec3 uDust;
uniform vec3 uMud;
uniform vec3 uLight;
varying vec2 vUv;
varying float vAlpha;
varying float vWet;
varying float vShade;
varying vec3 vTint;
void main() {
  float d = dot(vUv, vUv);
  if (d > 1.0) discard;
  float soft = mix(1.0 - smoothstep(0.1, 1.0, d), 1.0 - smoothstep(0.7, 1.0, d), vWet);
  // Lit from above: the top of a blob is lighter.
  float top = 0.85 + 0.25 * vUv.y;
  vec3 base = vTint.r < 0.0 ? mix(uDust, uMud, vWet) : vTint;
  vec3 col = base * uLight * vShade * top;
  gl_FragColor = vec4(col, soft * vAlpha);
}
`;

export class Dust {
  readonly mesh: InstancedMesh;
  private readonly puff: InstancedBufferAttribute;
  private readonly kind: InstancedBufferAttribute;
  private readonly tint: InstancedBufferAttribute;
  private readonly material: ShaderMaterial;
  private readonly u = {
    uTime: { value: 0 },
    uDust: { value: new Color('#dcc7a0') },
    uMud: { value: new Color('#4a3824') },
    uLight: { value: new Color(1, 1, 1) },
  };
  private next = 0;
  private readonly tmp = new Color();
  private readonly sky = new Color();

  constructor() {
    const g = new InstancedBufferGeometry();
    const corner: number[] = [];
    const blob: number[] = [];
    const index: number[] = [];
    for (let b = 0; b < BLOBS; b++) {
      const base = b * 4;
      corner.push(-1, -1, 1, -1, 1, 1, -1, 1);
      blob.push(b, b, b, b);
      index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array(BLOBS * 12), 3));
    g.setAttribute('aCorner', new Float32BufferAttribute(corner, 2));
    g.setAttribute('aBlob', new Float32BufferAttribute(blob, 1));
    g.setIndex(index);
    this.puff = new InstancedBufferAttribute(new Float32Array(SLOTS * 4).fill(-1e4), 4);
    this.kind = new InstancedBufferAttribute(new Float32Array(SLOTS * 2), 2);
    g.setAttribute('aPuff', this.puff);
    g.setAttribute('aKind', this.kind);
    this.tint = new InstancedBufferAttribute(new Float32Array(SLOTS * 3).fill(-1), 3);
    g.setAttribute('aTint', this.tint);
    g.instanceCount = SLOTS;
    this.material = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.u,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new InstancedMesh(g, this.material, SLOTS);
    // The puffs move in the shader; their bounds are unknown to three.
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /**
   * A puff under a foot: size in metres, wet for mud (or drops thrown up), in its own colour
   * (snow, sand, ash, water) or the usual dust and mud.
   */
  add(
    x: number,
    y: number,
    z: number,
    size: number,
    wet: boolean,
    time: number,
    tint?: readonly [number, number, number],
  ): void {
    const i = this.next;
    this.next = (i + 1) % SLOTS;
    this.puff.setXYZW(i, x, y, z, time);
    this.kind.setXY(i, size, wet ? 1 : 0);
    this.puff.addUpdateRange(i * 4, 4);
    this.puff.needsUpdate = true;
    this.kind.addUpdateRange(i * 2, 2);
    this.kind.needsUpdate = true;
    this.tint.setXYZ(i, tint ? tint[0] : -1, tint ? tint[1] : -1, tint ? tint[2] : -1);
    this.tint.addUpdateRange(i * 3, 3);
    this.tint.needsUpdate = true;
  }

  update(time: number): void {
    const u = this.u;
    u.uTime.value = time;
    // Sun and sky light, without going to white.
    const k = Math.min(1.1, live.sunIntensity / 2.4);
    this.tmp
      .copy(live.sun)
      .multiplyScalar(k * 0.7)
      .add(this.sky.copy(live.hemiSky).multiplyScalar(0.45));
    u.uLight.value.copy(this.tmp);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
