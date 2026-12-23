import { useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import type { Group } from 'three';

import type { Captive, CampState } from '@/game/poachers';
import { SPECIES } from '@/game/species';
import { campCenter } from '@/game/world3d/hunt';
import type { City } from '@/game/world3d/landmarks';
import type { World } from '@/game/world3d/world';

import { dinoGeometry, dinoMaterial } from './dinoShapes';
import { hash } from './util';

/** What the 3D world shows of the poachers. */
export interface CampScene {
  camps: CampState[];
  won: boolean;
}

function Walls({ city, color, height }: { city: City; color: string; height: number }) {
  const { rect } = city;
  const t = 0.5;
  const w = rect.maxX - rect.minX;
  const d = rect.maxZ - rect.minZ;
  const cx = city.x;
  const cz = city.z;
  const pieces: [number, number, number, number][] = [
    [cx, rect.minZ + t / 2, w, t],
    [cx, rect.maxZ - t / 2, w, t],
    [rect.minX + t / 2, cz, t, d],
    [rect.maxX - t / 2, cz, t, d],
  ];
  return (
    <>
      {pieces.map(([x, z, sx, sz], i) => (
        <mesh key={i} position={[x, height / 2, z]} castShadow receiveShadow>
          <boxGeometry args={[sx, height, sz]} />
          <meshStandardMaterial color={color} flatShading />
        </mesh>
      ))}
    </>
  );
}

function HomeCity({ city, ground }: { city: City; ground: number }) {
  const roofs = ['#d9534f', '#3e7cb1', '#f0ad4e', '#5cb85c'];
  return (
    <group position={[0, ground, 0]}>
      <Walls city={city} color="#8a5a30" height={2.2} />
      {[-2.6, 2.6].flatMap((dx, i) =>
        [-2.6, 2.6].map((dz, j) => (
          <group key={`${i}-${j}`} position={[city.x + dx, 0, city.z + dz]}>
            <mesh position={[0, 1.3, 0]} castShadow>
              <boxGeometry args={[2.6, 2.6, 2.6]} />
              <meshStandardMaterial color="#f3e3c3" flatShading />
            </mesh>
            <mesh position={[0, 3.3, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[2.3, 1.6, 4]} />
              <meshStandardMaterial color={roofs[i * 2 + j] ?? '#d9534f'} flatShading />
            </mesh>
          </group>
        )),
      )}
      {/* Gate with banner */}
      <group position={[city.gate.x - 0.8, 0, city.gate.z]}>
        {[-1.2, 1.2].map((dz) => (
          <mesh key={dz} position={[0.2, 1.6, dz]} castShadow>
            <boxGeometry args={[0.4, 3.2, 0.4]} />
            <meshStandardMaterial color="#6b4423" />
          </mesh>
        ))}
        <mesh position={[0.2, 3.1, 0]}>
          <boxGeometry args={[0.2, 0.7, 2.8]} />
          <meshStandardMaterial color="#3e7cb1" emissive="#0d2a44" />
        </mesh>
      </group>
      <mesh position={[city.x, 5, city.z]}>
        <cylinderGeometry args={[0.05, 0.05, 10]} />
        <meshStandardMaterial color="#ddd" />
      </mesh>
      <mesh position={[city.x + 0.8, 9.3, city.z]}>
        <boxGeometry args={[1.6, 1, 0.05]} />
        <meshStandardMaterial color="#3fa34d" emissive="#103a14" />
      </mesh>
    </group>
  );
}

function DarkCity({ city, ground, defeated }: { city: City; ground: number; defeated: boolean }) {
  const { rect } = city;
  const corners: [number, number][] = [
    [rect.minX, rect.minZ],
    [rect.maxX, rect.minZ],
    [rect.minX, rect.maxZ],
    [rect.maxX, rect.maxZ],
  ];
  return (
    <group position={[0, ground, 0]}>
      <Walls city={city} color="#4f4658" height={3.2} />
      {corners.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 2.4, 0]} castShadow>
            <cylinderGeometry args={[1, 1.2, 4.8, 8]} />
            <meshStandardMaterial color="#3d3547" flatShading />
          </mesh>
          <mesh position={[0, 5.5, 0]} castShadow>
            <coneGeometry args={[1.4, 1.8, 8]} />
            <meshStandardMaterial color="#7a1f2b" flatShading />
          </mesh>
        </group>
      ))}
      <mesh position={[city.x, 4, city.z]} castShadow>
        <boxGeometry args={[4, 8, 4]} />
        <meshStandardMaterial color="#2f2838" flatShading />
      </mesh>
      <mesh position={[city.x, 8.6, city.z]}>
        <octahedronGeometry args={[0.7]} />
        <meshStandardMaterial
          color={defeated ? '#ffffff' : '#ff3048'}
          emissive={defeated ? '#888888' : '#ff0020'}
          emissiveIntensity={1.4}
        />
      </mesh>
      <group position={[city.gate.x + 0.8, 0, city.gate.z]}>
        {[-1.3, 1.3].map((dz) => (
          <mesh key={dz} position={[-0.2, 2, dz]}>
            <boxGeometry args={[0.6, 4, 0.6]} />
            <meshStandardMaterial color="#2a2430" />
          </mesh>
        ))}
        {[-1.3, 1.3].map((dz) => (
          <mesh key={`l${dz}`} position={[-0.6, 3.4, dz]}>
            <sphereGeometry args={[0.18, 8, 8]} />
            <meshStandardMaterial color="#ff5a1f" emissive="#ff3a00" emissiveIntensity={2} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** A sad dinosaur in a cage, made small enough to fit. */
function CaptiveDino({ captive, x, z }: { captive: Captive; x: number; z: number }) {
  const geometry = dinoGeometry(captive.species, captive.color);
  const material = dinoMaterial(captive.color);
  const scale = Math.min(SPECIES[captive.species].size, 0.8);
  return (
    <group position={[x, 0.12, z]} rotation={[0, Math.PI / 2 + x, 0]} scale={scale}>
      <mesh geometry={geometry.body} material={material} castShadow />
      {geometry.legs.map((l, i) => (
        <mesh key={i} geometry={l.geometry} material={material} position={[l.x, l.y, l.z]} />
      ))}
    </group>
  );
}

/** A cage with bars; open, its front bars lie on the ground. */
function Cage({ open, captives }: { open: boolean; captives: Captive[] }) {
  return (
    <group>
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[2.4, 0.12, 2]} />
        <meshStandardMaterial color="#3b3b3b" />
      </mesh>
      <mesh position={[0, 2.05, 0]}>
        <boxGeometry args={[2.4, 0.1, 2]} />
        <meshStandardMaterial color="#3b3b3b" />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => {
        const along = (i % 4) / 3 - 0.5;
        const front = i < 4 ? 1 : -1;
        const down = open && front === 1;
        return (
          <mesh
            key={i}
            position={down ? [along * 2.3, 0.15, 1.9] : [along * 2.3, 1.05, front * 0.95]}
            rotation={down ? [Math.PI / 2, 0, 0] : [0, 0, 0]}
          >
            <cylinderGeometry args={[0.04, 0.04, 2]} />
            <meshStandardMaterial color="#555" metalness={0.7} roughness={0.4} />
          </mesh>
        );
      })}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 1.15, 1.05, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 2]} />
          <meshStandardMaterial color="#555" metalness={0.7} roughness={0.4} />
        </mesh>
      ))}
      {captives.slice(0, 3).map((c, i) => (
        <CaptiveDino key={i} captive={c} x={-0.7 + i * 0.7} z={(i % 2) * 0.3 - 0.15} />
      ))}
    </group>
  );
}

/** A poacher in a dark coat and a black mask. */
export function PoacherBody() {
  return (
    <>
      {[-0.13, 0.13].map((dx) => (
        <mesh key={dx} position={[dx, 0.4, 0]} castShadow>
          <boxGeometry args={[0.18, 0.8, 0.2]} />
          <meshStandardMaterial color="#2b2b30" />
        </mesh>
      ))}
      <mesh position={[0, 1.15, 0]} castShadow>
        <boxGeometry args={[0.6, 0.8, 0.35]} />
        <meshStandardMaterial color="#3a2f3f" flatShading />
      </mesh>
      <mesh position={[0, 1.75, 0]} castShadow>
        <sphereGeometry args={[0.22, 10, 8]} />
        <meshStandardMaterial color="#e0b48c" />
      </mesh>
      <mesh position={[0, 1.83, 0.12]}>
        <boxGeometry args={[0.42, 0.1, 0.06]} />
        <meshStandardMaterial color="#111" />
      </mesh>
      <mesh position={[0, 2.0, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.3, 0.16, 10]} />
        <meshStandardMaterial color="#1d1a20" />
      </mesh>
    </>
  );
}

/** A poacher in a dark coat; when the camp is freed he runs off into the forest. */
function Poacher({ x, z, fleeing }: { x: number; z: number; fleeing: boolean }) {
  const ref = useRef<Group>(null);
  const start = useRef<number | null>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    if (!fleeing) {
      g.position.set(x, 0, z);
      return;
    }
    start.current ??= clock.elapsedTime;
    const t = clock.elapsedTime - start.current;
    g.position.set(x + t * 6, Math.abs(Math.sin(t * 12)) * 0.15, z + t * 2);
    g.rotation.y = Math.atan2(6, 2);
    g.visible = t < 6;
  });
  return (
    <group ref={ref} position={[x, 0, z]}>
      <PoacherBody />
    </group>
  );
}

/**
 * A poachers' camp: tents, a campfire, a cage with captives and two poachers. Once freed,
 * the fire is out, the cage stands open and a green flag flies.
 */
function Camp({
  id,
  ground,
  x,
  z,
  state,
}: {
  id: number;
  ground: number;
  x: number;
  z: number;
  state: CampState;
}) {
  const { freed } = state;
  // The poachers run off only when the camp is freed while the player is here.
  const [wasFreed] = useState(freed);
  return (
    <group position={[x, ground, z]}>
      <mesh position={[0, 1.1, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[1.7, 2.2, 4]} />
        <meshStandardMaterial color="#5b4a3a" flatShading />
      </mesh>
      <mesh position={[-3, 0.9, 2.2]} rotation={[0, 0.3, 0]} castShadow>
        <coneGeometry args={[1.3, 1.8, 4]} />
        <meshStandardMaterial color="#4a3f36" flatShading />
      </mesh>
      <group position={[2.4, 0, 1.2]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, 0.12, 0]} rotation={[0, (i * Math.PI) / 3, Math.PI / 2]}>
            <cylinderGeometry args={[0.08, 0.08, 0.9]} />
            <meshStandardMaterial color="#5a3d22" />
          </mesh>
        ))}
        {!freed && (
          <>
            <mesh position={[0, 0.45, 0]}>
              <coneGeometry args={[0.3, 0.7, 6]} />
              <meshStandardMaterial color="#ffb02e" emissive="#ff6a00" emissiveIntensity={3} />
            </mesh>
            <pointLight position={[0, 1, 0]} color="#ff8a2a" intensity={4} distance={9} />
          </>
        )}
      </group>
      <group position={[-2.2, 0, -2.4]}>
        <Cage open={freed} captives={state.captives} />
      </group>
      <mesh position={[-1.8, 1.6, 0.8]}>
        <cylinderGeometry args={[0.04, 0.04, 3.2]} />
        <meshStandardMaterial color="#ddd" />
      </mesh>
      <mesh position={[-1.35, 2.9, 0.8]}>
        <boxGeometry args={[0.9, 0.6, 0.04]} />
        <meshStandardMaterial
          color={freed ? '#3fa34d' : '#222'}
          emissive={freed ? '#103a14' : '#000'}
        />
      </mesh>
      {[0, 1].map((i) => (
        <mesh key={`c${i}`} position={[-0.6 + i * 1.6, 0.25, 2 + hash(id, i) * 0.4]} castShadow>
          <boxGeometry args={[0.5, 0.5, 0.5]} />
          <meshStandardMaterial color="#8a6034" />
        </mesh>
      ))}
      {!wasFreed && (
        <>
          <Poacher x={3.6} z={0.2} fleeing={freed} />
          <Poacher x={1.2} z={2.6} fleeing={freed} />
        </>
      )}
    </group>
  );
}

/** The last cage, outside the gate of the Dark Town. */
function DarkCage({ world, state }: { world: World; state: CampState }) {
  const at = campCenter(world, 3);
  const x = at.x + 4;
  const ground = world.height(x, at.z);
  const [wasFreed] = useState(state.freed);
  return (
    <group position={[x, ground, at.z]}>
      <Cage open={state.freed} captives={state.captives} />
      {!wasFreed && <Poacher x={2.2} z={-2} fleeing={state.freed} />}
    </group>
  );
}

export function Places({ world, camps }: { world: World; camps: CampScene }) {
  const { home, dark } = world.landmarks;
  const dark3 = camps.camps[3];
  return (
    <group>
      <HomeCity city={home} ground={world.height(home.x, home.z)} />
      <DarkCity city={dark} ground={world.height(dark.x, dark.z)} defeated={camps.won} />
      {dark3 && <DarkCage world={world} state={dark3} />}
      {world.landmarks.camps.map((camp) => {
        const state = camps.camps[camp.id];
        return state ? (
          <Camp
            key={camp.id}
            id={camp.id}
            x={camp.x}
            z={camp.z}
            ground={world.height(camp.x, camp.z)}
            state={state}
          />
        ) : null;
      })}
    </group>
  );
}
