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
  CustomBlending,
  DoubleSide,
  MeshPhysicalMaterial,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3,
} from 'three';

/** How many torches near the hero light the stone and the floor (the shaders' own glow). */
export const TORCH_GLOW = 12;

/**
 * Shared by the stone and the floor: the torches nearest the hero (far away when unused),
 * each one's flicker, and the time.
 */
export const torchUniforms = {
  uTorch: { value: Array.from({ length: TORCH_GLOW }, () => new Vector3(1e4, 0, 1e4)) },
  uTorchK: { value: new Array<number>(TORCH_GLOW).fill(0) },
};

/** The warm light of the torches on a surface, and their soot on the stone above them. */
const TORCH = /* glsl */ `
uniform vec3 uTorch[${TORCH_GLOW}];
uniform float uTorchK[${TORCH_GLOW}];
vec3 torchGlow(vec3 p) {
  float g = 0.0;
  for (int i = 0; i < ${TORCH_GLOW}; i++) {
    vec3 d = p - uTorch[i];
    float d2 = dot(d, d);
    g += uTorchK[i] * 0.9 / (1.0 + d2 * 0.5) * (1.0 - smoothstep(30.0, 64.0, d2));
  }
  return vec3(1.0, 0.52, 0.2) * g;
}
float torchSoot(vec3 p) {
  float s = 0.0;
  for (int i = 0; i < ${TORCH_GLOW}; i++) {
    vec3 d = p - uTorch[i];
    float side = length(d.xz);
    s = max(s, smoothstep(0.75, 0.15, side) * smoothstep(-0.1, 0.4, d.y) * smoothstep(2.8, 0.5, d.y));
  }
  return s;
}
`;

/** Adds the torches' glow to a material (after its own colour is known). */
function withTorches(shader: { uniforms: Record<string, unknown>; fragmentShader: string }) {
  Object.assign(shader.uniforms, torchUniforms);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${TORCH}`)
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * torchGlow(vWorldPos);`,
    );
}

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
    withTorches(shader);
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
// Old age: dark damp streaks running down, thin cracks, green in the damp, soot over torches.
float damp = smoothstep(0.58, 0.8, mNoise(vec3(face.x * 2.2, vWorldPos.y * 0.18, face.x * 0.7))) * (1.0 - wn.y);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.66, 0.7, 0.6), damp * 0.6);
float crackN = abs(mFbm(vWorldPos * 0.9 + 11.0) - 0.5);
float crack = (1.0 - smoothstep(0.0, 0.012, crackN)) * smoothstep(0.5, 0.7, mFbm(vWorldPos * 0.25 + 5.0));
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.35, crack * 0.8);
float highMoss = smoothstep(0.62, 0.8, big) * smoothstep(0.55, 0.75, mFbm(vWorldPos * 1.3 + 2.0)) * (1.0 - wn.y);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.37, 0.2), highMoss * 0.45);
diffuseColor.rgb *= 1.0 - torchSoot(vWorldPos) * 0.62 * (1.0 - wn.y);
float stoneH = (grain * 0.6 - joint * 1.4 - chip * 0.8 - crack * 0.6) * ${bump.toFixed(2)};`,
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
 * The floor: old tiles of cream and rose marble in a chequer, gone dull and grey with age:
 * dark dirty joints, veins, a band of dark stone along every 6th row, tiles sunk and tilted
 * a little, cracked and chipped at the corners, grime in patches; paths still smoother
 * where people walked.
 */
export function floorMaterial(): MeshStandardMaterial {
  const m = new MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: 0.6,
    metalness: 0,
  });
  m.onBeforeCompile = (shader) => {
    withWorld(shader);
    withTorches(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec2 p = vWorldPos.xz / 2.0;
vec2 id = floor(p);
vec2 f = fract(p);
float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * 2.0;
float joint = 1.0 - smoothstep(0.015, 0.05, edge);
float check = mod(id.x + id.y, 2.0);
float band = step(mod(id.y, 6.0), 0.5);
vec3 cream = vec3(0.74, 0.69, 0.6);
vec3 rose = vec3(0.56, 0.42, 0.36);
vec3 dark = vec3(0.22, 0.2, 0.19);
vec3 tile = mix(cream, rose, check);
tile = mix(tile, dark, band);
float n = mFbm(vec3(vWorldPos.xz * 0.9, id.x * 7.0 + id.y));
float vein = abs(sin((vWorldPos.x + vWorldPos.z * 0.6) * 2.2 + n * 9.0));
vein = 1.0 - smoothstep(0.0, 0.06, vein);
tile *= 0.88 + n * 0.18 + (mHash(vec3(id, 5.0)) - 0.5) * 0.12;
tile = mix(tile, tile * 0.62, vein * 0.5);
// A chipped corner on some tiles, a crack across others.
vec2 c = abs(f - 0.5);
float chipOn = step(0.72, mHash(vec3(id, 9.0)));
float chip = chipOn * smoothstep(0.62, 0.66, c.x + c.y + (mNoise(vec3(vWorldPos.xz * 9.0, 1.0)) - 0.5) * 0.1);
float crackOn = step(0.68, mHash(vec3(id, 13.0)));
float crack = crackOn * (1.0 - smoothstep(0.0, 0.02, abs(f.y - 0.5 - (f.x - 0.5) * (mHash(vec3(id, 2.0)) - 0.5) * 1.6 - (mNoise(vec3(vWorldPos.xz * 4.0, 3.0)) - 0.5) * 0.25)));
float grime = smoothstep(0.42, 0.72, mFbm(vec3(vWorldPos.xz * 0.22, 7.0)));
tile = mix(tile, tile * vec3(0.62, 0.6, 0.55), grime * 0.7);
tile = mix(tile, dark * 0.45, max(joint, chip) * 0.92);
tile = mix(tile, dark * 0.4, crack * 0.85);
diffuseColor.rgb *= tile;
float wear = mFbm(vec3(vWorldPos.xz * 0.15, 2.0));
float floorRough = mix(0.72, 0.4, smoothstep(0.5, 0.75, wear)) + grime * 0.15 + joint * 0.3;
// Each tile sunk and tilted a little its own way.
vec2 slope = vec2(mHash(vec3(id, 21.0)), mHash(vec3(id, 22.0))) - 0.5;
float floorH = -max(joint, chip) * 1.2 - crack + dot(f - 0.5, slope) * 1.6;`,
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

/**
 * The torches' fire (see flameGeometry): every bit faces the camera. The flame and its core
 * are drawn by noise flowing upward: a teardrop that sways as a whole in the draught, with
 * tongues tearing off its top and fading; its colour follows its heat, from a faint bluish
 * white at the foot through yellow and orange to dark red at the edges. Round it a soft warm
 * glow, under it the glowing pitch of the head, over it a thin wisp of smoke and sparks flying
 * up and going out. Light is added (alpha 0) and the smoke darkens (alpha > 0) with one
 * premultiplied blend, so all of it is one draw. `uRich` 0 leaves out the sparks and smoke.
 */
export function flameMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uRich: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
uniform float uTime;
uniform float uRich;
attribute vec2 corner;
attribute float kind;
attribute float seed;
attribute float index;
varying vec2 vUv;
varying float vKind;
varying float vSeed;
varying float vLife;
float mHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
void main() {
  vKind = kind;
  vSeed = seed;
  vLife = 0.0;
  vUv = vec2(corner.x * 0.5 + 0.5, corner.y);
  vec3 c = position;
  vec2 size = vec2(0.0);
  float lift = 0.0;
  bool upright = false;
  if (kind < 0.5) {
    size = vec2(0.5, 1.0);
    lift = -0.5;
  } else if (kind < 1.5) {
    // Smoke: a puff rises from over the flame, drifts and spreads, and thins out.
    float life = fract(uTime * 0.22 + index / 4.0 + seed * 0.37);
    vLife = life;
    c.y += life * 1.5;
    c.x += sin(uTime * 0.7 + index * 2.1 + seed) * 0.18 * life;
    c.z += cos(uTime * 0.6 + index * 1.3 + seed) * 0.18 * life;
    float w = mix(0.07, 0.36, life) * uRich;
    size = vec2(w, w * 2.6);
    lift = -0.5;
  } else if (kind < 2.5) {
    size = vec2(0.21, 0.64);
    upright = true;
  } else if (kind < 3.5) {
    size = vec2(0.09, 0.3);
    upright = true;
  } else if (kind < 4.5) {
    size = vec2(0.14, 0.14);
    lift = -0.5;
  } else {
    // A spark: up from the flame on its own swirl, going out on the way.
    float rate = 0.55 + mHash(vec3(index, seed, 3.0)) * 0.6;
    float life = fract(uTime * rate + mHash(vec3(index, seed, 7.0)));
    vLife = life;
    float a = index * 2.4 + seed + uTime * (1.5 + index * 0.2);
    c.y += life * (0.9 + mHash(vec3(seed, index, 1.0)) * 0.8);
    c.x += sin(a) * 0.12 * life + (mHash(vec3(index, seed, 2.0)) - 0.5) * 0.15;
    c.z += cos(a) * 0.12 * life + (mHash(vec3(seed, index, 5.0)) - 0.5) * 0.15;
    // A spark is out a long while between two (they come in bursts).
    float on = step(0.45, mHash(vec3(index, seed, floor(uTime * rate + mHash(vec3(index, seed, 7.0))))));
    float w = 0.04 * (1.0 - life * 0.7) * on * uRich;
    size = vec2(w, w * 2.0);
    lift = -0.5;
  }
  vec4 mv = viewMatrix * modelMatrix * vec4(c, 1.0);
  if (upright) {
    // The flame stands up whatever the camera's tilt: its height along the world's up seen
    // from the camera, its width across the view.
    vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    vec3 side = normalize(cross(up, vec3(0.0, 0.0, 1.0)));
    if (length(cross(up, vec3(0.0, 0.0, 1.0))) < 0.01) side = vec3(1.0, 0.0, 0.0);
    mv.xyz += side * corner.x * size.x + up * corner.y * size.y;
  } else {
    mv.xy += vec2(corner.x * size.x, (corner.y + lift) * size.y);
  }
  // The glowing pitch sits on the head: drawn a little toward the eye, so the head's own
  // block does not hide it.
  if (kind > 3.5 && kind < 4.5) mv.xyz += normalize(-mv.xyz) * 0.12;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vKind;
varying float vSeed;
varying float vLife;
${NOISE}
float breath(float t, float s) {
  return 0.86 + 0.09 * sin(t * 9.1 + s) + 0.05 * sin(t * 23.7 + s * 3.1);
}
/** Fire's colour by its heat (0 cold, 1 hottest). */
vec3 heat(float h) {
  vec3 c = mix(vec3(0.35, 0.03, 0.0), vec3(0.95, 0.28, 0.03), smoothstep(0.0, 0.35, h));
  c = mix(c, vec3(1.0, 0.62, 0.14), smoothstep(0.3, 0.65, h));
  c = mix(c, vec3(1.0, 0.9, 0.55), smoothstep(0.6, 0.9, h));
  return mix(c, vec3(1.0, 0.98, 0.9), smoothstep(0.9, 1.0, h));
}
/** The flame's body: density at uv, flowing up, swaying, tongues tearing off at the top. */
float flame(vec2 uv, float s, float t, float narrow) {
  float y = uv.y;
  float x = (uv.x - 0.5) * 2.0;
  // The whole flame leans in the draught, more at the top.
  float gust = (mFbm(vec3(s, t * 0.45, 0.0)) - 0.5) * 1.4 + sin(t * 1.3 + s) * 0.15;
  x -= gust * y * y;
  float n = mFbm(vec3(x * 1.6 + s, y * 2.6 - t * 3.4, t * 0.35 + s));
  float m = mNoise(vec3(x * 4.0, y * 5.5 - t * 6.0, s * 2.0 + t));
  x += (n - 0.5) * 0.9 * y;
  float r = narrow * pow(max(0.0, 1.0 - y), 0.55) * smoothstep(0.0, 0.12, y + 0.02);
  float d = 1.0 - abs(x) / max(r, 0.001);
  float body = d * 1.6 - y * 0.9 + (n - 0.5) * 1.3 * y + (m - 0.5) * 0.35;
  // Tongues: bands of noise running up cut the top into pieces.
  body -= smoothstep(0.35, 1.0, y) * smoothstep(0.45, 0.75, mFbm(vec3(x * 2.5, y * 3.0 - t * 4.2, s + 9.0)));
  return clamp(body, 0.0, 1.0);
}
void main() {
  float t = uTime;
  float k = breath(t, vSeed);
  vec2 q = vUv * 2.0 - vec2(1.0, 1.0);
  if (vKind < 0.5) {
    // The glow round the flame: a soft warm halo that breathes with it.
    float r = length(vec2(q.x, (vUv.y - 0.5) * 2.0));
    float g = exp(-r * r * 4.5) * (1.0 - smoothstep(0.7, 1.0, r));
    gl_FragColor = vec4(vec3(1.0, 0.45, 0.12) * g * 0.22 * k, 0.0);
  } else if (vKind < 1.5) {
    // Smoke: a dark soft puff, thinnest at its birth and death.
    float n = mFbm(vec3(vUv * vec2(2.5, 4.0) - vec2(0.0, t * 0.4), vSeed + vLife * 3.0));
    // A curling wisp: thin across, torn by the noise, never a round blot.
    float x = q.x + (n - 0.5) * 1.4;
    float r = length(vec2(x * 1.6, (vUv.y - 0.5) * 2.0));
    float a = (1.0 - smoothstep(0.1, 1.0, r)) * smoothstep(0.35, 0.65, n + 0.15);
    a *= smoothstep(0.0, 0.15, vLife) * (1.0 - vLife) * 0.3;
    gl_FragColor = vec4(vec3(0.05, 0.045, 0.04) * a, a);
  } else if (vKind < 2.5) {
    float b = flame(vUv, vSeed, t, 0.62);
    float h = b * (1.0 - vUv.y * 0.45);
    vec3 col = heat(h);
    // A faint blue at the very foot, where the fire is hottest and burns clean.
    float foot = (1.0 - smoothstep(0.0, 0.16, vUv.y)) * (1.0 - smoothstep(0.0, 0.45, abs(q.x)));
    col = mix(col, vec3(0.45, 0.6, 1.0), foot * 0.35);
    float glow = smoothstep(0.0, 0.25, b);
    gl_FragColor = vec4(col * glow * k * 1.25, 0.0);
  } else if (vKind < 3.5) {
    float b = flame(vUv, vSeed + 4.0, t * 1.15, 0.5);
    gl_FragColor = vec4(heat(0.7 + b * 0.25) * smoothstep(0.1, 0.6, b) * k * 0.55, 0.0);
  } else if (vKind < 4.5) {
    // The pitch on the torch's head glows red in its cracks.
    vec2 e = vec2(q.x, (vUv.y - 0.5) * 2.0);
    float r = length(e);
    float n = mFbm(vec3(e * 3.5, vSeed + t * 0.8));
    float cracks = smoothstep(0.4, 0.62, n) * (1.0 - smoothstep(0.5, 1.0, r));
    gl_FragColor = vec4(heat(0.3 + cracks * 0.45) * cracks * k * 1.8, 0.0);
  } else {
    float r = length(vec2(q.x, (vUv.y - 0.5) * 2.0));
    float d = 1.0 - smoothstep(0.0, 1.0, r);
    gl_FragColor = vec4(heat(0.95 - vLife * 0.6) * d * d * 2.2, 0.0);
  }
}`,
  });
}

/**
 * Cobwebs on flat triangles: threads running out from the hub and a spiral round it, thin
 * and pale grey, sagging and broken here and there; dust caught on them.
 */
export function webMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: /* glsl */ `
attribute float seed;
varying vec2 vUv;
varying float vSeed;
varying float vFar;
void main() {
  vUv = uv;
  vSeed = seed;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFar = -mv.z;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */ `
varying vec2 vUv;
varying float vSeed;
varying float vFar;
${NOISE}
void main() {
  float r = length(vUv);
  float a = atan(vUv.y, vUv.x) / 6.2831853 + 0.5;
  float spokes = 11.0 + floor(vSeed * 6.0);
  // Thread width in metres, a little wider far away so it does not flicker.
  float w = 0.006 + vFar * 0.0009;
  float sa = fract(a * spokes + mNoise(vec3(r * 3.0, vSeed * 9.0, 0.0)) * 0.15);
  float radial = 1.0 - smoothstep(w, w * 2.0, min(sa, 1.0 - sa) * 6.2831853 * r / spokes);
  float gap = 0.09 + vSeed * 0.05;
  float sag = sin(a * spokes * 6.2831853) * 0.012;
  float sr = fract((r + sag) / gap + a * 0.8);
  float spiral = 1.0 - smoothstep(w, w * 2.0, min(sr, 1.0 - sr) * gap);
  spiral *= smoothstep(0.06, 0.12, r);
  float broken = step(0.3, mNoise(vec3(vUv * 7.0, vSeed * 13.0)));
  float web = max(radial, spiral * broken);
  float dust = smoothstep(0.62, 0.8, mFbm(vec3(vUv * 6.0, vSeed * 5.0))) * 0.25;
  float alpha = (web * 0.55 + dust * 0.4) * smoothstep(0.0, 0.2, 1.0 - r * 0.3);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(vec3(0.72, 0.7, 0.66), alpha);
}`,
  });
}

/** Leaves, stems and roots: their own colours, seen from both sides. */
export const growthMaterial = () =>
  new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide });

/** The high windows: the bright sky behind old glass. */
export const windowMaterial = () =>
  new MeshStandardMaterial({
    color: '#e8f2ff',
    emissive: new Color('#dceaff'),
    emissiveIntensity: 1.6,
    roughness: 0.3,
  });

/**
 * The clean panes of the rotunda's glass dome: pale sky, unlit and kept under the glow's
 * threshold, so a whole repaired dome does not flood the picture white.
 */
export const domeSkyMaterial = () => new MeshBasicMaterial({ color: '#c9def2' });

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
attribute float strength;
varying vec2 vUv;
varying vec3 vPos;
varying vec3 vNormal;
varying float vK;
void main() {
  vUv = uv;
  vK = strength;
  vPos = (modelMatrix * vec4(position, 1.0)).xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform float uTime;
uniform float uStrength;
varying vec2 vUv;
varying vec3 vPos;
varying vec3 vNormal;
varying float vK;
${NOISE}
void main() {
  float along = vUv.y;
  // Bright where the cone faces the eye, fading to nothing at its edges (a soft shaft).
  float across = abs(dot(normalize(vNormal), normalize(cameraPosition - vPos)));
  float streak = mFbm(vec3(vUv.x * 6.0, along * 1.5 - uTime * 0.05, uTime * 0.03));
  float ends = smoothstep(0.0, 0.25, along) * (1.0 - smoothstep(0.85, 1.0, along) * 0.6);
  float a = pow(across, 2.0) * ends * (0.45 + streak * 0.7);
  gl_FragColor = vec4(vec3(1.0, 0.93, 0.78) * a * 0.085 * uStrength * vK, 1.0);
}`,
  });
}

/**
 * Light rippling on the floor and walls of the sea hall, as under water: a few waves warping
 * each other (cheap: sines only), added over what is there.
 */
export function causticMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    vertexShader: /* glsl */ `
varying vec3 vPos;
varying vec3 vN;
void main() {
  vPos = (modelMatrix * vec4(position, 1.0)).xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform float uTime;
varying vec3 vPos;
varying vec3 vN;
void main() {
  vec3 n = abs(vN);
  vec2 p = (n.y > 0.5 ? vPos.xz : (n.x > n.z ? vPos.zy : vPos.xy)) * 1.1;
  float t = uTime * 0.7;
  vec2 q = p;
  for (int i = 0; i < 3; i++) {
    q += vec2(sin(q.y * 1.3 + t), cos(q.x * 1.1 - t * 0.8)) * 0.55;
  }
  float c = 1.0 - abs(sin(q.x) * sin(q.y));
  c = pow(c, 6.0);
  gl_FragColor = vec4(vec3(0.55, 0.85, 1.0) * c * 0.22, 1.0);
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
