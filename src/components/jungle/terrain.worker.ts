import { buildCanopy } from './canopy';
import { buildMasks, type MaskRegion } from './maskBuild';
import { KINDS, placePlants } from './placement';
import { buildNode, type NodeId } from './terrainBuild';

/**
 * Builds land nodes, the plot's maps and the plants' layout off the main thread, so walking and flying never wait
 * for the land. The arrays go back as transferables (no copy).
 */
export type WorkerJob =
  { kind: 'node'; id: NodeId } | { kind: 'masks'; region: MaskRegion } | { kind: 'plants' };

interface Scope {
  onmessage: ((e: MessageEvent<WorkerJob>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
}
const scope = self as unknown as Scope;

scope.onmessage = (e) => {
  const job = e.data;
  if (job.kind === 'node') {
    const data = buildNode(job.id);
    scope.postMessage({ kind: 'node', data }, [data.positions.buffer, data.normals.buffer]);
  } else if (job.kind === 'plants') {
    const data = placePlants();
    const canopy = buildCanopy(data.tree);
    scope.postMessage({ kind: 'plants', data, canopy }, [
      ...KINDS.map((k) => data[k].buffer),
      canopy.data.buffer,
      canopy.shafts.buffer,
    ]);
  } else {
    const data = buildMasks(job.region);
    scope.postMessage({ kind: 'masks', data }, [data.ground.buffer, data.water.buffer]);
  }
};
