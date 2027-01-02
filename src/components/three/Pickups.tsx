import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { AdditiveBlending, type Group } from 'three';

import { propShapes } from '@/components/towns/props';
import { townMaterial } from '@/components/towns/townMaterial';
import type { FoodSpot, PageSpot } from '@/game/world3d/chunk';
import type { World } from '@/game/world3d/world';

import { hash } from './util';

const propMaterial = townMaterial('props');

/** Food in the wild: a sprig of red berries, or a meaty bone. */
export function FoodView({ world, food }: { world: World; food: FoodSpot }) {
  const y = world.height(food.x, food.z);
  const shapes = propShapes();
  return (
    <mesh
      geometry={food.kind === 'berry' ? shapes.berries : shapes.meat}
      material={propMaterial}
      position={[food.x, y, food.z]}
      rotation={[0, hash(food.x, food.z) * 6, 0]}
      castShadow
    />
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
      {/* An open book: the cover and two pages lifted, with lines of writing. */}
      <mesh geometry={propShapes().page} material={propMaterial} castShadow />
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
