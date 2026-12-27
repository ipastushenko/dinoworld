/** Shaders and shared materials of the volcanoes (see Volcano.tsx). */
import { AdditiveBlending, ShaderMaterial, Vector3 } from 'three';

import { createRng } from '@/game/rng';
import { eruption, eruptionAge, type Volcano } from '@/game/world3d/volcanoes';

const LAVA_VERTEX = `
varying vec2 vXZ;
void main() {
  vXZ = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const LAVA_FRAGMENT = `
uniform float uTime;
uniform float uHeat;
varying vec2 vXZ;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  vec2 p = vXZ * 0.35;
  float a = n(p + vec2(uTime * 0.12, uTime * 0.07));
  float b = n(p * 2.3 - vec2(uTime * 0.05, uTime * 0.11));
  float crust = smoothstep(0.42, 0.62, a * 0.65 + b * 0.35);
  // Bright cracks between dark plates of cooling crust; an eruption melts the crust.
  vec3 hot = mix(vec3(1.0, 0.45, 0.05), vec3(1.0, 0.85, 0.35), b);
  vec3 dark = vec3(0.16, 0.05, 0.03);
  float melt = clamp(uHeat, 0.0, 1.0);
  vec3 c = mix(hot * (1.6 + melt * 1.2), dark, crust * (1.0 - melt * 0.7));
  gl_FragColor = vec4(c, 1.0);
}`;

const SMOKE_VERTEX = `
uniform float uTime;
uniform float uErupt;
attribute float aSeed;
varying vec2 vUv;
varying float vPhase;
varying float vSeed;
void main() {
  vUv = uv;
  vSeed = aSeed;
  float phase = fract(uTime * 0.018 + aSeed);
  vPhase = phase;
  float up = phase * (150.0 + uErupt * 90.0);
  float size = 18.0 + phase * (55.0 + uErupt * 35.0);
  vec3 centre = vec3(sin(aSeed * 40.0) * 6.0 + phase * 45.0, up + 6.0, cos(aSeed * 31.0) * 6.0 + phase * 18.0);
  vec4 mvCentre = modelViewMatrix * vec4(centre, 1.0);
  // A quad turned to the camera (its size scales with the group, like the rest).
  float scale = length(modelMatrix[0].xyz);
  mvCentre.xy += position.xy * size * scale;
  gl_Position = projectionMatrix * mvCentre;
}`;

const SMOKE_FRAGMENT = `
uniform float uErupt;
uniform float uDay;
varying vec2 vUv;
varying float vPhase;
varying float vSeed;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.35, 1.0, d)) * smoothstep(0.0, 0.08, vPhase) * (1.0 - vPhase);
  a *= 0.55 + uErupt * 0.3;
  if (a < 0.01) discard;
  // Grey smoke, darker in an eruption, lit from below by the lava near the crater.
  vec3 grey = mix(vec3(0.62, 0.6, 0.58), vec3(0.22, 0.2, 0.2), uErupt) * (0.35 + 0.65 * uDay);
  float low = 1.0 - smoothstep(0.0, 0.35, vPhase);
  float flash = uErupt * low * (0.6 + 0.4 * sin(vSeed * 50.0 + vPhase * 80.0));
  vec3 c = grey + vec3(1.0, 0.35, 0.08) * flash * 0.9;
  gl_FragColor = vec4(c, a);
}`;

const DROP_VERTEX = `
uniform float uTime;
uniform float uErupt;
uniform float uPixel;
attribute vec3 aSeed;
varying float vT;
varying float vOn;
void main() {
  float life = 2.4 + aSeed.z * 1.2;
  float t = fract(uTime / life + aSeed.x) * life;
  float ang = aSeed.y * 6.2832;
  float out_ = 3.0 + aSeed.z * 10.0;
  float upV = 26.0 + fract(aSeed.x * 7.3) * 20.0;
  vec3 p = vec3(cos(ang) * out_ * t, upV * t - 9.0 * t * t, sin(ang) * out_ * t);
  vT = t / life;
  vOn = step(fract(aSeed.x * 13.7), uErupt);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = vOn * (1.4 + aSeed.z) * uPixel / -mv.z;
}`;

const DROP_FRAGMENT = `
varying float vT;
varying float vOn;
void main() {
  if (vOn < 0.5) discard;
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  vec3 c = mix(vec3(1.0, 0.9, 0.45), vec3(1.0, 0.25, 0.02), vT) * (2.2 - vT);
  gl_FragColor = vec4(c, 1.0 - smoothstep(0.6, 1.0, d));
}`;

const ASH_VERTEX = `
uniform float uTime;
uniform vec3 uAround;
uniform float uPixel;
attribute vec3 aSeed;
void main() {
  vec3 box = vec3(60.0, 30.0, 60.0);
  vec3 p = aSeed * box;
  p.y -= uTime * (0.8 + aSeed.x * 0.4);
  p.x += sin(uTime * 0.7 + aSeed.z * 20.0) * 1.5;
  p = mod(p - uAround + box * 0.5, box) + uAround - box * 0.5;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = 0.12 * uPixel / -mv.z;
}`;

const ASH_FRAGMENT = `
uniform float uErupt;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0 || uErupt < 0.01) discard;
  gl_FragColor = vec4(0.32, 0.3, 0.3, 0.8 * uErupt);
}`;

export const time = { value: 0 };
export const pixel = { value: 600 };

function slot() {
  const heat = { value: 0 };
  const erupt = { value: 0 };
  const day = { value: 1 };
  return {
    heat,
    erupt,
    lava: new ShaderMaterial({
      uniforms: { uTime: time, uHeat: heat },
      vertexShader: LAVA_VERTEX,
      fragmentShader: LAVA_FRAGMENT,
      toneMapped: false,
    }),
    smoke: new ShaderMaterial({
      uniforms: { uTime: time, uErupt: erupt, uDay: day },
      vertexShader: SMOKE_VERTEX,
      fragmentShader: SMOKE_FRAGMENT,
      transparent: true,
      depthWrite: false,
    }),
    drops: new ShaderMaterial({
      uniforms: { uTime: time, uErupt: erupt, uPixel: pixel },
      vertexShader: DROP_VERTEX,
      fragmentShader: DROP_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
    day,
  };
}

/** Materials for the two volcanoes that can be shown (made once, shared by all scenes). */
export const SLOTS = [slot(), slot()] as const;

export const ashErupt = { value: 0 };
export const ashAround = { value: new Vector3() };
export const ASH_MATERIAL = new ShaderMaterial({
  uniforms: { uTime: time, uErupt: ashErupt, uAround: ashAround, uPixel: pixel },
  vertexShader: ASH_VERTEX,
  fragmentShader: ASH_FRAGMENT,
  transparent: true,
  depthWrite: false,
});

/** All volcano materials, for warming the shaders up before the game starts. */
export const VOLCANO_MATERIALS = [
  ...SLOTS.flatMap((s) => [s.lava, s.smoke, s.drops]),
  ASH_MATERIAL,
];

export function seeds(n: number, seed: number): Float32Array {
  const rng = createRng(seed);
  return Float32Array.from({ length: n * 3 }, () => rng.next());
}

/** Test hook: the time of a forced eruption (`?gallery=volcano`'s button, e2e). */
export const forcedEruption = { at: -1 };

/** How strong an eruption is now, forced ones included. */
export function eruptNow(v: Volcano, t: number): { strength: number; age: number } {
  if (forcedEruption.at >= 0) {
    const age = t - forcedEruption.at;
    if (age >= 0 && age < 36) {
      return { strength: Math.min(1, age / 4, (36 - age) / 8), age };
    }
  }
  return { strength: eruption(v, t), age: eruptionAge(v, t) };
}
