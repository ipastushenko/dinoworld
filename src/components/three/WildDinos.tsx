import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { AdditiveBlending, type Group, type Mesh, type MeshBasicMaterial } from 'three';

import type { Creature } from '@/components/jungle/creatures/creature';
import { followWalk, poacherRig } from '@/components/towns/poacher';
import { loadDinoAssets } from '@/components/world/dinoAssets';
import { DinoHerd, herdFrame, leashAt } from '@/components/world/dinoHerd';
import { bodyOf, type Trap, type WildDino } from '@/game/world3d/hunt';
import type { SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';
import { debugApi } from '@/hooks/debugApi';

import { frameState } from './frameState';
import { heroMaterial } from './heroMaterial';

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
    return () => {
      herd.dispose();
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

/** Darts in flight and sleep clouds, drawn from the simulation every frame. */
function Projectiles({ world, simRef }: { world: World; simRef: RefObject<SimState | null> }) {
  const darts = useRef<(Group | null)[]>([]);
  const clouds = useRef<(Mesh | null)[]>([]);
  useFrame(() => {
    const hunt = simRef.current?.hunt;
    const time = simRef.current?.time ?? 0;
    darts.current.forEach((g, i) => {
      const s = hunt?.shots[i];
      if (!g) return;
      g.visible = Boolean(s);
      if (!s) return;
      g.position.set(s.x, world.height(s.x, s.z) + 1.3, s.z);
      g.rotation.set(0, s.angle, 0);
    });
    clouds.current.forEach((m, i) => {
      const c = hunt?.clouds[i];
      if (!m) return;
      m.visible = Boolean(c);
      if (!c) return;
      const left = Math.max(0, c.until - time) / 2.5;
      m.position.set(c.x, world.height(c.x, c.z) + 1.2, c.z);
      m.scale.setScalar(2 + (1 - left) * 4);
      (m.material as MeshBasicMaterial).opacity = 0.55 * left;
    });
  });
  return (
    <>
      {Array.from({ length: DART_POOL }, (_, i) => (
        <group
          key={`d${i}`}
          ref={(g) => {
            darts.current[i] = g;
          }}
          visible={false}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.5, 6]} />
            <meshStandardMaterial color="#d0d8e0" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, -0.25]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.07, 0.15, 6]} />
            <meshStandardMaterial color="#b48cff" emissive="#7a3aff" emissiveIntensity={2.2} />
          </mesh>
        </group>
      ))}
      {Array.from({ length: CLOUD_POOL }, (_, i) => (
        <mesh
          key={`c${i}`}
          ref={(m) => {
            clouds.current[i] = m;
          }}
          visible={false}
        >
          <sphereGeometry args={[1, 16, 12]} />
          <meshBasicMaterial
            color="#c8a8ff"
            transparent
            opacity={0.5}
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>
      ))}
    </>
  );
}

function NetTrap({ trap, world }: { trap: Trap; world: World }) {
  const y = world.height(trap.x, trap.z);
  return (
    <group position={[trap.x, y + 0.05, trap.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.1, 0.06, 6, 24]} />
        <meshStandardMaterial color="#8a6a3a" />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, (i * Math.PI) / 4]}>
          <boxGeometry args={[2.2, 0.03, 0.03]} />
          <meshStandardMaterial color="#c8b08a" />
        </mesh>
      ))}
    </group>
  );
}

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
