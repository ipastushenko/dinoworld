import type { ShopItemId } from '@/game/city';
import type { FarmKind } from '@/game/farm/catalog';
import type { PuzzleKind } from '@/game/puzzles';
import type { PersonId } from '@/game/quests';
import type { Role } from '@/game/species';
import type { DinoColor, Species } from '@/game/types';
import type { Biome } from '@/game/world3d/noise';
import type { TextKey } from '@/i18n/en';

export type Lang = 'en' | 'ru' | 'sr';

interface Named {
  name: string;
  about: string;
}

/** Everything a language has to say. */
export interface Dict {
  text: Record<TextKey, string>;
  /**
   * acc: the name after a verb ("catch a …"), ins: after "with" ("a poacher with a …");
   * in Russian and Serbian these are other word forms.
   */
  species: Record<Species, Named & { acc: string; ins: string }>;
  /** A riddle about a species the child has not found yet. */
  riddle: Record<Species, string>;
  /** Biome names as in "lives in {biomes}". */
  biome: Record<Biome, string>;
  color: Record<DinoColor, string>;
  item: Record<FarmKind, Named>;
  job: Record<Role, Named>;
  person: Record<PersonId, string>;
  shop: Record<ShopItemId, Named>;
  puzzle: Record<PuzzleKind, { name: string; goal: string }>;
}
