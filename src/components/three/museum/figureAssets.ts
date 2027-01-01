/** The bodies of the museum's figures: each species loaded once for the whole museum. */
import { loadCreature, type CreatureAsset } from '@/components/jungle/creatures/creatureAsset';
import type { Species } from '@/game/types';

const assets = new Map<Species, Promise<CreatureAsset>>();
/** A species' body, loaded once for the whole museum. */
export function figureAsset(s: Species): Promise<CreatureAsset> {
  let p = assets.get(s);
  if (!p) {
    p = loadCreature(s);
    assets.set(s, p);
  }
  return p;
}
