import { buildNode, type NodeId } from './terrainBuild';

/**
 * Builds land nodes off the main thread, so walking and flying never wait for the land. The
 * arrays go back as transferables (no copy).
 */
interface Scope {
  onmessage: ((e: MessageEvent<NodeId>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
}
const scope = self as unknown as Scope;

scope.onmessage = (e) => {
  const data = buildNode(e.data);
  scope.postMessage(data, [data.positions.buffer, data.normals.buffer, data.colors.buffer]);
};
