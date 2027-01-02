import { createWorld, type World } from '@/game/world3d/world';

import { buildLand } from './landBuild';
import type { LandId } from './landNodes';

/**
 * The game's land worker: it makes the game's world from its seed (the same heights, biomes
 * and roads as the game), then builds land pieces off the main thread. The arrays go back as
 * transferables.
 */
export type LandJob = { kind: 'init'; seed: number } | { kind: 'node'; id: LandId };

interface Scope {
  onmessage: ((e: MessageEvent<LandJob>) => void) | null;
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
  const data = buildLand(world, job.id);
  const transfer: Transferable[] = [
    data.positions.buffer,
    data.normals.buffer,
    data.mask.buffer,
    data.biome.buffer,
  ];
  if (data.water)
    transfer.push(data.water.positions.buffer, data.water.depth.buffer, data.water.index.buffer);
  scope.postMessage({ kind: 'node', data }, transfer);
};
