import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import {
  AdditiveBlending,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type Sprite,
} from 'three';

import { SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import { flyHeight, needOf, sizeOf, type Trap, type WildDino } from '@/game/world3d/hunt';
import { WATER_LEVEL } from '@/game/world3d/noise';
import type { SimState } from '@/game/world3d/sim';
import type { World } from '@/game/world3d/world';

import { dinoGeometry, dinoMaterial } from './dinoShapes';
import { frameState } from './frameState';
import { PoacherBody } from './Places';
import { sleepTexture, sparkleTexture, zzzTexture } from './sprites';

/** What the scene needs to draw a wild dinosaur. */
export type WildView = Pick<WildDino, 'id' | 'species' | 'color' | 'baby'> & {
  /** A poachers' predator (guard or raider) in a red harness. */
  collar: boolean;
  /** A poacher leads it on a raid. */
  leash: boolean;
};

/** Plays the animation of one dinosaur from its state in the simulation. */
function animate(
  group: Group,
  body: Group,
  d: WildDino,
  world: World,
  time: number,
  dt: number,
  phase: { value: number },
  parts: { zzz: Sprite | null; dots: Sprite | null },
) {
  const size = sizeOf(d);
  const sleeping = d.mode === 'sleep';
  const land = world.height(d.x, d.z);
  // Sea reptiles float with their backs out of the water.
  const ground = SPECIES[d.species].water ? Math.max(land, WATER_LEVEL - 0.3 * size) : land;
  group.position.set(d.x, ground + flyHeight(d, time), d.z);
  const turn = Math.atan2(
    Math.sin(d.angle - group.rotation.y),
    Math.cos(d.angle - group.rotation.y),
  );
  group.rotation.y += turn * Math.min(1, dt * 8);
  body.scale.setScalar(size);
  // Lying on its side while asleep (the Zzz above stays upright).
  const lie = sleeping ? 1.35 : 0;
  body.rotation.z += (lie - body.rotation.z) * Math.min(1, dt * 4);
  body.position.y = -(body.rotation.z / 1.35) * 0.35 * size;
  // Little calm things: grazing with the head down, looking round, scratching.
  const calm = d.mode === 'idle' ? d.act : undefined;
  const bob = Math.sin(time * 3 + d.x);
  const pitch = calm === 'graze' ? 0.28 + bob * 0.04 : calm === 'scratch' ? bob * 0.05 : 0;
  const look = calm === 'look' ? Math.sin(time * 1.3 + d.z) * 0.55 : 0;
  body.rotation.x += (pitch - body.rotation.x) * Math.min(1, dt * 5);
  body.rotation.y += (look - body.rotation.y) * Math.min(1, dt * 4);
  phase.value += d.speed * dt * (3.2 / Math.max(0.6, size));
  const swing = d.speed > 0.05 ? Math.sin(phase.value) * Math.min(0.7, 0.25 + d.speed * 0.08) : 0;
  const flap = SPECIES[d.species].flies && !sleeping ? Math.sin(time * 7 + d.x) * 0.6 : 0;
  for (const child of body.children) {
    if (child.name.startsWith('leg')) {
      const odd = child.name.endsWith('1') || child.name.endsWith('2') ? 1 : -1;
      // Scratching: one leg kicks fast, like a dog scratching behind an ear.
      const kick =
        calm === 'scratch' && child.name === 'leg1' ? Math.sin(time * 18) * 0.5 - 0.4 : 0;
      child.rotation.x = swing * odd + kick;
    } else if (child.name.startsWith('wing')) {
      child.rotation.z = flap * (child.name === 'wing-1' ? -1 : 1);
    }
  }
  if (parts.zzz) {
    parts.zzz.visible = sleeping;
    // Lying down, the dinosaur is about half as tall; the Zzz rises well above the grass,
    // floats up and fades, then starts again.
    const big = Math.max(1, size);
    const rise = (time * 0.45 + d.x * 0.1) % 1;
    const base = Math.max(1.2, dinoTop(d.species) * 0.55 * size + 0.6);
    parts.zzz.position.y = base + rise * 1.4 * big;
    parts.zzz.position.x = 0.3 + Math.sin(time * 2 + d.z) * 0.2;
    parts.zzz.scale.set(1.9 * big * (0.8 + rise * 0.3), 0.95 * big * (0.8 + rise * 0.3), 1);
    parts.zzz.material.opacity = rise < 0.15 ? rise / 0.15 : rise > 0.75 ? (1 - rise) / 0.25 : 1;
  }
  if (parts.dots) {
    const show = !sleeping && (d.sleepiness > 0 || frameState.target === d.id);
    parts.dots.visible = show;
    if (show) {
      const material = parts.dots.material;
      const texture = sleepTexture(d.sleepiness, needOf(d));
      if (material.map !== texture) {
        material.map = texture;
        material.needsUpdate = true;
      }
    }
  }
}

const dinoTop = (species: Species) => dinoGeometry(species, 'normal').top;

function DinoView({
  dino,
  world,
  simRef,
}: {
  dino: WildView;
  world: World;
  simRef: RefObject<SimState | null>;
}) {
  const group = useRef<Group>(null);
  const body = useRef<Group>(null);
  const zzz = useRef<Sprite>(null);
  const dots = useRef<Sprite>(null);
  const phase = useRef({ value: 0 });
  const geometry = dinoGeometry(dino.species, dino.color);
  const material = dinoMaterial(dino.color);
  useFrame((state, dt) => {
    const sim = simRef.current;
    const g = group.current;
    const b = body.current;
    const d = sim?.hunt.wild.find((w) => w.id === dino.id);
    if (!g || !b || !sim || !d) return;
    animate(g, b, d, world, state.clock.elapsedTime, Math.min(dt, 0.1), phase.current, {
      zzz: zzz.current,
      dots: dots.current,
    });
  });
  // Sprites sit outside the scaled body, so they are placed by the real size.
  const top = geometry.top * sizeOf(dino);
  return (
    <group ref={group}>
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
        {geometry.wings.map((w) => (
          <mesh
            key={w.side}
            name={`wing${w.side}`}
            geometry={w.geometry}
            material={material}
            position={[w.x, w.y, w.z]}
            castShadow
          />
        ))}
      </group>
      <sprite ref={zzz} position={[0.3, top + 0.4, 0]} scale={[0.9, 0.45, 1]} visible={false}>
        <spriteMaterial map={zzzTexture()} transparent depthWrite={false} />
      </sprite>
      <sprite ref={dots} position={[0, top + 0.35, 0]} scale={[1, 0.5, 1]} visible={false}>
        <spriteMaterial transparent depthWrite={false} depthTest={false} />
      </sprite>
      {dino.collar && (
        // The poachers' trained predators wear a red harness.
        <mesh position={[0, geometry.top * sizeOf(dino) * 0.62, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.42 * sizeOf(dino), 0.07 * Math.max(1, sizeOf(dino)), 6, 16]} />
          <meshStandardMaterial color="#d32f2f" emissive="#5a0000" />
        </mesh>
      )}
      {dino.leash && (
        // The poacher walks behind, holding the leash.
        <group position={[0.6, 0, -1.6 - sizeOf(dino)]}>
          <PoacherBody />
        </group>
      )}
      {dino.color !== 'normal' && (
        <sprite position={[0, top + 0.95, 0]} scale={[0.6, 0.3, 1]}>
          <spriteMaterial map={sparkleTexture()} transparent depthWrite={false} />
        </sprite>
      )}
    </group>
  );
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
    const r = 0.6 + sizeOf(d) * 0.6;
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
      {wild.map((d) => (
        <DinoView key={d.id} dino={d} world={world} simRef={simRef} />
      ))}
      {traps.map((t) => (
        <NetTrap key={t.id} trap={t} world={world} />
      ))}
      <TargetRing world={world} simRef={simRef} />
      <Projectiles world={world} simRef={simRef} />
    </>
  );
}
