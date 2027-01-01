import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  ShaderChunk,
  Vector3,
  Vector4,
  type IUniform,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three';

import { CANOPY, CANOPY_SCALE } from './canopy';

/**
 * The scene's light, shared by the ground, the plants, the trunks and the rocks:
 * - cartoon light: two steps of sun (shade, half, full) with a soft edge, instead of a smooth
 *   fall-off; the sky light fills the shade with colour;
 * - the crowns' shade: a ray to the sun through the baked crown map (canopy.ts) — under the
 *   leaves the sun is blocked except in the holes (sun flecks), and the sky light turns into
 *   the green gloom;
 * - low haze: thicker near the water and in hollows, on top of the usual haze.
 * Everything is in uniforms; no material changes its code while the scene runs.
 */
const blank = () => {
  const t = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, RGBAFormat);
  t.needsUpdate = true;
  return t;
};

export const light = {
  uCanopy: { value: blank() as Texture },
  uCanopyRect: { value: new Vector4(CANOPY.x0, CANOPY.z0, 1 / CANOPY.size, CANOPY_SCALE) },
  uGloom: { value: new Color('#4f7a52') },
  uLowFog: { value: 0.35 },
  uSunDir: { value: new Vector3(0, 1, 0) },
} satisfies Record<string, IUniform>;

export function setCanopy(data: Uint8Array): void {
  const t = new DataTexture(data, CANOPY.res, CANOPY.res, RGBAFormat);
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.needsUpdate = true;
  light.uCanopy.value.dispose();
  light.uCanopy.value = t;
}

const PARS = /* glsl */ `
uniform sampler2D uCanopy;
uniform vec4 uCanopyRect;
uniform vec3 uGloom;
uniform float uLowFog;
uniform vec3 uSunDir;
varying vec3 vJWorld;
float jSunLit = 1.0;
float jShade = 1.0;

float toonLight(float d) {
  float lit = smoothstep(0.0, 0.07, d);
  float full = smoothstep(0.36, 0.44, d);
  return lit * mix(0.5, 1.0, full);
}

void canopyLight(vec3 p) {
  vec2 uv = (p.xz - uCanopyRect.xy) * uCanopyRect.z;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return;
  vec4 here = texture2D(uCanopy, uv);
  float lift = max(here.g * uCanopyRect.w - p.y, 0.0);
  float below = smoothstep(0.5, 2.5, lift);
  vec2 q = p.xz + uSunDir.xz / max(uSunDir.y, 0.2) * lift;
  float cover = texture2D(uCanopy, (q - uCanopyRect.xy) * uCanopyRect.z).r;
  float soft = texture2D(uCanopy, uv, 3.0).r;
  jSunLit = 1.0 - cover * below * 0.94;
  jShade = 1.0 - soft * below;
}
`;

const SUN_LINE = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
const TOON_LINE =
  'float dotNL = toonLight( dot( geometryNormal, directLight.direction ) ) * jSunLit;';
const LAMBERT = ShaderChunk.lights_lambert_pars_fragment.replace(SUN_LINE, TOON_LINE);
const PHYSICAL = ShaderChunk.lights_physical_pars_fragment.replace(SUN_LINE, TOON_LINE);

const FOG = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
  float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  float jLow = exp( - max( vJWorld.y - 0.5, 0.0 ) / 6.0 ) * ( 1.0 - exp( - vFogDepth * 0.015 ) );
  fogFactor = max( fogFactor, jLow * uLowFog );
  #else
  // Plain haze by distance (indoors, as in the museum: no mist lying on the ground).
  float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`;

export interface LightPatch {
  /** The vertex shader sets vJWorld itself (instanced plants); otherwise it is added here. */
  ownWorld?: boolean;
  /** Under the crowns' shade (not for the crowns themselves or what rises above them). */
  canopy: boolean;
  /** A MeshPhysicalMaterial (the creatures' skin) instead of Lambert. */
  physical?: boolean;
}

/** Puts the scene's light into a Lambert (or physical) material's shaders (onBeforeCompile). */
export function patchLight(shader: WebGLProgramParametersWithUniforms, o: LightPatch): void {
  Object.assign(shader.uniforms, light);
  if (!o.ownWorld) {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vJWorld;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
#ifdef USE_INSTANCING
  vJWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vJWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`,
      );
  }
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${PARS}`)
    .replace('#include <lights_lambert_pars_fragment>', LAMBERT)
    .replace('#include <lights_physical_pars_fragment>', PHYSICAL)
    .replace(
      o.physical ? '#include <lights_physical_fragment>' : '#include <lights_lambert_fragment>',
      `${o.physical ? '#include <lights_physical_fragment>' : '#include <lights_lambert_fragment>'}\n${o.canopy ? 'canopyLight(vJWorld);' : ''}`,
    )
    .replace(
      '#include <lights_fragment_end>',
      '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= mix(uGloom, vec3(1.0), jShade);',
    )
    .replace('#include <fog_fragment>', FOG);
}
