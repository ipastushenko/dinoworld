import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, type RefObject } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
  Object3D,
} from 'three';

import { engine as soundEngine } from '@/game/audio/engine';
import type { Vec2 } from '@/game/world3d/geometry';
import { WATER_LEVEL, type Biome } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import {
  butterflyKind,
  FLUTTER_STEP,
  type FlutterCache,
  flutterCapacity,
  type FlutterHome,
  homesAround,
} from './flutterCells';
import { frameState } from './frameState';

/**
 * Little life around the hero, for the eyes only: birds and far pterosaurs in the sky,
 * butterflies on meadows, dragonflies by the water, fish that jump, leaves that fall.
 */

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
const dummy = new Object3D();

/** Two wings joined at the body: a "V" that flaps when the tips move up and down. */
function wingsGeometry(): BufferGeometry {
  const g = new BufferGeometry();
  // Left wing, body, right wing (tips at y = 1 so scaling y flaps them).
  const p = [-1, 1, -0.2, 0, 0, 0.35, 0, 0, -0.35, 1, 1, -0.2, 0, 0, -0.35, 0, 0, 0.35];
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.computeVertexNormals();
  return g;
}

/** Flat wings for butterflies and dragonflies: two quads that fold up. */
function flatWingsGeometry(): BufferGeometry {
  const g = new BufferGeometry();
  // The wings rise from the body in a soft "V", so they show from the side too.
  const v = (x: number, z: number) => [x, Math.abs(x) * 0.7, z];
  const p = [
    ...v(0, 0.5),
    ...v(-1, 0.6),
    ...v(-1, -0.5),
    ...v(0, 0.5),
    ...v(-1, -0.5),
    ...v(0, -0.4),
    ...v(0, 0.5),
    ...v(0, -0.4),
    ...v(1, -0.5),
    ...v(0, 0.5),
    ...v(1, -0.5),
    ...v(1, 0.6),
  ];
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.computeVertexNormals();
  return g;
}

const day = () => frameState.daylight;
const stormy = () => frameState.weather.kind !== 'clear' && frameState.weather.strength > 0.4;

const FLOCKS = 3;
const PER_FLOCK = 9;
const PTEROS = 3;
const BIRDS = FLOCKS * PER_FLOCK + PTEROS;
const FLOCK_CELL = 90;

/** Flocks of small birds circling over the land, and big pterosaurs gliding far away. */
function Birds({ followRef }: { followRef: RefObject<Vec2> }) {
  const ref = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => wingsGeometry(), []);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = day() > 0.25 && !stormy();
    if (!mesh.visible) return;
    const t = clock.elapsedTime;
    const hero = followRef.current;
    let n = 0;
    // Each flock belongs to a big square of land, so it stays put while the hero walks.
    const ci = Math.round(hero.x / FLOCK_CELL);
    const cj = Math.round(hero.z / FLOCK_CELL);
    let nearest = Infinity;
    for (let f = 0; f < FLOCKS; f++) {
      const i = ci + (f === 1 ? 1 : 0);
      const j = cj + (f === 2 ? 1 : 0) - (f === 0 ? 1 : 0);
      const seed = i * 31 + j * 17;
      const cx = (i + hash(seed) - 0.5) * FLOCK_CELL;
      const cz = (j + hash(seed + 1) - 0.5) * FLOCK_CELL;
      const r = 18 + hash(seed + 2) * 16;
      const h = 22 + hash(seed + 3) * 14;
      const speed = (0.18 + hash(seed + 4) * 0.08) * (hash(seed + 5) > 0.5 ? 1 : -1);
      const far = Math.hypot(cx - hero.x, cz - hero.z);
      if (far < nearest) {
        nearest = far;
        frameState.flock = { x: cx, y: h, z: cz };
      }
      for (let b = 0; b < PER_FLOCK; b++) {
        const a = t * speed + b * 0.16 + Math.sin(t * 0.5 + b) * 0.05;
        const rr = r + Math.sin(b * 2.3 + t * 0.7) * 3;
        dummy.position.set(
          cx + Math.cos(a) * rr,
          h + Math.sin(b * 1.7 + t * 1.1) * 1.5,
          cz + Math.sin(a) * rr,
        );
        dummy.rotation.set(0, -a + (speed > 0 ? 0 : Math.PI), Math.sin(a) * 0.2);
        const flap = Math.sin(t * 11 + b * 1.9);
        dummy.scale.set(0.8, 0.6 * flap, 0.8);
        dummy.updateMatrix();
        mesh.setMatrixAt(n++, dummy.matrix);
      }
    }
    // Pterosaurs: big, slow wings, far and high.
    for (let p = 0; p < PTEROS; p++) {
      const a = t * (0.05 + p * 0.012) + p * 2.1;
      const r = 140 + p * 40;
      dummy.position.set(
        hero.x + Math.cos(a) * r,
        62 + p * 12 + Math.sin(t * 0.3 + p) * 4,
        hero.z + Math.sin(a) * r,
      );
      dummy.rotation.set(0, -a, 0.25);
      // Mostly gliding, a slow flap now and then.
      const flap = Math.sin(t * 1.6 + p) > 0.6 ? Math.sin(t * 5 + p) : 0.12;
      dummy.scale.set(4.2, 2.2 * flap, 3);
      dummy.updateMatrix();
      mesh.setMatrixAt(n++, dummy.matrix);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, BIRDS]} frustumCulled={false}>
      <meshBasicMaterial color="#2c2a33" side={DoubleSide} />
    </instancedMesh>
  );
}

const BUTTERFLY_COLORS = ['#f2a93b', '#ffffff', '#f7e35c', '#7bb6ff', '#e86fb0', '#ff7a3d'];
const BUTTERFLY_CAP = flutterCapacity();

/**
 * Butterflies on sunny meadows, flying low and zig-zagging; they fold their wings. Each
 * one lives in its own place in the world (an even grid out to the fog), so they do not
 * gather in a ring around the hero.
 */
function Butterflies({
  world,
  followRef,
  chance,
}: {
  world: World;
  followRef: RefObject<Vec2>;
  chance: number;
}) {
  const ref = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => flatWingsGeometry(), []);
  const kind = useMemo(() => butterflyKind(chance), [chance]);
  const state = useRef({
    show: 0,
    at: { x: Infinity, z: Infinity },
    homes: [] as FlutterHome[],
    cache: new Map() as FlutterCache,
    colored: 0,
  });
  useFrame(({ clock }, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const hero = followRef.current;
    const st = state.current;
    const sunny = day() > 0.55 && frameState.weather.kind !== 'rain' && !stormy() ? 1 : 0;
    st.show += (sunny - st.show) * Math.min(1, dt);
    mesh.visible = st.show > 0.05;
    if (!mesh.visible) return;
    if (Math.hypot(hero.x - st.at.x, hero.z - st.at.z) > FLUTTER_STEP) {
      st.at = { x: hero.x, z: hero.z };
      homesAround(world, kind, hero, st.cache, st.homes);
      st.colored = 0;
    }
    const homes = st.homes;
    const n = Math.min(homes.length, BUTTERFLY_CAP);
    if (!st.colored) {
      st.colored = 1;
      const c = new Color();
      for (let i = 0; i < n; i++) {
        const h = homes[i];
        if (!h) continue;
        const k = Math.floor(h.shade * BUTTERFLY_COLORS.length);
        mesh.setColorAt(i, c.set(BUTTERFLY_COLORS[k] ?? '#fff'));
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    const t = clock.elapsedTime;
    const s = 0.12 * st.show;
    for (let i = 0; i < n; i++) {
      const h = homes[i];
      if (!h) continue;
      const p = h.shade * 100;
      const x = h.x + Math.sin(t * 0.4 + p) * 2.5 + Math.sin(t * 1.7 + p * 3) * 0.5;
      const z = h.z + Math.cos(t * 0.33 + p) * 2.5;
      const y = h.y + 0.5 + ((h.shade * 7) % 1) * 1.1 + Math.abs(Math.sin(t * 2.3 + p)) * 0.4;
      dummy.position.set(x, Math.max(y, WATER_LEVEL + 0.5), z);
      dummy.rotation.set(0, t * 0.4 + p + Math.sin(t * 2 + p) * 0.8, 0);
      dummy.scale.set(s * (0.25 + Math.abs(Math.sin(t * 14 + p * 2.1))), s, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, BUTTERFLY_CAP]} frustumCulled={false}>
      <meshBasicMaterial side={DoubleSide} />
    </instancedMesh>
  );
}

const DRAGONFLIES = 14;

/** Dragonflies hover over the water near the shore, then dart to a new spot. */
function Dragonflies({ world, followRef }: { world: World; followRef: RefObject<Vec2> }) {
  const ref = useRef<InstancedMesh>(null);
  const geometry = useMemo(() => flatWingsGeometry(), []);
  const spots = useRef(
    Array.from({ length: DRAGONFLIES }, () => ({ x: 0, z: 0, tx: 0, tz: 0, next: 0, ok: false })),
  );
  useFrame(({ clock }, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = day() > 0.4 && !stormy();
    if (!mesh.visible) return;
    const t = clock.elapsedTime;
    const hero = followRef.current;
    spots.current.forEach((s, i) => {
      if (t > s.next || Math.hypot(s.x - hero.x, s.z - hero.z) > 30) {
        // A new spot over shallow water near the shore, close to the hero.
        const a = hash(i + Math.floor(t)) * Math.PI * 2;
        const r = 4 + hash(i * 3 + Math.floor(t * 1.3)) * 18;
        s.tx = hero.x + Math.sin(a) * r;
        s.tz = hero.z + Math.cos(a) * r;
        const h = world.height(s.tx, s.tz);
        s.ok = h < WATER_LEVEL + 0.1 && h > WATER_LEVEL - 2.5;
        if (Math.hypot(s.x - hero.x, s.z - hero.z) > 30) {
          s.x = s.tx;
          s.z = s.tz;
        }
        s.next = t + 1.5 + hash(i + t) * 3;
      }
      const k = Math.min(1, dt * 4);
      s.x += (s.tx - s.x) * k;
      s.z += (s.tz - s.z) * k;
      dummy.position.set(
        s.x + Math.sin(t * 9 + i) * 0.05,
        WATER_LEVEL + 0.6 + Math.sin(t * 3 + i) * 0.15,
        s.z,
      );
      dummy.rotation.set(0, Math.atan2(s.tx - s.x, s.tz - s.z) + Math.PI / 2, 0);
      const size = s.ok ? 0.12 : 0;
      dummy.scale.set(size * 1.6, size, size * (0.5 + 0.5 * Math.abs(Math.sin(t * 40 + i))));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, DRAGONFLIES]} frustumCulled={false}>
      <meshBasicMaterial color="#3fb8c9" side={DoubleSide} />
    </instancedMesh>
  );
}

/** Now and then a fish jumps out of a lake in an arc and splashes back, leaving rings. */
function JumpingFish({ world, followRef }: { world: World; followRef: RefObject<Vec2> }) {
  const fish = useRef<Mesh>(null);
  const ring = useRef<Mesh>(null);
  const ringMat = useRef<MeshBasicMaterial>(null);
  const jump = useRef({ at: 0, x: 0, z: 0, angle: 0, wait: 3, splashed: true });
  useFrame((_, dt) => {
    const f = fish.current;
    const r = ring.current;
    const m = ringMat.current;
    if (!f || !r || !m) return;
    const j = jump.current;
    j.wait -= dt;
    if (j.wait <= 0) {
      j.wait = 1.5 + Math.random() * 3;
      const hero = followRef.current;
      const a = Math.random() * Math.PI * 2;
      const d = 6 + Math.random() * 22;
      const x = hero.x + Math.sin(a) * d;
      const z = hero.z + Math.cos(a) * d;
      if (world.height(x, z) < WATER_LEVEL - 1.2 && day() > 0.2) {
        Object.assign(j, { at: 0, x, z, angle: Math.random() * Math.PI * 2, splashed: false });
        j.wait = 4 + Math.random() * 5;
      }
    }
    j.at += dt;
    const k = j.at / 0.9;
    f.visible = k < 1;
    if (f.visible) {
      const reach = (k - 0.5) * 1.6;
      f.position.set(
        j.x + Math.sin(j.angle) * reach,
        WATER_LEVEL + Math.sin(k * Math.PI) * 0.9 - 0.1,
        j.z + Math.cos(j.angle) * reach,
      );
      f.rotation.set(-Math.cos(k * Math.PI) * 1.1, j.angle, 0, 'YXZ');
    }
    if (k >= 1 && !j.splashed) {
      j.splashed = true;
      soundEngine.onEvents([{ type: 'fishSplash' }]);
    }
    // Rings spread where it went in.
    const ringAge = j.at - 0.9;
    r.visible = ringAge > 0 && ringAge < 2;
    if (r.visible) {
      r.position.set(
        j.x + Math.sin(j.angle) * 0.8,
        WATER_LEVEL + 0.04,
        j.z + Math.cos(j.angle) * 0.8,
      );
      const s = 0.3 + ringAge * 1.2;
      r.scale.set(s, s, s);
      m.opacity = 0.45 * (1 - ringAge / 2);
    }
  });
  return (
    <>
      <mesh ref={fish} visible={false}>
        <coneGeometry args={[0.09, 0.5, 5]} />
        <meshStandardMaterial color="#8fa3ad" metalness={0.2} roughness={0.5} />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.8, 1, 24]} />
        <meshBasicMaterial ref={ringMat} color="#e6f2f7" transparent depthWrite={false} />
      </mesh>
    </>
  );
}

const LEAF_BIOMES: readonly Biome[] = ['forest', 'jungle', 'swamp', 'pine'];
const LEAF_COLORS = ['#6f9a3a', '#a7b83f', '#d0a23c', '#5b8530', '#c4782f'];

/** Leaves fall slowly in the forests, spinning and swaying in the wind. */
function FallingLeaves({
  world,
  followRef,
  count,
}: {
  world: World;
  followRef: RefObject<Vec2>;
  count: number;
}) {
  const ref = useRef<InstancedMesh>(null);
  const look = useRef({ wait: 0, show: 0, want: 0 });
  const colored = useRef(false);
  useFrame(({ clock }, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const hero = followRef.current;
    const l = look.current;
    l.wait -= dt;
    if (l.wait <= 0) {
      l.wait = 0.6;
      l.want = LEAF_BIOMES.includes(world.biome(hero.x, hero.z)) ? 1 : 0;
    }
    l.show += (l.want - l.show) * Math.min(1, dt);
    mesh.visible = l.show > 0.05;
    if (!mesh.visible) return;
    if (!colored.current) {
      colored.current = true;
      const c = new Color();
      for (let i = 0; i < count; i++)
        mesh.setColorAt(i, c.set(LEAF_COLORS[i % LEAF_COLORS.length] ?? '#7a3'));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    const t = clock.elapsedTime;
    const RANGE = 30;
    const TOP = 9;
    const wind = 1 + (stormy() ? 2 : 0);
    for (let i = 0; i < count; i++) {
      const wrap = (v: number, c: number) =>
        c + ((((v - c) % RANGE) + RANGE * 1.5) % RANGE) - RANGE / 2;
      const fall = (t * (0.45 + hash(i + 3) * 0.35) + hash(i) * TOP) % TOP;
      const x = wrap(hash(i + 11) * 1000 + Math.sin(t * 0.9 + i) * 0.8 + t * 0.3 * wind, hero.x);
      const z = wrap(hash(i + 23) * 1000 + Math.cos(t * 0.7 + i) * 0.8, hero.z);
      dummy.position.set(x, world.height(x, z) + TOP - fall, z);
      dummy.rotation.set(t * 1.3 + i, t * 0.8 + i * 2, Math.sin(t * 2 + i) * 0.8);
      const s = 0.1 * Math.min(1, l.show * 1.5);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <planeGeometry args={[1, 1.4]} />
      <meshLambertMaterial side={DoubleSide} />
    </instancedMesh>
  );
}

/** All the little life; `rich` (the nicer graphics levels) gives more of it. */
export function Wildlife({
  world,
  followRef,
  rich,
}: {
  world: World;
  followRef: RefObject<Vec2>;
  rich: boolean;
}) {
  return (
    <>
      <Birds followRef={followRef} />
      <Butterflies world={world} followRef={followRef} chance={rich ? 0.45 : 0.2} />
      <Dragonflies world={world} followRef={followRef} />
      <JumpingFish world={world} followRef={followRef} />
      <FallingLeaves world={world} followRef={followRef} count={rich ? 50 : 20} />
    </>
  );
}
