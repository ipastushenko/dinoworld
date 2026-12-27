import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import { BackSide, ShaderMaterial, Vector2, type Mesh } from 'three';

import type { Vec2 } from '@/game/world3d/geometry';
import { skyAround } from '@/game/world3d/skyAround';
import type { World } from '@/game/world3d/world';

import { frameState } from './frameState';
import { skyColors } from './skyColors';

const VERTEX = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const FRAGMENT = `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uSun;
uniform vec3 uSunDir;
uniform float uSunStrength;
uniform float uNight;
uniform float uGold;
uniform float uClear;
uniform float uAurora;
uniform float uGlow;
uniform vec2 uGlowDir;
uniform float uTime;
varying vec3 vDir;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
                 mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
                 mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

void main() {
  vec3 dir = normalize(vDir);
  float h = clamp(dir.y, -1.0, 1.0);
  vec3 col = mix(uHorizon, uTop, smoothstep(0.0, 0.55, h));
  col = mix(col, uHorizon * 0.85, smoothstep(0.0, -0.2, h));
  float d = max(dot(dir, normalize(uSunDir)), 0.0);
  col += uSun * (pow(d, 900.0) * 2.2 + pow(d, 24.0) * 0.18) * uSunStrength;
  // Golden hour: a wide warm glow around the low sun.
  col += vec3(0.55, 0.28, 0.08) * pow(d, 5.0) * uGold * (1.0 - smoothstep(0.0, 0.5, h));

  float night = uNight * uClear;
  float up = smoothstep(0.0, 0.12, h);
  if (night > 0.001) {
    // The Milky Way: a faint, patchy band across the sky.
    vec3 n = normalize(vec3(0.35, 0.55, 0.76));
    float b = dot(dir, n);
    float band = exp(-b * b * 22.0);
    float cloud = noise(dir * 7.0) * 0.6 + noise(dir * 19.0) * 0.4;
    float rift = 1.0 - 0.7 * exp(-pow(b - 0.02, 2.0) * 900.0) * noise(dir * 11.0 + 3.0);
    col += vec3(0.42, 0.45, 0.62) * band * cloud * rift * 0.32 * night * up;
    float dust = step(0.985, hash(floor(dir * 420.0))) * band;
    col += vec3(0.7, 0.75, 0.9) * dust * 0.45 * night * up;

    // The moon (at night the "sun" direction is the moon), with grey seas on it.
    float m = dot(dir, normalize(uSunDir));
    float disc = smoothstep(0.99955, 0.99965, m);
    float seas = noise(dir * 260.0) * 0.5 + noise(dir * 90.0) * 0.5;
    col = mix(col, vec3(0.95, 0.94, 0.86) * (0.75 + 0.25 * seas), disc * uNight);
    col += vec3(0.55, 0.6, 0.72) * pow(max(m, 0.0), 300.0) * 0.25 * night;
    col += vec3(0.3, 0.34, 0.45) * pow(max(m, 0.0), 18.0) * 0.08 * night;
  }

  // Over the snow at night: the aurora, green curtains that sway, purple at the top.
  if (uAurora * night > 0.001 && h > 0.0) {
    float a = atan(dir.z, dir.x);
    float t = uTime;
    float y0 = 0.22 + 0.07 * sin(a * 3.0 + t * 0.11) + 0.04 * sin(a * 7.0 - t * 0.17);
    float low = smoothstep(y0 - 0.06, y0, h);
    float high = 1.0 - smoothstep(y0, y0 + 0.32, h);
    float rays = 0.55 + 0.45 * sin(a * 70.0 + t * 0.6 + 3.0 * sin(a * 5.0 + t * 0.2));
    float wave = 0.5 + 0.5 * sin(a * 2.0 - t * 0.07);
    float north = 0.35 + 0.65 * smoothstep(-0.3, 0.7, -dir.z);
    vec3 green = vec3(0.15, 0.95, 0.5);
    vec3 violet = vec3(0.55, 0.25, 0.85);
    vec3 aur = mix(green, violet, smoothstep(y0 + 0.04, y0 + 0.3, h));
    col += aur * low * high * rays * (0.4 + 0.6 * wave) * north * 0.42 * uAurora * night;
  }

  // A red glow over the volcano: strong low on the horizon, brighter at night.
  if (uGlow > 0.001) {
    vec2 flat2 = normalize(dir.xz + vec2(1e-5));
    float side = pow(max(dot(flat2, uGlowDir), 0.0), 3.0);
    float lowSky = 1.0 - smoothstep(-0.08, 0.38, h);
    float flicker = 0.85 + 0.15 * sin(uTime * 1.3 + sin(uTime * 3.1) * 0.5);
    col += vec3(0.8, 0.22, 0.05) * side * lowSky * uGlow * (0.15 + 0.6 * uNight) * flicker;
  }

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** How the sky looks now, eased so walking over borders changes it softly. */
const look = { aurora: 0, glow: 0, glowDir: new Vector2(), wait: 0, snow: 0, volcano: 0 };

/**
 * A gradient sky with a soft sun; at night the moon, the Milky Way, over the snow the aurora
 * and over volcanoes a red glow. Brightness stays under the bloom threshold.
 */
export function SkyDome({ world, followRef }: { world: World; followRef: RefObject<Vec2> }) {
  const ref = useRef<Mesh>(null);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        side: BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: skyColors.top },
          uHorizon: { value: skyColors.horizon },
          uSun: { value: skyColors.sun },
          uSunDir: { value: skyColors.sunDir },
          uSunStrength: { value: 1 },
          uNight: { value: 0 },
          uGold: { value: 0 },
          uClear: { value: 1 },
          uAurora: { value: 0 },
          uGlow: { value: 0 },
          uGlowDir: { value: look.glowDir },
          uTime: { value: 0 },
        },
      }),
    [],
  );
  useFrame(({ camera, clock }, dt) => {
    ref.current?.position.copy(camera.position);
    look.wait -= dt;
    if (look.wait <= 0) {
      look.wait = 1.5;
      const hero = followRef.current;
      const s = skyAround(world.biome, hero.x, hero.z);
      look.snow = s.snow;
      look.volcano = s.volcano;
      if (s.volcano > 0) look.glowDir.set(s.volcanoDir[0], s.volcanoDir[1]);
      frameState.sky = s;
    }
    const k = Math.min(1, dt * 0.5);
    look.aurora += (look.snow - look.aurora) * k;
    look.glow += (look.volcano - look.glow) * k;
    const w = frameState.weather;
    const cloudy = w.kind === 'clear' ? 0 : w.strength * (w.kind === 'cloudy' ? 0.6 : 0.95);
    setUniforms(material, {
      uSunStrength: skyColors.sunStrength,
      uNight: Math.max(0, Math.min(1, 1 - frameState.daylight / 0.35)),
      uGold: skyColors.gold,
      uClear: 1 - cloudy,
      uAurora: look.aurora,
      // An eruption near by: the sky over the volcano glows brighter.
      uGlow: Math.min(1.4, look.glow + frameState.volcano.glow * 0.9),
      uTime: clock.elapsedTime,
    });
  });
  return (
    <mesh ref={ref} material={material} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[400, 32, 20]} />
    </mesh>
  );
}

function setUniforms(material: ShaderMaterial, values: Record<string, number>) {
  for (const [name, value] of Object.entries(values)) {
    const u = material.uniforms[name];
    if (u) u.value = value;
  }
}
