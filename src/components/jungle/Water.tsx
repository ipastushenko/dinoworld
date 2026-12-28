import { useMemo } from 'react';

import { LAND, WATER_Y } from './jungleLayout';
import { linkWater, waterMaterial } from './waterMaterial';

/**
 * All water lies at one level, so one plane covers the river, the stream and the pond: the land
 * hides it everywhere else (drawn after the land, the hidden part costs almost nothing).
 */
export function Water() {
  const material = useMemo(() => {
    const m = waterMaterial();
    linkWater(m);
    return m;
  }, []);
  return (
    <mesh material={material} rotation-x={-Math.PI / 2} position-y={WATER_Y} renderOrder={1}>
      <planeGeometry args={[LAND * 2, LAND * 2]} />
    </mesh>
  );
}
