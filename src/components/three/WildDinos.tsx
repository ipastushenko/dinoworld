import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { AdditiveBlending, Color, Group, Mesh, Sprite, SpriteMaterial } from 'three';

import type { Creature } from '@/components/jungle/creatures/creature';
import { hash2 } from '@/components/jungle/noise';
import { huntShapes } from '@/components/towns/huntShapes';
import { followWalk, poacherRig } from '@/components/towns/poacher';
import { townMaterial } from '@/components/towns/townMaterial';
import { loadDinoAssets } from '@/components/world/dinoAssets';
import { DinoHerd, herdFrame, leashAt } from '@/components/world/dinoHerd';
import { puffTexture } from '@/components/worldLook/build';
import { bodyOf, type Trap, type WildDino } from '@/game/world3d/hunt';
import type { SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';
import { debugApi } from '@/hooks/debugApi';

import { frameState } from './frameState';
import { heroMaterial } from './heroMaterial';
import { useShadersFirst } from './shadersFirst';

/** What the scene needs to draw a wild dinosaur. */
export type WildView = Pick<WildDino, 'id' | 'species' | 'color' | 'baby'> & {
  /** A poachers' predator (guard or raider) in a red harness. */
  collar: boolean;
  /** A poacher leads it on a raid. */
  leash: boolean;
};

/** The wild dinosaurs in their new bodies (see DinoHerd), following the simulation. */
function Herd({
  world,
  simRef,
  wild,
}: {
  world: World;
  simRef: RefObject<SimState | null>;
  wild: WildView[];
}) {
  const herd = useMemo(() => {
    void loadDinoAssets();
    return new DinoHerd(world);
  }, [world]);
  const warm = useRef<{ left: number; bodies: Creature[] }>({ left: 0, bodies: [] });
  useEffect(() => {
    herd.sync(wild, simRef.current?.hunt.wild ?? []);
  }, [herd, wild, simRef]);
  useEffect(() => {
    debugApi.dinoBodies = () => herd.count;
    const w = warm.current;
    return () => {
      herd.dispose();
      // (the body that keeps the shaders built goes with the herd)
      for (const c of w.bodies) c.dispose();
      w.bodies = [];
      w.left = 0;
    };
  }, [herd]);
  useFrame(({ camera, clock }, dt) => {
    const sim = simRef.current;
    if (!sim) return;
    herdFrame(herd, warm.current, wild, sim, camera, clock.elapsedTime, dt);
  });
  return <primitive object={herd.root} />;
}

/** A poacher walks behind his predator on a raid, holding the leash. */
function Leash({
  id,
  simRef,
  world,
}: {
  id: string;
  simRef: RefObject<SimState | null>;
  world: World;
}) {
  const rig = useMemo(() => poacherRig(heroMaterial()), []);
  useFrame((_, dt) => {
    const d = simRef.current?.hunt.wild.find((w) => w.id === id);
    if (!d) return;
    leashAt(rig.g, d, world);
    followWalk(rig, dt);
  });
  return <primitive object={rig.g} />;
}

/** A glowing ring on the ground under the dinosaur the dart gun aims at. */
function TargetRing({ world, simRef }: { world: World; simRef: RefObject<SimState | null> }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    const d = simRef.current?.hunt.wild.find((w) => w.id === frameState.target);
    if (!mesh) return;
    mesh.visible = Boolean(d);
    if (!d) return;
    const b = bodyOf(d);
    const r = 0.6 + Math.max(b.width * 0.5, b.length * 0.3);
    mesh.position.set(d.x, world.height(d.x, d.z) + 0.08, d.z);
    mesh.scale.setScalar(r * (1 + Math.sin(clock.elapsedTime * 6) * 0.06));
  });
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.85, 1, 32]} />
      <meshBasicMaterial
        color="#ff5a3a"
        transparent
        opacity={0.85}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

const DART_POOL = 8;
const CLOUD_POOL = 3;
const PUFFS = 7;

/** The dart, the glow behind it and the sleep clouds: made once, shared by the pools. */
function projectileKit() {
  const { dart } = huntShapes();
  const mat = townMaterial('props');
  const glow = new SpriteMaterial({
    map: puffTexture(false),
    color: new Color(0.75, 0.5, 1),
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  const root = new Group();
  root.name = 'gfx-projectiles';
  const darts = Array.from({ length: DART_POOL }, () => {
    const g = new Group();
    const body = new Mesh(dart, mat);
    body.castShadow = true;
    const halo = new Sprite(glow);
    halo.position.set(0, 0, -0.22);
    halo.scale.setScalar(0.35);
    g.add(body, halo);
    root.add(g);
    return g;
  });
  // A sleep cloud: soft violet puffs that swell and fade.
  const clouds = Array.from({ length: CLOUD_POOL }, (_, n) => {
    const g = new Group();
    const m = glow.clone();
    m.color.setRGB(0.78, 0.62, 1);
    const puffs = Array.from({ length: PUFFS }, (_, k) => {
      const sp = new Sprite(m);
      const a = (k / PUFFS) * Math.PI * 2 + n;
      sp.position.set(Math.cos(a) * 0.45, (k % 3) * 0.25 - 0.2, Math.sin(a) * 0.45);
      g.add(sp);
      return sp;
    });
    root.add(g);
    return { g, m, puffs };
  });
  return { root, darts, clouds };
}

/** Darts in flight and sleep clouds, drawn from the simulation every frame. */
function Projectiles({ world, simRef }: { world: World; simRef: RefObject<SimState | null> }) {
  const kit = useMemo(() => projectileKit(), []);
  // Made visible, so their shaders are made ahead; the first frame hides what is not flying.
  useShadersFirst(useMemo(() => ({ current: kit.root }), [kit]));
  useFrame(() => {
    const hunt = simRef.current?.hunt;
    const time = simRef.current?.time ?? 0;
    kit.darts.forEach((g, i) => {
      const s = hunt?.shots[i];
      g.visible = Boolean(s);
      if (!s) return;
      g.position.set(s.x, world.height(s.x, s.z) + 1.3, s.z);
      g.rotation.set(0, s.angle, 0);
    });
    kit.clouds.forEach(({ g, m, puffs }, i) => {
      const c = hunt?.clouds[i];
      g.visible = Boolean(c);
      if (!c) return;
      const left = Math.max(0, c.until - time) / 2.5;
      const grow = 1 - left;
      g.position.set(c.x, world.height(c.x, c.z) + 1.2, c.z);
      g.scale.setScalar(2 + grow * 4);
      puffs.forEach((p, k) => {
        p.scale.setScalar(0.9 + 0.25 * Math.sin(time * 2 + k));
      });
      m.opacity = 0.6 * left;
    });
  });
  return <primitive object={kit.root} />;
}

function NetTrap({ trap, world }: { trap: Trap; world: World }) {
  const y = world.height(trap.x, trap.z);
  const geometry = huntShapes().netTrap;
  return (
    <mesh
      geometry={geometry}
      material={netMaterial()}
      position={[trap.x, y, trap.z]}
      rotation={[0, hashAngle(trap.x, trap.z), 0]}
      castShadow
    />
  );
}

let net: ReturnType<typeof townMaterial> | null = null;
const netMaterial = () => (net ??= townMaterial('props'));
const hashAngle = (x: number, z: number) => hash2(x, z, 13) * Math.PI * 2;

export function WildDinos({
  world,
  simRef,
  wild,
  traps,
}: {
  world: World;
  simRef: RefObject<SimState | null>;
  wild: WildView[];
  traps: Trap[];
}) {
  return (
    <>
      <Herd world={world} simRef={simRef} wild={wild} />
      {wild
        .filter((d) => d.leash)
        .map((d) => (
          <Leash key={d.id} id={d.id} simRef={simRef} world={world} />
        ))}
      {traps.map((t) => (
        <NetTrap key={t.id} trap={t} world={world} />
      ))}
      <TargetRing world={world} simRef={simRef} />
      <Projectiles world={world} simRef={simRef} />
    </>
  );
}
