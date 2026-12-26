import type { GameAction } from '@/game/game';
import { isAdult } from '@/game/nest';
import type { GameState, Screen } from '@/game/types';
import type { Msg } from '@/i18n/msg';

/** One line of the play log, kept for grown-ups to look at later. */
export interface LogEntry {
  time: string;
  session: string;
  step: number;
  action: string;
  /** For glued-together plain moves: how many there were, and when the last one happened. */
  count?: number;
  endTime?: string;
  screen: Screen;
  coins: number;
  food: number;
  veg: number;
  stars: number;
  visitors: number;
  eggs: number;
  babies: number;
  adults: number;
  /** The message as meta information: its key and parameters. */
  message: Msg | null;
  details?: Record<string, unknown>;
}

export interface LogMeta {
  time: string;
  session: string;
}

export const LOG_LIMIT = 20_000;

function snapshot(state: GameState) {
  const adults = state.dinos.filter(isAdult).length;
  return {
    step: state.steps,
    screen: state.screen,
    coins: state.coins,
    food: state.food,
    veg: state.veg,
    stars: state.farm.stars,
    visitors: state.farm.visitors,
    eggs: state.eggs.length,
    babies: state.dinos.length - adults,
    adults,
    message: state.message,
  };
}

const speciesName = (state: GameState, dinoId: number) => {
  const dino = state.dinos.find((d) => d.id === dinoId);
  return dino?.species;
};

function detailsFor(
  prev: GameState,
  action: GameAction,
  next: GameState,
): Record<string, unknown> | undefined {
  switch (action.type) {
    case 'walk': {
      const details: Record<string, unknown> = { steps: action.steps };
      if (next.dinos.length > prev.dinos.length)
        details.hatched = next.dinos.length - prev.dinos.length;
      return details;
    }
    case 'foundEgg':
      return { rare: action.rare };
    case 'pickupDarts':
      return { amount: action.amount };
    case 'pickupFood':
      return { kind: action.kind };
    case 'pickupMaterials':
      return { planks: action.planks, metal: action.metal };
    case 'caught':
      return { species: action.species, color: action.color, baby: action.baby };
    case 'build': {
      const built = next.farm.buildings.length > prev.farm.buildings.length;
      return { kind: action.kind, i: action.i, j: action.j, rot: action.rot, built };
    }
    case 'demolish':
      return { kind: prev.farm.buildings.find((b) => b.id === action.id)?.kind };
    case 'relocate':
      return {
        kind: prev.farm.buildings.find((b) => b.id === action.id)?.kind,
        i: action.i,
        j: action.j,
        rot: action.rot,
      };
    case 'farmUse':
      return { kind: prev.farm.buildings.find((b) => b.id === action.id)?.kind };
    case 'farmMenu':
      return { menu: action.menu?.kind ?? 'closed' };
    case 'moveDino':
      return {
        species: prev.dinos.find((d) => d.id === action.id)?.species,
        pen: action.pen,
        moved: next.dinos.find((d) => d.id === action.id)?.pen === action.pen,
      };
    case 'farmTick': {
      const details: Record<string, unknown> = { seconds: action.seconds };
      if (next.farm.stars > prev.farm.stars) details.stars = next.farm.stars;
      if (next.dinos.length > prev.dinos.length)
        details.hatched = next.dinos.length - prev.dinos.length;
      return details;
    }
    case 'enterCity':
    case 'note':
    case 'dartFired':
    case 'cloudThrown':
    case 'trapPlaced':
    case 'goldCrate':
      return undefined;
    case 'startPuzzle':
      return { kind: action.kind, difficulty: action.difficulty };
    case 'puzzleMove':
      return next.puzzle
        ? {
            kind: next.puzzle.board.kind,
            difficulty: next.puzzle.difficulty,
            moves: next.puzzle.moves,
            solved: next.puzzle.solved,
            reward: next.coins - prev.coins,
          }
        : undefined;
    case 'buy':
      return { item: action.item, paid: prev.coins - next.coins };
    case 'feed':
    case 'feast':
      return { species: speciesName(prev, action.dinoId) };
    case 'cityTab':
      return { tab: action.tab };
    case 'restart':
      return { seed: action.seed };
    case 'claimQuest': {
      const q = prev.quests.find((x) => x.id === action.id);
      return q ? { quest: q.kind, done: !next.quests.some((x) => x.id === action.id) } : undefined;
    }
    case 'ride':
      return { riding: next.riding === null ? null : speciesName(next, next.riding) };
    case 'leaveCity':
    case 'closePuzzle':
      return undefined;
  }
}

export function logEntryFor(
  prev: GameState,
  action: GameAction,
  next: GameState,
  meta: LogMeta,
): LogEntry {
  const details = detailsFor(prev, action, next);
  const entry: LogEntry = { ...meta, action: action.type, ...snapshot(next) };
  if (details) entry.details = details;
  return entry;
}

export function startEntry(state: GameState, meta: LogMeta): LogEntry {
  return { ...meta, action: 'start', ...snapshot(state), details: { seed: state.seed } };
}

/** What a plain repeating entry counts: walking steps, or seconds of farm life. */
const PLAIN: Record<string, string> = { walk: 'steps', farmTick: 'seconds', explore: 'cells' };

/** Walking where nothing happened, or the farm living on quietly. */
function isPlainMove(entry: LogEntry): boolean {
  const key = PLAIN[entry.action];
  return key !== undefined && Object.keys(entry.details ?? {}).every((k) => k === key);
}

/** Adds an entry, gluing runs of plain moves into one line and dropping the oldest past `limit`. */
export function appendEntry(
  log: readonly LogEntry[],
  entry: LogEntry,
  limit = LOG_LIMIT,
): LogEntry[] {
  const last = log[log.length - 1];
  if (
    last?.action === entry.action &&
    isPlainMove(last) &&
    isPlainMove(entry) &&
    last.session === entry.session
  ) {
    const key = PLAIN[entry.action] ?? 'steps';
    const total = (Number(last.details?.[key]) || 0) + (Number(entry.details?.[key]) || 0);
    const merged: LogEntry = {
      ...entry,
      time: last.time,
      endTime: entry.time,
      count: (last.count ?? 1) + 1,
      details: { [key]: total },
    };
    return [...log.slice(0, -1), merged];
  }
  const result = [...log, entry];
  return result.length > limit ? result.slice(result.length - limit) : result;
}
