import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';

import { FRAME_BUDGET, frameQueue } from '@/components/jungle/frameQueue';
import { bakeGroundTextures } from '@/components/jungle/groundTextures';
import { updateShared } from '@/components/jungle/waterLook';

import { LandManager } from './landManager';
import { worldGroundMaterial, worldWaterMaterial } from './worldGround';

/**
 * The game's land and water in the new look, around the camera (see LandManager), with the
 * ground's baked patterns and the frame's share of main-thread work.
 */
export function WorldLand({ seed, detail }: { seed: number; detail: number }) {
  const gl = useThree((s) => s.gl);
  const ground = useMemo(() => worldGroundMaterial(), []);
  const water = useMemo(() => worldWaterMaterial(), []);
  const manager = useMemo(
    () => new LandManager(seed, ground, water, detail),
    [seed, ground, water, detail],
  );

  useEffect(() => {
    manager.start();
    return () => {
      manager.stop();
    };
  }, [manager]);

  useEffect(() => {
    const t = bakeGroundTextures(gl);
    updateShared.textures(t);
    return () => {
      t.detail.dispose();
      t.ripples.dispose();
    };
  }, [gl]);

  useFrame(({ camera }, dt) => {
    const p = camera.position;
    manager.update(p.x, p.y, p.z, dt);
    updateShared.frame(dt);
    frameQueue.run(FRAME_BUDGET);
  });

  return <primitive object={manager.group} />;
}
