import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { MeshBasicMaterial, MeshStandardMaterial, type Group } from 'three';

import { museumPlan } from '@/game/museumLayout';
import type { World } from '@/game/world3d/world';

import { facadeGrowthGeometry, flameGeometry, growthGeometry } from './museumDecay';
import { flameMaterial, growthMaterial, stoneMaterial } from './museumMaterials';
import {
  facadeGeometry,
  frontTorches,
  frontTorchGeometry,
  museumGeometry,
  vestibuleGeometry,
} from './museumShapes';
import { useShadersFirst } from './shadersFirst';
import { skeletonSize } from './skeletonShapes';

const FACADE_MATERIAL = stoneMaterial(1);
const HALL_MATERIAL = new MeshBasicMaterial({ vertexColors: true });
const IRON_MATERIAL = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
const FLAME_MATERIAL = flameMaterial();
const GROWTH_MATERIAL = growthMaterial();

/**
 * The old museum in the valley: only its front and the ruined walls, and through the door the
 * warm lit hall going in, with a torch burning on each side of it; inside is its own scene.
 * `rich`: the torches' sparks and smoke (not on the plainest graphics).
 */
export function MuseumFacade({ world, rich }: { world: World; rich: boolean }) {
  const m = world.landmarks.museum;
  const ground = useMemo(() => world.height(m.x, m.z), [world, m]);
  const geometry = facadeGeometry(m.w, m.d);
  const hall = vestibuleGeometry(m.d);
  const holders = frontTorchGeometry(m.d);
  const flames = useMemo(() => flameGeometry(frontTorches(m.d)), [m.d]);
  const ivy = useMemo(() => facadeGrowthGeometry(m.w, m.d), [m.w, m.d]);
  const ref = useRef<Group>(null);
  useShadersFirst(ref);
  // The halls inside are built ahead when the hero comes near (a piece every half second),
  // so the door opens at once.
  const ahead = useRef([
    () => museumGeometry(museumPlan(skeletonSize)),
    () => growthGeometry(museumPlan(skeletonSize), true),
    () => growthGeometry(museumPlan(skeletonSize), false),
  ]);
  const nextBuild = useRef(0);
  useFrame((state) => {
    const u = FLAME_MATERIAL.uniforms.uTime;
    if (u) u.value = state.clock.elapsedTime;
    // Sparks and smoke only above the plainest graphics.
    const r = FLAME_MATERIAL.uniforms.uRich;
    if (r) r.value = rich ? 1 : 0;
    const t = state.clock.elapsedTime;
    if (ahead.current.length === 0 || t < nextBuild.current) return;
    const cam = state.camera.position;
    if (Math.hypot(cam.x - m.x, cam.z - m.z) > 110) return;
    nextBuild.current = t + 0.5;
    ahead.current.shift()?.();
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
      <mesh geometry={flames} material={FLAME_MATERIAL} renderOrder={4} frustumCulled={false} />
    </group>
  );
}
