import { buildMasks, type MaskRegion } from './maskBuild';
import { buildNode, type NodeId } from './terrainBuild';

/**
 * Builds land nodes and the plot's maps off the main thread, so walking and flying never wait
 * for the land. The arrays go back as transferables (no copy).
 */
export type WorkerJob = { kind: 'node'; id: NodeId } | { kind: 'masks'; region: MaskRegion };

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
  } else {
    const data = buildMasks(job.region);
    scope.postMessage({ kind: 'masks', data }, [data.ground.buffer, data.water.buffer]);
  }
};
