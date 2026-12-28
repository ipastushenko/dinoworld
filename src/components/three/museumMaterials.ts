/**
 * The museum's materials, all made in the shader (no picture files): old stone laid in
 * blocks with worn joints, chips and a little moss low down; a floor of two marbles with
 * veins and polished paths; bronze, polished wood, glass and the pale chalk of the skeleton
 * projections. The bumps of the stone and the joints of the floor tilt the light (the normal
 * is bent from the height in the shader).
 */
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  ShaderMaterial,
} from 'three';

/** Value noise and its sum over a few scales, in world space. */
const NOISE = /* glsl */ `
float mHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float mNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(mHash(i), mHash(i + vec3(1, 0, 0)), f.x),
        mix(mHash(i + vec3(0, 1, 0)), mHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(mHash(i + vec3(0, 0, 1)), mHash(i + vec3(1, 0, 1)), f.x),
        mix(mHash(i + vec3(0, 1, 1)), mHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float mFbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * mNoise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return v;
}
/** The normal bent by a height on the surface (as three's bump map does). */
vec3 mBump(vec3 pos, vec3 n, float h) {
  vec3 sx = dFdx(pos);
  vec3 sy = dFdy(pos);
  vec3 r1 = cross(sy, n);
  vec3 r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * n - grad);
}
`;

/** Passes the world position and the world normal to the fragment shader. */
function withWorld(shader: { vertexShader: string; fragmentShader: string }) {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNormal;',
    )
    .replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
    );
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <common>',
    `#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNormal;\n${NOISE}`,
  );
}

/**
 * Old stone: blocks 1.6 × 0.8 m in courses (every other course moved by half a block), dark
 * worn joints, lighter and darker blocks, fine grain, chips, and a little green low down.
 */
export function stoneMaterial(bump = 1): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    withWorld(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 wn = abs(vWorldNormal);
vec2 face = wn.y > 0.6 ? vWorldPos.xz : (wn.x > wn.z ? vWorldPos.zy : vWorldPos.xy);
vec2 cell = vec2(1.6, 0.8);
float course = floor(face.y / cell.y);
vec2 b = vec2(face.x / cell.x + 0.5 * mod(course, 2.0), face.y / cell.y);
vec2 id = floor(b);
vec2 f = fract(b);
float edge = min(min(f.x, 1.0 - f.x) * cell.x, min(f.y, 1.0 - f.y) * cell.y);
float joint = 1.0 - smoothstep(0.012, 0.045, edge);
float grain = mFbm(vWorldPos * 3.1);
float big = mFbm(vWorldPos * 0.35);
float blockTone = mHash(vec3(id, 3.0)) * 0.16 - 0.08;
float chip = smoothstep(0.72, 0.8, mFbm(vWorldPos * 1.7 + 4.0)) * (1.0 - joint);
float moss = smoothstep(1.4, 0.0, vWorldPos.y) * smoothstep(0.55, 0.75, big) * (1.0 - wn.y);
diffuseColor.rgb *= 0.86 + blockTone + grain * 0.22 + big * 0.12;
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45, joint * 0.85);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.78, chip);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.38, 0.22), moss * 0.55);
float stoneH = (grain * 0.6 - joint * 1.4 - chip * 0.8) * ${bump.toFixed(2)};`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
normal = mBump(-vViewPosition, normal, stoneH * 0.02);`,
      );
  };
  m.customProgramCacheKey = () => `museum-stone-${bump}`;
  return m;
}

/**
 * The floor: tiles of cream and rose marble in a chequer with dark joints, veins running
 * through them, a band of dark stone along every 6th row, and paths polished by visitors.
 */
export function floorMaterial(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.42, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    withWorld(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec2 p = vWorldPos.xz / 2.0;
vec2 id = floor(p);
vec2 f = fract(p);
float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * 2.0;
float joint = 1.0 - smoothstep(0.01, 0.035, edge);
float check = mod(id.x + id.y, 2.0);
float band = step(mod(id.y, 6.0), 0.5);
vec3 cream = vec3(0.86, 0.81, 0.71);
vec3 rose = vec3(0.66, 0.47, 0.40);
vec3 dark = vec3(0.24, 0.22, 0.21);
vec3 tile = mix(cream, rose, check);
tile = mix(tile, dark, band);
float n = mFbm(vec3(vWorldPos.xz * 0.9, id.x * 7.0 + id.y));
float vein = abs(sin((vWorldPos.x + vWorldPos.z * 0.6) * 2.2 + n * 9.0));
vein = 1.0 - smoothstep(0.0, 0.06, vein);
tile *= 0.92 + n * 0.16;
tile = mix(tile, tile * 0.62, vein * 0.5);
tile = mix(tile, dark * 0.7, joint);
diffuseColor.rgb *= tile;
float wear = mFbm(vec3(vWorldPos.xz * 0.15, 2.0));
float floorRough = mix(0.5, 0.18, smoothstep(0.45, 0.7, wear)) + joint * 0.4;
float floorH = -joint;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = floorRough;',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
normal = mBump(-vViewPosition, normal, floorH * 0.01);`,
      );
  };
  m.customProgramCacheKey = () => 'museum-floor';
  return m;
}

/** Old bronze of the plaques, posts and lamps. */
export const bronzeMaterial = () =>
  new MeshStandardMaterial({ color: '#a7753e', metalness: 0.85, roughness: 0.32 });

/** Polished dark wood (showcases, benches, the doors). */
export function woodMaterial(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    withWorld(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
float ring = sin((vWorldPos.x + vWorldPos.z) * 14.0 + mFbm(vWorldPos * vec3(1.5, 9.0, 1.5)) * 8.0);
diffuseColor.rgb *= 0.82 + 0.18 * ring;`,
    );
  };
  m.customProgramCacheKey = () => 'museum-wood';
  return m;
}

/** Old bone: pale, with tiny pores, brown stains of the earth and darker joints. */
export function boneMaterial(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    withWorld(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
float stain = smoothstep(0.45, 0.75, mFbm(vWorldPos * 1.7));
float pores = smoothstep(0.62, 0.8, mNoise(vWorldPos * 38.0));
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.78, 0.66, 0.5), stain * 0.7);
diffuseColor.rgb *= 1.0 - pores * 0.22;`,
    );
  };
  m.customProgramCacheKey = () => 'museum-bone';
  return m;
}

/** Glass of the showcases: clear, with a shine. */
export const glassMaterial = () =>
  new MeshPhysicalMaterial({
    color: '#dfeff2',
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    opacity: 0.16,
    clearcoat: 1,
    depthWrite: false,
    side: DoubleSide,
  });

/** The skeleton projections: pale chalk, half see-through, quiet (no blinking, no glow). */
export const chalkMaterial = () =>
  new MeshStandardMaterial({
    color: '#eef3f6',
    roughness: 1,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    emissive: new Color('#e8f0f4'),
    emissiveIntensity: 0.22,
  });

/** Warm lamps: bright enough to glow. */
export const lampMaterial = () =>
  new MeshStandardMaterial({
    color: '#fff1c8',
    emissive: new Color('#ffcf7a'),
    emissiveIntensity: 3.2,
    roughness: 0.4,
  });

/** The high windows: the bright sky behind old glass. */
export const windowMaterial = () =>
  new MeshStandardMaterial({
    color: '#e8f2ff',
    emissive: new Color('#dceaff'),
    emissiveIntensity: 1.6,
    roughness: 0.3,
  });

/**
 * Beams of sunlight from the windows: soft, brightest near the window and fading towards
 * the floor, with slow streaks of dust in them.
 */
export function shaftMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uStrength: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: /* glsl */ `
varying vec2 vUv;
varying vec3 vPos;
void main() {
  vUv = uv;
  vPos = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform float uTime;
uniform float uStrength;
varying vec2 vUv;
varying vec3 vPos;
${NOISE}
void main() {
  float along = vUv.y;
  float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
  float streak = mFbm(vec3(vUv.x * 6.0, along * 1.5 - uTime * 0.05, uTime * 0.03));
  float ends = smoothstep(0.0, 0.25, along) * (1.0 - smoothstep(0.85, 1.0, along) * 0.6);
  float a = pow(smoothstep(0.0, 1.0, across), 1.6) * ends * (0.45 + streak * 0.7);
  gl_FragColor = vec4(vec3(1.0, 0.93, 0.78) * a * 0.085 * uStrength, 1.0);
}`,
  });
}

/** Dust floating slowly in the light: tiny bright points. */
export function dustMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSize: { value: 2.2 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
uniform float uTime;
uniform float uSize;
attribute float seed;
varying float vA;
void main() {
  vec3 p = position;
  p.y += sin(uTime * 0.21 + seed * 6.28) * 0.6 + mod(uTime * 0.05 + seed * 3.0, 3.0) - 1.5;
  p.x += sin(uTime * 0.13 + seed * 17.0) * 0.4;
  p.z += cos(uTime * 0.11 + seed * 11.0) * 0.4;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (12.0 / -mv.z);
  vA = 0.5 + 0.5 * sin(uTime * 0.7 + seed * 40.0);
}`,
    fragmentShader: /* glsl */ `
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d) * vA;
  gl_FragColor = vec4(vec3(1.0, 0.95, 0.82) * a * 0.55, 1.0);
}`,
  });
}
