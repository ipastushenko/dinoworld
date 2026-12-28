import {
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';

/**
 * Patterns baked once on the GPU at the start, so the ground and water shaders only read
 * textures instead of computing noise for every pixel (the screen has millions of them):
 * - detail (512², tiles): R big blotches, G middle noise, B fine grain, A cells (pebbles, leaves);
 * - ripples (256², tiles): RG the slope of small waves, B their height.
 */
const COMMON = /* glsl */ `
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// Value noise that repeats every 'period' cells, so the texture tiles without seams.
float pnoise(vec2 p, float period) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(mod(i, period));
  float b = hash(mod(i + vec2(1.0, 0.0), period));
  float c = hash(mod(i + vec2(0.0, 1.0), period));
  float d = hash(mod(i + vec2(1.0, 1.0), period));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float pfbm(vec2 uv, float base) {
  float s = 0.0;
  float a = 0.5;
  float f = base;
  float n = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * pnoise(uv * f, f);
    n += a;
    f *= 2.0;
    a *= 0.5;
  }
  return s / n;
}
// Distance to the nearest cell centre and to the cell edge (tiling Voronoi).
vec2 cells(vec2 uv, float n) {
  vec2 p = uv * n;
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y));
      vec2 c = mod(i + o, n);
      vec2 r = o + vec2(hash(c), hash(c + 17.3)) * 0.8 + 0.1 - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
    }
  }
  return vec2(sqrt(d1), sqrt(d2) - sqrt(d1));
}
`;

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const DETAIL_FRAG = /* glsl */ `
${COMMON}
void main() {
  float big = pfbm(vUv, 4.0);
  float mid = pfbm(vUv + 0.37, 16.0);
  float fine = pfbm(vUv + 0.71, 64.0);
  vec2 c = cells(vUv, 40.0);
  // Rounded stones or leaves: bright in the middle of a cell, dark at the cracks.
  float stones = smoothstep(0.0, 0.18, c.y) * (1.0 - c.x * 0.6);
  gl_FragColor = vec4(big, mid, fine, stones);
}`;

const RIPPLE_FRAG = /* glsl */ `
${COMMON}
float waves(vec2 uv) {
  return pfbm(uv, 6.0) * 0.6 + pfbm(uv + 0.5, 12.0) * 0.4;
}
void main() {
  float e = 1.0 / 256.0;
  float h = waves(vUv);
  float hx = waves(vUv + vec2(e, 0.0)) - waves(vUv - vec2(e, 0.0));
  float hz = waves(vUv + vec2(0.0, e)) - waves(vUv - vec2(0.0, e));
  gl_FragColor = vec4(0.5 - hx * 4.0, 0.5 - hz * 4.0, h, 1.0);
}`;

function bake(
  gl: WebGLRenderer,
  size: number,
  fragmentShader: string,
  anisotropy: number,
): Texture {
  const target = new WebGLRenderTarget(size, size, {
    format: RGBAFormat,
    type: UnsignedByteType,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    depthBuffer: false,
  });
  target.texture.anisotropy = anisotropy;
  const material = new ShaderMaterial({ vertexShader: VERT, fragmentShader });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  const scene = new Scene();
  scene.add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const before = gl.getRenderTarget();
  gl.setRenderTarget(target);
  gl.render(scene, camera);
  gl.setRenderTarget(before);
  material.dispose();
  quad.geometry.dispose();
  return target.texture;
}

export interface GroundTextures {
  detail: Texture;
  ripples: Texture;
}

export function bakeGroundTextures(gl: WebGLRenderer): GroundTextures {
  const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
  return {
    detail: bake(gl, 512, DETAIL_FRAG, aniso),
    ripples: bake(gl, 256, RIPPLE_FRAG, aniso),
  };
}
