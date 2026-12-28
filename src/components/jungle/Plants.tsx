import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { MeshLambertMaterial } from 'three';

import { giantTree } from './giantTree';
import { patchLight } from './jungleLight';
import { state } from './jungleState';
import { PlantHolder } from './plantManager';
import { plantMaterial } from './plantMaterial';

/** The jungle's plants (see PlantManager) and the giant tree by the clearing. */
export function Plants() {
  const camera = useThree((s) => s.camera);
  const holder = useMemo(() => new PlantHolder(), []);
  useEffect(() => holder.load(), [holder]);
  useFrame((_, dt) => {
    holder.update(camera, state.view.air, dt);
  });
  return (
    <>
      <primitive object={holder.group} />
      <GiantTree />
    </>
  );
}

function GiantTree() {
  const parts = useMemo(() => giantTree(), []);
  const bark = useMemo(() => {
    const m = new MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = (shader) => {
      patchLight(shader, { canopy: true });
    };
    m.customProgramCacheKey = () => 'jungle-giant-bark';
    return m;
  }, []);
  const leaves = useMemo(
    () =>
      plantMaterial({
        key: 'giant',
        canopy: false,
        wind: 0.35,
        windHeight: 50,
        flutter: 0.04,
        doubleSide: true,
      }).material,
    [],
  );
  useEffect(
    () => () => {
      parts.bark.dispose();
      parts.leaves.dispose();
      bark.dispose();
      leaves.dispose();
    },
    [parts, bark, leaves],
  );
  return (
    <>
      <mesh geometry={parts.bark} material={bark} renderOrder={-0.6} />
      <mesh geometry={parts.leaves} material={leaves} renderOrder={-0.6} />
    </>
  );
}
