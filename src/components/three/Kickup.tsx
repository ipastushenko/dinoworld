import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  type InstancedMesh,
  Object3D,
  PlaneGeometry,
  type Points,
  ShaderMaterial,
} from 'three';

import { WATER_LEVEL, type Biome } from '@/game/world3d/noise';
import { isAirborne, type SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';

import { frameState } from './frameState';

/** Puffs of dust (or snow, or ash) at once, and how long one lives. */
const MOTES = 120;
const MOTE_LIFE = 0.9;
/** Rings on the water at once, and how long one spreads. */
const RINGS = 8;
const RING_LIFE = 1.6;

/** The colour of what flies up from under the feet. */
function kickColour(biome: Biome): [number, number, number] | null {
  switch (biome) {
    case 'desert':
      return [0.86, 0.74, 0.52];
    case 'rocky':
    case 'meadow':
      return [0.72, 0.66, 0.54];
    case 'snow':
      return [0.95, 0.97, 1];
    case 'volcano':
      return [0.42, 0.4, 0.4];
    case 'pine':
    case 'forest':
      return [0.55, 0.48, 0.36];
    default:
      // Jungle and swamp: wet ground, nothing flies.
      return null;
  }
}

const MOTE_VERTEX = `
attribute float aAge;
attribute vec3 aTint;
varying float vAge;
varying vec3 vTint;
void main() {
  vAge = aAge;
  vTint = aTint;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (aAge < 0.0 ? 0.0 : (40.0 + aAge * 90.0)) / -mv.z;
}`;

const MOTE_FRAGMENT = `
varying float vAge;
varying vec3 vTint;
void main() {
  if (vAge < 0.0) discard;
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.4, 1.0, d)) * (1.0 - vAge) * 0.55;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vTint, a);
}`;

const RING_VERTEX = `
attribute float aAge;
varying vec2 vUv;
varying float vAge;
void main() {
  vUv = uv;
  vAge = aAge;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;

const RING_FRAGMENT = `
varying vec2 vUv;
varying float vAge;
void main() {
  if (vAge < 0.0 || vAge > 1.0) discard;
  float d = length(vUv - 0.5) * 2.0;
  float ring = 1.0 - smoothstep(0.0, 0.12, abs(d - 0.85));
  float a = ring * (1.0 - vAge) * 0.5;
  if (a < 0.01) discard;
  gl_FragColor = vec4(0.92, 0.97, 1.0, a);
}`;

/**
 * What the feet kick up: little puffs of dust, snow or ash behind the hero (and under the mount),
 * splashes and spreading rings when wading through water. Only near the hero, a few dozen
 * points and eight rings, so it costs next to nothing.
 */
export function Kickup({ world, simRef }: { world: World; simRef: RefObject<SimState | null> }) {
  const motes = useRef<Points>(null);
  const rings = useRef<InstancedMesh>(null);
  const moteGeometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(MOTES * 3), 3));
    g.setAttribute('aAge', new BufferAttribute(new Float32Array(MOTES).fill(-1), 1));
    g.setAttribute('aTint', new BufferAttribute(new Float32Array(MOTES * 3), 3));
    return g;
  }, []);
  const moteMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: MOTE_VERTEX,
        fragmentShader: MOTE_FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );
  const ringGeometry = useMemo(() => {
    const g = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    g.setAttribute('aAge', new InstancedBufferAttribute(new Float32Array(RINGS).fill(-1), 1));
    return g;
  }, []);
  const ringMaterial = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: RING_VERTEX,
        fragmentShader: RING_FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );
  const st = useRef({
    x: Infinity,
    z: Infinity,
    puffIn: 0,
    ringIn: 0,
    nextMote: 0,
    nextRing: 0,
    vel: new Float32Array(MOTES * 3),
    ringAt: Array.from({ length: RINGS }, () => ({ x: 0, y: 0, z: 0, age: -1 })),
  });
  const dummy = useMemo(() => new Object3D(), []);

  useFrame((_, rawDt) => {
    const sim = simRef.current;
    const points = motes.current;
    const ringMesh = rings.current;
    if (!sim || !points || !ringMesh) return;
    const dt = Math.min(rawDt, 0.1);
    const s = st.current;
    const hero = sim.hero;
    const moved = Math.hypot(hero.x - s.x, hero.z - s.z);
    const speed = dt > 0 && moved < 5 ? moved / dt : 0;
    s.x = hero.x;
    s.z = hero.z;
    const pos = moteGeometry.getAttribute('position') as BufferAttribute;
    const age = moteGeometry.getAttribute('aAge') as BufferAttribute;
    const tint = moteGeometry.getAttribute('aTint') as BufferAttribute;

    const onGround = !isAirborne(hero) && !frameState.insideBuilding;
    const ground = world.height(hero.x, hero.z);
    const wet = ground < WATER_LEVEL - 0.05;
    const colour = onGround && !wet ? kickColour(world.biome(hero.x, hero.z, ground)) : null;
    // A puff every few steps, more often when running.
    if (colour && speed > 1.5) {
      s.puffIn -= dt * speed;
      if (s.puffIn <= 0) {
        s.puffIn = 1.1;
        for (let k = 0; k < 3; k++) {
          const i = s.nextMote;
          s.nextMote = (s.nextMote + 1) % MOTES;
          pos.setXYZ(
            i,
            hero.x + (Math.random() - 0.5) * 0.4,
            ground + 0.08,
            hero.z + (Math.random() - 0.5) * 0.4,
          );
          s.vel[i * 3] = (Math.random() - 0.5) * 0.8;
          s.vel[i * 3 + 1] = 0.4 + Math.random() * 0.5;
          s.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
          age.setX(i, 0);
          tint.setXYZ(i, colour[0], colour[1], colour[2]);
        }
      }
    }
    // Wading: drops fly up and rings spread on the water.
    if (onGround && wet && speed > 0.8) {
      s.ringIn -= dt * speed;
      if (s.ringIn <= 0) {
        s.ringIn = 1.4;
        const r = s.ringAt[s.nextRing];
        if (r) {
          r.x = hero.x;
          r.y = WATER_LEVEL + 0.03;
          r.z = hero.z;
          r.age = 0;
        }
        s.nextRing = (s.nextRing + 1) % RINGS;
        for (let k = 0; k < 4; k++) {
          const i = s.nextMote;
          s.nextMote = (s.nextMote + 1) % MOTES;
          pos.setXYZ(i, hero.x, WATER_LEVEL + 0.1, hero.z);
          const a = Math.random() * Math.PI * 2;
          s.vel[i * 3] = Math.sin(a) * 0.9;
          s.vel[i * 3 + 1] = 1.6 + Math.random();
          s.vel[i * 3 + 2] = Math.cos(a) * 0.9;
          age.setX(i, 0);
          tint.setXYZ(i, 0.85, 0.93, 1);
        }
      }
    }
    // Move the motes: they drift up and out, then settle and fade.
    let alive = false;
    for (let i = 0; i < MOTES; i++) {
      const a = age.getX(i);
      if (a < 0) continue;
      const next = a + dt / MOTE_LIFE;
      if (next >= 1) {
        age.setX(i, -1);
        continue;
      }
      alive = true;
      age.setX(i, next);
      s.vel[i * 3 + 1] = (s.vel[i * 3 + 1] ?? 0) - dt * 2.2;
      pos.setXYZ(
        i,
        pos.getX(i) + (s.vel[i * 3] ?? 0) * dt,
        Math.max(pos.getY(i) + (s.vel[i * 3 + 1] ?? 0) * dt, ground - 0.5),
        pos.getZ(i) + (s.vel[i * 3 + 2] ?? 0) * dt,
      );
    }
    points.visible = alive;
    if (alive) {
      pos.needsUpdate = true;
      age.needsUpdate = true;
      tint.needsUpdate = true;
    }
    // Spread the rings.
    const ringAge = ringGeometry.getAttribute('aAge') as InstancedBufferAttribute;
    let anyRing = false;
    for (let i = 0; i < RINGS; i++) {
      const r = s.ringAt[i];
      if (!r) continue;
      if (r.age >= 0) {
        r.age += dt / RING_LIFE;
        if (r.age >= 1) r.age = -1;
      }
      if (r.age >= 0) anyRing = true;
      ringAge.setX(i, r.age);
      const size = r.age < 0 ? 0.001 : 0.6 + r.age * 2.4;
      dummy.position.set(r.x, r.y, r.z);
      dummy.scale.set(size, 1, size);
      dummy.updateMatrix();
      ringMesh.setMatrixAt(i, dummy.matrix);
    }
    ringMesh.visible = anyRing;
    if (anyRing) {
      ringAge.needsUpdate = true;
      ringMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <points ref={motes} geometry={moteGeometry} material={moteMaterial} frustumCulled={false} />
      <instancedMesh
        ref={rings}
        args={[ringGeometry, ringMaterial, RINGS]}
        frustumCulled={false}
        renderOrder={2}
      />
    </>
  );
}
