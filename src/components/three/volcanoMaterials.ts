/**
 * Materials of the volcanoes (see Volcano.tsx), in the look of the volcano scene:
 * - the lava: a lake in the crater and seven rivers down the slopes, one shape with a shader
 *   of dark crust plates and bright cracks that flows, glows and cools down (one draw);
 * - the smoke: round cartoon billows under the world's toon light, rising, growing, leaning
 *   with the wind and shrinking away high up, all moved in the shader (one draw);
 * - the lava bombs of an eruption: glowing lumps flying up and falling back, cooling as they
 *   fall (one draw);
 * - the ash falling near an erupting volcano.
 */
import {
  Color,
  MeshLambertMaterial,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from 'three';

import { patchLight } from '@/components/jungle/jungleLight';
import { createRng } from '@/game/rng';
import { eruption, eruptionAge, type Volcano } from '@/game/world3d/volcanoes';

import { warmLater } from './warmList';

const LAVA_VERTEX = /* glsl */ `
#include <fog_pars_vertex>
attribute vec3 aInfo; // flow speed, edge (0 middle .. 1 bank), metres from the crater's middle
uniform float uTime;
varying vec2 vFlow;
varying float vEdge;
varying float vD;
void main() {
  vFlow = uv - vec2(mod(uTime, 3600.0) * aInfo.x, 0.0);
  vEdge = aInfo.y;
  vD = aInfo.z;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const LAVA_FRAGMENT = /* glsl */ `
#include <fog_pars_fragment>
uniform float uFront;
uniform float uHot;
uniform float uHeat;
uniform float uDay;
varying vec2 vFlow;
varying float vEdge;
varying float vD;
// A hash without sin(): stays smooth far from zero (the flow runs on for hours).
float h(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float n(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  // The lake is always hot; the rivers of old eruptions lie as dark crust down the slopes, and
  // a new eruption runs hot lava down them only as far as it has come.
  bool lake = vD < 1.0;
  vec2 p = vFlow * vec2(0.35, 0.9);
  float a = n(p);
  float b = n(p * 2.7 + 3.1);
  float heat = lake ? 1.0 : uHot * step(vD, uFront);
  // The tongue at the front is the hottest; a cooled river is all crust.
  float tongue = lake ? 0.0 : smoothstep(uFront - 14.0, uFront - 1.0, vD) * heat;
  float melt = lake ? uHeat * 0.35 : tongue * 0.35;
  // Cooled, the plates close up and only thin cracks glow a dull red.
  float crust = smoothstep(0.5, 0.7, a * 0.6 + b * 0.4 + vEdge * 0.35 + (1.0 - heat) * 0.3 - melt);
  vec3 hot = mix(vec3(1.0, 0.36, 0.04), vec3(1.0, 0.78, 0.3), b) * (1.2 + heat * 0.9 + melt * 2.0);
  hot *= max(heat, 0.1);
  vec3 dark = mix(vec3(0.075, 0.04, 0.035), vec3(0.11, 0.06, 0.045), a) * (0.45 + 0.55 * uDay);
  gl_FragColor = vec4(mix(hot, dark, crust), 1.0);
  #include <fog_fragment>
}`;

/** The world's light of the moment, for the smoke and the bombs (set by Volcanoes). */
export const time = { value: 0 };

const SMOKE_PARS = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uErupt;
varying float vLow;
`;

/**
 * A billow: born small in the crater, rising, growing, drifting with the wind, and shrinking
 * away at the top (no see-through: the puffs are solid like the scene's clouds).
 */
const SMOKE_MOVE = /* glsl */ `
float phase = fract(uTime * 0.011 + aSeed);
float grow = smoothstep(0.0, 0.1, phase) * (1.0 - smoothstep(0.72, 1.0, phase));
float size = (6.0 + phase * 26.0) * (0.7 + 0.6 * fract(aSeed * 7.31)) * (1.0 + uErupt * 0.45) * grow;
float spin = aSeed * 37.0 + uTime * 0.04;
float cs = cos(spin);
float sn = sin(spin);
float out_ = 3.0 + phase * 26.0;
vec3 centre = vec3(
  cos(aSeed * 53.0) * out_ + phase * phase * 100.0,
  4.0 + phase * (150.0 + uErupt * 80.0),
  sin(aSeed * 53.0) * out_ - phase * phase * 25.0);
vec3 shape = position * vec3(1.0, 0.72, 1.0);
shape.xz = vec2(cs * shape.x - sn * shape.z, sn * shape.x + cs * shape.z);
vec3 transformed = centre + shape * size;
vLow = 1.0 - smoothstep(0.0, 0.3, phase);
`;

const SMOKE_FRAG_PARS = /* glsl */ `
uniform float uErupt;
uniform float uGlow;
uniform vec3 uHazeColor;
uniform float uHaze;
varying float vLow;
`;

const BOMB_PARS = /* glsl */ `
attribute vec3 aSeed;
uniform float uTime;
uniform float uErupt;
varying float vCool;
`;

/** A lava bomb: thrown up and out of the crater, falling back on the slopes, then a rest. */
const BOMB_MOVE = /* glsl */ `
float g = 14.0;
float upV = 22.0 + aSeed.x * 18.0;
float life = (upV + sqrt(upV * upV + 2.0 * g * 30.0)) / g;
float t = mod(uTime + aSeed.y * 11.0, life * 1.5);
float on = step(t, life) * step(fract(aSeed.x * 13.7), uErupt);
float ang = aSeed.y * 6.2832;
float out_ = 3.0 + aSeed.z * 9.0;
vec3 centre = vec3(cos(ang) * out_ * t, upV * t - 0.5 * g * t * t, sin(ang) * out_ * t);
vec3 transformed = centre + position * (0.45 + aSeed.z * 0.8) * on;
vCool = clamp(t / life, 0.0, 1.0);
`;

function lava(): ShaderMaterial {
  return warmLater(
    new ShaderMaterial({
      uniforms: UniformsUtils.merge([
        UniformsLib.fog,
        { uFront: { value: 0 }, uHot: { value: 0 }, uHeat: { value: 0 }, uDay: { value: 1 } },
      ]),
      vertexShader: LAVA_VERTEX,
      fragmentShader: LAVA_FRAGMENT,
      fog: true,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
}

/** A toon-lit Lambert material whose shape is moved in the vertex shader. */
function moving(
  key: string,
  color: string,
  pars: string,
  move: string,
  uniforms: Record<string, { value: unknown }>,
  frag: (shader: WebGLProgramParametersWithUniforms) => void,
): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ color, flatShading: true });
  m.onBeforeCompile = (shader) => {
    patchLight(shader, { canopy: false });
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${pars}`)
      .replace('#include <begin_vertex>', move);
    frag(shader);
  };
  m.customProgramCacheKey = () => `volcano-${key}`;
  return warmLater(m);
}

interface Slot {
  erupt: { value: number };
  glow: { value: number };
  haze: { value: number };
  lava: ShaderMaterial;
  smoke: MeshLambertMaterial;
  bombs: MeshLambertMaterial;
}

/** The haze colour of the far smoke (the fog's). */
export const hazeColor = { value: new Color('#9aa4ae') };

function slot(): Slot {
  const erupt = { value: 0 };
  const glow = { value: 0 };
  const haze = { value: 0 };
  const s = { erupt, glow, haze } as Slot;
  s.lava = lava();
  s.smoke = moving(
    'smoke',
    '#8a8380',
    SMOKE_PARS,
    SMOKE_MOVE,
    { uTime: time, uErupt: erupt, uGlow: glow, uHaze: haze, uHazeColor: hazeColor },
    (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${SMOKE_FRAG_PARS}`)
        // Darker in an eruption, and lit red from below by the lava near the crater.
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb *= mix(1.0, 0.42, uErupt);',
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.85, 0.16, 0.03) * vLow * vLow * uGlow;',
        )
        // Seen from far off, the column takes the colour of the air (it has no fog of its own:
        // it is drawn nearer than it is).
        .replace(
          '#include <dithering_fragment>',
          '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeColor, uHaze);',
        );
    },
  );
  s.smoke.fog = false;
  s.bombs = moving(
    'bombs',
    '#3a2a24',
    BOMB_PARS,
    BOMB_MOVE,
    { uTime: time, uErupt: erupt },
    (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vCool;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
totalEmissiveRadiance += mix(vec3(1.0, 0.85, 0.4), vec3(0.9, 0.2, 0.02), vCool) * (2.6 - 2.0 * vCool);`,
        );
    },
  );
  return s;
}

/** Materials for the two volcanoes that can be shown (made once, shared by all scenes). */
export const SLOTS = [slot(), slot()] as const;

const ASH_VERTEX = /* glsl */ `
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
  gl_PointSize = 0.14 * uPixel / -mv.z;
}`;

const ASH_FRAGMENT = /* glsl */ `
uniform float uErupt;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0 || uErupt < 0.01) discard;
  gl_FragColor = vec4(0.3, 0.28, 0.28, 0.85 * uErupt);
}`;

export const pixel = { value: 600 };
export const ashErupt = { value: 0 };
export const ashAround = { value: new Vector3() };
export const ASH_MATERIAL = warmLater(
  new ShaderMaterial({
    uniforms: { uTime: time, uErupt: ashErupt, uAround: ashAround, uPixel: pixel },
    vertexShader: ASH_VERTEX,
    fragmentShader: ASH_FRAGMENT,
    transparent: true,
    depthWrite: false,
  }),
);

export function seeds(n: number, seed: number): Float32Array {
  const rng = createRng(seed);
  return Float32Array.from({ length: n * 3 }, () => rng.next());
}

/** Test hook: the time of a forced eruption (`?gallery=volcano`, e2e). */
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
