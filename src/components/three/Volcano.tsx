import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  type Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
} from 'three';

import { live } from '@/components/jungle/timeOfDay';
import { engine as soundEngine } from '@/game/audio/engine';
import { VOLCANO_R, type Volcano } from '@/game/world3d/volcanoes';
import type { World } from '@/game/world3d/world';

import { frameState } from './frameState';
import { useShadersFirst } from './shadersFirst';
import {
  ashAround,
  ashErupt,
  ASH_MATERIAL,
  eruptNow,
  hazeColor,
  pixel,
  seeds,
  SLOTS,
  time,
} from './volcanoMaterials';

/** Volcanoes are looked for this far around the hero. */
const SEEN_FROM = 1600;
/** At most this many are drawn (the nearest). */
const SHOWN = 2;
/** The camera sees 600 m: farther smoke is drawn nearer and smaller, so it looks the same. */
const SMOKE_AT_MOST = 520;
/** Nearer than this the lava and the bombs are drawn. */
const NEAR = 580;
/** How high the lava lake lies over the crater floor (the bowl is deeper). */
const LAKE_UP = 5;
const LAKE_R = 13;
/** The rivers of lava down the slopes in an eruption. */
const RIVERS = 7;
/** How far down the slopes they can run, metres from the middle. */
const RIVER_END = VOLCANO_R * 0.92;
/** Billows of the smoke column. */
const PUFFS = 34;
/** Ash flakes around the hero (only on "Beautiful"). */
const ASH = 260;
/** Within this the camera shakes a little in an eruption. */
const SHAKE_NEAR = 250;
/** The rumble is heard this far. */
const HEARD = 1300;

/** What Volcanoes needs of the world (the showcase gives a land of its own). */
export type VolcanoLand = Pick<World, 'volcanoes' | 'height'>;

interface Shown {
  v: Volcano;
  /** The ground at the cone's middle (the crater floor). */
  floor: number;
}

/**
 * The volcano mountains near the hero, drawn like the volcano scene: a lava lake glowing in the
 * crater, a column of cartoon smoke seen from far away and, every couple of minutes, an
 * eruption: lava bombs thrown out of the crater, seven rivers of lava running down the slopes
 * and cooling to dark crust afterwards, falling ash, a brighter sky, a deep rumble and a little
 * shaking near by. Only to look at: nothing here hurts anybody.
 */
export function Volcanoes({
  world,
  drops,
  ash,
  heroAt,
}: {
  world: VolcanoLand;
  /** Lava bombs in an eruption (by the graphics level). */
  drops: number;
  /** Falling ash near an erupting volcano. */
  ash: boolean;
  heroAt: () => { x: number; z: number };
}) {
  const [shown, setShown] = useState<Shown[]>([]);
  const st = useRef({ wait: 0, ids: '', was: new Map<number, boolean>(), cool: 0, front: 0 });

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    time.value = state.clock.elapsedTime;
    const cam = state.camera as { fov?: number };
    if (cam.fov) pixel.value = state.size.height / (2 * Math.tan((cam.fov * Math.PI) / 180 / 2));
    hazeColor.value.copy(live.fog);
    const hero = heroAt();
    const s = st.current;
    s.wait -= dt;
    if (s.wait <= 0) {
      s.wait = 1;
      const list = world
        .volcanoes(hero.x, hero.z, SEEN_FROM)
        .map((v) => ({ v, d: Math.hypot(v.x - hero.x, v.z - hero.z) }))
        .filter((o) => o.d < SEEN_FROM)
        .sort((a, b) => a.d - b.d)
        .slice(0, SHOWN);
      const ids = list.map((o) => o.v.id).join(',');
      if (ids !== s.ids) {
        s.ids = ids;
        setShown(list.map((o) => ({ v: o.v, floor: world.height(o.v.x, o.v.z) })));
      }
    }

    // The nearest one lights the sky, shakes the camera, rumbles and sends lava down.
    let glow = 0;
    let shake = 0;
    let near = Infinity;
    const t = frameState.time;
    shown.forEach((o, i) => {
      const d = Math.hypot(o.v.x - hero.x, o.v.z - hero.z);
      const e = eruptNow(o.v, t);
      const started = e.age >= 0 && e.age < 3;
      if (started && !s.was.get(o.v.id) && d < HEARD)
        soundEngine.onEvents([{ type: 'rumble', volume: Math.max(0.15, 1 - d / HEARD) }]);
      s.was.set(o.v.id, started);
      if (i === 0) {
        near = d;
        glow = e.strength * Math.max(0, 1 - d / SEEN_FROM);
        shake = d < SHAKE_NEAR ? e.strength * (1 - d / SHAKE_NEAR) : 0;
        if (e.age >= 0) {
          s.front = Math.min(RIVER_END, LAKE_R + e.age * 6);
          s.cool = Math.min(1, e.age / 3);
        } else {
          // The rivers cool down to dark crust and stay so till the next eruption.
          s.cool = Math.max(0, s.cool - dt / 25);
        }
        ashErupt.value = ash && d < 400 ? e.strength : 0;
        ashAround.value.copy(state.camera.position);
      }
      setSlot(i, e.strength, i === 0 ? s.front : 0, i === 0 ? s.cool : 0, d);
    });
    frameState.volcano = { glow, shake, near };
  });

  return (
    <>
      {shown.map((o, i) => (
        <VolcanoView key={o.v.id} at={o} land={world} slotIndex={i} drops={drops} heroAt={heroAt} />
      ))}
      {ash && <Ash />}
    </>
  );
}

/** Sets a shown volcano's uniforms (outside render: they are shared module objects). */
function setSlot(i: number, strength: number, front: number, cool: number, d: number): void {
  const slot = SLOTS[i];
  if (!slot) return;
  slot.erupt.value = strength;
  slot.glow.value = strength * 0.9 + live.night * 0.3;
  slot.haze.value = Math.min(0.55, Math.max(0, (d - 250) / 2200));
  const u = slot.lava.uniforms;
  if (u.uFront) u.uFront.value = front;
  if (u.uHot) u.uHot.value = cool;
  if (u.uHeat) u.uHeat.value = strength;
  if (u.uDay) u.uDay.value = 0.25 + 0.75 * frameState.daylight;
}

/**
 * The lava: the lake in the crater and the rivers down the slopes, ribbons laid on the ground,
 * one shape. Each vertex knows how far it is from the middle, so the shader makes a river hot
 * only as far as the lava of an eruption has run (the rest is old dark crust).
 */
function lavaShape(v: Volcano, land: VolcanoLand, top: number): BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const info: number[] = [];
  const idx: number[] = [];
  const put = (
    x: number,
    y: number,
    z: number,
    u: number,
    w: number,
    speed: number,
    e: number,
    d: number,
  ) => {
    pos.push(x - v.x, y - top, z - v.z);
    uv.push(u, w);
    info.push(speed, e, d);
    return pos.length / 3 - 1;
  };

  // The lake: a flat disc a little above the crater's floor.
  const mid = put(v.x, top, v.z, 0, 0, 0.12, 0, 0);
  const sides = 32;
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2;
    const x = v.x + Math.cos(a) * LAKE_R;
    const z = v.z + Math.sin(a) * LAKE_R;
    put(x, top, z, (x - v.x) * 0.6, (z - v.z) * 0.6, 0.12, 0.8, 0);
  }
  for (let k = 0; k < sides; k++) idx.push(mid, mid + 1 + ((k + 1) % sides), mid + 1 + k);

  // The rivers: ribbons five vertices across, winding a little on their way down.
  const turn = (v.id * 0.618) % 1;
  for (let r = 0; r < RIVERS; r++) {
    const a0 = ((r + turn) / RIVERS) * Math.PI * 2;
    const start = pos.length / 3;
    const step = 3;
    let along = 0;
    let px = 0;
    let pz = 0;
    let rows = 0;
    for (let d = LAKE_R - 1; d <= RIVER_END; d += step) {
      const a = a0 + 0.16 * Math.sin(d * 0.035 + r * 1.7) + 0.07 * Math.sin(d * 0.11 + r * 2.9);
      const x = v.x + Math.cos(a) * d;
      const z = v.z + Math.sin(a) * d;
      // Across: at right angles to the way down.
      const ahead =
        a0 + 0.16 * Math.sin((d + 1) * 0.035 + r * 1.7) + 0.07 * Math.sin((d + 1) * 0.11 + r * 2.9);
      let dx = v.x + Math.cos(ahead) * (d + 1) - x;
      let dz = v.z + Math.sin(ahead) * (d + 1) - z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      if (rows > 0) along += Math.hypot(x - px, z - pz);
      px = x;
      pz = z;
      const w = 1.3 + 1.7 * Math.min(1, Math.max(0, (d - 25) / 120));
      for (const s of [-1, -0.5, 0, 0.5, 1]) {
        const sx = x - dz * w * s;
        const sz = z + dx * w * s;
        put(sx, land.height(sx, sz) + 0.4, sz, along, s * w, 1.4, Math.abs(s), d);
      }
      rows++;
    }
    for (let i = 0; i < rows - 1; i++) {
      for (let k = 0; k < 4; k++) {
        const b = start + i * 5 + k;
        idx.push(b, b + 1, b + 5, b + 1, b + 6, b + 5);
      }
    }
  }

  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('aInfo', new BufferAttribute(new Float32Array(info), 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** Many copies of one small round shape, each with its seed (smoke billows, lava bombs). */
function instanced(
  detail: number,
  n: number,
  seed: Float32Array,
  size: number,
): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  const ball = new IcosahedronGeometry(1, detail);
  g.setAttribute('position', ball.getAttribute('position'));
  g.setAttribute('normal', ball.getAttribute('normal'));
  g.setAttribute('aSeed', new InstancedBufferAttribute(seed, size));
  g.instanceCount = n;
  ball.dispose();
  return g;
}

function VolcanoView({
  at,
  land,
  slotIndex,
  drops,
  heroAt,
}: {
  at: Shown;
  land: VolcanoLand;
  slotIndex: number;
  drops: number;
  heroAt: () => { x: number; z: number };
}) {
  const slotOf = SLOTS[slotIndex] ?? SLOTS[0];
  const root = useRef<Group>(null);
  const smoke = useRef<Group>(null);
  const nearPart = useRef<Group>(null);
  useShadersFirst(root);
  const top = at.floor + LAKE_UP;
  const lava = useMemo(() => lavaShape(at.v, land, top), [at.v, land, top]);
  const puffs = useMemo(
    () =>
      instanced(
        1,
        PUFFS,
        Float32Array.from({ length: PUFFS }, (_, i) => i / PUFFS),
        1,
      ),
    [],
  );
  const bombs = useMemo(() => instanced(0, drops, seeds(drops, at.v.id), 3), [drops, at.v.id]);
  useEffect(
    () => () => {
      lava.dispose();
      puffs.dispose();
      bombs.dispose();
    },
    [lava, puffs, bombs],
  );

  useFrame((state) => {
    const g = smoke.current;
    const n = nearPart.current;
    if (!g || !n) return;
    const hero = heroAt();
    const d = Math.hypot(at.v.x - hero.x, at.v.z - hero.z);
    n.visible = d < NEAR;
    // Far away: the smoke is drawn nearer and smaller, along the same line of sight.
    if (d > SMOKE_AT_MOST) {
      const k = SMOKE_AT_MOST / d;
      const cam = state.camera.position;
      g.position.set(
        cam.x + (at.v.x - cam.x) * k,
        cam.y + (top - cam.y) * k,
        cam.z + (at.v.z - cam.z) * k,
      );
      g.scale.setScalar(k);
    } else {
      g.position.set(at.v.x, top, at.v.z);
      g.scale.setScalar(1);
    }
  });

  return (
    <group ref={root}>
      <group ref={smoke}>
        <mesh geometry={puffs} material={slotOf.smoke} frustumCulled={false} />
      </group>
      <group ref={nearPart} position={[at.v.x, top, at.v.z]}>
        <mesh geometry={lava} material={slotOf.lava} />
        <mesh geometry={bombs} material={slotOf.bombs} frustumCulled={false} />
      </group>
    </group>
  );
}

function Ash() {
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(ASH * 3), 3));
    g.setAttribute('aSeed', new BufferAttribute(seeds(ASH, 77), 3));
    return g;
  }, []);
  return <points geometry={geometry} material={ASH_MATERIAL} frustumCulled={false} />;
}
