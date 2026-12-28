import { useMemo, useRef } from 'react';
import type { Mesh } from 'three';

import type { World } from '@/game/world3d/world';

import { stoneMaterial } from './museumMaterials';
import { facadeGeometry } from './museumShapes';
import { useShadersFirst } from './shadersFirst';

const FACADE_MATERIAL = stoneMaterial(1);

/** The old museum in the valley: only its front and the ruined walls; inside is its own scene. */
export function MuseumFacade({ world }: { world: World }) {
  const m = world.landmarks.museum;
  const ground = useMemo(() => world.height(m.x, m.z), [world, m]);
  const geometry = facadeGeometry(m.w, m.d);
  const ref = useRef<Mesh>(null);
  useShadersFirst(ref);
  return (
    <mesh
      ref={ref}
      name="museum-facade"
      geometry={geometry}
      material={FACADE_MATERIAL}
      position={[m.x, ground, m.z]}
      rotation={[0, Math.atan2(m.face.x, m.face.z), 0]}
      castShadow
      receiveShadow
    />
  );
}
