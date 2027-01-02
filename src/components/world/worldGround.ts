import {
  DataTexture,
  FloatType,
  MeshLambertMaterial,
  NearestFilter,
  RGBAFormat,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  type Texture,
} from 'three';

import { RECIPES } from '@/components/biomes/recipes';
import {
  groundGlsl,
  JUNGLE_GROUND,
  MASK_GLSL,
  shared,
  type GroundPalette,
} from '@/components/jungle/groundMaterial';
import { patchLight } from '@/components/jungle/jungleLight';
import { WATER_FRAG, WATER_VERT } from '@/components/jungle/waterMaterial';
import type { Biome } from '@/game/world3d/noise';

import { BIOME_ORDER } from './landBuild';

/**
 * The game's ground and water in the new look: the jungle's ground shader (grass in patches,
 * leaf litter, the trodden path, wet banks, beaches and stones, the bed under the water, rock
 * on steep places) with the maps read from each vertex instead of the plot's textures, and the
 * colours of every biome's own palette, mixed at the borders by the biomes' weights.
 */

/** Which palette paints each of the game's biomes (the biome scenes' own; the jungle's). */
const PALETTE_OF: Record<Biome, () => GroundPalette> = {
  forest: () => RECIPES.forest?.ground ?? JUNGLE_GROUND,
  pine: () => RECIPES.taiga?.ground ?? JUNGLE_GROUND,
  meadow: () => RECIPES.meadow?.ground ?? JUNGLE_GROUND,
  rocky: () => RECIPES.rocks?.ground ?? JUNGLE_GROUND,
  lake: () => RECIPES.lake?.ground ?? JUNGLE_GROUND,
  desert: () => RECIPES.desert?.ground ?? JUNGLE_GROUND,
  swamp: () => RECIPES.swamp?.ground ?? JUNGLE_GROUND,
  jungle: () => JUNGLE_GROUND,
  snow: () => RECIPES.snow?.ground ?? JUNGLE_GROUND,
  volcano: () => RECIPES.volcano?.ground ?? JUNGLE_GROUND,
};

const KEYS = [
  'grassA',
  'grassB',
  'grassDeep',
  'litterA',
  'litterB',
  'moss',
  'earthA',
  'earthB',
  'mud',
  'sandA',
  'sandB',
  'pebbleA',
  'pebbleB',
  'bedShallow',
  'bedDeep',
  'stoneA',
  'stoneB',
  'stoneDark',
] as const satisfies readonly (keyof GroundPalette)[];

const vec3Of = (s: string): [number, number, number] => {
  const m = /vec3\(([^,]+),([^,]+),([^)]+)\)/.exec(s);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [1, 0, 1];
};

let paletteTexture: Texture | null = null;
/** Every biome's palette in one small texture: a row a biome, a texel a colour. */
function palettes(): Texture {
  if (paletteTexture) return paletteTexture;
  const data = new Float32Array(KEYS.length * BIOME_ORDER.length * 4);
  BIOME_ORDER.forEach((b, row) => {
    const p = PALETTE_OF[b]();
    KEYS.forEach((k, col) => {
      const [r, g, bl] = vec3Of(p[k]);
      const o = (row * KEYS.length + col) * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = bl;
      data[o + 3] = 1;
    });
  });
  const t = new DataTexture(data, KEYS.length, BIOME_ORDER.length, RGBAFormat, FloatType);
  t.magFilter = NearestFilter;
  t.minFilter = NearestFilter;
  t.needsUpdate = true;
  paletteTexture = t;
  return t;
}

/** The palette in the shader: P[k] is colour k mixed by the biomes' weights here. */
const BLEND_GLSL = /* glsl */ `
uniform sampler2D uPalettes;
varying vec4 vBio0;
varying vec4 vBio1;
varying vec4 vBio2;
varying vec4 vLandMask;
vec3 P[${KEYS.length}];
float biomeWeight(int b) {
  return b < 4 ? vBio0[b] : b < 8 ? vBio1[b - 4] : vBio2[b - 8];
}
void blendPalette() {
  for (int k = 0; k < ${KEYS.length}; k++) P[k] = vec3(0.0);
  float sum = 0.0;
  for (int b = 0; b < ${BIOME_ORDER.length}; b++) {
    float w = biomeWeight(b);
    if (w < 0.004) continue;
    sum += w;
    for (int k = 0; k < ${KEYS.length}; k++) P[k] += w * texelFetch(uPalettes, ivec2(k, b), 0).rgb;
  }
  for (int k = 0; k < ${KEYS.length}; k++) P[k] /= max(sum, 0.001);
}
`;

const MIXED_ENTRIES: [string, string][] = [
  ['key', 'world'],
  ...KEYS.map((k, i): [string, string] => [k, `P[${i}]`]),
];
const MIXED = Object.fromEntries(MIXED_ENTRIES) as unknown as GroundPalette;

/** The ground of every land piece: one material, one program. */
export function worldGroundMaterial(): MeshLambertMaterial {
  const m = new MeshLambertMaterial();
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, { uPalettes: { value: palettes() } });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aMask;
attribute vec4 aBio0;
attribute vec4 aBio1;
attribute vec4 aBio2;
varying vec4 vLandMask;
varying vec4 vBio0;
varying vec4 vBio1;
varying vec4 vBio2;
varying vec3 vWorld;
varying vec3 vWNormal;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWNormal = normalize(mat3(modelMatrix) * objectNormal);
vLandMask = aMask;
vBio0 = aBio0;
vBio1 = aBio1;
vBio2 = aBio2;`,
      );
    const ground = groundGlsl(MIXED)
      .replace('vec4 m = mapAt(uMaskPlot, uMaskNear, xz);', 'vec4 m = vLandMask;')
      .replace(
        'vec4 w = mapAt(uWaterPlot, uWaterNear, xz);',
        'vec4 w = vec4(clamp(-vWorld.y / DEPTH_RANGE, 0.0, 1.0), 0.5, 0.5, 1.0);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vWorld;\nvarying vec3 vWNormal;\n${MASK_GLSL}\n${BLEND_GLSL}\n${ground}`,
      )
      .replace(
        '#include <color_fragment>',
        'blendPalette();\ndiffuseColor.rgb = groundColor(vWorld.xz, normalize(vWNormal));',
      );
    patchLight(shader, { canopy: false });
  };
  m.customProgramCacheKey = () => 'world-ground';
  return m;
}

/** The water over the land pieces: the jungle's water with its depth read from each vertex. */
export function worldWaterMaterial(): ShaderMaterial {
  const m = new ShaderMaterial({
    vertexShader: WATER_VERT.replace(
      'varying vec3 vWorld;',
      'varying vec3 vWorld;\nattribute float aDepth;\nvarying float vDepth;',
    ).replace('vWorld = world.xyz;', 'vWorld = world.xyz;\n  vDepth = aDepth;'),
    fragmentShader: WATER_FRAG.replace(
      'varying vec3 vWorld;',
      'varying vec3 vWorld;\nvarying float vDepth;',
    ).replace(
      'vec4 w = mapAt(uWaterPlot, uWaterNear, xz);',
      'vec4 w = vec4(vDepth, 0.5, 0.5, 1.0);',
    ),
    uniforms: UniformsUtils.merge([UniformsLib.fog, {}]),
    transparent: true,
    depthWrite: false,
    fog: true,
  });
  Object.assign(m.uniforms, shared);
  return m;
}
