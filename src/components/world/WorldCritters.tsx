import { useFrame } from '@react-three/fiber';
import { useMemo, type RefObject } from 'react';
import {
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
  Vector4,
  type IUniform,
} from 'three';

import { FLY_FRAG, FLY_VERT, wingGeometry } from '@/components/jungle/life';
import { butterflyKind, flutterCapacity } from '@/components/three/flutterCells';
import type { Vec2 } from '@/game/world3d/geometry';
import type { World } from '@/game/world3d/world';

import { FLOCK_COUNT, makeBirds } from './critters';
import { critterFrame, type CritterParts } from './crittersFrame';

/** Butterflies as in the jungle: fore and hind wings, patterned, in the places with flowers. */
function makeButterflies(cap: number): {
  mesh: Mesh;
  homes: InstancedBufferAttribute;
  geometry: InstancedBufferGeometry;
} {
  const base = wingGeometry();
  const g = new InstancedBufferGeometry();
  g.index = base.index;
  for (const [k, v] of Object.entries(base.attributes)) g.setAttribute(k, v);
  const homes = new InstancedBufferAttribute(new Float32Array(cap * 4), 4);
  homes.setUsage(DynamicDrawUsage); // the homes change as the explorer walks
  g.setAttribute('aHome', homes);
  g.instanceCount = 0;
  const uniforms: Record<string, IUniform> = UniformsUtils.clone(UniformsLib.fog);
  Object.assign(uniforms, {
    uTime: { value: 0 },
    uDay: { value: 1 },
    uLightLevel: { value: 1 },
  });
  const material = new ShaderMaterial({
    vertexShader: FLY_VERT,
    fragmentShader: FLY_FRAG,
    uniforms,
    side: DoubleSide,
    fog: true,
  });
  const mesh = new Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.name = 'critters-butterflies';
  return { mesh, homes, geometry: g };
}

/**
 * The big world's little life, for the eyes only: flocks of birds circling over the land, big
 * pterosaurs gliding far away, butterflies over the flowers in the meadows, forests, jungles
 * and swamps (asleep at night and in the rain) and a fish that jumps out of the water now and
 * then. Dragonflies and falling leaves are the places' air (WorldAir).
 */
export function WorldCritters({
  world,
  followRef,
  rich,
}: {
  world: World;
  followRef: RefObject<Vec2>;
  rich: boolean;
}) {
  const parts = useMemo<CritterParts>(() => {
    const shared: Record<string, IUniform> = {
      uTime: { value: 0 },
      uFlock: { value: Array.from({ length: FLOCK_COUNT }, () => new Vector4()) },
      uFlockMove: { value: Array.from({ length: FLOCK_COUNT }, () => new Vector4()) },
      uEye: { value: new Vector3() },
      uShow: { value: 1 },
      uLight: { value: 1 },
    };
    const { birds, pteros } = makeBirds(shared);
    const cap = flutterCapacity();
    const flies = makeButterflies(cap);
    return {
      shared,
      birds,
      pteros,
      butterflies: flies.mesh,
      flyGeometry: flies.geometry,
      homes: flies.homes,
      cap,
      kind: butterflyKind(rich ? 0.16 : 0.08),
      cache: new Map(),
      list: [],
      at: { x: Infinity, z: Infinity },
      show: 0,
      fish: makeFish(),
      jump: { at: 9, x: 0, z: 0, angle: 0, wait: 3, splashed: true },
    };
  }, [rich]);
  useFrame(({ camera }, dt) => {
    critterFrame(parts, world, followRef.current, camera.position, dt);
  });
  return (
    <group name="gfx-wildlife">
      <primitive object={parts.birds} />
      <primitive object={parts.pteros} />
      <primitive object={parts.butterflies} />
      <primitive object={parts.fish.body} />
      <primitive object={parts.fish.ring} />
    </group>
  );
}

/** A small fish: a plump body narrowing to a forked tail, silver-blue, darker on the back. */
function makeFish(): CritterParts['fish'] {
  const body = fishMesh();
  const ring = ringMesh();
  return { body, ring };
}

const FISH_VERT = /* glsl */ `
varying float vUp;
varying float vAlong;
#include <fog_pars_vertex>
void main() {
  vUp = position.y;
  vAlong = position.z;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FISH_FRAG = /* glsl */ `
uniform float uLight;
varying float vUp;
varying float vAlong;
#include <fog_pars_fragment>
void main() {
  vec3 back = vec3(0.22, 0.36, 0.42);
  vec3 belly = vec3(0.85, 0.9, 0.9);
  vec3 col = mix(belly, back, smoothstep(-0.02, 0.05, vUp));
  // A silver stripe along the side.
  col = mix(col, vec3(0.75, 0.82, 0.88), (1.0 - smoothstep(0.0, 0.025, abs(vUp - 0.015))) * 0.6);
  gl_FragColor = vec4(col * uLight, 1.0);
  #include <fog_fragment>
}`;

function fishMesh(): Mesh {
  // A spindle of rings (6 sides) from the nose to the tail, and a forked tail fin.
  const pos: number[] = [];
  const idx: number[] = [];
  const rings = [
    [0.25, 0.0],
    [0.18, 0.05],
    [0.05, 0.075],
    [-0.1, 0.06],
    [-0.2, 0.025],
  ] as const;
  const sides = 6;
  for (const [z, r] of rings) {
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      pos.push(Math.cos(a) * r * 0.6, Math.sin(a) * r, z);
    }
  }
  for (let i = 0; i + 1 < rings.length; i++)
    for (let s = 0; s < sides; s++) {
      const a = i * sides + s;
      const b = i * sides + ((s + 1) % sides);
      idx.push(a, a + sides, b, b, a + sides, b + sides);
    }
  const t = pos.length / 3;
  pos.push(0, 0, -0.18, 0, 0.11, -0.32, 0, 0.02, -0.26, 0, -0.11, -0.32, 0, -0.02, -0.26);
  idx.push(t, t + 1, t + 2, t, t + 2, t + 4, t, t + 4, t + 3);
  const g = new BufferGeometry();
  g.setIndex(idx);
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const uniforms: Record<string, IUniform> = UniformsUtils.clone(UniformsLib.fog);
  uniforms.uLight = { value: 1 };
  const m = new Mesh(
    g,
    new ShaderMaterial({
      vertexShader: FISH_VERT,
      fragmentShader: FISH_FRAG,
      uniforms,
      side: DoubleSide,
      fog: true,
    }),
  );
  m.visible = false;
  m.name = 'critters-fish';
  return m;
}

const RING_FRAG = /* glsl */ `
uniform float uAlpha;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float a = smoothstep(0.75, 0.9, r) * (1.0 - smoothstep(0.92, 1.0, r));
  gl_FragColor = vec4(vec3(0.92, 0.96, 0.98), a * uAlpha);
}`;
const RING_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

function ringMesh(): Mesh {
  const g = new BufferGeometry();
  g.setAttribute(
    'position',
    new Float32BufferAttribute([-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1], 3),
  );
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
  g.setIndex([0, 2, 1, 1, 2, 3]);
  const m = new Mesh(
    g,
    new ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: { uAlpha: { value: 0 } },
      transparent: true,
      depthWrite: false,
    }),
  );
  m.visible = false;
  m.name = 'critters-ring';
  return m;
}
