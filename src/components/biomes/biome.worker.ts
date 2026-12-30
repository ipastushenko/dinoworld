import type { MaskRegion } from '@/components/jungle/maskBuild';
import { buildNode, type NodeId } from '@/components/jungle/terrainBuild';

import { showcaseWorld } from '../worldLook/stage';

import { buildBiomeMasks } from './biomeMasks';
import { buildBiomeCanopy } from './canopyBuild';
import { scatter } from './scatter';
import { isBiome } from './world';
import { WORLDS } from './worlds';

/**
 * A biome's land worker: the same jobs as the jungle's (land pieces, the maps, the plants), for
 * the biome named in the worker's own name (see kit.makeWorker in BiomePage).
 */
type Job =
  { kind: 'node'; id: NodeId } | { kind: 'masks'; region: MaskRegion } | { kind: 'plants' };

interface Scope {
  name: string;
  onmessage: ((e: MessageEvent<Job>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
}
const scope = self as unknown as Scope;
// A showcase's place: "look:<biome>:<stage radius>" (see worldLook/stage.ts).
const world = scope.name.startsWith('look:')
  ? showcaseWorld(scope.name)
  : isBiome(scope.name)
    ? WORLDS[scope.name]
    : undefined;

scope.onmessage = (e) => {
  if (!world) return;
  const job = e.data;
  if (job.kind === 'node') {
    const data = buildNode(job.id, world.land.sample);
    scope.postMessage({ kind: 'node', data }, [data.positions.buffer, data.normals.buffer]);
  } else if (job.kind === 'masks') {
    const data = buildBiomeMasks(world.land, job.region);
    scope.postMessage({ kind: 'masks', data }, [data.ground.buffer, data.water.buffer]);
  } else {
    const sets = scatter(world.land, world.plants);
    const canopy = buildBiomeCanopy(world, sets);
    scope.postMessage({ kind: 'plants', sets, canopy }, [
      ...Object.values(sets).map((a) => a.buffer),
      canopy.buffer,
    ]);
  }
};
