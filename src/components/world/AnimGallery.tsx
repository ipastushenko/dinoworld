import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { ACESFilmicToneMapping, Box3, Mesh, Vector3, type Group } from 'three';

import { light } from '@/components/jungle/jungleLight';
import { blendLook, live } from '@/components/jungle/timeOfDay';
import { frameState } from '@/components/three/frameState';
import { Hero } from '@/components/three/Hero';
import { driveHero, heroHandle, type HeroMoves } from '@/components/three/heroDrive';
import { Mount } from '@/components/three/Mount';
import { mountHandle, sitRider } from '@/components/three/mountSeat';
import type { Species } from '@/game/types';
import type { Mount as MountKind } from '@/game/world3d/hunt';
import { HERO_SPEED, MOUNT_SPEED } from '@/game/world3d/sim';

import type { DinoMotion } from './dinoAssets';
import { DinoBody } from './DinoBody';

/** What a dinosaur does in the showcase (the game's own modes; run: walking fast). */
type Act = DinoMotion['mode'] | 'run';

type Item =
  | { kind: 'dino'; name: string; species: Species; act: Act; baby?: boolean }
  | { kind: 'hero'; name: string; act: 'stand' | 'walk' | 'run' | 'aim' | 'chop' | 'dig' }
  | { kind: 'ride'; name: string; mount: MountKind; act: 'walk' | 'fly' };

const DINO_ACTS: [Species, Act[]][] = [
  ['trex', ['stand', 'walk', 'run', 'eat', 'cheer', 'sleep']],
  ['triceratops', ['walk', 'eat', 'sleep']],
  ['raptor', ['run', 'cheer']],
  ['longneck', ['walk', 'eat']],
  ['ptero', ['stand', 'fly']],
  ['quetzal', ['fly']],
  ['mosa', ['swim']],
  ['plesio', ['swim']],
];

const ITEMS: Item[] = [
  ...DINO_ACTS.flatMap(([species, acts]) =>
    acts.map((act): Item => ({ kind: 'dino', name: `${species}-${act}`, species, act })),
  ),
  { kind: 'dino', name: 'trex-baby-walk', species: 'trex', act: 'walk', baby: true },
  {
    kind: 'dino',
    name: 'triceratops-baby-stand',
    species: 'triceratops',
    act: 'stand',
    baby: true,
  },
  ...(['stand', 'walk', 'run', 'aim', 'chop', 'dig'] as const).map((act): Item => ({
    kind: 'hero',
    name: `hero-${act}`,
    act,
  })),
  { kind: 'ride', name: 'ride-raptor-walk', mount: 'raptor', act: 'walk' },
  { kind: 'ride', name: 'ride-quetzal-fly', mount: 'quetzal', act: 'fly' },
];

/** The longest a dinosaur is drawn here. */
const FIT = 8;

/** Room for each in the grid. */
const STEP = 12;
const COLS = 6;
const spot = (i: number): [number, number] => [
  ((i % COLS) - (COLS - 1) / 2) * STEP,
  -Math.floor(i / COLS) * STEP,
];

declare global {
  interface Window {
    /** ?gallery=anim: what is shown, in order (for the animation spec). */
    __anim?: { names: string[] };
  }
}

/** A dinosaur in its game body doing one thing, in place. */
function Dino({ item, at }: { item: Extract<Item, { kind: 'dino' }>; at: [number, number] }) {
  const act = item.act;
  const motion = useRef<DinoMotion>({
    mode: act === 'run' ? 'walk' : act,
    speed: act === 'run' ? 8 : act === 'walk' ? 2.5 : 0,
    // (a flyer at its group's height, not above it)
    ...(act === 'fly' ? { airY: 0 } : {}),
  });
  return (
    <group position={[at[0], act === 'fly' ? 3 : 0, at[1]]} rotation={[0, 0.6, 0]}>
      <DinoBody
        species={item.species}
        color="normal"
        baby={item.baby ?? false}
        motion={motion}
        fit={FIT}
      />
    </group>
  );
}

const WORK_OF = { chop: 'chop', dig: 'dig' } as const;

/** The explorer on foot, walking or working in place. */
function Walker({ item, at }: { item: Extract<Item, { kind: 'hero' }>; at: [number, number] }) {
  const hero = useRef<Group>(null);
  const began = useRef(0);
  useFrame(({ clock }, dt) => {
    const g = hero.current;
    const h = heroHandle(g);
    if (!g || !h) return;
    g.position.set(at[0], 0, at[1]);
    g.rotation.set(0, 0.6, 0);
    const a = item.act;
    const work = a === 'chop' || a === 'dig' ? WORK_OF[a] : null;
    const moves: HeroMoves = {
      dt: Math.min(dt, 0.1),
      time: clock.elapsedTime,
      moving: a === 'walk' || a === 'run',
      running: a === 'run',
      riding: false,
      aim: a === 'aim' ? 1 : 0,
      crouch: 0,
      work: work ? { kind: work, t: clock.elapsedTime - began.current } : null,
    };
    driveHero(h, moves);
  });
  return <Hero ref={hero} />;
}

/** The explorer in the saddle (seated as the game seats them). */
function Rider({ item, at }: { item: Extract<Item, { kind: 'ride' }>; at: [number, number] }) {
  const mount = useRef<Group>(null);
  const hero = useRef<Group>(null);
  useFrame(({ clock }, dt) => {
    const m = mount.current;
    const g = hero.current;
    const handle = mountHandle(m);
    if (!m || !g || !handle) return;
    const fly = item.act === 'fly';
    m.position.set(at[0], fly ? 3 : 0, at[1]);
    m.rotation.set(fly ? 0.12 : 0, 0.6, 0, 'YXZ');
    handle.motion.mode = fly ? 'fly' : 'walk';
    handle.motion.speed = fly ? 0 : HERO_SPEED * MOUNT_SPEED[item.mount];
    handle.motion.airY = 0;
    const sat = sitRider(m, handle.seat, g);
    const h = heroHandle(g);
    if (h)
      driveHero(h, {
        dt: Math.min(dt, 0.1),
        time: clock.elapsedTime,
        moving: true,
        running: false,
        riding: true,
        aim: 0,
        crouch: 0,
        ride: sat ? { width: handle.seat.width, low: fly ? 1 : 0 } : null,
      });
  });
  return (
    <>
      <Mount ref={mount} species={item.mount} color="normal" />
      <Hero ref={hero} />
    </>
  );
}

const _box = new Box3();
const _part = new Box3();
const _c = new Vector3();
const _s = new Vector3();

/**
 * Close up, the camera frames what is drawn (the body as it is now, the rider too), once the
 * bodies have come and then every second, from the side and a little in front and above.
 */
function FitView() {
  const { scene, camera } = useThree();
  const next = useRef(1.5);
  useFrame(({ clock }) => {
    if (clock.elapsedTime < next.current) return;
    next.current = clock.elapsedTime + 1;
    _box.makeEmpty();
    scene.traverse((o) => {
      if (!(o instanceof Mesh) || o.name === 'ground' || !o.visible) return;
      const geo = (o as Mesh).geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const b = geo.boundingBox;
      if (b) _box.union(_part.copy(b).applyMatrix4(o.matrixWorld));
    });
    if (_box.isEmpty()) return;
    _box.getCenter(_c);
    const r = Math.max(0.8, _box.getSize(_s).length() / 2);
    camera.position.set(_c.x + r * 1.35, _c.y + r * 0.55, _c.z + r * 1.35);
    camera.lookAt(_c);
  });
  return null;
}

/**
 * ?gallery=anim (&at=N for one close up, &night): the game's own animations in place: the
 * dinosaurs standing, walking, running, eating, cheering, sleeping, flying and swimming (the
 * young ones too), the explorer standing, walking, running, aiming, chopping and digging, and
 * riding on foot and in the air. For the animation check (frame strips, flicker).
 */
export function AnimGallery() {
  const q = new URLSearchParams(location.search);
  const at = Number(q.get('at') ?? -1);
  const night = q.has('night');
  useEffect(() => {
    blendLook(night ? 'night' : 'day', night ? 'night' : 'day', 1, live);
    light.uSunDir.value.copy(live.sunDir);
    frameState.daylight = night ? 0.1 : 1;
    window.__anim = { names: ITEMS.map((i) => i.name) };
  }, [night]);
  const one = ITEMS[at];
  const [fx, fz] = one ? spot(at) : [0, -STEP * 2];
  const eye: [number, number, number] = one ? [fx + 6, 4, fz + 6] : [0, 60, 40];
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#bcd8e8' }} className="gallery">
      <Canvas
        camera={{ position: eye, fov: 45, far: 800 }}
        gl={{ preserveDrawingBuffer: true, toneMapping: ACESFilmicToneMapping }}
        onCreated={({ camera }) => {
          camera.lookAt(fx, one ? 1 : 0, one ? fz : fz - 6);
        }}
      >
        <color attach="background" args={[night ? '#18203a' : '#9fc3dc']} />
        <ambientLight intensity={night ? 0.25 : 1.0} />
        <hemisphereLight args={['#dfefff', '#6a7a4a', night ? 0.3 : 0.8]} />
        <directionalLight position={[14, 22, 16]} intensity={night ? 0.3 : 2.2} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -STEP * 2]} name="ground">
          <planeGeometry args={[STEP * (COLS + 2), STEP * 7]} />
          <meshLambertMaterial color="#6f8a4a" />
        </mesh>
        {one && <FitView />}
        {ITEMS.map((item, i) => {
          const p = spot(i);
          if (one && i !== at) return null;
          return item.kind === 'dino' ? (
            <Dino key={item.name} item={item} at={p} />
          ) : item.kind === 'hero' ? (
            <Walker key={item.name} item={item} at={p} />
          ) : (
            <Rider key={item.name} item={item} at={p} />
          );
        })}
      </Canvas>
    </div>
  );
}
