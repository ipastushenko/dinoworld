import { costText, ITEM, type FarmKind } from '@/game/farm/catalog';
import {
  buildingAhead,
  placementProblem,
  PROBLEM_TEXT,
  spotAhead,
  type FarmBuilding,
  type Rot,
  type Spot,
} from '@/game/farm/layout';
import type { GameState } from '@/game/types';
import type { Vec2 } from '@/game/world3d/geometry';
import type { FarmPlot } from '@/game/world3d/landmarks';

/** B on the keyboard: what the player is about to build (or 'remove' to take things away). */
export interface BuildMode {
  kind: FarmKind | 'remove';
  rot: Rot;
}

export interface BuildPreview {
  ok: boolean;
  text: string;
  /** Where the new building would stand. */
  spot: Spot | null;
  /** The building that would be taken away. */
  target: FarmBuilding | null;
}

type Hero = Vec2 & { angle: number };

/** What pressing E would do right now, and whether it is possible. */
export function previewBuild(
  state: GameState,
  plot: FarmPlot,
  mode: BuildMode,
  hero: Hero,
): BuildPreview {
  if (mode.kind === 'remove') {
    const target = buildingAhead(plot, state.farm.buildings, hero);
    if (!target) {
      return { ok: false, text: 'Подойди к постройке, которую хочешь убрать', spot: null, target };
    }
    const item = ITEM[target.kind];
    return {
      ok: true,
      text: `E — убрать ${item.emoji} ${item.name} (вернётся ${costText(item.cost)})`,
      spot: null,
      target,
    };
  }
  const item = ITEM[mode.kind];
  const spot = spotAhead(plot, mode.kind, mode.rot, hero);
  const fail = (text: string): BuildPreview => ({ ok: false, text, spot, target: null });
  if (state.farm.stars < item.stars) return fail(`Откроется, когда у фермы будет ${item.stars} ⭐`);
  const problem = placementProblem(plot, state.farm.buildings, spot, hero);
  if (problem) return fail(PROBLEM_TEXT[problem]);
  const { cost } = item;
  if (state.coins < cost.coins || state.planks < cost.planks || state.metal < cost.metal) {
    return fail(`Не хватает: нужно ${costText(cost)}`);
  }
  return {
    ok: true,
    text: `E — построить ${item.emoji} ${item.name} (${costText(cost)})`,
    spot,
    target: null,
  };
}
