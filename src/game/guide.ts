import { isPen, ITEM, penFor } from '@/game/farm/catalog';
import { DARK_STARS, farmStats, MAX_STARS, STAR_GOALS } from '@/game/farm/farm';
import { hasRoomFor } from '@/game/farm/layout';
import { farmPlotOf } from '@/game/game';
import { campWay } from '@/game/poachers';
import { ALL_SPECIES } from '@/game/species';
import type { GameState, Species } from '@/game/types';
import { speciesFrom } from '@/game/world3d/biomeMap';
import { habitat } from '@/game/world3d/chunk';
import { FARM_GROW_MAX } from '@/game/world3d/landmarks';
import { msg, type Msg } from '@/i18n/msg';

/**
 * "lives in meadows and forests, from 150 m from home". With a world seed the distance is
 * where its biomes really begin in that world (big biomes can start farther than the kind).
 */
export function habitatText(species: Species, worldSeed?: number): Msg {
  const { biomes } = habitat(species);
  const from = worldSeed === undefined ? habitat(species).from : speciesFrom(worldSeed, species);
  return from > 0 ? msg('ui.habitat', { biomes, dist: from }) : msg('ui.habitat.near', { biomes });
}

/** Kinds the farm does not have yet, the nearest to home first. */
export function missingSpecies(state: GameState): Species[] {
  const housed = new Set(state.dinos.filter((d) => d.pen !== null).map((d) => d.species));
  const from = (s: Species) => speciesFrom(state.worldSeed, s);
  return ALL_SPECIES.filter((s) => !housed.has(s)).sort((a, b) => from(a) - from(b));
}

/** The kind the next goal asks to catch, for the compass; null when the goal is another. */
export function seekSpecies(state: GameState): Species | null {
  const goal = nextGoal(state);
  if (goal.key !== 'guide.species') return null;
  return missingSpecies(state)[0] ?? null;
}

/** The one next thing to do, for the line under the farm stars. */
export function nextGoal(state: GameState): Msg {
  const { stars } = state.farm;
  const { won, dark } = state.poachers;
  if (won && stars >= MAX_STARS) return msg('guide.done');
  if (!won && stars >= DARK_STARS)
    return msg(
      dark === 'gate'
        ? 'guide.dark'
        : dark === 'yard'
          ? 'guide.dark.yard'
          : dark === 'door'
            ? 'guide.dark.door'
            : 'guide.dark.tower',
    );
  if (!state.farm.buildings.some((b) => isPen(b.kind))) {
    const short = ITEM.penPlants.cost.planks - state.planks;
    return short > 0 ? msg('guide.planks', { item: 'penPlants', n: short }) : msg('guide.pen');
  }
  // One of ours was led away at night: it waits in a poachers' cage.
  const camp = state.poachers.camps.findIndex((c) => !c.freed && c.captives.some((x) => x.stolen));
  const stolen = state.poachers.camps[camp]?.captives.find((x) => x.stolen);
  if (stolen) {
    return msg('guide.stolen', { species: stolen.species, ...campWay(state.worldSeed, camp) });
  }
  if (state.dinos.length === 0) return msg('guide.catch');
  // Dinosaurs without a pen do not count for stars: first a home for them.
  const homeless = state.dinos.filter((d) => d.pen === null);
  const first = homeless[0];
  if (first) {
    const item = penFor(first.species);
    if (stars >= ITEM[item].stars) {
      const planks = ITEM[item].cost.planks - state.planks;
      if (planks > 0) return msg('guide.planks', { item, n: planks });
      const short = ITEM[item].cost.metal - state.metal;
      if (short > 0) return msg('guide.metal', { item, n: short });
      if (!hasRoomFor(farmPlotOf(state), state.farm.buildings, item)) {
        return msg(state.farm.grow >= FARM_GROW_MAX ? 'guide.noRoomFull' : 'guide.land', { item });
      }
      return msg('guide.homeless', { n: homeless.length, item });
    }
  }
  const goal = STAR_GOALS.find((g) => g.stars === stars + 1);
  if (!goal) return msg('guide.done');
  const have = farmStats(state);
  const { need } = goal;
  if (have.species < need.species) {
    const species = missingSpecies(state)[0];
    if (species)
      return msg('guide.species', { species, where: habitatText(species, state.worldSeed) });
  }
  if (have.dinos < need.dinos) return msg('guide.dinos', { n: need.dinos - have.dinos });
  if (have.buildings < need.buildings)
    return msg('guide.buildings', { n: need.buildings - have.buildings });
  if (have.visitors < need.visitors) {
    const kassa = state.farm.buildings.some((b) => b.kind === 'kassa');
    if (!kassa && stars >= ITEM.kassa.stars) return msg('guide.kassa');
    return msg('guide.visitors', { n: need.visitors - have.visitors });
  }
  if (have.rare < need.rare) return msg('guide.rare', { n: need.rare - have.rare });
  return msg('guide.happy');
}
