import {
  Color,
  HalfFloatType,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type WebGLRenderer,
} from 'three';

import { live } from './timeOfDay';

/**
 * One final pass over the picture (instead of a chain of effects): colour of the light,
 * saturation, a lift of the shadows towards the time's colour, a soft vignette, then the usual
 * tone curve and sRGB. The scene is drawn into a half-float target with MSAA first.
 */
const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D tScene;
uniform vec3 uTint;
uniform vec3 uLift;
uniform float uSaturation;
#ifdef SHIMMER
uniform float uTime;
uniform float uShimmer;
#endif
varying vec2 vUv;
void main() {
#ifdef SHIMMER
  // Heat shimmer: the picture wavers a little in a band round the horizon.
  float band = smoothstep(0.3, 0.46, vUv.y) * (1.0 - smoothstep(0.5, 0.6, vUv.y));
  vec2 wob = vec2(sin(vUv.y * 260.0 + uTime * 7.0) + 0.5 * sin(vUv.y * 610.0 - uTime * 11.0), 0.0);
  vec3 c = texture2D(tScene, vUv + wob * band * uShimmer).rgb;
#else
  vec3 c = texture2D(tScene, vUv).rgb;
#endif
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSaturation) * uTint;
  c += uLift * (1.0 - smoothstep(0.0, 0.35, l));
  float v = length((vUv - 0.5) * vec2(1.3, 1.0));
  c *= 1.0 - 0.28 * smoothstep(0.42, 0.85, v);
  gl_FragColor = vec4(max(c, 0.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class GradePass {
  private readonly target: WebGLRenderTarget;
  private readonly material: ShaderMaterial;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly size = new Vector2();

  /** `shimmer`: heat shimmer strength (a desert's); 0 leaves the shader as it was. */
  constructor(samples: number, shimmer = 0) {
    this.target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples });
    this.material = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        tScene: { value: this.target.texture },
        uTint: { value: new Color() },
        uLift: { value: new Color() },
        uSaturation: { value: 1 },
        uTime: { value: 0 },
        uShimmer: { value: shimmer },
      },
      defines: shimmer > 0 ? { SHIMMER: '' } : {},
      depthTest: false,
      depthWrite: false,
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.scene.add(quad);
  }

  render(gl: WebGLRenderer, scene: Scene, camera: Camera): void {
    gl.getDrawingBufferSize(this.size);
    if (this.target.width !== this.size.x || this.target.height !== this.size.y) {
      this.target.setSize(this.size.x, this.size.y);
    }
    const un = this.material.uniforms;
    (un.uTint?.value as Color).copy(live.tint);
    (un.uLift?.value as Color).copy(live.lift);
    if (un.uSaturation) un.uSaturation.value = live.saturation;
    if (un.uTime) un.uTime.value = (performance.now() / 1000) % 600;
    // Counts both renders as one frame (the speed counter reads them).
    gl.info.autoReset = false;
    gl.info.reset();
    gl.setRenderTarget(this.target);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.render(this.scene, this.camera);
  }

  dispose(): void {
    this.target.dispose();
    this.material.dispose();
  }
}
