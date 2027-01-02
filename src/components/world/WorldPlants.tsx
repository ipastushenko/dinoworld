import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';

import type { World } from '@/game/world3d/world';

import { worldPlantKinds } from './plantKinds';
import { PlantStream } from './plantStream';

/**
 * The game's trees, stones, bushes and ground cover in the new look, streamed around the camera
 * (PlantStream). All the kinds are made at the start (the models load upfront).
 */
const WARM_FRAMES = 4;

export function WorldPlants({ world, view }: { world: World; view: number }) {
  const kinds = useMemo(() => worldPlantKinds(), []);
  const stream = useMemo(() => new PlantStream(world.seed, kinds, view), [world, kinds, view]);
  const last = useRef({ x: 0, z: 0, vx: 0, vz: 0, first: true });
  // The first frames draw one tiny copy of every kind, to build all their shaders then; again
  // after the plants are made anew (another view: the graphics level changed).
  const warming = useRef(WARM_FRAMES);

  useEffect(() => {
    warming.current = WARM_FRAMES;
    stream.start();
    return () => {
      stream.stop();
    };
  }, [stream]);

  useFrame(({ camera }, dt) => {
    const c = camera.position;
    const l = last.current;
    if (l.first) {
      l.first = false;
    } else {
      const k = Math.min(1, dt * 3);
      l.vx += ((c.x - l.x) / Math.max(dt, 1e-3) - l.vx) * k;
      l.vz += ((c.z - l.z) / Math.max(dt, 1e-3) - l.vz) * k;
      // A jump (a teleport) is not a speed.
      if (l.vx * l.vx + l.vz * l.vz > 200 * 200) l.vx = l.vz = 0;
    }
    l.x = c.x;
    l.z = c.z;
    // How high the eye is over the ground: low flight still shows the grass.
    const air = Math.min(1, Math.max(0, (c.y - world.height(c.x, c.z) - 6) / 12));
    if (warming.current > 0) {
      warming.current--;
      stream.warm(warming.current > 0);
    }
    stream.update(camera, dt, air, l.vx, l.vz);
  });

  return <primitive object={stream.group} />;
}
