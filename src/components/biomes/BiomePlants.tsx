import { useFrame } from '@react-three/fiber';
import { useEffect, useState } from 'react';

import { frameQueue } from '@/components/jungle/frameQueue';
import { setCanopy } from '@/components/jungle/jungleLight';
import { kit } from '@/components/jungle/kit';
import { addCanopy, addTrunk } from '@/components/jungle/trunks';

import { biomePlantsState } from './biomeState';
import { PlantField, type KindDraw } from './plantField';
import { STRIDE } from './scatter';
import type { BiomeWorld } from './world';

/** A biome's plants: laid out in its worker, drawn by a PlantField. */
export function BiomePlants({ kinds, world }: { kinds: () => KindDraw[]; world: BiomeWorld }) {
  const [field, setField] = useState<PlantField | null>(null);

  useEffect(() => {
    let made: PlantField | null = null;
    const w = kit.makeWorker();
    w.onmessage = (
      e: MessageEvent<{ kind: 'plants'; sets: Record<string, Float32Array>; canopy: Uint8Array }>,
    ) => {
      const { sets, canopy } = e.data;
      const ks = kinds();
      for (const p of world.plants) {
        const set = sets[p.name];
        if (!p.solid || !set) continue;
        for (let i = 0; i < set.length; i += STRIDE) {
          const x = set[i] ?? 0;
          const z = set[i + 2] ?? 0;
          const size = set[i + 4] ?? 1;
          addTrunk(x, z, p.solid.r * size);
          addCanopy(x, z, (set[i + 1] ?? 0) + p.solid.top * size, p.solid.spread * size);
        }
      }
      setCanopy(canopy);
      frameQueue.push(() => {
        made = new PlantField(ks, sets);
        setField(made);
        biomePlantsState.ready = true;
      });
      w.terminate();
    };
    w.postMessage({ kind: 'plants' });
    return () => {
      w.terminate();
      made?.dispose();
      biomePlantsState.ready = false;
    };
  }, [kinds, world]);

  useFrame((root, dt) => {
    // How high the eye is over the ground (not the mode): low flight still shows the grass.
    const c = root.camera.position;
    const air = Math.min(1, Math.max(0, (c.y - kit.heightAt(c.x, c.z) - 6) / 12));
    field?.update(root.camera, dt, air);
  });

  return field ? <primitive object={field.group} /> : null;
}
