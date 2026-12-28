import { useMemo } from 'react';
import { MeshLambertMaterial } from 'three';

import { patchLight } from './jungleLight';
import { archGeometry } from './landmarkShapes';

/** Landmarks to fly to: for now the arch (the volcano is part of the land). */
export function Landmarks() {
  const arch = useMemo(() => archGeometry(), []);
  const rock = useMemo(() => {
    const m = new MeshLambertMaterial({ color: '#8a7a6c' });
    m.onBeforeCompile = (shader) => {
      patchLight(shader, { canopy: false });
    };
    m.customProgramCacheKey = () => 'jungle-rock';
    return m;
  }, []);
  return <mesh geometry={arch} material={rock} />;
}
