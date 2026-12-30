import { heightAt, PLOT, START } from './jungleLayout';

/**
 * What the shared parts of the scene (the land in pieces, its maps, the camera) need to know
 * about the place they show. The jungle's by default; a biome scene (src/components/biomes) puts
 * its own in with `setKit` before its page is drawn, so the same land, maps and camera serve it.
 */
export interface SceneKit {
  id: string;
  /** A worker that builds this place's land pieces, maps and plants (see terrain.worker.ts). */
  makeWorker: () => Worker;
  heightAt: (x: number, z: number) => number;
  /** Half the size of the plot one may walk or fly over, metres. */
  plot: number;
  start: { x: number; z: number; yaw: number };
  /** How thick the air is on the ground and in flight (FogExp2 density); the jungle's if not given. */
  fog?: readonly [number, number];
}

export const kit: SceneKit = {
  id: 'jungle',
  makeWorker: () => new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' }),
  heightAt,
  plot: PLOT,
  start: START,
};

export function setKit(k: SceneKit): void {
  Object.assign(kit, k);
}
