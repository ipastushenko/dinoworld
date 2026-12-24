import { cellAtPoint, reachableCells } from '@/game/farm/layout';
import { farmPlot } from '@/game/game';
import type { GameState } from '@/game/types';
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
