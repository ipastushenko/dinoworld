import type {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  Vector3,
  Vector4,
} from 'three';

import { live } from '@/components/jungle/timeOfDay';
import {
  FLUTTER_STEP,
  homesAround,
  type FlutterCache,
  type FlutterHome,
  type FlutterKind,
} from '@/components/three/flutterCells';
import { frameState } from '@/components/three/frameState';
import { engine as soundEngine } from '@/game/audio/engine';
import type { Vec2 } from '@/game/world3d/geometry';
import { WATER_LEVEL } from '@/game/world3d/noise';
import type { World } from '@/game/world3d/world';

import { FLOCK_COUNT } from './critters';

/** Everything the little life needs between frames (made once by WorldCritters). */
export interface CritterParts {
  shared: Record<string, { value: unknown }>;
  birds: Mesh;
  pteros: Mesh;
  butterflies: Mesh;
  flyGeometry: InstancedBufferGeometry;
  homes: InstancedBufferAttribute;
  cap: number;
  kind: FlutterKind;
  cache: FlutterCache;
  list: FlutterHome[];
  at: { x: number; z: number };
  show: number;
  fish: { body: Mesh; ring: Mesh };
  jump: { at: number; x: number; z: number; angle: number; wait: number; splashed: boolean };
}

/** Each flock belongs to a big square of land, so it stays put while the explorer walks. */
const FLOCK_CELL = 90;

const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

const setU = (m: Mesh, name: string, v: number) => {
  const u = (m.material as { uniforms?: Record<string, { value: unknown }> }).uniforms?.[name];
  if (u) u.value = v;
};

/** Moves the flocks' centres, the butterflies' homes and the jumping fish (no allocations). */
export function critterFrame(p: CritterParts, world: World, hero: Vec2, eye: Vector3, dt: number) {
  const sh = p.shared;
  const time = ((sh.uTime?.value as number) + dt) % 3600;
  if (sh.uTime) sh.uTime.value = time;
  (sh.uEye?.value as Vector3 | undefined)?.copy(eye);
  const w = frameState.weather;
  const stormy = w.kind !== 'clear' && w.kind !== 'cloudy' && w.strength > 0.4;
  const day = 1 - live.night;
  const light = Math.min(1.2, 0.35 + live.sunIntensity * 0.25);
  if (sh.uLight) sh.uLight.value = light;
  const inside = frameState.insideBuilding !== null;

  // Birds by day, out of the storms.
  const flying = !inside && day > 0.3 && !stormy;
  p.birds.visible = flying;
  p.pteros.visible = flying;
  if (flying) {
    const flocks = sh.uFlock?.value as Vector4[];
    const moves = sh.uFlockMove?.value as Vector4[];
    const ci = Math.round(hero.x / FLOCK_CELL);
    const cj = Math.round(hero.z / FLOCK_CELL);
    let nearest = Infinity;
    for (let f = 0; f < FLOCK_COUNT; f++) {
      const i = ci + (f === 1 ? 1 : 0);
      const j = cj + (f === 2 ? 1 : 0) - (f === 0 ? 1 : 0);
      const seed = i * 31 + j * 17;
      const cx = (i + hash(seed) - 0.5) * FLOCK_CELL;
      const cz = (j + hash(seed + 1) - 0.5) * FLOCK_CELL;
      const ground = Math.max(WATER_LEVEL, world.height(cx, cz));
      const h = ground + 22 + hash(seed + 3) * 14;
      flocks[f]?.set(cx, h, cz, 18 + hash(seed + 2) * 16);
      moves[f]?.set((0.18 + hash(seed + 4) * 0.08) * (hash(seed + 5) > 0.5 ? 1 : -1), 0, 0, 0);
      const far = Math.hypot(cx - hero.x, cz - hero.z);
      if (far < nearest) {
        nearest = far;
        frameState.flock.x = cx;
        frameState.flock.y = h;
        frameState.flock.z = cz;
      }
    }
  }

  // Butterflies in the sun, asleep at night and in the rain.
  const sunny = !inside && day > 0.55 && w.kind !== 'rain' && !stormy ? 1 : 0;
  p.show += (sunny - p.show) * Math.min(1, dt);
  const fly = p.butterflies;
  fly.visible = p.show > 0.03;
  if (fly.visible) {
    setU(fly, 'uTime', time);
    setU(fly, 'uDay', p.show);
    setU(fly, 'uLightLevel', light);
    if (Math.hypot(hero.x - p.at.x, hero.z - p.at.z) > FLUTTER_STEP) {
      p.at.x = hero.x;
      p.at.z = hero.z;
      homesAround(world, p.kind, hero, p.cache, p.list);
      const n = Math.min(p.list.length, p.cap);
      const a = p.homes.array as Float32Array;
      for (let i = 0; i < n; i++) {
        const h = p.list[i];
        if (!h) continue;
        a[i * 4] = h.x;
        a[i * 4 + 1] = Math.max(h.y, WATER_LEVEL) + 0.7 + ((h.shade * 7) % 1) * 1.2;
        a[i * 4 + 2] = h.z;
        a[i * 4 + 3] = h.shade;
      }
      p.homes.clearUpdateRanges();
      p.homes.addUpdateRange(0, n * 4);
      p.homes.needsUpdate = true;
      p.flyGeometry.instanceCount = n;
    }
  }

  // Now and then a fish jumps out of deep water near by, and rings spread where it went in.
  const j = p.jump;
  const { body, ring } = p.fish;
  j.wait -= dt;
  if (j.wait <= 0) {
    j.wait = 1.5 + Math.random() * 3;
    const a = Math.random() * Math.PI * 2;
    const d = 6 + Math.random() * 22;
    const x = hero.x + Math.sin(a) * d;
    const z = hero.z + Math.cos(a) * d;
    if (!inside && day > 0.2 && world.height(x, z) < WATER_LEVEL - 1.2) {
      j.at = 0;
      j.x = x;
      j.z = z;
      j.angle = Math.random() * Math.PI * 2;
      j.splashed = false;
      j.wait = 4 + Math.random() * 5;
    }
  }
  j.at += dt;
  const k = j.at / 0.9;
  body.visible = k < 1;
  if (body.visible) {
    const reach = (k - 0.5) * 1.6;
    body.position.set(
      j.x + Math.sin(j.angle) * reach,
      WATER_LEVEL + Math.sin(k * Math.PI) * 0.9 - 0.1,
      j.z + Math.cos(j.angle) * reach,
    );
    body.rotation.set(-Math.cos(k * Math.PI) * 1.1, j.angle, 0, 'YXZ');
    setU(body, 'uLight', light);
  }
  if (k >= 1 && !j.splashed) {
    j.splashed = true;
    soundEngine.onEvents([{ type: 'fishSplash' }]);
  }
  const age = j.at - 0.9;
  ring.visible = age > 0 && age < 2;
  if (ring.visible) {
    ring.position.set(
      j.x + Math.sin(j.angle) * 0.8,
      WATER_LEVEL + 0.04,
      j.z + Math.cos(j.angle) * 0.8,
    );
    const s = 0.3 + age * 1.2;
    ring.scale.set(s, s, s);
    setU(ring, 'uAlpha', 0.45 * (1 - age / 2));
  }
}
