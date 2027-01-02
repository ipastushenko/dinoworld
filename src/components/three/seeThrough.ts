import { Vector2, type WebGLProgramParametersWithUniforms } from 'three';

import { shared } from '@/components/jungle/groundMaterial';

import { landLightPatch } from './landLight';

/** Values shared by all patched materials, updated every frame by the game loop. */
export const sharedUniforms = {
  uSeeCam: shared.uSeeCam,
  uSeeHero: shared.uSeeHero,
  uTime: { value: 0 },
  /** How hard the wind blows: 1 usually, more in rain and storms. */
  uWind: { value: 1 },
  /**
   * Grass and small things melt away with distance: each one between x and y metres from the
   * camera (its own point, by a hash of its place), so the edge is never a line.
   */
  uFadeGrass: { value: new Vector2(1e5, 1e5) },
  uFadeSmall: { value: new Vector2(1e5, 1e5) },
  uFadeMedium: { value: new Vector2(1e5, 1e5) },
};

export type FadeKind = 'grass' | 'small' | 'medium';

const FADE_UNIFORM: Record<FadeKind, 'uFadeGrass' | 'uFadeSmall' | 'uFadeMedium'> = {
  grass: 'uFadeGrass',
  small: 'uFadeSmall',
  medium: 'uFadeMedium',
};

/** Shrinks an instance to nothing past its own distance (in the band of `uniform`). */
const fadeVertex = (uniform: string) => `
  #ifdef USE_INSTANCING
  {
    vec3 fadeAt = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
    float fadeHash = fract(sin(dot(fadeAt.xz, vec2(12.9898, 78.233))) * 43758.5453);
    float fadeEnd = mix(${uniform}.x, ${uniform}.y, fadeHash);
    transformed *= 1.0 - smoothstep(fadeEnd - 10.0, fadeEnd, distance(fadeAt, cameraPosition));
  }
  #endif`;

/** Material patch that only fades instances with distance (for cheap far grass). */
export function fadePatch(kind: FadeKind) {
  const uniform = FADE_UNIFORM[kind];
  return (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms[uniform] = sharedUniforms[uniform];
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform vec2 ${uniform};`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${fadeVertex(uniform)}`);
    landLightPatch(shader);
  };
}

/** Kept for older imports: the camera and hero uniforms. */
export const seeThroughUniforms = sharedUniforms;

const SEE_VERTEX = `#include <project_vertex>
  vec4 seeWorld = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    seeWorld = instanceMatrix * seeWorld;
  #endif
  vSeeWorld = (modelMatrix * seeWorld).xyz;`;

const SEE_FRAGMENT = `#include <clipping_planes_fragment>
  vec3 seeAB = uSeeHero - uSeeCam;
  float seeT = clamp(dot(vSeeWorld - uSeeCam, seeAB) / max(dot(seeAB, seeAB), 0.0001), 0.0, 1.0);
  float seeD = length(vSeeWorld - (uSeeCam + seeAB * seeT));
  if (seeT < 0.93) {
    float dither = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0);
    if (seeD < 1.3 || (seeD < 2.3 && dither < 1.0)) discard;
  }`;

/**
 * Material patch: parts that stand between the camera and the hero fade out with a dither
 * pattern, so the hero is never hidden behind leaves or roofs.
 */
export function applySeeThrough(shader: WebGLProgramParametersWithUniforms): void {
  patch(shader, 0);
}

/**
 * Material patch for plants: like applySeeThrough, and they sway in the wind. The sway grows
 * with the height above the instance's base, so roots stay in place.
 */
/** Wind sway; `shrink` also makes grass low right in front of the camera. */
export function windPatch(strength: number, shrink = false, fade?: FadeKind) {
  return (shader: WebGLProgramParametersWithUniforms) => {
    patch(shader, strength, shrink, fade);
  };
}

function patch(
  shader: WebGLProgramParametersWithUniforms,
  wind: number,
  shrink = false,
  fade?: FadeKind,
): void {
  const fadeUniform = fade ? FADE_UNIFORM[fade] : null;
  if (fadeUniform) shader.uniforms[fadeUniform] = sharedUniforms[fadeUniform];
  shader.uniforms.uSeeCam = sharedUniforms.uSeeCam;
  shader.uniforms.uSeeHero = sharedUniforms.uSeeHero;
  shader.uniforms.uTime = sharedUniforms.uTime;
  shader.uniforms.uWind = sharedUniforms.uWind;
  const sway =
    wind > 0
      ? `#include <begin_vertex>
  {
    vec3 base = vec3(0.0);
    #ifdef USE_INSTANCING
      base = instanceMatrix[3].xyz;
    #endif
    ${
      shrink
        ? `// Tall blades right before the lens hide the hero: they grow up only farther off.
    float camD = distance(base.xz, uSeeCam.xz);
    transformed.y *= mix(0.3, 1.0, smoothstep(1.5, 6.0, camD));`
        : ''
    }
    float bend = max(transformed.y, 0.0) * ${wind.toFixed(3)} * uWind;
    float t = uTime * 1.6 + base.x * 0.21 + base.z * 0.17;
    transformed.x += (sin(t) + 0.4 * sin(t * 2.7)) * bend;
    transformed.z += cos(t * 0.8) * bend * 0.6;
  }`
      : '#include <begin_vertex>';
  const faded = fadeUniform ? `${sway}${fadeVertex(fadeUniform)}` : sway;
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>\nvarying vec3 vSeeWorld;\nuniform float uTime;\nuniform float uWind;\nuniform vec3 uSeeCam;${fadeUniform ? `\nuniform vec2 ${fadeUniform};` : ''}`,
    )
    .replace('#include <begin_vertex>', faded)
    .replace('#include <project_vertex>', SEE_VERTEX);
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vSeeWorld;\nuniform vec3 uSeeCam;\nuniform vec3 uSeeHero;',
    )
    .replace('#include <clipping_planes_fragment>', SEE_FRAGMENT);
  landLightPatch(shader);
}
