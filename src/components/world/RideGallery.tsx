import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { ACESFilmicToneMapping, type Group } from 'three';

import { light } from '@/components/jungle/jungleLight';
import { blendLook, live } from '@/components/jungle/timeOfDay';
import { frameState } from '@/components/three/frameState';
import { Hero } from '@/components/three/Hero';
import { driveHero, heroHandle } from '@/components/three/heroDrive';
import { Mount } from '@/components/three/Mount';
import { MOUNT_GROW, mountHandle, sitRider } from '@/components/three/mountSeat';
import type { Species } from '@/game/types';
import { BODY_SIZE } from '@/game/world3d/bodySize';
import type { Mount as MountKind } from '@/game/world3d/hunt';
import { HERO_SPEED, MOUNT_SPEED, RUN_FACTOR } from '@/game/world3d/sim';

import type { DinoMotion } from './dinoAssets';

/** The rows: every kind one rides, and lab kinds in a rideable body (another head on it). */
const ROWS: { body: MountKind; parts?: Species }[] = [
  { body: 'raptor' },
  { body: 'longneck' },
  { body: 'quetzal' },
  { body: 'ptero' },
  { body: 'raptor', parts: 'triceratops' },
  { body: 'longneck', parts: 'trex' },
];

type Gait = 'stand' | 'walk' | 'run' | 'fly';
const GAITS: Gait[] = ['stand', 'walk', 'run', 'fly'];
const FLIERS: readonly MountKind[] = ['quetzal', 'ptero'];
/** Room for each rider in the rows (x: gaits, z: kinds). */
const STEP_X = 14;
const STEP_Z = 18;

declare global {
  interface Window {
    /** ?gallery=ride: the riders shown, in order (for the look spec). */
    __ride?: { count: number; names: string[]; seats: () => { name: string; width: number }[] };
  }
}

interface Item {
  name: string;
  body: MountKind;
  parts: Species | undefined;
  gait: Gait;
  x: number;
  z: number;
}

const ITEMS: Item[] = ROWS.flatMap((r, row) =>
  GAITS.filter((g) => g !== 'fly' || FLIERS.includes(r.body)).map((gait) => ({
    name: `${r.body}${r.parts ? `+${r.parts}` : ''}-${gait}`,
    body: r.body,
    parts: r.parts,
    gait,
    x: (GAITS.indexOf(gait) - 1.5) * STEP_X,
    z: -row * STEP_Z,
  })),
);

const seats = new Map<string, number>();

/** A mount in the game's own parts, with the explorer in the saddle as the game seats them. */
function Rider({ item }: { item: Item }) {
  const mount = useRef<Group>(null);
  const hero = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const m = mount.current;
    const g = hero.current;
    const handle = mountHandle(m);
    if (!m || !g || !handle) return;
    const fly = item.gait === 'fly';
    m.position.set(item.x, fly ? 3 : 0, item.z);
    m.rotation.set(fly ? 0.12 : 0, 0.5, 0, 'YXZ');
    const motion: DinoMotion = handle.motion;
    motion.mode = fly ? 'fly' : item.gait === 'stand' ? 'stand' : 'walk';
    // The game's own speeds: a mount walks and runs as fast as it carries the explorer.
    const walk = HERO_SPEED * MOUNT_SPEED[item.body];
    motion.speed = item.gait === 'run' ? walk * RUN_FACTOR : item.gait === 'walk' ? walk : 0;
    motion.airY = 0;
    const sat = sitRider(m, handle.seat, g);
    if (sat) seats.set(item.name, handle.seat.width);
    const h = heroHandle(g);
    if (h)
      driveHero(h, {
        dt: Math.min(dt, 0.1),
        time: clock.elapsedTime,
        moving: item.gait !== 'stand',
        running: item.gait === 'run',
        riding: true,
        aim: 0,
        crouch: 0,
        ride: sat ? { width: handle.seat.width, low: fly ? 1 : 0 } : null,
      });
  });
  return (
    <>
      <Mount ref={mount} species={item.body} color="normal" parts={item.parts} />
      <Hero ref={hero} />
    </>
  );
}

/**
 * ?gallery=ride (&at=N to look at one from its side, &front from the front): the explorer in
 * the saddle on every kind one rides and on lab kinds in a rideable body, standing, walking,
 * running and (the fliers) flying, drawn and seated by the game's own parts.
 */
export function RideGallery() {
  const q = new URLSearchParams(location.search);
  const at = Number(q.get('at') ?? -1);
  const front = q.has('front');
  useEffect(() => {
    blendLook('day', 'day', 1, live);
    light.uSunDir.value.copy(live.sunDir);
    frameState.daylight = 1;
    window.__ride = {
      count: ITEMS.length,
      names: ITEMS.map((i) => i.name),
      seats: () => [...seats].map(([name, width]) => ({ name, width })),
    };
  }, []);
  const one = ITEMS[at];
  // The camera stands back as far as the mount is big (the long-neck is 18 m long).
  const size = one ? Math.max(1, (BODY_SIZE[one.body].length * MOUNT_GROW[one.body]) / 6) : 1;
  const aim: [number, number, number] = one
    ? [one.x, (one.gait === 'fly' ? 5 : 2.2) * size, one.z]
    : [0, 1, -STEP_Z * 2.5];
  const eye: [number, number, number] = one
    ? front
      ? [aim[0] + 3.2 * size, aim[1] + 1.2 * size, aim[2] + 6.4 * size]
      : [aim[0] + 7.5 * size, aim[1] + 1.8 * size, aim[2] - 2.5 * size]
    : [0, 60, 50];
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcd8e8' }} className="gallery">
      <Canvas
        camera={{ position: eye, fov: 45, far: 800 }}
        gl={{ preserveDrawingBuffer: true, toneMapping: ACESFilmicToneMapping }}
        onCreated={({ camera }) => {
          camera.lookAt(...aim);
        }}
      >
        <color attach="background" args={['#9fc3dc']} />
        <ambientLight intensity={1.0} />
        <hemisphereLight args={['#dfefff', '#6a7a4a', 0.8]} />
        <directionalLight position={[14, 22, 16]} intensity={2.2} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -STEP_Z * 2.5]}>
          <planeGeometry args={[STEP_X * 6, STEP_Z * 8]} />
          <meshLambertMaterial color="#6f8a4a" />
        </mesh>
        {ITEMS.map((item) => (
          <Rider key={item.name} item={item} />
        ))}
      </Canvas>
    </div>
  );
}
