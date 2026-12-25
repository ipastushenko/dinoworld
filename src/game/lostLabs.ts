/**
 * The flasks of lost labs: E opens a hard puzzle; solving it wakes the rare dinosaur asleep in
 * the flask, which joins the farm as a baby and the Dinopedia. Each flask opens once.
 */
import { refreshFarm } from '@/game/farm/farm';
import { LAB_COLOR_CHANCE, LAB_COLORS } from '@/game/lab';
import { recordDino } from '@/game/nest';
import { newPuzzle } from '@/game/puzzles';
import { pick, type Rng } from '@/game/rng';
import type { Dino, DinoColor, GameState, Species } from '@/game/types';
import { flaskKinds, type FlaskPuzzle } from '@/game/world3d/labs';
import type { Biome } from '@/game/world3d/noise';
import { msg } from '@/i18n/msg';

export interface FlaskInfo {
  id: string;
  biome: Biome;
  puzzle: FlaskPuzzle;
}

/** Flasks of lost labs already opened. */
export type OpenedFlasks = Record<string, true>;

/** E at a flask: its puzzle opens (a used flask only says so). */
export function openFlask(state: GameState, flask: FlaskInfo, rng: Rng): GameState {
  if (state.flasks[flask.id]) return { ...state, message: msg('msg.flask.empty') };
  return {
    ...state,
    field: {
      goal: { kind: 'flask', id: flask.id, biome: flask.biome },
      puzzle: newPuzzle(flask.puzzle, 'hard', rng),
    },
    message: msg('msg.flask.found'),
  };
}

/** Which rare kind sleeps in this flask: one not in the Dinopedia yet, if there is one. */
export function flaskKind(state: GameState, biome: Biome, rng: Rng): Species {
  const kinds = flaskKinds(biome);
  const fresh = kinds.filter((s) => (state.dinopedia[s] ?? []).length === 0);
  return pick(rng, fresh.length > 0 ? fresh : kinds) ?? kinds[0] ?? 'triceratops';
}

/** The puzzle is solved: the dinosaur wakes up and goes to the farm as a baby. */
export function openedFlask(state: GameState, id: string, biome: Biome, rng: Rng): GameState {
  if (state.flasks[id]) return state;
  const species = flaskKind(state, biome, rng);
  const color: DinoColor =
    rng.next() < LAB_COLOR_CHANCE ? (pick(rng, LAB_COLORS) ?? 'rainbow') : 'normal';
  const baby: Dino = {
    id: state.nextId,
    species,
    color,
    meals: 0,
    pen: null,
    fullness: 0.5,
    work: 0,
    made: 0,
  };
  const next = refreshFarm({
    ...state,
    dinos: [...state.dinos, baby],
    nextId: state.nextId + 1,
    dinopedia: recordDino(state.dinopedia, species, color),
    flasks: { ...state.flasks, [id]: true },
  });
  return {
    ...next,
    message: msg('msg.flask.opened', {
      species,
      colorTag: color === 'normal' ? '' : msg('msg.colorTag', { color }),
    }),
  };
}

/** How many lost labs were opened (for the board and the robot's report). */
export const openedCount = (state: Pick<GameState, 'flasks'>) => Object.keys(state.flasks).length;
