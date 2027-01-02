import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshLambertMaterial,
  RGBAFormat,
  Vector3,
  Vector4,
  type IUniform,
  type Texture,
} from 'three';

import { patchLight } from './jungleLight';
import { DEPTH_RANGE, NEAR_MASK, PLOT_MASK, type MaskData, type MaskRegion } from './maskBuild';

const blank = () => {
  const t = new DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, RGBAFormat);
  t.needsUpdate = true;
  return t;
};

const rect = (r: MaskRegion) => new Vector4(r.x0, r.z0, 1 / r.size, 0);

/**
 * Uniforms shared by the ground and the water: the plot's maps, the baked patterns, the time
 * and the colours of the moment. Shared objects: setting `.value` reaches every material.
 */
export const shared = {
  uMaskPlot: { value: blank() as Texture },
  uMaskNear: { value: blank() as Texture },
  uWaterPlot: { value: blank() as Texture },
  uWaterNear: { value: blank() as Texture },
  uPlotRect: { value: rect(PLOT_MASK) },
  uNearRect: { value: rect(NEAR_MASK) },
  uDetail: { value: blank() as Texture },
  uRipples: { value: blank() as Texture },
  uTime: { value: 0 },
  uDeep: { value: new Color('#14454c') },
  uShallow: { value: new Color('#3fb3a8') },
  uSkyTop: { value: new Color() },
  uSkyHorizon: { value: new Color() },
  uSun: { value: new Color() },
  uSunDir: { value: new Vector3(0, 1, 0) },
  /** The camera and the explorer's chest: plants between them thin out (see plantMaterial). */
  uSeeCam: { value: new Vector3(0, -1000, 0) },
  uSeeHero: { value: new Vector3(0, -1000, 0) },
} satisfies Record<string, IUniform>;

export const masksState = { ready: false };

function maskTexture(data: Uint8Array, res: number): Texture {
  const t = new DataTexture(data, res, res, RGBAFormat);
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Puts a baked map into the shaders. */
export function setMasks(m: MaskData): void {
  const near = m.region.size === NEAR_MASK.size;
  const ground = maskTexture(m.ground, m.region.res);
  const water = maskTexture(m.water, m.region.res);
  if (near) {
    shared.uMaskNear.value = ground;
    shared.uWaterNear.value = water;
  } else {
    shared.uMaskPlot.value = ground;
    shared.uWaterPlot.value = water;
  }
}

/** Reads a map: the detailed centre where there is one, the whole plot elsewhere. */
export const MASK_GLSL = /* glsl */ `
uniform sampler2D uMaskPlot;
uniform sampler2D uMaskNear;
uniform sampler2D uWaterPlot;
uniform sampler2D uWaterNear;
uniform vec4 uPlotRect;
uniform vec4 uNearRect;
uniform sampler2D uDetail;
uniform float uTime;
vec4 mapAt(sampler2D plotMap, sampler2D nearMap, vec2 xz) {
  vec2 un = (xz - uNearRect.xy) * uNearRect.z;
  vec4 far = texture2D(plotMap, (xz - uPlotRect.xy) * uPlotRect.z);
  vec4 near = texture2D(nearMap, clamp(un, 0.0, 1.0));
  vec2 e = min(un, 1.0 - un);
  return mix(far, near, smoothstep(0.0, 0.06, min(e.x, e.y)));
}
const float DEPTH_RANGE = ${DEPTH_RANGE.toFixed(1)};
`;

/**
 * The ground's colour from the maps and the baked patterns (sRGB-like numbers, turned linear at
 * the end): grass in several shades with big patches (a map from above), leaf litter and moss
 * under the jungle, the trodden path, dark wet banks, sand and pebbles at the water, the bed
 * under the water, rock on steep places and the volcano.
 */
/**
 * The ground's colours, as GLSL vec3 numbers (sRGB-like): the jungle's by default; a biome
 * scene gives its own (sand, snow, ash...). `extra` is GLSL run last on the colour `c`, with
 * the maps (m, w), the patterns (big, mid, fine, tiny) and the normal (n) at hand.
 */
export interface GroundPalette {
  key: string;
  grassA: string;
  grassB: string;
  grassDeep: string;
  litterA: string;
  litterB: string;
  moss: string;
  earthA: string;
  earthB: string;
  mud: string;
  sandA: string;
  sandB: string;
  pebbleA: string;
  pebbleB: string;
  bedShallow: string;
  bedDeep: string;
  stoneA: string;
  stoneB: string;
  stoneDark: string;
  extra?: string;
}

export const JUNGLE_GROUND: GroundPalette = {
  key: 'jungle',
  grassA: 'vec3(0.3, 0.44, 0.17)',
  grassB: 'vec3(0.5, 0.58, 0.24)',
  grassDeep: 'vec3(0.26, 0.4, 0.2)',
  litterA: 'vec3(0.36, 0.3, 0.18)',
  litterB: 'vec3(0.48, 0.38, 0.22)',
  moss: 'vec3(0.28, 0.38, 0.17)',
  earthA: 'vec3(0.6, 0.46, 0.3)',
  earthB: 'vec3(0.7, 0.56, 0.37)',
  mud: 'vec3(0.3, 0.25, 0.16)',
  sandA: 'vec3(0.74, 0.66, 0.47)',
  sandB: 'vec3(0.55, 0.5, 0.42)',
  pebbleA: 'vec3(0.42, 0.4, 0.36)',
  pebbleB: 'vec3(0.6, 0.58, 0.52)',
  bedShallow: 'vec3(0.62, 0.56, 0.4)',
  bedDeep: 'vec3(0.22, 0.24, 0.17)',
  stoneA: 'vec3(0.47, 0.42, 0.38)',
  stoneB: 'vec3(0.62, 0.57, 0.5)',
  stoneDark: 'vec3(0.36, 0.32, 0.3)',
};

export const groundGlsl = (p: GroundPalette): string => /* glsl */ `
vec3 groundColor(vec2 xz, vec3 n) {
  vec4 m = mapAt(uMaskPlot, uMaskNear, xz);
  vec4 w = mapAt(uWaterPlot, uWaterNear, xz);
  vec4 big = texture2D(uDetail, xz / 430.0);
  vec4 mid = texture2D(uDetail, xz / 37.0);
  vec4 fine = texture2D(uDetail, xz / 6.3);
  vec4 tiny = texture2D(uDetail, xz / 1.9);

  // Grass: patches of yellow-green and deep green, a grain of tufts.
  float hue = big.r * 0.55 + mid.r * 0.45;
  vec3 c = mix(${p.grassA}, ${p.grassB}, smoothstep(0.3, 0.75, hue));
  c = mix(c, ${p.grassDeep}, smoothstep(0.55, 0.85, mid.g) * 0.6);
  c *= 0.86 + 0.26 * fine.b;
  c *= 0.9 + 0.2 * tiny.g;

  // The jungle floor: fallen leaves and moss, darker.
  float forest = smoothstep(0.05, 0.95, m.a + (mid.g - 0.5) * 0.35 + (fine.r - 0.5) * 0.15);
  vec3 litter = mix(${p.litterA}, ${p.litterB}, fine.r);
  litter = mix(litter, ${p.moss}, smoothstep(0.45, 0.75, mid.b) * 0.8);
  litter *= 0.75 + 0.4 * tiny.a;
  c = mix(c, litter, forest * 0.75);

  // The path: trodden earth with a ragged edge.
  float path = smoothstep(0.45, 0.6, m.r + (fine.g - 0.5) * 0.35 + (tiny.b - 0.5) * 0.1);
  vec3 earth = mix(${p.earthA}, ${p.earthB}, fine.r) * (0.82 + 0.3 * tiny.b);
  c = mix(c, earth, path);

  // Banks. Beaches only where the bank is gentle (and not all round: in stretches along the
  // shore); where it is steep, grass runs down to the water, with stones and pebbles at its
  // edge and a little dark mud.
  float dry = 1.0 - smoothstep(0.02, 0.1, w.r);
  float gentle = 1.0 - smoothstep(0.05, 0.2, 1.0 - n.y);
  float beach = mix(0.35, 1.0, gentle) * smoothstep(0.42, 0.58, big.g * 0.55 + mid.b * 0.45);
  float wet = smoothstep(0.6, 0.97, m.g + (fine.g - 0.5) * 0.25) * (1.0 - beach);
  vec3 mud = ${p.mud} * (0.8 + 0.35 * tiny.b);
  c = mix(c, mud, wet * mix(0.1, 0.55, smoothstep(0.45, 0.75, fine.g)));
  // Sand: a wide beach on the gentle stretches, a thin rim elsewhere.
  float bank = m.g + (mid.g - 0.5) * 0.25 + (fine.b - 0.5) * 0.1;
  float sandy = smoothstep(0.5, 0.75, bank) * dry * smoothstep(0.3, 0.7, beach);
  vec3 sand = mix(${p.sandA}, ${p.sandB}, smoothstep(0.55, 0.8, tiny.a));
  c = mix(c, sand, sandy * 0.85);
  // Stones at the edge of the steep banks, in clusters.
  float stony = smoothstep(0.86, 0.98, bank) * dry * (1.0 - smoothstep(0.2, 0.5, beach))
    * smoothstep(0.45, 0.65, fine.r * 0.6 + tiny.g * 0.4);
  vec3 pebble = mix(${p.pebbleA}, ${p.pebbleB}, tiny.b) * (0.75 + 0.35 * fine.g);
  c = mix(c, pebble, stony * 0.85);

  // Under the water: sand in the shallows, dark silt deeper.
  float depth = w.r * DEPTH_RANGE;
  vec3 bed = mix(${p.bedShallow}, ${p.bedDeep}, smoothstep(0.1, 1.6, depth));
  bed *= 0.85 + 0.3 * fine.b;
  c = mix(c, bed, smoothstep(0.0, 0.04, w.r));

  // Rock: steep places, the arch's foot and the volcano (dry ash higher up).
  float rock = max(m.b, smoothstep(0.38, 0.62, 1.0 - n.y + (mid.r - 0.5) * 0.25));
  vec3 stone = mix(${p.stoneA}, ${p.stoneB}, fine.g) * (0.8 + 0.3 * tiny.b);
  stone = mix(stone, ${p.stoneDark}, smoothstep(0.55, 0.8, mid.b) * m.b);
  c = mix(c, stone, rock);
${p.extra ?? ''}
  return pow(c, vec3(2.2));
}
`;

/**
 * The ground's material: the scene's usual light (cartoon steps and the crowns' shade: jungleLight.ts) with
 * the colour from groundColor. One material for every land piece; nothing changes per frame
 * but shared uniforms.
 */
export function groundMaterial(palette: GroundPalette = JUNGLE_GROUND): MeshLambertMaterial {
  const m = new MeshLambertMaterial();
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWorld;\nvarying vec3 vWNormal;',
      )
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNormal = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vWorld;\nvarying vec3 vWNormal;\n${MASK_GLSL}\n${groundGlsl(palette)}`,
      )
      .replace(
        '#include <color_fragment>',
        'diffuseColor.rgb = groundColor(vWorld.xz, normalize(vWNormal));',
      );
    patchLight(shader, { canopy: true });
  };
  m.customProgramCacheKey = () =>
    palette.key === 'jungle' ? 'jungle-ground' : `ground-${palette.key}`;
  return m;
}
