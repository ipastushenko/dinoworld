import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';

import { FRAME_BUDGET, frameQueue } from './frameQueue';
import { groundMaterial, type GroundPalette } from './groundMaterial';
import { bakeGroundTextures } from './groundTextures';
import { state } from './jungleState';
import { loadMasks } from './masks';
import { TerrainManager } from './terrainManager';
import { updateShared } from './waterLook';

/** The land (see TerrainManager), its maps and patterns, and the frame's share of main-thread work. */
export function Terrain({ detail, palette }: { detail: number; palette?: GroundPalette }) {
  const gl = useThree((s) => s.gl);
  const material = useMemo(() => groundMaterial(palette), [palette]);
  const manager = useMemo(() => new TerrainManager(material, detail), [material, detail]);

  useEffect(() => {
    manager.start();
    return () => {
      manager.stop();
    };
  }, [manager]);

  useEffect(() => loadMasks(), []);
  useEffect(() => {
    const t = bakeGroundTextures(gl);
    updateShared.textures(t);
    return () => {
      t.detail.dispose();
      t.ripples.dispose();
    };
  }, [gl]);

  useFrame((_, dt) => {
    const v = state.view;
    manager.update(v.x, v.y, v.z, dt);
    updateShared.frame(dt);
    frameQueue.run(FRAME_BUDGET);
  });

  return <primitive object={manager.group} />;
}
