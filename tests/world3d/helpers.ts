import type { Building, ChunkData } from '@/game/world3d/chunk';
import type { World } from '@/game/world3d/world';

/** All chunks in a square of (2r+1)² chunks around the world centre. */
export function chunksAround(world: World, r: number): ChunkData[] {
  const out: ChunkData[] = [];
  for (let cx = -r; cx <= r; cx++) for (let cz = -r; cz <= r; cz++) out.push(world.chunk(cx, cz));
  return out;
}

export function findBuilding(
  world: World,
  kind: Building['kind'],
  r = 6,
): { chunk: ChunkData; building: Building } {
  for (const chunk of chunksAround(world, r)) {
    const building = chunk.buildings.find((b) => b.kind === kind);
    if (building) return { chunk, building };
  }
  throw new Error(`no ${kind} found`);
}
