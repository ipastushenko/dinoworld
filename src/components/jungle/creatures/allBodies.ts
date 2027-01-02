import { CATALOG } from './catalog';
import { BODIES as JUNGLE, type CreatureDesc } from './species';

/**
 * Every baked body: the jungle's own (its three species and their young) and every species of
 * the game from the catalog. Descriptions are made the first time they are asked for.
 */
export type BodyId = string;

export const BODY_IDS: readonly BodyId[] = [
  ...Object.keys(JUNGLE),
  ...Object.keys(CATALOG).filter((id) => !(id in JUNGLE)),
];

const made = new Map<BodyId, CreatureDesc>();

export function bodyOf(id: BodyId): CreatureDesc {
  const hit = made.get(id);
  if (hit) return hit;
  const d = (JUNGLE as Record<string, CreatureDesc | undefined>)[id] ?? CATALOG[id]?.();
  if (!d) throw new Error(`no body ${id}`);
  made.set(id, d);
  return d;
}

/** The body of a species of the game (their names match but for one). */
const RENAMED: Record<string, BodyId> = { argentino: 'argentinosaurus' };
export const bodyIdOf = (species: string): BodyId => RENAMED[species] ?? species;

export const isBody = (id: string | null): id is BodyId => id !== null && BODY_IDS.includes(id);
