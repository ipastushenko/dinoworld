import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';

import { GradePass } from './grade';

/** Draws the scene through the final colour pass (takes over rendering: priority 1). */
export function Grade({ samples }: { samples: number }) {
  const pass = useMemo(() => new GradePass(samples), [samples]);
  useEffect(
    () => () => {
      pass.dispose();
    },
    [pass],
  );
  useFrame(({ gl, scene, camera }) => {
    pass.render(gl, scene, camera);
  }, 1);
  return null;
}
