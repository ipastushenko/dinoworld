import { bakeCreature } from './bake';
import { packCreature } from './creatureFile';
import { SPECIES, SPECIES_IDS, type SpeciesId } from './species';

/**
 * Bakes the jungle dinosaurs' bodies into src/assets/creatures/<id>.bin. Not part of the game:
 * run in the web container with `node scripts/bake-creatures.mjs [trex diplodocus ptero]`
 * (it loads this file through Vite). Bake again whenever a species' shape changes in
 * species.ts; tests/jungleCreatures.test.ts catches a stale file.
 */
export interface BakeIo {
  mkdir: (path: string) => void;
  write: (path: string, data: Uint8Array) => void;
  log: (line: string) => void;
}

export function bakeAll(args: string[], io: BakeIo): void {
  const ids = (args.length ? args : SPECIES_IDS) as SpeciesId[];
  io.mkdir('src/assets/creatures');
  for (const id of ids) {
    const t0 = performance.now();
    const baked = bakeCreature(SPECIES[id]);
    const buf = packCreature(baked);
    io.write(`src/assets/creatures/${id}.bin`, new Uint8Array(buf));
    const tris = (m: { index: Uint32Array }) => m.index.length / 3;
    io.log(
      `${id}: near ${tris(baked.near)} tris, far ${tris(baked.far)}, ivory ${tris(baked.ivory)}; ` +
        `${(buf.byteLength / 1024).toFixed(0)} kB; ${((performance.now() - t0) / 1000).toFixed(1)} s`,
    );
  }
}
