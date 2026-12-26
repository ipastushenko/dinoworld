import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import type { Group, Sprite } from 'three';

import { BUDDY_NEAR, SNIFF_REACH, SNIFF_SECONDS, walkingBuddy, type SniffWhat } from '@/game/buddy';
import { pageWaits } from '@/game/diary';
import { SPECIES } from '@/game/species';
import { dist, type Vec2 } from '@/game/world3d/geometry';
import type { Gear } from '@/game/world3d/hunt';
import { placeKey } from '@/game/world3d/mystery';
import {
  HERO_SPEED,
  isAirborne,
  isFull,
  RUN_FACTOR,
  type SimEvent,
  type SimState,
} from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';

import { dinoGeometry, dinoMaterial } from './dinoShapes';
import type { FarmDinoInfo, FarmLive } from './farmLive';
import { emojiTexture } from './sprites';

/** Glad to meet its own kind this close (and says so once a minute at most). */
const FRIENDS_NEAR = 15;
const FRIENDS_EVERY = 60;
/** Too far behind (the hero took a ride or a teleport): it just comes running from close by. */
const LOST = 30;

interface Walk extends Vec2 {
  angle: number;
  phase: number;
  sniffAt: number;
  friendsAt: number;
  /** Seconds the 🐾 "found something" bubble still shows. */
  found: number;
}

/** The nearest thing worth a look that the buddy can smell: a crate, a page, a mystery place. */
function sniffOut(
  world: World,
  sim: SimState,
  gear: Gear,
  last: Vec2 | null,
): { x: number; z: number; what: SniffWhat } | null {
  const h = sim.hero;
  let best: { x: number; z: number; what: SniffWhat } | null = null;
  let bestD = SNIFF_REACH;
  const consider = (p: Vec2, what: SniffWhat) => {
    const d = dist(h, p);
    // Not what the hero stands at already, and not the same thing again.
    if (d < 8 || d >= bestD || (last && dist(last, p) < 1)) return;
    bestD = d;
    best = { x: p.x, z: p.z, what };
  };
  for (const c of world.chunksNear(h, SNIFF_REACH)) {
    for (const b of c.boxes) if (!b.gold && isFull(sim.boxes, b.id, sim.time)) consider(b, 'crate');
    for (const p of c.pages) if (pageWaits(gear.diary ?? {}, p.id)) consider(p, 'page');
    for (const m of c.mystery)
      if (!gear.places?.[placeKey(m.id, m.kind, false)]) consider(m, 'place');
  }
  return best;
}

/**
 * The buddy: a small farm dinosaur that walks along with the hero (see buddy.ts). Only for
 * the eyes, but it tells the game what it smelled and when it met its own kind.
 */
export function Buddy({
  world,
  simRef,
  farmRef,
  info,
  getGear,
  onEvents,
}: {
  world: World;
  simRef: RefObject<SimState | null>;
  farmRef: RefObject<FarmLive | null>;
  info: FarmDinoInfo;
  getGear: () => Gear;
  onEvents: (events: SimEvent[]) => void;
}) {
  const group = useRef<Group>(null);
  const body = useRef<Group>(null);
  const bubble = useRef<Sprite>(null);
  const walk = useRef<Walk | null>(null);
  const geometry = dinoGeometry(info.species, info.color, info.hybrid?.parts);
  const material = dinoMaterial(info.color);
  const size = SPECIES[info.species].size * (info.baby ? 0.5 : 1);
  const heart = emojiTexture('💕');
  const paw = emojiTexture('🐾');

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const g = group.current;
    const b = body.current;
    const sim = simRef.current;
    const live = farmRef.current;
    if (!g || !b || !sim || !live) return;
    const me = walkingBuddy(live.state);
    if (me?.id !== info.id || isAirborne(sim.hero)) {
      g.visible = false;
      walk.current = null;
      return;
    }
    g.visible = true;
    const h = sim.hero;
    // Its place: beside the hero (not between the hero and the camera).
    const goal = {
      x: h.x - Math.sin(h.angle) * 0.4 + Math.cos(h.angle) * 1.7,
      z: h.z - Math.cos(h.angle) * 0.4 - Math.sin(h.angle) * 1.7,
    };
    let w = walk.current;
    if (!w || dist(w, h) > LOST) {
      w = { ...goal, angle: h.angle, phase: 0, sniffAt: sim.time + 8, friendsAt: 0, found: 0 };
      walk.current = w;
    }
    const dx = goal.x - w.x;
    const dz = goal.z - w.z;
    const d = Math.hypot(dx, dz);
    let speed = 0;
    if (d > 0.4) {
      // It keeps up, and runs to catch up when it fell behind.
      const pace = HERO_SPEED * (h.running ? RUN_FACTOR : 1);
      speed = Math.min(pace * (d > BUDDY_NEAR ? 1.4 : 1), d * 3);
      w.x += (dx / d) * speed * dt;
      w.z += (dz / d) * speed * dt;
      const want = Math.atan2(dx, dz);
      w.angle +=
        Math.atan2(Math.sin(want - w.angle), Math.cos(want - w.angle)) * Math.min(1, dt * 6);
    }
    g.position.set(w.x, world.height(w.x, w.z), w.z);
    g.rotation.y = w.angle;
    b.scale.setScalar(size);
    live.dinoPos.set(info.id, { x: w.x, z: w.z });
    w.phase += speed * dt * (3.2 / Math.max(0.6, size));
    const swing = speed > 0.2 ? Math.sin(w.phase) * 0.5 : 0;
    for (const child of b.children)
      if (child.name.startsWith('leg')) {
        const odd = child.name.endsWith('1') || child.name.endsWith('2') ? 1 : -1;
        child.rotation.x = swing * odd;
      }

    const events: SimEvent[] = [];
    // Its own kind close by: hearts (and a word once a minute).
    const friends = sim.hunt.wild.some(
      (x) => x.species === info.species && x.mode !== 'sleep' && dist(x, w) < FRIENDS_NEAR,
    );
    if (friends && sim.time >= w.friendsAt) {
      w.friendsAt = sim.time + FRIENDS_EVERY;
      events.push({ type: 'buddyFriends', species: info.species });
    }
    // Now and then it sniffs the air and finds something.
    const sniff = live.state.sniff;
    if (sniff && dist(h, sniff) < 5) events.push({ type: 'sniff', at: null });
    else if (sim.time >= w.sniffAt) {
      w.sniffAt = sim.time + SNIFF_SECONDS;
      const found = sniffOut(world, sim, getGear(), sniff);
      if (found) {
        w.found = 2.5;
        events.push({ type: 'sniff', at: found });
      }
    }
    if (events.length > 0) onEvents(events);
    w.found = Math.max(0, w.found - dt);
    const s = bubble.current;
    if (s) {
      const map = w.found > 0 ? paw : friends ? heart : null;
      s.visible = map !== null;
      if (map && s.material.map !== map) {
        s.material.map = map;
        s.material.needsUpdate = true;
      }
      s.position.y = geometry.top * size + 0.5 + Math.sin(clock.elapsedTime * 4) * 0.08;
    }
  });

  return (
    <group ref={group} visible={false}>
      <group ref={body}>
        <mesh geometry={geometry.body} material={material} castShadow />
        {geometry.legs.map((l, i) => (
          <mesh
            key={i}
            name={`leg${i}`}
            geometry={l.geometry}
            material={material}
            position={[l.x, l.y, l.z]}
            castShadow
          />
        ))}
      </group>
      <sprite ref={bubble} scale={[0.7, 0.7, 1]} visible={false}>
        <spriteMaterial transparent depthWrite={false} />
      </sprite>
    </group>
  );
}
