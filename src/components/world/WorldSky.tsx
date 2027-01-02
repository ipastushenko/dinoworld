import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { BackSide, Color, ShaderMaterial, Vector2, Vector3, type Mesh } from 'three';

import { live } from '@/components/jungle/timeOfDay';
import { frameState } from '@/components/three/frameState';
import type { Vec2 } from '@/game/world3d/geometry';
import { skyAround } from '@/game/world3d/skyAround';
import type { World } from '@/game/world3d/world';

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

/**
 * The places' sky (as in the showcases): the colours of the look of the moment from the top
 * down to the horizon and the haze, the sun's glow and disc; at night stars, the Milky Way and
 * the moon; over the snow the aurora, over a volcano its red glow.
 */
const FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uFog;
uniform vec3 uSun;
uniform vec3 uSunDir;
uniform float uGlow;
uniform float uDisc;
uniform float uNight;
uniform float uClear;
uniform float uAurora;
uniform float uVolcano;
uniform vec2 uVolcanoDir;
uniform float uTime;
uniform float uRainbow;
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
  vec3 d = normalize(vDir);
  float h = d.y;
  float up = clamp(h, 0.0, 1.0);
  vec3 col = mix(uHorizon, uTop, pow(up, 0.55));
  // Below the horizon the sky is the haze (hidden behind the hills anyway).
  col = mix(col, uFog, smoothstep(0.08, -0.02, h));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  float day = 1.0 - uNight;
  col += uSun * (pow(s, 8.0) * 0.35 + pow(s, 64.0) * 0.5) * uGlow * day;
  col += uSun * smoothstep(0.9993, 0.9996, s) * uDisc * 2.0 * day;

  float night = uNight * uClear;
  float above = smoothstep(0.0, 0.12, h);
  if (night > 0.001) {
    // Stars: small points that twinkle, more of the faint ones.
    vec3 cell = floor(d * 340.0);
    float star = hash(cell);
    float tw = 0.7 + 0.3 * sin(uTime * (1.5 + star * 3.0) + star * 40.0);
    col += vec3(0.9, 0.92, 1.0) * step(0.9975, star) * (0.45 + 0.55 * fract(star * 97.0)) * tw * night * above;
    // The Milky Way: a faint, patchy band across the sky.
    vec3 n = normalize(vec3(0.35, 0.55, 0.76));
    float b = dot(d, n);
    float band = exp(-b * b * 22.0);
    float cloud = noise(d * 7.0) * 0.6 + noise(d * 19.0) * 0.4;
    col += vec3(0.42, 0.45, 0.62) * band * cloud * 0.3 * night * above;
    col += vec3(0.7, 0.75, 0.9) * step(0.985, hash(floor(d * 420.0))) * band * 0.4 * night * above;
    // The moon (at night the sun's direction is the moon's), with grey seas on it.
    float disc = smoothstep(0.99955, 0.99965, s);
    float seas = noise(d * 260.0) * 0.5 + noise(d * 90.0) * 0.5;
    col = mix(col, vec3(0.95, 0.94, 0.86) * (0.75 + 0.25 * seas), disc * uNight);
    col += vec3(0.55, 0.6, 0.72) * pow(s, 300.0) * 0.25 * night;
    col += vec3(0.3, 0.34, 0.45) * pow(s, 18.0) * 0.08 * night;
  }

  // Over the snow at night: the aurora, green curtains that sway, purple at the top.
  if (uAurora * night > 0.001 && h > 0.0) {
    float a = atan(d.z, d.x);
    float t = uTime;
    float y0 = 0.22 + 0.07 * sin(a * 3.0 + t * 0.11) + 0.04 * sin(a * 7.0 - t * 0.17);
    float low = smoothstep(y0 - 0.06, y0, h);
    float high = 1.0 - smoothstep(y0, y0 + 0.32, h);
    float rays = 0.55 + 0.45 * sin(a * 70.0 + t * 0.6 + 3.0 * sin(a * 5.0 + t * 0.2));
    float wave = 0.5 + 0.5 * sin(a * 2.0 - t * 0.07);
    float north = 0.35 + 0.65 * smoothstep(-0.3, 0.7, -d.z);
    vec3 aur = mix(vec3(0.15, 0.95, 0.5), vec3(0.55, 0.25, 0.85), smoothstep(y0 + 0.04, y0 + 0.3, h));
    col += aur * low * high * rays * (0.4 + 0.6 * wave) * north * 0.42 * uAurora * night;
  }

  // A red glow over the volcano: strong low on the horizon, brighter at night.
  if (uVolcano > 0.001) {
    vec2 flat2 = normalize(d.xz + vec2(1e-5));
    float side = pow(max(dot(flat2, uVolcanoDir), 0.0), 3.0);
    float lowSky = 1.0 - smoothstep(-0.08, 0.38, h);
    float flicker = 0.85 + 0.15 * sin(uTime * 1.3 + sin(uTime * 3.1) * 0.5);
    col += vec3(0.8, 0.22, 0.05) * side * lowSky * uVolcano * (0.15 + 0.6 * uNight) * flicker;
  }

  // A rainbow after the rain: an arc round the point opposite the sun, red outside.
  if (uRainbow > 0.001 && h > -0.02) {
    // Opposite the sun, but never far below the horizon (a game: the bow stands up high).
    vec3 sd = normalize(uSunDir);
    vec3 anti = normalize(vec3(-sd.x, -min(sd.y, 0.12), -sd.z));
    float ang = acos(clamp(dot(d, anti), -1.0, 1.0));
    float r = (ang - 0.69) / 0.05; // from 39.5 degrees (violet) to 42.4 (red)
    if (r > -0.2 && r < 1.2) {
      float hue = (1.0 - clamp(r, 0.0, 1.0)) * 0.75;
      vec3 bow = clamp(vec3(abs(hue * 6.0 - 3.0) - 1.0, 2.0 - abs(hue * 6.0 - 2.0),
                            2.0 - abs(hue * 6.0 - 4.0)), 0.0, 1.0);
      float edge = smoothstep(-0.2, 0.15, r) * smoothstep(1.2, 0.85, r);
      col += bow * edge * uRainbow * 0.35 * smoothstep(-0.02, 0.1, h);
    }
  }

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function setU(u: ShaderMaterial['uniforms'], name: string, v: number) {
  const x = u[name];
  if (x) x.value = v;
}

const look = { aurora: 0, glow: 0, dir: new Vector2(), wait: 0, snow: 0, volcano: 0 };

/** Puts the look of the moment into the sky (outside the component: uniforms change). */
function skyFrame(material: ShaderMaterial, world: World, hero: Vec2, time: number, dt: number) {
  look.wait -= dt;
  if (look.wait <= 0) {
    look.wait = 1.5;
    const s = skyAround(world.biome, hero.x, hero.z);
    look.snow = s.snow;
    look.volcano = s.volcano;
    if (s.volcano > 0) look.dir.set(s.volcanoDir[0], s.volcanoDir[1]);
    frameState.sky = s;
  }
  const k = Math.min(1, dt * 0.5);
  look.aurora += (look.snow - look.aurora) * k;
  look.glow += (look.volcano - look.glow) * k;
  const w = frameState.weather;
  const cloudy = w.kind === 'clear' ? 0 : w.strength * (w.kind === 'cloudy' ? 0.6 : 0.95);
  const u = material.uniforms;
  (u.uTop?.value as Color).copy(live.skyTop);
  (u.uHorizon?.value as Color).copy(live.skyHorizon);
  (u.uFog?.value as Color).copy(live.fog);
  (u.uSun?.value as Color).copy(live.sun);
  (u.uSunDir?.value as Vector3).copy(live.sunDir);
  setU(u, 'uGlow', live.glow * (1 - cloudy));
  setU(u, 'uDisc', live.disc * (1 - cloudy));
  setU(u, 'uNight', live.night);
  setU(u, 'uClear', 1 - cloudy);
  setU(u, 'uAurora', look.aurora);
  // An eruption near by: the sky over the volcano glows brighter.
  setU(u, 'uVolcano', Math.min(1.4, look.glow + frameState.volcano.glow * 0.9));
  setU(u, 'uTime', time);
  // A rainbow after the rain, or over the freed Dark Town in the finale.
  setU(
    u,
    'uRainbow',
    Math.max(frameState.weather.rainbow, frameState.show ? 1 : 0) * (1 - live.night),
  );
}

export function WorldSky({ world, followRef }: { world: World; followRef: { current: Vec2 } }) {
  const ref = useRef<Mesh>(null);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        side: BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: new Color() },
          uHorizon: { value: new Color() },
          uFog: { value: new Color() },
          uSun: { value: new Color() },
          uSunDir: { value: new Vector3() },
          uGlow: { value: 0 },
          uDisc: { value: 1 },
          uNight: { value: 0 },
          uClear: { value: 1 },
          uAurora: { value: 0 },
          uVolcano: { value: 0 },
          uVolcanoDir: { value: look.dir },
          uTime: { value: 0 },
          uRainbow: { value: 0 },
        },
      }),
    [],
  );
  useFrame(({ camera, clock }, dt) => {
    ref.current?.position.copy(camera.position);
    skyFrame(material, world, followRef.current, clock.elapsedTime, dt);
  });
  return (
    <mesh ref={ref} material={material} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[400, 32, 16]} />
    </mesh>
  );
}
