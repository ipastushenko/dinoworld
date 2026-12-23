import { costText, ITEM, type FarmKind } from '@/game/farm/catalog';
import {
  buildingAhead,
  placementProblem,
  PROBLEM_KEY,
  spotAhead,
  type FarmBuilding,
  type Rot,
  type Spot,
} from '@/game/farm/layout';
import type { GameState } from '@/game/types';
import type { Vec2 } from '@/game/world3d/geometry';
import type { FarmPlot } from '@/game/world3d/landmarks';
import { msg, type Msg } from '@/i18n/msg';

/** B on the keyboard: what the player is about to build (or 'remove' to take things away). */
export interface BuildMode {
  kind: FarmKind | 'remove';
  rot: Rot;
}

export interface BuildPreview {
  ok: boolean;
  text: Msg;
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
      return { ok: false, text: msg('build.removeWhat'), spot: null, target };
    }
    const item = ITEM[target.kind];
    return {
      ok: true,
      text: msg('build.remove', { item: target.kind, cost: costText(item.cost) }),
      spot: null,
      target,
    };
  }
  const item = ITEM[mode.kind];
  const spot = spotAhead(plot, mode.kind, mode.rot, hero);
  const fail = (text: Msg): BuildPreview => ({ ok: false, text, spot, target: null });
  if (state.farm.stars < item.stars) return fail(msg('build.locked', { stars: item.stars }));
  const problem = placementProblem(plot, state.farm.buildings, spot, hero);
  if (problem) return fail(msg(PROBLEM_KEY[problem]));
  const { cost } = item;
  if (state.coins < cost.coins || state.planks < cost.planks || state.metal < cost.metal) {
    return fail(msg('build.noMoney', { cost: costText(cost) }));
  }
  return {
    ok: true,
    text: msg('build.build', { item: mode.kind, cost: costText(cost) }),
    spot,
    target: null,
  };
}
