import {
  HalfFloatType,
  LinearFilter,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * A light glow (the flasks, fires, fireflies, lava): only what is brighter than `threshold`
 * is taken, at a quarter of the screen, then blurred down a chain of ever smaller pictures
 * and back up again (the "dual Kawase" blur: 5 and 8 taps, each level a quarter of the pixels
 * of the one before). The levels add up with the weights the old three.js bloom gave its own
 * (radius 0.35; strength 0.8 instead of 0.7, as its finest level is coarser), so it looks the
 * same at a small part of the cost. It only makes the glow picture (`texture`); the final pass
 * adds it to the scene.
 */

const LEVELS = 5;
/** How much each level counts, finest first (UnrealBloom's factors mixed by its radius). */
const radiusMix = (f: number, radius: number) => f + (1.2 - 2 * f) * radius;
const FACTORS = [1, 0.8, 0.6, 0.4, 0.2];

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const prefilter = () =>
  new ShaderMaterial({
    name: 'GlowPrefilter',
    uniforms: {
      tDiffuse: { value: null },
      uThreshold: { value: 1 },
      uTexel: { value: new Vector2() },
    },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uThreshold;
uniform vec2 uTexel;
varying vec2 vUv;
vec3 bright(vec2 uv) {
  vec3 c = clamp(texture2D(tDiffuse, uv).rgb, 0.0, 65504.0);
  float v = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return c * smoothstep(uThreshold, uThreshold + 0.01, v);
}
void main() {
  // Four taps over the 4x4 source pixels under this one: nothing small flickers.
  vec3 c = bright(vUv + uTexel * vec2(-1.0, -1.0)) + bright(vUv + uTexel * vec2(1.0, -1.0))
         + bright(vUv + uTexel * vec2(-1.0, 1.0)) + bright(vUv + uTexel * vec2(1.0, 1.0));
  gl_FragColor = vec4(c * 0.25, 1.0);
}`,
    depthTest: false,
    depthWrite: false,
  });

const down = () =>
  new ShaderMaterial({
    name: 'GlowDown',
    uniforms: { tDiffuse: { value: null }, uTexel: { value: new Vector2() } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb * 4.0;
  c += texture2D(tDiffuse, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  c += texture2D(tDiffuse, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture2D(tDiffuse, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  c += texture2D(tDiffuse, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c * 0.125, 1.0);
}`,
    depthTest: false,
    depthWrite: false,
  });

const up = () =>
  new ShaderMaterial({
    name: 'GlowUp',
    uniforms: {
      tDiffuse: { value: null },
      tLevel: { value: null },
      uTexel: { value: new Vector2() },
      uScale: { value: 1 },
      uWeight: { value: 1 },
    },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse;
uniform sampler2D tLevel;
uniform vec2 uTexel;
uniform float uScale;
uniform float uWeight;
varying vec2 vUv;
void main() {
  vec2 o = uTexel;
  vec3 c = texture2D(tDiffuse, vUv + vec2(-2.0 * o.x, 0.0)).rgb;
  c += texture2D(tDiffuse, vUv + vec2(2.0 * o.x, 0.0)).rgb;
  c += texture2D(tDiffuse, vUv + vec2(0.0, -2.0 * o.y)).rgb;
  c += texture2D(tDiffuse, vUv + vec2(0.0, 2.0 * o.y)).rgb;
  c += texture2D(tDiffuse, vUv + vec2(-o.x, -o.y)).rgb * 2.0;
  c += texture2D(tDiffuse, vUv + vec2(o.x, -o.y)).rgb * 2.0;
  c += texture2D(tDiffuse, vUv + vec2(-o.x, o.y)).rgb * 2.0;
  c += texture2D(tDiffuse, vUv + vec2(o.x, o.y)).rgb * 2.0;
  gl_FragColor = vec4(c * (uScale / 12.0) + texture2D(tLevel, vUv).rgb * uWeight, 1.0);
}`,
    depthTest: false,
    depthWrite: false,
  });

/** One level of the chain (they are all made up front). */
function pick<T>(list: readonly T[], i: number): T {
  const v = list[i];
  if (v === undefined) throw new Error(`no glow level ${i}`);
  return v;
}

const target = () =>
  new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });

export class LightGlowPass extends Pass {
  /** How strong the glow is added (the final pass reads it). */
  strength: number;
  private readonly downs = Array.from({ length: LEVELS }, target);
  private readonly ups = Array.from({ length: LEVELS - 1 }, target);
  private readonly pre = prefilter();
  private readonly downMat = down();
  private readonly upMat = up();
  private readonly quad = new FullScreenQuad();
  private readonly weights: number[];

  constructor(strength = 0.8, radius = 0.35, threshold = 1.6) {
    super();
    this.strength = strength;
    this.needsSwap = false;
    this.weights = FACTORS.map((f) => radiusMix(f, radius));
    (this.pre.uniforms.uThreshold as { value: number }).value = threshold;
  }

  /** The glow picture of the last frame (black until the first one). */
  get texture(): Texture {
    return (this.ups[0] ?? pick(this.downs, 0)).texture;
  }

  override setSize(width: number, height: number): void {
    let w = Math.max(1, Math.round(width / 4));
    let h = Math.max(1, Math.round(height / 4));
    for (let i = 0; i < LEVELS; i++) {
      pick(this.downs, i).setSize(w, h);
      if (i < LEVELS - 1) pick(this.ups, i).setSize(w, h);
      w = Math.max(1, Math.round(w / 2));
      h = Math.max(1, Math.round(h / 2));
    }
  }

  override render(
    renderer: WebGLRenderer,
    _write: WebGLRenderTarget,
    read: WebGLRenderTarget,
  ): void {
    const before = renderer.getRenderTarget();
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    const u = (m: ShaderMaterial, k: string) => m.uniforms[k] as { value: unknown };

    // The bright parts, a quarter of the screen.
    u(this.pre, 'tDiffuse').value = read.texture;
    (u(this.pre, 'uTexel').value as Vector2).set(1 / read.width, 1 / read.height);
    this.draw(renderer, this.pre, pick(this.downs, 0));
    // Down the chain.
    for (let i = 1; i < LEVELS; i++) {
      const src = pick(this.downs, i - 1);
      u(this.downMat, 'tDiffuse').value = src.texture;
      (u(this.downMat, 'uTexel').value as Vector2).set(0.5 / src.width, 0.5 / src.height);
      this.draw(renderer, this.downMat, pick(this.downs, i));
    }
    // Back up: glow = the sum of every level times its weight, each blurred on the way up.
    let from = pick(this.downs, LEVELS - 1);
    let scale = this.weights[LEVELS - 1] ?? 1;
    for (let i = LEVELS - 2; i >= 0; i--) {
      const dst = pick(this.ups, i);
      u(this.upMat, 'tDiffuse').value = from.texture;
      u(this.upMat, 'tLevel').value = pick(this.downs, i).texture;
      (u(this.upMat, 'uTexel').value as Vector2).set(0.5 / from.width, 0.5 / from.height);
      u(this.upMat, 'uScale').value = scale;
      u(this.upMat, 'uWeight').value = this.weights[i] ?? 1;
      this.draw(renderer, this.upMat, dst);
      from = dst;
      scale = 1;
    }

    renderer.setRenderTarget(before);
    renderer.autoClear = auto;
  }

  private draw(renderer: WebGLRenderer, m: ShaderMaterial, to: WebGLRenderTarget): void {
    this.quad.material = m;
    renderer.setRenderTarget(to);
    this.quad.render(renderer);
  }

  override dispose(): void {
    for (const t of [...this.downs, ...this.ups]) t.dispose();
    this.pre.dispose();
    this.downMat.dispose();
    this.upMat.dispose();
    this.quad.dispose();
  }
}
