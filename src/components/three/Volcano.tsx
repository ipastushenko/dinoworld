import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  type Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  PlaneGeometry,
} from 'three';

import { engine as soundEngine } from '@/game/audio/engine';
import { VOLCANO_R, type Volcano } from '@/game/world3d/volcanoes';
import type { World } from '@/game/world3d/world';

import { frameState } from './frameState';
import { landUniforms, lavaTime } from './landLight';
import { useShadersFirst } from './shadersFirst';
import {
  ashAround,
  ashErupt,
  ASH_MATERIAL,
  eruptNow,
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
/** Nearer than this the crater, the lava and the fountain are drawn. */
const NEAR = 580;
/** How high the lava lake lies over the cone's foot (the bowl is deeper). */
const LAKE_UP = 5;
const LAKE_R = 13;
/** Puffs of the smoke column. */
const PUFFS = 16;
/** Ash flakes around the hero (only on "Beautiful"). */
const ASH = 260;
/** Within this the camera shakes a little in an eruption. */
const SHAKE_NEAR = 250;
/** The rumble is heard this far. */
const HEARD = 1300;

interface Shown {
  v: Volcano;
  /** The ground at the cone's middle (the crater floor). */
  floor: number;
}

/**
 * The volcano mountains near the hero: a lava lake glowing in the crater, a smoke column seen
 * from far away and, every couple of minutes, an eruption: a fountain of lava drops, lava
 * streams down the slopes (drawn by the ground itself), falling ash, a brighter sky, a deep
 * rumble and a little shaking near by. Only to look at: nothing here hurts anybody.
 */
export function Volcanoes({
  world,
  drops,
  ash,
  heroAt,
}: {
  world: World;
  /** Lava drops in a fountain (by the graphics level). */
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
    lavaTime.value = state.clock.elapsedTime;
    const cam = state.camera as { fov?: number };
    if (cam.fov) pixel.value = state.size.height / (2 * Math.tan((cam.fov * Math.PI) / 180 / 2));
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
      const slotI = SLOTS[i];
      if (slotI) {
        slotI.erupt.value = e.strength;
        slotI.heat.value = e.strength;
        slotI.day.value = 0.25 + 0.75 * frameState.daylight;
      }
      const started = e.age >= 0 && e.age < 3;
      if (started && !s.was.get(o.v.id) && d < HEARD)
        soundEngine.onEvents([{ type: 'rumble', volume: Math.max(0.15, 1 - d / HEARD) }]);
      s.was.set(o.v.id, started);
      if (i === 0) {
        near = d;
        glow = e.strength * Math.max(0, 1 - d / SEEN_FROM);
        shake = d < SHAKE_NEAR ? e.strength * (1 - d / SHAKE_NEAR) : 0;
        if (e.age >= 0) {
          s.front = Math.min(VOLCANO_R * 0.92, 35 + e.age * 6);
          s.cool = Math.min(1, e.age / 3);
        } else {
          s.cool = Math.max(0, s.cool - dt / 25);
          if (s.cool <= 0) s.front = 0;
        }
        landUniforms.uLava.value.set(o.v.x, o.floor + LAKE_UP, o.v.z, s.front);
        landUniforms.uLavaGlow.value = s.cool;
        ashErupt.value = ash && d < 400 ? e.strength : 0;
        ashAround.value.copy(state.camera.position);
      }
    });
    if (shown.length === 0) landUniforms.uLavaGlow.value = 0;
    frameState.volcano = { glow, shake, near };
  });

  return (
    <>
      {shown.map((o, i) => (
        <VolcanoView key={o.v.id} at={o} slotIndex={i} drops={drops} heroAt={heroAt} />
      ))}
      {ash && <Ash />}
    </>
  );
}

function VolcanoView({
  at,
  slotIndex,
  drops,
  heroAt,
}: {
  at: Shown;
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
  const lake = useMemo(() => new CircleGeometry(LAKE_R, 40).rotateX(-Math.PI / 2), []);
  const puffs = useMemo(() => {
    const g = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(1, 1);
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('uv', quad.getAttribute('uv'));
    g.setAttribute(
      'aSeed',
      new InstancedBufferAttribute(
        Float32Array.from({ length: PUFFS }, (_, i) => i / PUFFS),
        1,
      ),
    );
    g.instanceCount = PUFFS;
    return g;
  }, []);
  const fountain = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(drops * 3), 3));
    g.setAttribute('aSeed', new BufferAttribute(seeds(drops, at.v.id), 3));
    return g;
  }, [drops, at.v.id]);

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
        <mesh geometry={puffs} material={slotOf.smoke} frustumCulled={false} renderOrder={2} />
      </group>
      <group ref={nearPart} position={[at.v.x, top, at.v.z]}>
        <mesh geometry={lake} material={slotOf.lava} />
        <points geometry={fountain} material={slotOf.drops} frustumCulled={false} />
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
