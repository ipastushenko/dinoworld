import { useMemo } from 'react';
import { MeshLambertMaterial } from 'three';

import { archGeometry } from './landmarkShapes';

/** Landmarks to fly to: for now the arch (the volcano is part of the land). */
export function Landmarks() {
  const arch = useMemo(() => archGeometry(), []);
  const rock = useMemo(() => new MeshLambertMaterial({ color: '#8a7a6c' }), []);
  return <mesh geometry={arch} material={rock} />;
}
