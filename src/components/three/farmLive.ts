import type { BuildMode } from '@/game/farm/buildMode';
import type { FarmLink } from '@/game/farm/farm';
import type { FarmBuilding } from '@/game/farm/layout';
import type { Dino, GameState } from '@/game/types';

/** The farm as the 3D loop sees it every frame (kept in a ref by the page). */
export interface FarmLive {
  state: GameState;
  link: FarmLink;
  build: BuildMode | null;
}

export type FarmDinoInfo = Pick<Dino, 'id' | 'species' | 'color' | 'pen' | 'hybrid'> & {
  baby: boolean;
};

/** What the farm scene draws; it only changes when something is built or someone moves in. */
export interface FarmSceneData {
  buildings: FarmBuilding[];
  dinos: FarmDinoInfo[];
  eggs: number;
  /** The dinosaur the hero rides (it is drawn under the hero, not in its pen). */
  riding: FarmDinoInfo | null;
}
