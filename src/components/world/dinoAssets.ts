import { bodyIdOf } from '@/components/jungle/creatures/allBodies';
import { loadCreature, type CreatureAsset } from '@/components/jungle/creatures/creatureAsset';
import { SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import { BODY_SIZE } from '@/game/world3d/bodySize';

/** The bodies of the game's dinosaurs, loaded once, all of them, when the world opens. */
export const dinoAssets = {
  loaded: 0,
  total: Object.keys(SPECIES).length,
  /** Every body is here (the world waits for it before it counts as ready). */
  settled: false,
  failed: [] as string[],
  bodies: new Map<Species, CreatureAsset>(),
  /** The young bodies some species have of their own (others are their parents, smaller). */
  young: new Map<Species, CreatureAsset>(),
};

/** Species with a baked young body. */
const YOUNG: readonly Species[] = ['trex', 'diplodocus'];

let started: Promise<void> | null = null;

/**
 * Loads every species' body (the young bodies too) before the world counts as ready, so no
 * dinosaur ever appears late or changes its look when it comes close.
 */
export function loadDinoAssets(): Promise<void> {
  if (started) return started;
  dinoAssets.total = Object.keys(SPECIES).length + YOUNG.length;
  const young = YOUNG.map((s) =>
    loadCreature(`${s}-young`)
      .then((a) => {
        dinoAssets.young.set(s, a);
      })
      .catch((e: unknown) => {
        dinoAssets.failed.push(`${s}-young: ${String(e)}`);
      })
      .finally(() => {
        dinoAssets.loaded++;
      }),
  );
  started = Promise.all([
    ...young,
    ...(Object.keys(SPECIES) as Species[]).map((s) =>
      loadCreature(bodyIdOf(s))
        .then((a) => {
          dinoAssets.bodies.set(s, a);
        })
        .catch((e: unknown) => {
          dinoAssets.failed.push(`${s}: ${String(e)}`);
        })
        .finally(() => {
          dinoAssets.loaded++;
        }),
    ),
  ]).then(() => {
    dinoAssets.settled = true;
  });
  return started;
}

/** What a dinosaur drawn by its parent does now (the parent moves and turns the group). */
export interface DinoMotion {
  /** m/s over the ground (the legs step to it). */
  speed: number;
  mode: 'stand' | 'walk' | 'sleep' | 'eat' | 'cheer' | 'fly' | 'swim';
  /** In flight: the body's height in its group (default 0.8 of its height). */
  airY?: number;
}

/** How much a body is scaled to fit (the young without a body of their own; a pen). */
export function bodyScale(species: Species, baby: boolean, fit?: number): number {
  const own = baby && dinoAssets.young.has(species);
  let k = baby && !own ? 0.55 : 1;
  const length = BODY_SIZE[species].length * (baby ? 0.5 : 1);
  if (fit && length * k > fit) k *= fit / (length * k);
  return k;
}

/** The top of the body over its feet, metres (for the marks over the head). */
export function bodyTop(species: Species, baby: boolean, fit?: number): number {
  const own = baby && dinoAssets.young.has(species) ? 0.5 : 1;
  return BODY_SIZE[species].height * own * bodyScale(species, baby, fit);
}
