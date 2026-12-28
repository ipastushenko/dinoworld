import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';

import { Herd, herdRef } from './herd';

/** The dinosaurs living in the jungle scene (see herd.ts). */
export function Dinosaurs() {
  const scene = useThree((s) => s.scene);
  const herd = useMemo(() => new Herd(), []);
  useEffect(() => {
    herdRef.current = herd;
    scene.add(herd.root);
    void herd.load();
    return () => {
      scene.remove(herd.root);
      herd.dispose();
      if (herdRef.current === herd) herdRef.current = null;
    };
  }, [herd, scene]);
  useFrame((root, dt) => {
    herd.update(Math.min(dt, 0.1), root.camera);
  });
  return null;
}
