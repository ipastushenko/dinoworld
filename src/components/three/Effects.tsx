import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { HalfFloatType, Vector2, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { frameState } from './frameState';

/** Heat haze: the air over the hot desert wobbles a little, most around the horizon. */
const HAZE = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uStrength: { value: 0 } },
  vertexShader: `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragmentShader: `
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uStrength;
varying vec2 vUv;
void main() {
  float band = smoothstep(0.2, 0.48, vUv.y) * (1.0 - smoothstep(0.5, 0.78, vUv.y));
  float w = band * uStrength;
  vec2 off = vec2(
    sin(vUv.y * 90.0 + uTime * 3.1) + 0.5 * sin(vUv.y * 170.0 - uTime * 4.3),
    sin(vUv.x * 60.0 + uTime * 2.3)
  ) * vec2(0.0016, 0.0011) * w;
  gl_FragColor = texture2D(tDiffuse, vUv + off);
}`,
};

/**
 * Post-processing: soft bloom (glowing flasks, fire, fireflies), filmic tone mapping and
 * multisampled anti-aliasing. It takes over rendering of the scene.
 */
export function Effects({ msaa = 4, bloom = true }: { msaa?: number; bloom?: boolean }) {
  const { gl, scene, camera, size } = useThree();
  const composer = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: msaa });
    const c = new EffectComposer(gl, target);
    c.addPass(new RenderPass(scene, camera));
    const glow = new UnrealBloomPass(new Vector2(256, 256), 0.7, 0.35, 1.6);
    glow.enabled = bloom;
    c.addPass(glow);
    const haze = new ShaderPass(HAZE);
    haze.enabled = false;
    c.addPass(haze);
    c.addPass(new OutputPass());
    return { c, haze };
  }, [gl, scene, camera, msaa, bloom]);
  const heat = useRef(0);

  useEffect(() => {
    composer.c.setPixelRatio(gl.getPixelRatio());
    composer.c.setSize(size.width, size.height);
  }, [composer, gl, size]);

  useEffect(
    () => () => {
      composer.c.dispose();
    },
    [composer],
  );

  useFrame(({ clock }, dt) => {
    // The desert at a sunny midday shimmers; never in the rain, at night or indoors.
    const w = frameState.weather;
    const sunny = w.kind === 'clear' || w.kind === 'cloudy' ? 1 - w.strength * 0.6 : 1 - w.strength;
    const want =
      frameState.sky.desert && frameState.insideBuilding === null
        ? Math.max(0, (frameState.daylight - 0.55) / 0.45) * sunny
        : 0;
    heat.current += (want - heat.current) * Math.min(1, dt * 0.5);
    setHaze(composer.haze, heat.current, clock.elapsedTime);
    composer.c.render(dt);
  }, 1);
  return null;
}

function setHaze(pass: ShaderPass, strength: number, time: number) {
  pass.enabled = strength > 0.02;
  const s = pass.uniforms.uStrength;
  const t = pass.uniforms.uTime;
  if (s) s.value = strength;
  if (t) t.value = time;
}
