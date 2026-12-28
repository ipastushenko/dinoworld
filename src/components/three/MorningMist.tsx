import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import { DoubleSide, type Group, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';

import { hourAt } from '@/game/world3d/dayNight';
import { WATER_LEVEL } from '@/game/world3d/noise';
import type { SimState } from '@/game/world3d/sim';

import { mistAt } from './mist';
import { sharedUniforms } from './seeThrough';

/** Heights of the mist layers above the water, metres: they fill the hollows and the lakes. */
const LAYERS = [0.7, 1.6, 2.7];
const SIZE = 420;

const VERTEX = `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAGMENT = `
uniform float uMist;
uniform float uTime;
uniform vec3 uCenter;
uniform float uLayer;
varying vec3 vWorld;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  vec2 p = vWorld.xz * 0.025 + vec2(uTime * 0.01, uTime * 0.006) + uLayer * 3.7;
  float cloud = n(p) * 0.6 + n(p * 2.7) * 0.4;
  float edge = 1.0 - smoothstep(${(SIZE * 0.3).toFixed(1)}, ${(SIZE * 0.5).toFixed(1)}, distance(vWorld.xz, uCenter.xz));
  // Thinner right at the eye, so the mist does not blind the camera.
  float near = smoothstep(2.0, 14.0, distance(vWorld, cameraPosition));
  // Seen along the layer (from inside the mist) it would pile up into a white veil over the
  // whole view: it thins out there and shows as patches in the hollows seen from above.
  float steep = smoothstep(0.04, 0.3, abs(normalize(vWorld - cameraPosition).y));
  float a = uMist * smoothstep(0.3, 0.75, cloud) * edge * near * steep * 0.16;
  if (a < 0.004) discard;
  gl_FragColor = vec4(0.9, 0.93, 0.96, a);
}`;

/** Shared by the layers: how thick the mist is, and where the hero stands. */
const MIST = { uMist: { value: 0 }, uCenter: { value: new Vector3() } };

const MATERIALS = LAYERS.map(
  (_, i) =>
    new ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { ...MIST, uTime: sharedUniforms.uTime, uLayer: { value: i } },
    }),
);

/**
 * Morning mist: a few soft layers just above the water level around the hero. The land hides
 * them where it is high, so the mist lies only in the hollows and over the lakes.
 */
export function MorningMist({ simRef }: { simRef: RefObject<SimState | null> }) {
  const group = useRef<Group>(null);
  const geometry = useMemo(() => new PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), []);
  useFrame(() => {
    const sim = simRef.current;
    const g = group.current;
    if (!sim || !g) return;
    const mist = mistAt(hourAt(sim.time));
    g.visible = mist > 0.01;
    if (!g.visible) return;
    g.position.set(sim.hero.x, 0, sim.hero.z);
    MIST.uMist.value = mist;
    MIST.uCenter.value.set(sim.hero.x, 0, sim.hero.z);
  });
  return (
    <group ref={group} visible={false}>
      {MATERIALS.map((m, i) => (
        <mesh
          key={i}
          geometry={geometry}
          material={m}
          position={[0, WATER_LEVEL + (LAYERS[i] ?? 1), 0]}
          renderOrder={3}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
