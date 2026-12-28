import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import { MeshLambertMaterial } from 'three';

import { LAND, WATER_Y } from './jungleLayout';
import { live } from './timeOfDay';

/**
 * All water lies at one level, so one plane covers the river, the stream and the pond: the land
 * hides it everywhere else (drawn after the land, the hidden part costs almost nothing). Stage 2
 * gives it colour by depth, foam and ripples.
 */
export function Water() {
  const material = useMemo(
    () => new MeshLambertMaterial({ color: '#2f7f86', transparent: true, opacity: 0.82 }),
    [],
  );
  useFrame(() => {
    material.color.copy(live.water);
  });
  return (
    <mesh material={material} rotation-x={-Math.PI / 2} position-y={WATER_Y} renderOrder={1}>
      <planeGeometry args={[LAND * 2, LAND * 2]} />
    </mesh>
  );
}
