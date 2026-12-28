import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { MeshLambertMaterial } from 'three';

import { FRAME_BUDGET, frameQueue } from './frameQueue';
import { state } from './jungleState';
import { TerrainManager } from './terrainManager';

/** The land (see TerrainManager), and the frame's share of main-thread work. */
export function Terrain({ detail }: { detail: number }) {
  const material = useMemo(() => new MeshLambertMaterial({ vertexColors: true }), []);
  const manager = useMemo(() => new TerrainManager(material, detail), [material, detail]);

  useEffect(() => {
    manager.start();
    return () => {
      manager.stop();
    };
  }, [manager]);

  useFrame((_, dt) => {
    const v = state.view;
    manager.update(v.x, v.y, v.z, dt);
    frameQueue.run(FRAME_BUDGET);
  });

  return <primitive object={manager.group} />;
}
