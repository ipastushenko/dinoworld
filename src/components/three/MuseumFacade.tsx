import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { MeshBasicMaterial, MeshStandardMaterial, type Group } from 'three';

import type { World } from '@/game/world3d/world';

import { facadeGrowthGeometry, flameGeometry } from './museumDecay';
import { flameMaterial, growthMaterial, stoneMaterial } from './museumMaterials';
import {
  facadeGeometry,
  frontTorches,
  frontTorchGeometry,
  vestibuleGeometry,
} from './museumShapes';
import { useShadersFirst } from './shadersFirst';

const FACADE_MATERIAL = stoneMaterial(1);
const HALL_MATERIAL = new MeshBasicMaterial({ vertexColors: true });
const IRON_MATERIAL = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
const FLAME_MATERIAL = flameMaterial();
const GROWTH_MATERIAL = growthMaterial();

/**
 * The old museum in the valley: only its front and the ruined walls, and through the door the
 * warm lit hall going in, with a torch burning on each side of it; inside is its own scene.
 */
export function MuseumFacade({ world }: { world: World }) {
  const m = world.landmarks.museum;
  const ground = useMemo(() => world.height(m.x, m.z), [world, m]);
  const geometry = facadeGeometry(m.w, m.d);
  const hall = vestibuleGeometry(m.d);
  const holders = frontTorchGeometry(m.d);
  const flames = useMemo(() => flameGeometry(frontTorches(m.d)), [m.d]);
  const ivy = useMemo(() => facadeGrowthGeometry(m.w, m.d), [m.w, m.d]);
  const ref = useRef<Group>(null);
  useShadersFirst(ref);
  useFrame((state) => {
    const u = FLAME_MATERIAL.uniforms.uTime;
    if (u) u.value = state.clock.elapsedTime;
  });
  return (
    <group
      ref={ref}
      position={[m.x, ground, m.z]}
      rotation={[0, Math.atan2(m.face.x, m.face.z), 0]}
    >
      <mesh
        name="museum-facade"
        geometry={geometry}
        material={FACADE_MATERIAL}
        castShadow
        receiveShadow
      />
      <mesh geometry={hall} material={HALL_MATERIAL} />
      <mesh geometry={ivy} material={GROWTH_MATERIAL} castShadow />
      <mesh geometry={holders} material={IRON_MATERIAL} castShadow />
      <mesh geometry={flames} material={FLAME_MATERIAL} renderOrder={4} />
    </group>
  );
}
