import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { AdditiveBlending, type Group } from 'three';

import type { FoodSpot, PageSpot } from '@/game/world3d/chunk';
import type { World } from '@/game/world3d/world';

import { hash } from './util';

export function FoodView({ world, food }: { world: World; food: FoodSpot }) {
  const y = world.height(food.x, food.z);
  return food.kind === 'berry' ? (
    <group position={[food.x, y + 0.15, food.z]}>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[Math.cos(i * 2.1) * 0.13, i === 2 ? 0.12 : 0, Math.sin(i * 2.1) * 0.13]}
        >
          <sphereGeometry args={[0.13, 10, 8]} />
          <meshStandardMaterial color="#d6304a" emissive="#4a0010" />
        </mesh>
      ))}
    </group>
  ) : (
    <group
      position={[food.x, y + 0.2, food.z]}
      rotation={[0, hash(food.x, food.z) * 6, Math.PI / 2]}
    >
      <mesh>
        <capsuleGeometry args={[0.16, 0.25, 4, 8]} />
        <meshStandardMaterial color="#a8442c" />
      </mesh>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.25]} />
        <meshStandardMaterial color="#f5f0e0" />
      </mesh>
    </group>
  );
}

export function PageView({ spot, ground }: { spot: PageSpot; ground: number }) {
  const shine = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = shine.current;
    if (!g) return;
    const t = clock.elapsedTime + hash(spot.x, spot.z) * 6;
    g.position.y = 0.45 + Math.sin(t * 1.6) * 0.08;
    g.rotation.y = t * 0.8;
  });
  const turn = hash(spot.z, spot.x) * Math.PI * 2;
  return (
    <group position={[spot.x, ground + 0.03, spot.z]} rotation={[0, turn, 0]}>
      {/* Cover, then two pages lifted a little like an open book. */}
      <mesh position={[0, 0.01, 0]}>
        <boxGeometry args={[0.62, 0.02, 0.44]} />
        <meshStandardMaterial color="#7a4a2a" roughness={0.9} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.15, 0.04, 0]} rotation={[0, 0, side * -0.12]}>
          <boxGeometry args={[0.28, 0.015, 0.4]} />
          <meshStandardMaterial color="#f3ead2" emissive="#6b5a2a" emissiveIntensity={0.25} />
        </mesh>
      ))}
      {[-0.08, 0, 0.08].map((z) => (
        <mesh key={z} position={[0.15, 0.06, z]} rotation={[0, 0, -0.12]}>
          <boxGeometry args={[0.2, 0.002, 0.012]} />
          <meshBasicMaterial color="#8a7a5a" />
        </mesh>
      ))}
      <group ref={shine}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[Math.cos(i * 2.1) * 0.28, i * 0.08, Math.sin(i * 2.1) * 0.28]}>
            <octahedronGeometry args={[0.035]} />
            <meshBasicMaterial
              color="#ffd86b"
              transparent
              opacity={0.85}
              blending={AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
