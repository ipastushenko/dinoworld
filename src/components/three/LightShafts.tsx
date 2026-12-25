import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import {
  AdditiveBlending,
  DoubleSide,
  type InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';

import type { Vec2 } from '@/game/world3d/geometry';
import type { World } from '@/game/world3d/world';

import { frameState } from './frameState';
import { skyColors } from './skyColors';

const COUNT = 28;
const CELL = 7;
const REACH = 4;
const HEIGHT = 13;

const VERTEX = `
varying vec2 vUv;
varying float vSeed;
void main() {
  vUv = uv;
  vSeed = float(gl_InstanceID);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = `
uniform float uStrength;
uniform float uTime;
varying vec2 vUv;
varying float vSeed;
void main() {
  float edge = sin(vUv.x * 3.14159);
  edge *= edge;
  float fade = smoothstep(0.0, 0.15, vUv.y) * (1.0 - smoothstep(0.5, 1.0, vUv.y));
  float breathe = 0.7 + 0.3 * sin(uTime * 0.4 + vSeed * 1.7);
  float a = edge * fade * breathe * uStrength * 0.5;
  gl_FragColor = vec4(vec3(1.0, 0.82, 0.42) * a, 1.0);
}`;

const hash = (i: number, j: number) => {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * Soft beams of sunlight slanting down through the jungle leaves (only on "Very pretty").
 * Each beam stands in its own place on the ground and turns towards the camera.
 */
export function LightShafts({ world, followRef }: { world: World; followRef: RefObject<Vec2> }) {
  const ref = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => new PlaneGeometry(1, 1).translate(0, 0.5, 0), []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
        uniforms: { uStrength: { value: 0 }, uTime: { value: 0 } },
      }),
    [],
  );
  const m = useMemo(() => new Matrix4(), []);
  const ease = useRef({ strength: 0 });

  useFrame(({ camera, clock }, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const w = frameState.weather;
    const clear = w.kind === 'clear' ? 1 : 1 - w.strength;
    const sunUp = skyColors.sunDir.y;
    const want =
      frameState.sky.jungle && frameState.insideBuilding === null && sunUp > 0.15
        ? Math.min(1, frameState.daylight * 1.2) * clear
        : 0;
    const e = ease.current;
    e.strength += (want - e.strength) * Math.min(1, dt * 0.6);
    setUniforms(material, e.strength, clock.elapsedTime);
    mesh.visible = e.strength > 0.02;
    if (!mesh.visible) return;

    const hero = followRef.current;
    // Beams lean away from the sun: the top is towards it.
    const lean = Math.min(1.1, Math.hypot(skyColors.sunDir.x, skyColors.sunDir.z) / sunUp);
    const flat = Math.hypot(skyColors.sunDir.x, skyColors.sunDir.z) || 1;
    const ox = (skyColors.sunDir.x / flat) * lean;
    const oz = (skyColors.sunDir.z / flat) * lean;
    const ci = Math.floor(hero.x / CELL);
    const cj = Math.floor(hero.z / CELL);
    let n = 0;
    for (let i = ci - REACH; i <= ci + REACH && n < COUNT; i++) {
      for (let j = cj - REACH; j <= cj + REACH && n < COUNT; j++) {
        if (hash(i, j) > 0.38) continue;
        const x = (i + 0.2 + hash(j, i) * 0.6) * CELL;
        const z = (j + 0.2 + hash(i + 7, j - 3) * 0.6) * CELL;
        if (world.biome(x, z) !== 'jungle') continue;
        const y = world.height(x, z);
        const width = 1.8 + hash(i - 5, j + 9) * 2.2;
        const r = Math.atan2(camera.position.x - x, camera.position.z - z);
        const c = Math.cos(r) * width;
        const s = Math.sin(r) * width;
        // Columns: the plane's width turns to the camera, its height leans with the sun.
        m.set(c, ox * HEIGHT, s, x, 0, HEIGHT, 0, y, -s, oz * HEIGHT, c, z, 0, 0, 0, 1);
        mesh.setMatrixAt(n++, m);
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, COUNT]}
      frustumCulled={false}
      renderOrder={2}
    />
  );
}

function setUniforms(material: ShaderMaterial, strength: number, time: number) {
  const s = material.uniforms.uStrength;
  const t = material.uniforms.uTime;
  if (s) s.value = strength;
  if (t) t.value = time;
}
