import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { HalfFloatType, type Texture, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';

import { frameState } from './frameState';
import { LightGlowPass } from './lightGlow';

/**
 * The one final pass: the scene plus its glow, the heat haze of the desert (the air over the
 * hot land wobbles a little, most round the horizon), then tone mapping and the screen's colour
 * space (three's OutputPass, whose shader gets the glow and the haze in front).
 */
function finalPass(glow: LightGlowPass): { pass: OutputPass; haze: HazeUniforms } {
  const pass = new OutputPass();
  const haze: HazeUniforms = {
    tBloom: { value: null },
    uBloom: { value: 0 },
    uTime: { value: 0 },
    uHaze: { value: 0 },
  };
  Object.assign(pass.uniforms, haze);
  const m = pass.material;
  m.fragmentShader = m.fragmentShader
    .replace(
      'uniform sampler2D tDiffuse;',
      `uniform sampler2D tDiffuse;
uniform sampler2D tBloom;
uniform float uBloom;
uniform float uTime;
uniform float uHaze;`,
    )
    .replace(
      'gl_FragColor = texture2D( tDiffuse, vUv );',
      `float band = smoothstep(0.2, 0.48, vUv.y) * (1.0 - smoothstep(0.5, 0.78, vUv.y));
vec2 off = vec2(
  sin(vUv.y * 90.0 + uTime * 3.1) + 0.5 * sin(vUv.y * 170.0 - uTime * 4.3),
  sin(vUv.x * 60.0 + uTime * 2.3)
) * vec2(0.0016, 0.0011) * band * uHaze;
vec2 uv = vUv + off;
gl_FragColor = texture2D( tDiffuse, uv );
gl_FragColor.rgb += texture2D( tBloom, uv ).rgb * uBloom;`,
    );
  haze.tBloom.value = glow.texture;
  return { pass, haze };
}

interface HazeUniforms {
  tBloom: { value: Texture | null };
  uBloom: { value: number };
  uTime: { value: number };
  uHaze: { value: number };
}

/**
 * Post-processing: a light glow (glowing flasks, fire, fireflies), the desert's heat haze,
 * filmic tone mapping and multisampled anti-aliasing, in one final pass after the scene. It takes over rendering of the scene.
 */
export function Effects({ msaa = 4, bloom = true }: { msaa?: number; bloom?: boolean }) {
  const { gl, scene, camera, size } = useThree();
  const composer = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: msaa });
    const c = new EffectComposer(gl, target);
    c.addPass(new RenderPass(scene, camera));
    const glow = new LightGlowPass();
    glow.enabled = bloom;
    c.addPass(glow);
    const out = finalPass(glow);
    out.haze.uBloom.value = bloom ? glow.strength : 0;
    c.addPass(out.pass);
    return { c, glow, haze: out.haze };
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
    setFinal(composer.haze, composer.glow, heat.current, clock.elapsedTime);
    composer.c.render(dt);
  }, 1);
  return null;
}

/** The final pass's numbers of this frame. */
function setFinal(u: HazeUniforms, glow: LightGlowPass, heat: number, time: number) {
  u.uHaze.value = heat;
  u.uTime.value = time;
  // The glow's picture changes when the screen size makes new targets.
  u.tBloom.value = glow.texture;
}
