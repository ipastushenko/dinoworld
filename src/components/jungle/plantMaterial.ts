import { DoubleSide, FrontSide, MeshLambertMaterial, Vector4, type IUniform } from 'three';

import { shared } from './groundMaterial';
import { patchLight } from './jungleLight';

/**
 * The plants' material: the scene's light (Lambert; toon steps come in stage 4), colours from
 * the vertices, and everything that moves done in the vertex shader — no buffers change per
 * frame:
 * - wind: the higher a point above the plant's foot, the more it sways; every plant has its own
 *   phase (a hash of where it stands); leaves flutter a little on top;
 * - range: plants dissolve in and out near the ends of their range (a stable screen-space dither
 *   pattern, no transparency), and small ones when taking off — they never grow or shrink, so
 *   nothing seems to sprout as one walks or flies on. Two forms of one plant (near and far)
 *   share a band where one dissolves as the other appears, with complementary thresholds;
 * - crowns: each tree gets its own green (yellow-green to deep emerald), a few are in bloom.
 */
export interface PlantLook {
  /** Program key: every material has constant code of its own. */
  key: string;
  /** Sway at full height, metres. */
  wind: number;
  /** Height above the foot that sways fully, metres. */
  windHeight: number;
  /** Added to the height (a crown's middle is high above its own origin). */
  lift?: number;
  /** Leaf flutter, metres. */
  flutter?: number;
  /** Dissolve over the outer 45% of the range (ground cover, undergrowth). */
  shrink?: boolean;
  /** Dissolve out over this many metres before the end of the range (a form handing over). */
  fadeOut?: number;
  /** Dissolve in over this many metres after the start of the range (a form taking over). */
  fadeIn?: number;
  /** Half of these plants dissolve already over 45–75% of the range (grass thinning out). */
  thin?: boolean;
  /** Per-tree crown colours. */
  crown?: boolean;
  doubleSide?: boolean;
  /** In the crowns' shade (default: everything but crowns). */
  canopy?: boolean;
  /** Leaves part before the eye (one walks through them), metres. */
  push?: number;
  /** Waves of wind running over the plants (a meadow's grass), metres of bend at the crest. */
  gusts?: number;
  /** Thins out with a dither where it stands between the camera and the explorer. */
  see?: boolean;
}

/** The forest crowns' look: a gentle sway high up, leaf flutter, the per-tree greens. */
export const crownLook = (key: string): PlantLook => ({
  key,
  wind: 0.12,
  windHeight: 6,
  lift: 6,
  flutter: 0.04,
  crown: true,
});

export interface PlantMaterial {
  material: MeshLambertMaterial;
  /** x: range in metres (0 = none), y: show (0..1, taking off). */
  look: IUniform<Vector4>;
}

const lin = (c: number) => Math.pow(c, 2.2).toFixed(4);
const rgb = (r: number, g: number, b: number) => `vec3(${lin(r)}, ${lin(g)}, ${lin(b)})`;

const CROWN_GLSL = /* glsl */ `
vec3 crownTint(float s) {
  vec3 a = ${rgb(0.62, 0.74, 0.26)};
  vec3 b = ${rgb(0.38, 0.6, 0.2)};
  vec3 c = ${rgb(0.2, 0.48, 0.26)};
  vec3 d = ${rgb(0.15, 0.36, 0.2)};
  vec3 t = s < 0.33 ? mix(a, b, s * 3.0) : s < 0.66 ? mix(b, c, (s - 0.33) * 3.0) : mix(c, d, (s - 0.66) * 3.0);
  return t;
}
`;

export function plantMaterial(o: PlantLook): PlantMaterial {
  const m = new MeshLambertMaterial({
    vertexColors: true,
    side: o.doubleSide ? DoubleSide : FrontSide,
  });
  const look: IUniform<Vector4> = { value: new Vector4(0, 1, 0, 0) };
  const f = (n: number) => n.toFixed(3);
  // uPlantLook: x the end of the range, y shown (fades on take-off), z the start of the range,
  // w the flight factor the range was stretched by.
  const fades = [o.shrink, o.fadeOut, o.fadeIn, o.thin].some(Boolean);
  const out = o.shrink
    ? `plantFade.x *= clamp((uPlantLook.x - plantD) / (uPlantLook.x * 0.45), 0.0, 1.0);`
    : o.fadeOut
      ? `plantFade.x *= clamp((uPlantLook.x - plantD) / (${f(o.fadeOut)} * uPlantLook.w), 0.0, 1.0);`
      : '';
  const inn = o.fadeIn
    ? `plantFade.y = clamp((plantD - uPlantLook.z) / (${f(o.fadeIn)} * uPlantLook.w), 0.0, 1.0);`
    : '';
  const thin = o.thin
    ? `if (fract(plantSeed * 7.77) > 0.5)
         plantFade.x *= clamp((uPlantLook.x * 0.75 - plantD) / (uPlantLook.x * 0.3), 0.0, 1.0);`
    : '';
  const fade = fades
    ? `float plantD = distance(cameraPosition.xz, plantO.xz);
       vec2 plantFade = vec2(plantShow, 1.0);
       ${out}
       ${inn}
       ${thin}
       vPlantFade = plantFade;
       // Wholly gone: fold it to a point, so it costs no pixels at all.
       plantShow = (plantFade.x <= 0.0 || plantFade.y <= 0.0) ? 0.0 : 1.0;`
    : '';
  const push = o.push
    ? `vec3 plantAway = plantW.xyz - cameraPosition;
       float plantNear = length(plantAway);
       plantW.xyz += plantAway / max(plantNear, 0.001) * max(${f(o.push)} - plantNear, 0.0) * 0.9;`
    : '';
  // A wave runs across the field: the grass bends with it and shows its lighter side.
  const gusts = o.gusts
    ? `float plantGust = pow(0.5 + 0.5 * sin(dot(plantO.xz, vec2(0.055, 0.03)) - uTime * 1.5), 4.0);
       plantGust *= 0.6 + 0.4 * sin(dot(plantO.xz, vec2(-0.011, 0.017)) + uTime * 0.2);
       plantW.x += plantGust * plantH * ${f(o.gusts)};
       plantW.z += plantGust * plantH * ${f(o.gusts * 0.55)};
       plantW.y -= plantGust * plantH * ${f(o.gusts * 0.25)};
       vColor.rgb *= 1.0 + plantGust * 0.35 * min(plantH, 1.0);`
    : '';
  const crown = o.crown
    ? `vColor.rgb *= crownTint(plantSeed);
       float bloom = step(0.955, fract(plantSeed * 17.31));
       float lightness = dot(vColor.rgb, vec3(0.3, 0.6, 0.1)) / max(0.01, dot(crownTint(plantSeed), vec3(0.3, 0.6, 0.1)));
       vColor.rgb = mix(vColor.rgb, ${rgb(0.93, 0.6, 0.68)} * lightness, bloom * 0.75);`
    : '';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uPlantLook = look;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
uniform vec4 uPlantLook;
varying vec3 vJWorld;
${o.see ? 'varying vec3 vSeeRest;' : ''}
${fades ? 'varying vec2 vPlantFade;' : ''}
float plantHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
${o.crown ? CROWN_GLSL : ''}`,
      )
      .replace(
        '#include <project_vertex>',
        `#ifdef USE_INSTANCING
  mat4 plantM = modelMatrix * instanceMatrix;
#else
  mat4 plantM = modelMatrix;
#endif
  vec3 plantO = plantM[3].xyz;
  vec4 plantW = plantM * vec4(transformed, 1.0);
  float plantSeed = plantHash(floor(plantO.xz * 4.0));
  float plantShow = uPlantLook.y;
  ${fade}
  plantW.xyz = plantO + (plantW.xyz - plantO) * plantShow;
  ${push}
  ${o.see ? 'vSeeRest = plantW.xyz;' : ''}
  float plantH = max(plantW.y - plantO.y + ${f(o.lift ?? 0)}, 0.0) / ${f(o.windHeight)};
  float plantSway = plantH * plantH * ${f(o.wind)};
  float plantPh = uTime * 1.1 + plantSeed * 6.2832 + plantO.x * 0.02;
  plantW.x += (sin(plantPh) + 0.35 * sin(plantPh * 2.7 + 1.0)) * plantSway;
  plantW.z += cos(plantPh * 0.83 + 2.0) * 0.6 * plantSway;
  plantW.y += sin(uTime * 4.3 + dot(plantW.xz, vec2(1.7, 2.3))) * ${f(o.flutter ?? 0)} * min(plantH, 1.0);
  ${gusts}
  ${crown}
  vJWorld = plantW.xyz;
  vec4 mvPosition = viewMatrix * plantW;
  gl_Position = projectionMatrix * mvPosition;`,
      );
    if (o.see) {
      shader.uniforms.uSeeCam = shared.uSeeCam;
      shader.uniforms.uSeeHero = shared.uSeeHero;
      // A soft tube around the line of sight: solid gone in the middle, dithered at its rim.
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 uSeeCam;\nuniform vec3 uSeeHero;\nvarying vec3 vSeeRest;',
        )
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
  {
    // (measured where the leaf rests, not where the wind has it: swaying in and out of the
    // tube would make it shimmer)
    vec3 seeAB = uSeeHero - uSeeCam;
    float seeT = dot(vSeeRest - uSeeCam, seeAB) / max(dot(seeAB, seeAB), 0.0001);
    float seeD = length(vSeeRest - (uSeeCam + seeAB * clamp(seeT, 0.0, 1.0)));
    float seeN = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (seeT > 0.0 && seeT < 0.9 && seeN > smoothstep(1.2, 2.8, seeD)) discard;
  }`,
        );
    }
    if (fades) {
      // Interleaved gradient noise: an even, stable pattern of thresholds over the screen.
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vPlantFade;')
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
  float plantN = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (plantN >= vPlantFade.x || plantN < 1.0 - vPlantFade.y) discard;`,
        );
    }
    patchLight(shader, { ownWorld: true, canopy: o.canopy ?? !o.crown });
  };
  m.customProgramCacheKey = () => `jungle-plant-${o.key}`;
  // (the camera checks count it as thinning out between the camera and the hero)
  if (o.see) m.userData.see = true;
  return { material: m, look };
}
