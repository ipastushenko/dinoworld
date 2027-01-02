import { Vector4, type WebGLProgramParametersWithUniforms } from 'three';

/**
 * Light that lies on the land, drawn by the materials themselves (no light objects, so no
 * shader is rebuilt and no light loop runs for every pixel):
 * - the warm glow of the nearest fire on the ground, walls, plants and dinosaurs around it;
 * - the shadows of clouds drifting over the land with the wind, by day.
 */
export const landUniforms = {
  /** xyz: the nearest fire (a little above it), w: how strong its glow is (0 = none). */
  uFire: { value: new Vector4(0, -1000, 0, 0) },
  /** xy: how far the clouds have drifted, z: how dark their shadows are (0 = none), w: night 0…1. */
  uCloud: { value: new Vector4(0, 0, 0, 0) },
};

/** How far the glow of a fire reaches, metres. */
export const FIRE_REACH = 14;

const VERTEX = `#include <project_vertex>
  {
    vec4 landAt = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      landAt = instanceMatrix * landAt;
    #endif
    vLandWorld = (modelMatrix * landAt).xyz;
  }`;

const FRAGMENT = `
  {
    // The fire: warm light falling off with distance, stronger on faces turned to it.
    vec3 toFire = uFire.xyz - vLandWorld;
    float fireD = length(toFire);
    float warm = uFire.w * pow(max(0.0, 1.0 - fireD / ${FIRE_REACH.toFixed(1)}), 2.0);
    if (warm > 0.001) {
      float facing = 0.35 + 0.65 * max(0.0, dot(normalize(normal), normalize(toFire)));
      outgoingLight += diffuseColor.rgb * vec3(1.0, 0.5, 0.18) * warm * facing;
    }
    // Clouds: two soft layers of noise drifting with the wind.
    if (uCloud.z > 0.001) {
      vec2 cp = vLandWorld.xz * 0.0045 + uCloud.xy;
      float c = landNoise(cp) * 0.65 + landNoise(cp * 2.3 + 7.1) * 0.35;
      outgoingLight *= 1.0 - uCloud.z * smoothstep(0.5, 0.72, c);
    }
  }
  #include <opaque_fragment>`;

const NOISE = `
  float landHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float landNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(landHash(i), landHash(i + vec2(1.0, 0.0)), u.x),
      mix(landHash(i + vec2(0.0, 1.0)), landHash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }`;

/** Material patch: the fire's glow and the clouds' shadows (lit materials only). */
export function landLightPatch(shader: WebGLProgramParametersWithUniforms): void {
  shader.uniforms.uFire = landUniforms.uFire;
  shader.uniforms.uCloud = landUniforms.uCloud;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vLandWorld;')
    .replace('#include <project_vertex>', VERTEX);
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>\nvarying vec3 vLandWorld;\nuniform vec4 uFire;\nuniform vec4 uCloud;${NOISE}`,
    )
    .replace('#include <opaque_fragment>', FRAGMENT);
}

/** Two patches one after the other (a material has only one onBeforeCompile). */
export const both =
  (
    a: (s: WebGLProgramParametersWithUniforms) => void,
    b: (s: WebGLProgramParametersWithUniforms) => void,
  ) =>
  (s: WebGLProgramParametersWithUniforms) => {
    a(s);
    b(s);
  };

/**
 * Wall patch: the land light, and the lava colour (ruinParts LAVA_CRACK) glows by itself, so the
 * cracks in walls on the volcano shine at night.
 */
export function wallLightPatch(shader: WebGLProgramParametersWithUniforms): void {
  landLightPatch(shader);
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `#ifdef USE_COLOR
    // (Colours are linear here: a hot orange-red, whatever the weathering did to its brightness.)
    if (vColor.r > 0.2 && vColor.g < vColor.r * 0.25 && vColor.b < vColor.r * 0.05) {
      outgoingLight = mix(outgoingLight, vec3(1.0, 0.32, 0.06) * 1.4, 0.85);
    }
    #endif
    #include <opaque_fragment>`,
  );
}

/**
 * Small flora: the land light, and caps of the glowing mushrooms (plants.ts GLOW_CAP, a bright
 * turquoise) shine softly at night.
 */
export function glowCapPatch(shader: WebGLProgramParametersWithUniforms): void {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `#ifdef USE_COLOR
    if (uCloud.w > 0.01 && vColor.g > 0.35 && vColor.r < vColor.g * 0.2 && vColor.b > vColor.g * 0.6) {
      outgoingLight += vec3(0.25, 1.0, 0.85) * uCloud.w * 0.9;
    }
    #endif
    #include <opaque_fragment>`,
  );
}
