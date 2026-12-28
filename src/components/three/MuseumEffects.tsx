import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import {
  DepthTexture,
  HalfFloatType,
  PerspectiveCamera,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/**
 * Soft shade in the corners (ambient occlusion from the depth of the frame): around every
 * point a few samples of the depth in a spiral; nearer surfaces around it darken it a little.
 * Where columns meet the floor, under the cornices and round the pedestals.
 */
const AO = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uNear: { value: 0.1 },
    uFar: { value: 400 },
    uProj: { value: 500 },
    uSize: { value: new Vector2(1, 1) },
    uStrength: { value: 1 },
  },
  vertexShader: /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragmentShader: /* glsl */ `
#include <packing>
uniform sampler2D tDiffuse;
uniform sampler2D tDepth;
uniform float uNear;
uniform float uFar;
uniform float uProj;
uniform vec2 uSize;
uniform float uStrength;
varying vec2 vUv;
float depthAt(vec2 uv) {
  return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar);
}
void main() {
  vec4 color = texture2D(tDiffuse, vUv);
  float raw = texture2D(tDepth, vUv).x;
  if (raw >= 1.0) { gl_FragColor = color; return; }
  float z = depthAt(vUv);
  float radius = clamp(0.9 * uProj / z, 3.0, 60.0);
  float jitter = fract(sin(dot(vUv * uSize, vec2(12.9898, 78.233))) * 43758.5453) * 6.28;
  float occ = 0.0;
  const int N = 14;
  for (int i = 0; i < N; i++) {
    float t = (float(i) + 0.5) / float(N);
    float a = float(i) * 2.39996 + jitter;
    vec2 off = vec2(cos(a), sin(a)) * radius * t / uSize;
    float diff = z - depthAt(vUv + off);
    float range = 1.2;
    occ += step(0.04, diff) * (1.0 - smoothstep(0.0, range, diff - 0.04)) * (1.0 - t * 0.5);
  }
  float ao = 1.0 - clamp(occ / float(N) * 1.6 * uStrength, 0.0, 0.6);
  gl_FragColor = vec4(color.rgb * ao, color.a);
}`,
};

/** The museum's picture: soft shade in corners (on "Beautiful"), glow of the lamps. */
export function MuseumEffects({ ao, msaa = 4 }: { ao: boolean; msaa?: number }) {
  const { gl, scene, camera, size } = useThree();
  const composer = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: msaa });
    target.depthTexture = new DepthTexture(1, 1, UnsignedIntType);
    const c = new EffectComposer(gl, target);
    c.addPass(new RenderPass(scene, camera));
    const shade = new ShaderPass(AO);
    shade.enabled = ao;
    shade.uniforms.tDepth = { value: target.depthTexture };
    c.addPass(shade);
    c.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.55, 0.4, 1.15));
    c.addPass(new OutputPass());
    return { c, shade, target };
  }, [gl, scene, camera, msaa, ao]);

  useEffect(() => {
    composer.c.setPixelRatio(gl.getPixelRatio());
    composer.c.setSize(size.width, size.height);
  }, [composer, gl, size]);
  useEffect(
    () => () => {
      composer.c.dispose();
      composer.target.depthTexture?.dispose();
    },
    [composer],
  );

  useFrame((_, dt) => {
    if (camera instanceof PerspectiveCamera)
      aimShade(
        composer.shade,
        camera,
        size.width * gl.getPixelRatio(),
        size.height * gl.getPixelRatio(),
      );
    composer.c.render(dt);
  }, 1);
  return null;
}

/** The shade pass needs the frame's size and the camera's view to read the depth. */
function aimShade(pass: ShaderPass, camera: PerspectiveCamera, w: number, h: number) {
  const u = pass.uniforms;
  if (!pass.enabled || !u.uSize || !u.uProj || !u.uNear || !u.uFar) return;
  (u.uSize.value as Vector2).set(w, h);
  u.uProj.value = h / (2 * Math.tan((camera.fov * Math.PI) / 360));
  u.uNear.value = camera.near;
  u.uFar.value = camera.far;
}
