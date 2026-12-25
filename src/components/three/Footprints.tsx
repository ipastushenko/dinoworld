import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import {
  InstancedBufferAttribute,
  type InstancedMesh,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';

import { SPECIES } from '@/game/species';
import { sizeOf } from '@/game/world3d/hunt';
import { isAirborne, type SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';

import { frameState } from './frameState';

/** How many prints are kept, and how long one takes to melt away. */
const PRINTS = 160;
const LAST = 45;

const VERTEX = `
attribute float aFade;
attribute vec3 aTint;
varying vec2 vUv;
varying float vFade;
varying vec3 vTint;
void main() {
  vUv = uv;
  vFade = aFade;
  vTint = aTint;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = `
varying vec2 vUv;
varying float vFade;
varying vec3 vTint;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  // A foot: an oval sole and a rounder heel.
  float sole = length(vec2(p.x * 1.6, (p.y - 0.25) * 1.15));
  float heel = length(vec2(p.x * 1.9, (p.y + 0.55) * 2.0));
  float d = min(sole, heel);
  float a = (1.0 - smoothstep(0.75, 1.0, d)) * vFade;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vTint, a * 0.6);
}`;

const SNOW = [0.32, 0.42, 0.58] as const;
const SAND = [0.45, 0.32, 0.17] as const;

interface Walker {
  x: number;
  z: number;
  left: boolean;
}

/**
 * Footprints in the snow and the sand behind the hero and the wild dinosaurs. They are kept
 * in a ring of 160 and melt away after 45 seconds.
 */
export function Footprints({
  world,
  simRef,
}: {
  world: World;
  simRef: RefObject<SimState | null>;
}) {
  const ref = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    g.setAttribute('aFade', new InstancedBufferAttribute(new Float32Array(PRINTS), 1));
    g.setAttribute('aTint', new InstancedBufferAttribute(new Float32Array(PRINTS * 3), 3));
    return g;
  }, []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [],
  );
  const state = useRef({
    born: new Float32Array(PRINTS).fill(-1e9),
    next: 0,
    walkers: new Map<string, Walker>(),
    clock: 0,
  });
  const dummy = useMemo(() => new Object3D(), []);

  useFrame((_, dt) => {
    const mesh = ref.current;
    const sim = simRef.current;
    if (!mesh || !sim) return;
    const s = state.current;
    s.clock += dt;
    const fade = geometry.getAttribute('aFade') as InstancedBufferAttribute;
    const tint = geometry.getAttribute('aTint') as InstancedBufferAttribute;

    const stamp = (id: string, x: number, z: number, size: number, stride: number) => {
      const w = s.walkers.get(id);
      if (!w) {
        s.walkers.set(id, { x, z, left: false });
        return;
      }
      const moved = Math.hypot(x - w.x, z - w.z);
      if (moved > stride * 6) {
        // Jumped (a teleport, a new spot): start again from here.
        w.x = x;
        w.z = z;
        return;
      }
      if (moved < stride) return;
      const angle = Math.atan2(x - w.x, z - w.z);
      w.x = x;
      w.z = z;
      w.left = !w.left;
      const biome = world.biome(x, z);
      if (biome !== 'snow' && biome !== 'desert') return;
      const side = (w.left ? 1 : -1) * size * 0.35;
      const px = x + Math.cos(angle) * side;
      const pz = z - Math.sin(angle) * side;
      const i = s.next;
      s.next = (s.next + 1) % PRINTS;
      dummy.position.set(px, world.height(px, pz) + 0.08, pz);
      dummy.rotation.set(0, angle, 0);
      dummy.scale.set(size * 0.45, 1, size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const c = biome === 'snow' ? SNOW : SAND;
      tint.setXYZ(i, c[0], c[1], c[2]);
      s.born[i] = s.clock;
      frameState.prints++;
      mesh.instanceMatrix.needsUpdate = true;
      tint.needsUpdate = true;
    };

    if (!isAirborne(sim.hero)) stamp('hero', sim.hero.x, sim.hero.z, 0.5, 0.6);
    for (const d of sim.hunt.wild) {
      if (SPECIES[d.species].flies || d.speed < 0.1) continue;
      if (Math.abs(d.x - sim.hero.x) > 50 || Math.abs(d.z - sim.hero.z) > 50) continue;
      const size = 0.3 + sizeOf(d) * 0.35;
      stamp(d.id, d.x, d.z, size, size * 1.6);
    }
    if (s.walkers.size > 300) s.walkers.clear();

    for (let i = 0; i < PRINTS; i++) {
      const age = s.clock - (s.born[i] ?? -1e9);
      fade.setX(i, age < LAST ? 1 - age / LAST : 0);
    }
    fade.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, PRINTS]}
      frustumCulled={false}
      renderOrder={1}
    />
  );
}
