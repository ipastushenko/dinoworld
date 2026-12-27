import { describe, expect, it } from 'vitest';

import { CHUNK_SIZE, SKELETON_DARTS, type ChunkData } from '@/game/world3d/chunk';
import { createTerrainNoise, type Biome } from '@/game/world3d/noise';
import { createWorld } from '@/game/world3d/world';

const world = createWorld(7919);
const noise = createTerrainNoise(7919);

/**
 * Walks along a line and returns the first place where one land biome meets another, with
 * at least 50 m of the first one before it (no lake or river in between), and not a swamp's
 * edge (that one follows the height).
 */
function findBorder(): { x: number; z: number; from: Biome; to: Biome } {
  const z = 400;
  let prev = noise.biome(-2000, z, world.height(-2000, z));
  let since = -2000;
  for (let x = -2000; x < 2000; x += 1) {
    const b = noise.biome(x, z, world.height(x, z));
    // A swamp ends where the land rises, not with the climate: the mix does not look at that.
    const climate = ![b, prev].some((v) => v === 'lake' || v === 'swamp');
    if (b !== prev && climate && x - since >= 50) return { x, z, from: prev, to: b };
    if (b !== prev) since = x;
    prev = b;
  }
  throw new Error('no border');
}

describe('soft biome borders', () => {
  it('the mix rises towards a border and the other side is the neighbour', () => {
    const border = findBorder();
    const t = (x: number) => noise.biomeMix(x, border.z, world.height(x, border.z));
    const far = t(border.x - 40);
    const near = t(border.x - 1);
    expect(far.t).toBe(0);
    expect(near.t).toBeGreaterThan(0);
    expect(near.t).toBeLessThanOrEqual(0.5);
    expect(near.biome).toBe(border.from);
    expect(near.other).toBe(border.to);
  });

  it('the mix never jumps: neighbouring steps differ only a little', () => {
    const border = findBorder();
    let last = -1;
    for (let x = border.x - 20; x < border.x; x += 0.5) {
      const m = noise.biomeMix(x, border.z, world.height(x, border.z));
      if (last >= 0) expect(Math.abs(m.t - last)).toBeLessThanOrEqual(0.101);
      last = m.t;
    }
  });

  it('the biome for dinosaurs and quests stays exactly where it was', () => {
    for (let i = 0; i < 300; i++) {
      const x = Math.sin(i * 7.1) * 1500;
      const z = Math.cos(i * 3.3) * 1500;
      const h = world.height(x, z);
      expect(noise.biomeMix(x, z, h).biome).toBe(noise.biome(x, z, h));
      expect(world.biome(x, z)).toBe(noise.biome(x, z, h));
    }
  });
});

/** Chunks in a square around a point. */
function chunks(radius: number): ChunkData[] {
  const out: ChunkData[] = [];
  for (let cx = -radius; cx <= radius; cx++) {
    for (let cz = -radius; cz <= radius; cz++) out.push(world.chunk(cx, cz));
  }
  return out;
}

describe('biome marks', () => {
  const all = chunks(14);
  const decor = all.flatMap((c) => c.decor);

  it('each mark stands in its own biome', () => {
    const home: Record<string, Biome[]> = {
      reed: ['swamp'],
      puddle: ['swamp'],
      drift: ['snow'],
      dune: ['desert'],
      skeleton: ['desert'],
      lavaRock: ['volcano'],
      vent: ['volcano'],
      fern: ['jungle', 'swamp'],
      bigLeaf: ['jungle'],
      jungleFlower: ['jungle'],
      boulders: ['rocky'],
      scree: ['rocky'],
      moss: ['rocky', 'pine'],
      alpineFlower: ['rocky'],
      dryBush: ['desert'],
      tumbleweed: ['desert'],
      ripple: ['desert'],
    };
    expect(decor.length).toBeGreaterThan(50);
    for (const d of decor) {
      // Reeds and stones also line the rivers, whatever the biome around.
      const river = noise.river(d.x, d.z);
      if ((d.kind === 'reed' || d.kind === 'boulders') && river) continue;
      if (d.kind === 'jeep' || d.kind === 'wreck') expect(world.biome(d.x, d.z)).not.toBe('lake');
      // A liana hangs on a jungle tree (a tree at the jungle's edge may stand just outside).
      else if (d.kind !== 'liana') expect(home[d.kind]).toContain(world.biome(d.x, d.z));
    }
  });

  it(
    'the jungle, the rocks and the desert have their own plants and stones',
    { timeout: 60_000 },
    () => {
      const kinds = new Set(decor.map((d) => d.kind));
      const far = new Set(chunksFar().flatMap((c) => c.decor.map((d) => d.kind)));
      for (const k of [
        'liana',
        'fern',
        'bigLeaf',
        'jungleFlower',
        'boulders',
        'scree',
        'moss',
        'alpineFlower',
        'dryBush',
        'tumbleweed',
        'ripple',
      ] as const)
        expect(kinds.has(k) || far.has(k), k).toBe(true);
      // Lianas hang on jungle trees.
      for (const c of all)
        for (const d of c.decor)
          if (d.kind === 'liana')
            expect(c.trees.some((t) => t.x === d.x && t.z === d.z)).toBe(true);
    },
  );

  it('marks stay inside their chunk', () => {
    for (const c of all) {
      for (const d of c.decor) {
        expect(Math.floor(d.x / CHUNK_SIZE)).toBe(c.cx);
        expect(Math.floor(d.z / CHUNK_SIZE)).toBe(c.cz);
      }
    }
  });

  // Generates far chunks: slow when the whole suite runs at once.
  it('a skeleton in the desert hides a crate of darts', { timeout: 30_000 }, () => {
    const big = [...all, ...chunksFar()];
    const withBones = big.filter((c) => c.decor.some((d) => d.kind === 'skeleton'));
    expect(withBones.length).toBeGreaterThan(0);
    for (const c of withBones) {
      const bones = c.decor.find((d) => d.kind === 'skeleton');
      const box = c.boxes.find((b) => b.id === `${c.key}/sk`);
      expect(box).toBeDefined();
      expect(box?.darts).toBe(SKELETON_DARTS);
      expect(box?.x).toBe(bones?.x);
    }
  });

  it('the same world gives the same marks again', () => {
    const again = createWorld(7919);
    expect(JSON.stringify(again.chunk(5, -3).decor)).toBe(JSON.stringify(world.chunk(5, -3).decor));
  });
});

function chunksFar(): ChunkData[] {
  const out: ChunkData[] = [];
  for (let cx = -40; cx <= 40; cx += 2) {
    for (let cz = -40; cz <= 40; cz += 2) out.push(world.chunk(cx, cz));
  }
  return out;
}

describe('merging parts', () => {
  it('an empty list gives an empty geometry (a roof with every beam fallen)', async () => {
    const { mergeParts } = await import('@/components/three/mergeParts');
    expect(mergeParts([]).getAttribute('position')).toBeUndefined();
  });
});
