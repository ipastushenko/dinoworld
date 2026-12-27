import { cellAtPoint, reachableCells } from '@/game/farm/layout';
import { farmPlot } from '@/game/game';
import { LAND_VERSION } from '@/game/save';
import type { GameState } from '@/game/types';
import { createLandmarks } from '@/game/world3d/landmarks';
import type { SimState } from '@/game/world3d/sim';

/**
 * A game saved with the hero shut in among farm buildings (older versions let that happen):
 * the hero steps out at the farm entrance.
 */
export function rescueHero(game: GameState, sim: SimState): SimState {
  const plot = farmPlot(game.worldSeed);
  const at = cellAtPoint(plot, sim.hero);
  if (reachableCells(plot, game.farm.buildings)(at.i, at.j)) return sim;
  const { entrance } = plot;
  const out = {
    x: entrance.x + (entrance.x - plot.x) * 0.15,
    z: entrance.z + (entrance.z - plot.z) * 0.15,
  };
  return { ...sim, hero: { ...sim.hero, x: out.x, z: out.z } };
}

/**
 * A save made before the land changed (see LAND_VERSION): where the hero stood may now be a
 * lake or a mountain, so the hero starts again by the research camp's gate. The farm, the
 * backpack, the diary and the dinosaurs stay as they were.
 */
export function rescueFromOldLand(
  game: GameState,
  sim: SimState,
  land: number | undefined,
): SimState {
  if (land === LAND_VERSION) return sim;
  const { gate } = createLandmarks(game.worldSeed).home;
  return { ...sim, hero: { ...sim.hero, x: gate.x + 9, z: gate.z, angle: Math.PI / 2 } };
}
