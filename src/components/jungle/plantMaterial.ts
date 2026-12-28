import { DoubleSide, FrontSide, MeshLambertMaterial, Vector4, type IUniform } from 'three';

import { shared } from './groundMaterial';
import { patchLight } from './jungleLight';

/**
 * The plants' material: the scene's light (Lambert; toon steps come in stage 4), colours from
 * the vertices, and everything that moves done in the vertex shader — no buffers change per
 * frame:
 * - wind: the higher a point above the plant's foot, the more it sways; every plant has its own
 *   phase (a hash of where it stands); leaves flutter a little on top;
 * - range: small plants shrink to nothing near the end of their range and when taking off, so
 *   nothing pops in or out;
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
  /** Shrink near the end of the range (ground cover). */
  shrink?: boolean;
  /** Per-tree crown colours. */
  crown?: boolean;
  doubleSide?: boolean;
  /** In the crowns' shade (default: everything but crowns). */
  canopy?: boolean;
  /** Leaves part before the eye (one walks through them), metres. */
  push?: number;
}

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
  const shrink = o.shrink
    ? `float plantD = distance(cameraPosition.xz, plantO.xz);
       plantShow *= 1.0 - smoothstep(uPlantLook.x * 0.78, uPlantLook.x, plantD);`
    : '';
  const push = o.push
    ? `vec3 plantAway = plantW.xyz - cameraPosition;
       float plantNear = length(plantAway);
       plantW.xyz += plantAway / max(plantNear, 0.001) * max(${f(o.push)} - plantNear, 0.0) * 0.9;`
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
  ${shrink}
  plantW.xyz = plantO + (plantW.xyz - plantO) * plantShow;
  ${push}
  float plantH = max(plantW.y - plantO.y + ${f(o.lift ?? 0)}, 0.0) / ${f(o.windHeight)};
  float plantSway = plantH * plantH * ${f(o.wind)};
  float plantPh = uTime * 1.1 + plantSeed * 6.2832 + plantO.x * 0.02;
  plantW.x += (sin(plantPh) + 0.35 * sin(plantPh * 2.7 + 1.0)) * plantSway;
  plantW.z += cos(plantPh * 0.83 + 2.0) * 0.6 * plantSway;
  plantW.y += sin(uTime * 4.3 + dot(plantW.xz, vec2(1.7, 2.3))) * ${f(o.flutter ?? 0)} * min(plantH, 1.0);
  ${crown}
  vJWorld = plantW.xyz;
  vec4 mvPosition = viewMatrix * plantW;
  gl_Position = projectionMatrix * mvPosition;`,
      );
    patchLight(shader, { ownWorld: true, canopy: o.canopy ?? !o.crown });
  };
  m.customProgramCacheKey = () => `jungle-plant-${o.key}`;
  return { material: m, look };
}
