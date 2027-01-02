import { createWorld, type World } from '@/game/world3d/world';

import { buildCover, buildPlants } from './plantBuild';

/**
 * The game's plant worker: the game's world from its seed, then the plants of the chunks asked
 * for (the trees, rocks and marks, or the thick ground cover near the hero).
 */
export type PlantJob =
  { kind: 'init'; seed: number } | { kind: 'chunk'; cx: number; cz: number; cover: boolean };

interface Scope {
  onmessage: ((e: MessageEvent<PlantJob>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
}
const scope = self as unknown as Scope;
let world: World | null = null;

scope.onmessage = (e) => {
  const job = e.data;
  if (job.kind === 'init') {
    world = createWorld(job.seed);
    return;
  }
  if (!world) return;
  const data = job.cover ? buildCover(world, job.cx, job.cz) : buildPlants(world, job.cx, job.cz);
  scope.postMessage(
    { kind: 'plants', data },
    Object.values(data.sets).map((a) => a.buffer),
  );
};
