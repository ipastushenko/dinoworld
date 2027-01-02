import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  NormalBlending,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  type Camera,
  type IUniform,
} from 'three';

import { shared } from './groundMaterial';
import { CLEARING, GIANT_TREE, heightAt, POND, WATER_Y } from './jungleLayout';
import { light } from './jungleLight';
import { hash2 } from './noise';
import { STRIDE, type PlantSet } from './placement';
import { live } from './timeOfDay';

/**
 * The jungle's small life, each kind one instanced draw that moves only in its vertex shader
 * (nothing is written to buffers per frame):
 * - light shafts from the holes in the crowns, slanting with the sun, in the haze;
 * - butterflies fluttering in groups by the clearing, the pond and the path (asleep at night);
 * - drops falling from the big leaves, and rings spreading on the water;
 * - motes round the eye: pollen glinting in the sun by day, fireflies blinking at night.
 * Everything fades in flight (seen only from the ground).
 */
const u = {
  uTime: shared.uTime,
  uSunDir: light.uSunDir,
  uCanopy: light.uCanopy,
  uCanopyRect: light.uCanopyRect,
  uSunColor: { value: new Color() },
  uShafts: { value: 0 },
  uDay: { value: 1 },
  uNight: { value: 0 },
  uGroundY: { value: 0 },
  uLightLevel: { value: 1 },
} satisfies Record<string, IUniform>;

const HASH = /* glsl */ `
float lifeHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;

function material(
  vertexShader: string,
  fragmentShader: string,
  o: { additive?: boolean; fog?: boolean },
) {
  const uniforms: Record<string, IUniform> = o.fog ? UniformsUtils.clone(UniformsLib.fog) : {};
  Object.assign(uniforms, u);
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    fog: o.fog === true,
    blending: o.additive ? AdditiveBlending : NormalBlending,
  });
}

function instanced(base: BufferGeometry, name: string, data: Float32Array, size: number) {
  const g = new InstancedBufferGeometry();
  g.index = base.index;
  for (const [k, v] of Object.entries(base.attributes)) g.setAttribute(k, v);
  g.setAttribute(name, new InstancedBufferAttribute(data, size));
  g.instanceCount = data.length / size;
  return g;
}

function mesh(g: BufferGeometry, m: ShaderMaterial, order: number) {
  const x = new Mesh(g, m);
  x.frustumCulled = false;
  x.renderOrder = order;
  return x;
}

// ---- Light shafts ----------------------------------------------------------------------

export const SHAFT_VERT = /* glsl */ `
attribute vec4 aShaft; // x, z, top, ground
uniform vec3 uSunDir;
uniform float uTime;
varying vec2 vUv;
varying float vFade;
${HASH}
void main() {
  vec3 top = vec3(aShaft.x, aShaft.z, aShaft.y);
  vec3 dir = -normalize(uSunDir);
  float len = max(aShaft.z - aShaft.w, 1.0) / max(-dir.y, 0.25);
  vec3 mid = top + dir * len * 0.5;
  vec3 side = normalize(cross(dir, normalize(cameraPosition - mid)));
  float seed = lifeHash(aShaft.xy);
  float width = (1.0 + seed * 1.4) * mix(0.8, 1.25, position.y);
  vec3 p = top + dir * len * position.y + side * position.x * width;
  float d = distance(cameraPosition, mid);
  vFade = smoothstep(3.0, 9.0, d) * (1.0 - smoothstep(60.0, 100.0, d))
        * (0.65 + 0.35 * sin(uTime * 0.4 + seed * 6.283));
  vUv = vec2(position.x + 0.5, position.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

export const SHAFT_FRAG = /* glsl */ `
uniform vec3 uSunColor;
uniform float uShafts;
varying vec2 vUv;
varying float vFade;
void main() {
  float across = 1.0 - pow(abs(vUv.x * 2.0 - 1.0), 1.6);
  float along = smoothstep(0.05, 0.4, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
  float a = across * along * vFade * uShafts * 0.32;
  gl_FragColor = vec4(uSunColor * a, 1.0);
}`;

function shafts(data: Float32Array): Mesh {
  const plane = new PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0);
  // y: 0 at the leaves, 1 on the ground.
  return mesh(
    instanced(plane, 'aShaft', data, 4),
    material(SHAFT_VERT, SHAFT_FRAG, { additive: true }),
    5,
  );
}

// ---- Butterflies -----------------------------------------------------------------------

export const FLY_VERT = /* glsl */ `
attribute vec4 aHome; // x, y, z, seed
attribute vec4 aWing; // side (or across), u (out from the body), v (back to front), part
uniform float uTime;
uniform float uDay;
varying vec4 vWing;
varying float vSeed;
#include <fog_pars_vertex>
void main() {
  float s = aHome.w;
  float t = uTime * (0.35 + s * 0.3) + s * 40.0;
  float R = 1.5 + s * 2.5;
  vec3 off = vec3(sin(t) * R, sin(t * 1.9 + s * 3.0) * 0.45, sin(t * 0.73 + 1.3) * R);
  vec3 vel = vec3(cos(t) * R, 0.0, cos(t * 0.73 + 1.3) * R * 0.73);
  float yaw = atan(vel.x, vel.z);
  float beat = uTime * (14.0 + s * 6.0) + s * 20.0;
  float span = 0.17 * uDay;
  vec3 v;
  if (aWing.w < 1.5) {
    // Wings: the fore pair bigger and forward, the hind pair a beat behind.
    bool fore = aWing.w < 0.5;
    float flap = sin(beat - (fore ? 0.0 : 0.35)) * 1.15 + 0.25;
    float x = aWing.y * (fore ? 1.0 : 0.8);
    float z = fore ? -0.05 + aWing.z * 0.9 : -0.6 + aWing.z * 0.72;
    v = vec3(aWing.x * x * cos(flap), x * sin(flap), z);
  } else {
    // The body: a thin cross of two strips, head forward.
    float w = 0.07 * (1.0 - 0.5 * abs(aWing.z * 2.0 - 1.2));
    vec3 across = aWing.w < 2.5 ? vec3(aWing.x * w, 0.0, 0.0) : vec3(0.0, aWing.x * w, 0.0);
    v = across + vec3(0.0, 0.0, -0.75 + aWing.z * 1.1);
  }
  v.y += sin(beat) * 0.06;
  v *= span;
  float c = cos(yaw);
  float sn = sin(yaw);
  v = vec3(v.x * c + v.z * sn, v.y, -v.x * sn + v.z * c);
  vec3 body = aHome.xyz + off;
  // Close to the eye a butterfly shrinks away instead of covering the view.
  v *= smoothstep(0.8, 1.8, distance(cameraPosition, body));
  vec3 p = body + v;
  vWing = aWing;
  vSeed = s;
  vec4 mvPosition = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

export const FLY_FRAG = /* glsl */ `
uniform float uLightLevel;
varying vec4 vWing;
varying float vSeed;
#include <fog_pars_fragment>
void main() {
  vec3 dark = vec3(0.07, 0.05, 0.05);
  vec3 col;
  if (vWing.w > 1.5) {
    // Body: dark, rounded at both ends.
    float along = vWing.z;
    if (abs(vWing.x) > 1.0 - pow(abs(along * 2.0 - 1.0), 6.0)) discard;
    col = vec3(0.16, 0.11, 0.08);
  } else {
    vec3 base = vSeed < 0.3 ? vec3(1.0, 0.48, 0.05)
              : vSeed < 0.55 ? vec3(0.12, 0.5, 1.0)
              : vSeed < 0.8 ? vec3(1.0, 0.85, 0.12)
              : vec3(0.97, 0.96, 0.92);
    vec2 p = vWing.yz;
    bool fore = vWing.w < 0.5;
    vec2 c = fore ? vec2(0.48, 0.58) : vec2(0.42, 0.45);
    vec2 r = fore ? vec2(0.52, 0.44) : vec2(0.45, 0.48);
    float d = length((p - c) / r);
    if (d > 1.0) discard;
    col = mix(base * 0.55, base, smoothstep(0.0, 0.3, p.x));
    // Veins.
    float a = atan(p.y - 0.5, p.x);
    col *= 0.85 + 0.15 * smoothstep(0.0, 0.08, abs(fract(a * 2.2) - 0.5));
    // A dark border with white dots on it.
    float band = smoothstep(0.72, 0.78, d);
    col = mix(col, dark, band);
    float dots = step(abs(fract(a * 3.0) - 0.5), 0.13) * step(0.8, d) * step(d, 0.93);
    col = mix(col, vec3(1.0), dots * (fore ? 1.0 : 0.6));
    // An eye on the hind wings.
    if (!fore) {
      float e = length(p - vec2(0.55, 0.42));
      col = mix(col, dark, step(e, 0.13));
      col = mix(col, vec3(1.0, 0.85, 0.2), step(e, 0.09));
      col = mix(col, dark, step(e, 0.045));
    }
  }
  gl_FragColor = vec4(col * uLightLevel, 1.0);
  #include <fog_fragment>
}`;

export function wingGeometry(): BufferGeometry {
  // Per side a fore and a hind wing (quads u × v), and a body of two crossed strips.
  const wing: number[] = [];
  const idx: number[] = [];
  const quad = (corners: number[][]) => {
    const base = wing.length / 4;
    for (const c of corners) wing.push(...c);
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  };
  for (const side of [-1, 1]) {
    for (const part of [0, 1]) {
      quad([
        [side, 0, 0, part],
        [side, 1, 0, part],
        [side, 0, 1, part],
        [side, 1, 1, part],
      ]);
    }
  }
  for (const part of [2, 3]) {
    quad([
      [-1, 0, 0, part],
      [1, 0, 0, part],
      [-1, 0, 1, part],
      [1, 0, 1, part],
    ]);
  }
  const g = new BufferGeometry();
  g.setAttribute(
    'position',
    new Float32BufferAttribute(new Float32Array((wing.length / 4) * 3), 3),
  );
  g.setAttribute('aWing', new Float32BufferAttribute(wing, 4));
  g.setIndex(idx);
  return g;
}

function butterflies(): Mesh {
  const homes: number[] = [];
  const add = (x: number, z: number, n: number, spread: number, seed: number) => {
    for (let i = 0; i < n; i++) {
      const hx = x + (hash2(seed, i) - 0.5) * spread;
      const hz = z + (hash2(seed, i + 50) - 0.5) * spread;
      homes.push(
        hx,
        Math.max(heightAt(hx, hz), WATER_Y) + 0.8 + hash2(seed, i + 9) * 1.4,
        hz,
        hash2(seed, i + 99),
      );
    }
  };
  // Half as many as at first (the family found them too many): a few here and there.
  add(CLEARING.x, CLEARING.z, 8, CLEARING.r * 1.4, 1);
  add(POND.x, POND.z, 5, POND.r * 2.4, 2);
  add(GIANT_TREE.x + 10, GIANT_TREE.z - 6, 3, 10, 3);
  add(-4, 45, 3, 10, 4);
  add(30, -30, 3, 12, 5);
  add(-60, 60, 3, 14, 6);
  const g = instanced(wingGeometry(), 'aHome', new Float32Array(homes), 4);
  return mesh(g, material(FLY_VERT, FLY_FRAG, { fog: true }), 3);
}

// ---- Drops and rings -------------------------------------------------------------------

const DROP_VERT = /* glsl */ `
attribute vec4 aDrop; // x, top, z, ground
uniform float uTime;
varying float vA;
varying vec2 vUv;
${HASH}
void main() {
  float seed = lifeHash(aDrop.xz);
  float period = 2.5 + seed * 4.5;
  float t = mod(uTime + seed * period, period);
  float y = aDrop.y - 4.9 * t * t;
  float falling = step(aDrop.w, y);
  vec3 center = vec3(aDrop.x, max(y, aDrop.w), aDrop.z);
  vec3 toCam = cameraPosition - center;
  vec3 side = normalize(vec3(toCam.z, 0.0, -toCam.x));
  float speed = min(9.8 * t, 6.0);
  vec3 p = center + side * position.x * 0.03 + vec3(0.0, position.y * (0.05 + speed * 0.03), 0.0);
  float d = length(toCam);
  vA = falling * (1.0 - smoothstep(25.0, 40.0, d));
  vUv = position.xy + 0.5;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const DROP_FRAG = /* glsl */ `
uniform float uLightLevel;
varying float vA;
varying vec2 vUv;
void main() {
  if (vA <= 0.0) discard;
  float a = (1.0 - abs(vUv.x * 2.0 - 1.0)) * vA * 0.8;
  gl_FragColor = vec4(vec3(0.85, 0.95, 1.0) * (0.4 + 0.6 * uLightLevel), a);
}`;

const RING_VERT = /* glsl */ `
attribute vec3 aRing; // x, z, seed
uniform float uTime;
varying vec2 vUv;
varying float vT;
varying float vFar;
void main() {
  float period = 2.0 + aRing.z * 4.0;
  vT = mod(uTime + aRing.z * 17.0, period) / 1.4;
  vec3 p = vec3(aRing.x + position.x * 1.4, ${WATER_Y.toFixed(2)} + 0.03, aRing.y + position.y * 1.4);
  vUv = position.xy * 2.0;
  vFar = 1.0 - smoothstep(25.0, 45.0, distance(cameraPosition, p));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const RING_FRAG = /* glsl */ `
uniform float uLightLevel;
varying vec2 vUv;
varying float vT;
varying float vFar;
void main() {
  if (vT > 1.0) discard;
  float d = length(vUv);
  float ring = smoothstep(0.07, 0.0, abs(d - vT)) * (1.0 - vT);
  gl_FragColor = vec4(vec3(0.9, 0.97, 1.0) * (0.5 + 0.5 * uLightLevel), ring * 0.55 * vFar);
}`;

function drops(p: PlantSet): Mesh {
  const out: number[] = [];
  for (const kind of ['banana', 'ear'] as const) {
    const a = p[kind];
    for (let i = 0; i < a.length; i += STRIDE) {
      const x = a[i] ?? 0;
      const z = a[i + 2] ?? 0;
      if (x * x + z * z > 110 * 110) continue;
      const k = i / STRIDE;
      if (hash2(k, kind.length) > 0.45) continue;
      const ang = hash2(k, 7) * 6.283;
      const r = 0.8 + hash2(k, 8) * 1.2;
      const dx = x + Math.cos(ang) * r;
      const dz = z + Math.sin(ang) * r;
      const ground = Math.max(heightAt(dx, dz), WATER_Y);
      out.push(dx, (a[i + 1] ?? 0) + 1.2 + hash2(k, 9) * 1.3, dz, ground);
    }
  }
  const quad = new PlaneGeometry(1, 1);
  return mesh(
    instanced(quad, 'aDrop', new Float32Array(out), 4),
    material(DROP_VERT, DROP_FRAG, {}),
    4,
  );
}

function rings(): Mesh {
  const out: number[] = [];
  let tries = 0;
  while (out.length < 160 * 3 && tries < 20000) {
    tries++;
    const x = (hash2(tries, 1) - 0.5) * 240;
    const z = (hash2(tries, 2) - 0.5) * 240;
    if (heightAt(x, z) > WATER_Y - 0.12) continue;
    out.push(x, z, hash2(tries, 3));
  }
  const quad = new PlaneGeometry(1, 1);
  return mesh(
    instanced(quad, 'aRing', new Float32Array(out), 3),
    material(RING_VERT, RING_FRAG, {}),
    4,
  );
}

// ---- Pollen by day, fireflies at night -------------------------------------------------

const MOTE_VERT = /* glsl */ `
attribute vec3 aMote; // random 0..1
uniform float uTime;
uniform float uNight;
uniform float uGroundY;
uniform sampler2D uCanopy;
uniform vec4 uCanopyRect;
varying vec2 vUv;
varying float vGlow;
void main() {
  float box = 34.0;
  vec2 drift = vec2(sin(uTime * 0.1 + aMote.z * 6.0), cos(uTime * 0.08 + aMote.x * 6.0)) * 2.0
             + vec2(uTime * 0.15, uTime * 0.05);
  vec2 xz = mod(aMote.xy * box + drift - cameraPosition.xz, box) - box * 0.5 + cameraPosition.xz;
  float hi = mix(0.4 + aMote.z * 5.0, 0.3 + aMote.z * 2.5, uNight);
  float y = uGroundY + hi + sin(uTime * (0.5 + aMote.x) + aMote.y * 9.0) * 0.4;
  vec3 c = vec3(xz.x, y, xz.y);
  // Pollen shows where the sun reaches it; fireflies blink.
  vec2 uv = (xz - uCanopyRect.xy) * uCanopyRect.z;
  float sun = 1.0 - texture2D(uCanopy, uv).r * 0.85;
  float blink = pow(max(sin(uTime * (0.9 + aMote.z) + aMote.x * 40.0), 0.0), 5.0);
  vGlow = mix(sun * 0.55, blink * 1.6, uNight);
  float size = mix(0.035, 0.07, uNight);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 p = c + (right * position.x + up * position.y) * size * 2.0;
  float d = distance(cameraPosition, c);
  vGlow *= 1.0 - smoothstep(12.0, 17.0, d);
  // Right by the eye a glint would be a big blurry ball: those fade away.
  vGlow *= smoothstep(1.5, 4.0, d);
  // Only some of them show (the family found the glints too many): a quarter of the pollen
  // by day, a third of the fireflies at night.
  vGlow *= step(fract(aMote.x * 7.31 + aMote.z * 3.17), mix(0.25, 0.33, uNight));
  vUv = position.xy * 2.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const MOTE_FRAG = /* glsl */ `
uniform float uNight;
uniform float uDay;
varying vec2 vUv;
varying float vGlow;
void main() {
  float r = dot(vUv, vUv);
  float a = exp(-r * 5.0) * vGlow;
  vec3 col = mix(vec3(1.0, 0.95, 0.7), vec3(0.75, 1.0, 0.35), uNight);
  gl_FragColor = vec4(col * a, 1.0);
}`;

function motes(): Mesh {
  const n = 500;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) a[i] = hash2(i, 11);
  return mesh(
    instanced(new PlaneGeometry(1, 1), 'aMote', a, 3),
    material(MOTE_VERT, MOTE_FRAG, { additive: true }),
    6,
  );
}

// ---- All together ----------------------------------------------------------------------

export class Life {
  readonly group = new Group();
  private readonly all: Mesh[];
  private readonly lowLife: Mesh[];

  constructor(p: PlantSet, shaftData: Float32Array) {
    const s = shafts(shaftData);
    this.lowLife = [butterflies(), drops(p), rings(), motes()];
    this.all = [s, ...this.lowLife];
    for (const m of this.all) this.group.add(m);
  }

  update(camera: Camera, air: number): void {
    const ground = 1 - air;
    u.uSunColor.value.copy(live.sun).multiplyScalar(Math.min(1.2, live.sunIntensity / 2));
    u.uShafts.value = live.shafts * ground;
    u.uNight.value = live.night;
    u.uDay.value = 1 - live.night;
    u.uLightLevel.value = 0.35 + 0.65 * Math.min(1, live.sunIntensity / 2.6);
    u.uGroundY.value = Math.max(heightAt(camera.position.x, camera.position.z), WATER_Y);
    for (const m of this.lowLife) m.visible = air < 0.99;
  }

  dispose(): void {
    for (const m of this.all) {
      m.geometry.dispose();
      (m.material as ShaderMaterial).dispose();
    }
  }
}
