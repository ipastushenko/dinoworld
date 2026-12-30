import { setHerdPlace } from '@/components/jungle/creatures/herd';
import { newGround } from '@/components/jungle/jungleLayout';
import { state } from '@/components/jungle/jungleState';
import { setKit } from '@/components/jungle/kit';
import { setLooks } from '@/components/jungle/timeOfDay';
import { TOURS, type Stop } from '@/components/jungle/tours';
import { clearTrunks } from '@/components/jungle/trunks';
import { setShallowWater } from '@/components/jungle/waterLook';

import type { BiomeRecipe } from './recipe';

const wetProbe = newGround();

/** The trips for measuring: the path on foot, then circles at 18 and 40 m and a landing. */
function setTours(w: BiomeRecipe['world']): void {
  const p = w.land.path;
  const walk: Stop[] = [];
  if (p)
    for (let i = 0; i < p.xs.length; i += 4)
      walk.push({ x: p.xs[i] ?? 0, z: p.zs[i] ?? 0, mode: 'walk' });
  const circle = (r: number, n: number, flyHeight: number): Stop[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, mode: 'fly' as const, flyHeight };
    });
  const plot = w.land.plot;
  TOURS.walk = walk;
  TOURS.fly = [
    ...circle(plot * 0.5, 12, 18),
    ...circle(plot * 0.8, 10, 40),
    { x: w.start.x, z: w.start.z - 30, mode: 'walk' },
  ];
}

/**
 * Puts the biome's place into the shared parts (land, maps, camera, light, animals). The land
 * worker finds its place by its name: the biome's id, or a showcase's (see worldLook/stage.ts).
 */
export function prepare(r: BiomeRecipe, workerName: string = r.world.id): void {
  const w = r.world;
  setKit({
    id: workerName,
    makeWorker: () =>
      new Worker(new URL('./biome.worker.ts', import.meta.url), {
        type: 'module',
        name: workerName,
      }),
    heightAt: w.land.heightAt,
    plot: w.land.plot,
    start: w.start,
    fog: r.fog,
  });
  setLooks(r.looks);
  setShallowWater(r.shallow);
  setHerdPlace({
    height: w.land.heightAt,
    wet: (x, z) => {
      const g = w.land.sample(x, z, wetProbe);
      return Math.max(0, Math.min(1, 1 - g.water / 4));
    },
  });
  clearTrunks();
  setTours(w);
  Object.assign(state.view, {
    x: w.start.x,
    z: w.start.z,
    y: w.land.heightAt(w.start.x, w.start.z) + 1.7,
    yaw: w.start.yaw,
    pitch: -0.05,
    mode: 'walk',
    air: 0,
  });
  state.ready = false;
}
