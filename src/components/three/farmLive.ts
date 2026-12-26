import type { BuildMode } from '@/game/farm/buildMode';
import { farmDinoSpots, NO_FARM, type FarmLink } from '@/game/farm/farm';
import type { FarmBuilding } from '@/game/farm/layout';
import type { Outfit } from '@/game/outfit';
import type { Dino, GameState } from '@/game/types';
import type { Vec2 } from '@/game/world3d/geometry';
import type { FarmPlot } from '@/game/world3d/landmarks';

/** The farm as the 3D loop sees it every frame (kept in a ref by the page). */
export interface FarmLive {
  state: GameState;
  link: FarmLink;
  /** The farm as big as it has grown. */
  plot: FarmPlot;
  build: BuildMode | null;
  /** Where each farm dinosaur strolls right now (the 3D farm writes it every frame). */
  dinoPos: Map<number, Vec2>;
}

/** The farm's things to use with E, and the strolling dinosaurs too. */
export function liveLink(live: FarmLive | null): FarmLink {
  if (!live) return NO_FARM;
  return { ...live.link, spots: [...live.link.spots, ...farmDinoSpots(live.state, live.dinoPos)] };
}

export type FarmDinoInfo = Pick<Dino, 'id' | 'species' | 'color' | 'pen' | 'hybrid'> & {
  baby: boolean;
};

/** What the farm scene draws; it only changes when something is built or someone moves in. */
export interface FarmSceneData {
  plot: FarmPlot;
  buildings: FarmBuilding[];
  dinos: FarmDinoInfo[];
  eggs: number;
  /** The dinosaur the hero rides (it is drawn under the hero, not in its pen). */
  riding: FarmDinoInfo | null;
  /** The farm dinosaur walking along with the hero, if any (see buddy.ts). */
  buddy: FarmDinoInfo | null;
  /** What the hero wears (drawn with the hero). */
  outfit: Outfit;
}
