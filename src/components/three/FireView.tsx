/**
 * A fire in a brazier's bowl.
 *
 * The flame is alive: tongues of fire drawn by their own shader (noise running
 * up, white-yellow in the middle, orange and red at the edges), glowing embers that breathe,
 * sparks flying up and swirling, soft smoke drifting with the wind, a flickering glow, and the
 * one warm point light of the nearest fire (see fireLight.ts). Sparks and smoke only on
 * "Beautiful". Nothing here casts or takes a shadow.
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  MeshBasicMaterial,
  NormalBlending,
  PlaneGeometry,
  ShaderMaterial,
  Sphere,
  Vector2,
  Vector3,
  type Group,
  type Mesh,
  type Sprite,
} from 'three';

import { useDrawLevel } from './drawLevel';
import { addFire, flicker, nearestFire } from './fireLight';
import { frameState } from './frameState';
import { landUniforms } from './landLight';
import { sharedUniforms } from './seeThrough';
import { useShadersFirst } from './shadersFirst';
import { glowTexture } from './sprites';
import { warmLater, warmPointsLater } from './warmList';

const night = () => Math.max(0, Math.min(1, 1 - frameState.daylight / 0.35));

/* ---------- the flame (Beautiful) ---------- */

const NOISE = /* glsl */ `
float fh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fh(i), fh(i + vec2(1.0, 0.0)), f.x), mix(fh(i + vec2(0.0, 1.0)), fh(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

const shared = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  uPx: { value: 400 },
  uWind: { value: new Vector2(0.5, 0.2) },
};

/**
 * One tongue of fire: a plane that always turns to the camera around the up axis, so the
 * flame looks the same from every side. Each tongue has its own seed (a vertex attribute), so
 * one material serves them all.
 */
function tongue(seed: number) {
  const g = new PlaneGeometry(1, 1, 1, 1);
  g.translate(0, 0.5, 0);
  g.setAttribute('aSeed', new BufferAttribute(new Float32Array(4).fill(seed), 1));
  return g;
}
const TONGUES = [tongue(0.13), tongue(3.7), tongue(7.9)];

const FLAME = warmLater(
  new ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    vertexShader: /* glsl */ `
attribute float aSeed;
varying vec2 vUv;
varying float vSeed;
varying float vFade;
void main() {
  vUv = uv;
  vSeed = aSeed;
  vec3 center = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec2 toCam = normalize(cameraPosition.xz - center.xz + vec2(1e-4));
  vec3 right = vec3(toCam.y, 0.0, -toCam.x);
  float sx = length(modelMatrix[0].xyz);
  float sy = length(modelMatrix[1].xyz);
  vec3 world = center + right * position.x * sx + vec3(0.0, position.y * sy, 0.0);
  vFade = 1.0 - smoothstep(70.0, 140.0, distance(cameraPosition, center));
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform float uTime;
uniform float uNight;
varying vec2 vUv;
varying float vSeed;
varying float vFade;
${NOISE}
void main() {
  float y = vUv.y;
  float t = uTime * (1.0 + fract(vSeed) * 0.4);
  float n = fn(vec2(vUv.x * 4.0 + vSeed, y * 3.0 - t * 2.6)) * 0.6
          + fn(vec2(vUv.x * 9.0 - vSeed, y * 7.0 - t * 4.3)) * 0.4;
  // A drop: wide and round at the bottom, a flickering point at the top.
  float x = vUv.x - 0.5 + (n - 0.5) * 0.22 * y;
  float w = 0.36 * pow(1.0 - y, 0.9) * smoothstep(0.0, 0.15, y + 0.03);
  float shape = 1.0 - smoothstep(w * 0.35, w, abs(x));
  float heat = clamp((shape * (0.5 + n * 0.8) - y * 0.6) * 1.5, 0.0, 1.0);
  // Red at the edges, orange, and only a small white-yellow core low down.
  vec3 col = mix(vec3(0.55, 0.06, 0.0), vec3(1.0, 0.38, 0.03), smoothstep(0.08, 0.5, heat));
  col = mix(col, vec3(1.0, 0.82, 0.45), smoothstep(0.7, 1.0, heat) * (1.0 - y));
  float a = smoothstep(0.05, 0.4, heat) * vFade;
  if (a < 0.01) discard;
  // Three tongues add up (additive): each one is dim on its own.
  gl_FragColor = vec4(col * (0.55 + 0.25 * uNight), a);
}`,
  }),
);

/** Sparks: points that fly up from the embers, swirl, cool down and go out. */
const SPARK_COUNT = 36;
const SPARKS = (() => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(SPARK_COUNT * 3), 3));
  const seeds = new Float32Array(SPARK_COUNT);
  for (let i = 0; i < SPARK_COUNT; i++) seeds[i] = (i * 0.618034) % 1;
  g.setAttribute('aSeed', new BufferAttribute(seeds, 1));
  g.boundingSphere = new Sphere(new Vector3(0, 2, 0), 3.5);
  return g;
})();

const SPARK = warmPointsLater(
  new ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    vertexShader: /* glsl */ `
uniform float uTime;
uniform float uPx;
uniform vec2 uWind;
attribute float aSeed;
varying float vLife;
void main() {
  float s = aSeed;
  float life = fract(uTime * (0.32 + 0.3 * fract(s * 7.13)) + s);
  float turn = s * 40.0 + uTime * (1.4 + 2.0 * fract(s * 3.31));
  float r = 0.06 + life * 0.55 * fract(s * 5.71);
  vec3 p = vec3(cos(turn) * r, 0.35 + life * (2.4 + 1.4 * fract(s * 9.1)), sin(turn) * r);
  p.xz += uWind * life * life * 1.2;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = 0.06 * (1.0 - life * 0.7);
  gl_PointSize = max(1.0, size * uPx / -mv.z);
  vLife = life;
}`,
    fragmentShader: /* glsl */ `
varying float vLife;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  vec3 col = mix(vec3(1.0, 0.85, 0.45), vec3(1.0, 0.25, 0.04), vLife);
  float a = (1.0 - smoothstep(0.15, 0.5, d)) * (1.0 - vLife) * smoothstep(0.0, 0.05, vLife);
  gl_FragColor = vec4(col * 1.6, a);
}`,
  }),
);

/** Smoke: a few soft grey puffs that rise, spread, drift with the wind and fade. */
const PUFF_COUNT = 9;
const PUFFS = (() => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(PUFF_COUNT * 3), 3));
  const seeds = new Float32Array(PUFF_COUNT);
  for (let i = 0; i < PUFF_COUNT; i++) seeds[i] = i / PUFF_COUNT;
  g.setAttribute('aSeed', new BufferAttribute(seeds, 1));
  g.boundingSphere = new Sphere(new Vector3(1, 4, 0.5), 5);
  return g;
})();

const SMOKE = warmPointsLater(
  new ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    vertexShader: /* glsl */ `
uniform float uTime;
uniform float uPx;
uniform vec2 uWind;
attribute float aSeed;
varying float vLife;
varying float vSeed;
void main() {
  float s = aSeed;
  float life = fract(uTime * 0.075 + s);
  vec3 p = vec3(sin(s * 23.0) * 0.2, 1.0 + life * 5.5, cos(s * 17.0) * 0.2);
  p.xz += uWind * life * 3.2 + vec2(sin(uTime * 0.4 + s * 9.0), cos(uTime * 0.33 + s * 7.0)) * life * 0.5;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (0.7 + life * 2.8) * uPx / -mv.z;
  vLife = life;
  vSeed = s;
}`,
    fragmentShader: /* glsl */ `
uniform float uNight;
varying float vLife;
varying float vSeed;
${NOISE}
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q);
  float n = fn(q * 5.0 + vSeed * 13.0);
  float a = (1.0 - smoothstep(0.15, 0.5, d + (n - 0.5) * 0.18));
  a *= smoothstep(0.0, 0.15, vLife) * (1.0 - smoothstep(0.45, 1.0, vLife)) * 0.32;
  vec3 col = mix(vec3(0.62, 0.6, 0.58), vec3(0.16, 0.15, 0.15), uNight);
  if (a < 0.005) discard;
  gl_FragColor = vec4(col, a);
}`,
  }),
);

const EMBER_GEO = new IcosahedronGeometry(0.09, 0);
const EMBERS: [number, number, number, number][] = [
  [0.12, 0.05, 0.05, 1],
  [-0.1, 0.04, 0.1, 0.8],
  [0.02, 0.05, -0.13, 0.9],
  [-0.14, 0.04, -0.06, 0.7],
  [0.16, 0.04, -0.1, 0.6],
  [0, 0.06, 0, 1.2],
];

/** Glowing coals in the bowl: bright orange that breathes, brighter at night. */
const EMBER = warmLater(
  new MeshBasicMaterial({ color: new Color(1, 0.36, 0.08), toneMapped: false }),
);

/** Shared uniforms move once a frame, whichever fire draws first. */
let lastTick = -1;
function tick(t: number, px: number) {
  if (t === lastTick) return;
  lastTick = t;
  shared.uTime.value = t;
  shared.uNight.value = night();
  shared.uPx.value = px;
  // Embers breathe slowly, brighter at night.
  const glow = (0.55 + 0.45 * night()) * (0.75 + 0.25 * Math.sin(t * 1.7));
  EMBER.color.setRGB(glow, 0.36 * glow, 0.08 * glow);
}

function LiveFlame({ size, smoke }: { size: number; smoke: boolean }) {
  const group = useRef<Group>(null);
  const glow = useRef<Sprite>(null);
  const flames = useRef<(Mesh | null)[]>([]);
  const height = useThree((s) => s.size.height);
  useShadersFirst(group);
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime;
    const proj = 'projectionMatrix' in camera ? camera.projectionMatrix.elements[5] : 1.7;
    tick(t, proj * height * 0.5 * Math.min(2, window.devicePixelRatio || 1));
    const f = flicker(t);
    flames.current.forEach((m, i) => {
      if (!m) return;
      const k = 0.9 + 0.1 * Math.sin(t * (5 + i * 1.7) + i);
      m.scale.set((i === 0 ? 0.8 : 0.5) * size, (i === 0 ? 1.5 : 1.0) * size * k * f * 1.15, 1);
    });
    const g = glow.current;
    if (g) {
      const s = size * (3.2 + 2.2 * night()) * (0.85 + 0.15 * f);
      g.scale.set(s, s, 1);
      g.material.opacity = (0.15 + 0.35 * night()) * f;
    }
  });
  return (
    <group ref={group}>
      {TONGUES.map((geo, i) => (
        <mesh
          key={i}
          ref={(m) => {
            flames.current[i] = m;
          }}
          geometry={geo}
          material={FLAME}
          position={[i === 0 ? 0 : (i === 1 ? 0.14 : -0.12) * size, 0.08, i === 2 ? 0.1 * size : 0]}
          renderOrder={2}
        />
      ))}
      {EMBERS.map(([x, y, z, s], i) => (
        <mesh
          key={`e${i}`}
          geometry={EMBER_GEO}
          material={EMBER}
          position={[x * size, y, z * size]}
          scale={s * size}
          rotation={[i, i * 2, 0]}
        />
      ))}
      <points geometry={SPARKS} material={SPARK} scale={size} renderOrder={3} />
      {smoke && <points geometry={PUFFS} material={SMOKE} scale={size} renderOrder={1} />}
      <sprite ref={glow} position={[0, 0.6 * size, 0]} scale={[4 * size, 4 * size, 1]}>
        <spriteMaterial
          map={glowTexture()}
          color="#ff8a2a"
          transparent
          opacity={0.6}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
    </group>
  );
}

/** A fire in a brazier's bowl: the live flame, with sparks and smoke only on "Beautiful". */
export function FireView({ size = 1, lit = true }: { size?: number; lit?: boolean }) {
  const level = useDrawLevel();
  const where = useRef<Group>(null);
  useLayoutEffect(() => {
    const g = where.current;
    if (!g || !lit) return;
    g.updateWorldMatrix(true, false);
    const p = g.getWorldPosition(new Vector3());
    return addFire({ x: p.x, y: p.y, z: p.z, size });
  }, [lit, size]);
  return <group ref={where}>{lit && <LiveFlame size={size} smoke={level === 'ultra'} />}</group>;
}

/**
 * The warm glow of the nearest fire and the drifting cloud shadows, both drawn by the materials
 * themselves (landLight.ts): no light object, so no shader is rebuilt and nothing is lit twice.
 * The glow is there on every level; cloud shadows only on "Beautiful" and "Normal".
 */
export function LandLight({ clouds }: { clouds: boolean }) {
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime;
    const fire = landUniforms.uFire.value;
    const n = nearestFire(camera.position.x, camera.position.z);
    const fade = n ? 1 - Math.min(1, Math.max(0, (n.d - 50) / 40)) : 0;
    if (!n || fade <= 0) {
      fire.w = 0;
    } else {
      fire.set(
        n.fire.x,
        n.fire.y + 0.9 * n.fire.size,
        n.fire.z,
        (0.35 + 1.4 * night()) * flicker(t, 0.7) * fade * n.fire.size,
      );
    }
    const cloud = landUniforms.uCloud.value;
    const w = frameState.weather;
    const day = Math.max(0, Math.min(1, (frameState.daylight - 0.25) * 2));
    const grey = w.kind === 'cloudy' || w.kind === 'rain' || w.kind === 'storm' ? w.strength : 0;
    // Clouds drift slowly with the wind; under a grey sky everything is in shade already.
    cloud.x = t * 0.004 * sharedUniforms.uWind.value;
    cloud.y = t * 0.0025 * sharedUniforms.uWind.value;
    cloud.z = clouds ? day * (0.26 - grey * 0.16) : 0;
    cloud.w = night();
  });
  return null;
}
