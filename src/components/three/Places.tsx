import type { Camp as CampSpot, City } from '@/game/world3d/landmarks';
import type { World } from '@/game/world3d/world';

import { hash } from './util';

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

/** A poachers' camp: tents, a campfire and a cage. Freeing it comes in a later stage. */
function Camp({ camp, ground }: { camp: CampSpot; ground: number }) {
  return (
    <group position={[camp.x, ground, camp.z]}>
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
        <mesh position={[0, 0.45, 0]}>
          <coneGeometry args={[0.3, 0.7, 6]} />
          <meshStandardMaterial color="#ffb02e" emissive="#ff6a00" emissiveIntensity={3} />
        </mesh>
        <pointLight position={[0, 1, 0]} color="#ff8a2a" intensity={4} distance={9} />
      </group>
      {/* A cage with bars */}
      <group position={[-2.2, 0, -2.4]}>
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
          return (
            <mesh key={i} position={[along * 2.3, 1.05, front * 0.95]}>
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
      </group>
      <mesh position={[-1.8, 1.6, 0.8]}>
        <cylinderGeometry args={[0.04, 0.04, 3.2]} />
        <meshStandardMaterial color="#ddd" />
      </mesh>
      <mesh position={[-1.35, 2.9, 0.8]}>
        <boxGeometry args={[0.9, 0.6, 0.04]} />
        <meshStandardMaterial color="#222" />
      </mesh>
      {[0, 1].map((i) => (
        <mesh
          key={`c${i}`}
          position={[-0.6 + i * 1.6, 0.25, 2 + hash(camp.id, i) * 0.4]}
          castShadow
        >
          <boxGeometry args={[0.5, 0.5, 0.5]} />
          <meshStandardMaterial color="#8a6034" />
        </mesh>
      ))}
    </group>
  );
}

export function Places({ world }: { world: World }) {
  const { home, dark, camps } = world.landmarks;
  return (
    <group>
      <HomeCity city={home} ground={world.height(home.x, home.z)} />
      <DarkCity city={dark} ground={world.height(dark.x, dark.z)} defeated={false} />
      {camps.map((camp) => (
        <Camp key={camp.id} camp={camp} ground={world.height(camp.x, camp.z)} />
      ))}
    </group>
  );
}
