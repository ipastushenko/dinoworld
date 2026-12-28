import { digDone, digProgress } from '@/game/arch';
import { DARK_STARS, happiness, refreshFarm } from '@/game/farm/farm';
import { hasRole } from '@/game/farm/jobs';
import { openedFlask } from '@/game/lostLabs';
import { isAdult, recordDino } from '@/game/nest';
import { placeSolved } from '@/game/places';
import { newPuzzle, puzzleMove, type ActivePuzzle } from '@/game/puzzles';
import { newDoorPuzzle } from '@/game/puzzles/lock';
import { createRng, pick, type Rng } from '@/game/rng';
import { ALL_SPECIES, LEGEND, MEALS_TO_GROW, RARE_SPECIES, SPECIES } from '@/game/species';
import type { Dino, DinoColor, GameState, Species } from '@/game/types';
import { createLandmarks } from '@/game/world3d/landmarks';
import type { Biome } from '@/game/world3d/noise';
import { msg, type Msg } from '@/i18n/msg';

/** Camps 0…2 stand in the forest; number 3 is the Dark Town, the last and biggest one. */
export const FOREST_CAMPS = [0, 1, 2] as const;
export const DARK_CAMP = 3;
export const CAMP_COUNT = 4;

/** A dinosaur in a poachers' cage. */
export interface Captive {
  species: Species;
  color: DinoColor;
  /** Taken from the player's farm by a night raid. */
  stolen?: true;
}

export interface CampState {
  freed: boolean;
  captives: Captive[];
}

/** A poacher with a trained predator on its way to the farm at night. */
export interface Raid {
  id: number;
  species: 'raptor' | 'trex';
  /** The camp it comes from (and takes a sad dinosaur to). */
  camp: number;
}

/**
 * The parts of the Dark Town: the gate (a wires puzzle), the yard with its sleeping guards
 * (put to sleep from the smallest to the biggest), the chief's door (a code lock with notes
 * that tell the code) and the chief's tower (a big lock).
 */
export type DarkStage = 'gate' | 'yard' | 'door' | 'tower';

export interface Poachers {
  camps: CampState[];
  dark: DarkStage;
  raid: Raid | null;
  /** Golden crates whose power was fixed ("Fix the power"). */
  powered: Record<string, true>;
  /** The Dark Town is free: the poachers left the valley. */
  won: boolean;
  /** The big "keeper of the valley" screen is still to be shown. */
  finale: boolean;
}

/** A puzzle out in the world: the lock of a cage or the power of a golden crate. */
export type FieldGoal =
  | { kind: 'camp'; camp: number }
  | { kind: 'crate'; id: string }
  /** The flask of a lost lab: a rare dinosaur sleeps in it. */
  | { kind: 'flask'; id: string; biome: Biome }
  | { kind: 'gate' }
  | { kind: 'door' }
  /** The puzzle of a mystery place (see places.ts); `id` is its key. */
  | { kind: 'place'; id: string }
  /** A dig (see arch.ts); `id` is the site's. */
  | { kind: 'dig'; id: number };

export interface FieldPuzzle {
  goal: FieldGoal;
  puzzle: ActivePuzzle;
}

/** The poachers' trained predators that guard each camp. */
export const CAMP_GUARDS: readonly (readonly Species[])[] = [
  ['raptor'],
  ['raptor', 'raptor'],
  ['trex', 'raptor'],
  // The Dark Town yard: put them to sleep from the smallest to the biggest.
  ['raptor', 'dilopho', 'carno', 'trex'],
];
const CAPTIVES = [2, 2, 3, 3];
export const FREE_COINS = [12, 15, 20, 100];
/** A raid takes only a dinosaur this unhappy (happy ones do not let themselves be led away). */
export const SAD_SCORE = 50;
export const RAID_CHANCE = 0.6;

/** The cages of every camp; the same world always has the same captives. */
export function createPoachers(worldSeed: number): Poachers {
  const rng = createRng(worldSeed ^ 0x9a3c);
  const camps = CAPTIVES.map((count, camp): CampState => {
    const captives = Array.from({ length: count }, (_, i): Captive => {
      const rare = camp === DARK_CAMP || (i === 0 && camp > 0);
      const species = pick(rng, rare ? RARE_SPECIES : ALL_SPECIES) ?? 'longneck';
      const roll = rng.next();
      const color: DinoColor =
        camp === DARK_CAMP && i === 0
          ? 'gold'
          : roll < 0.15
            ? 'white'
            : roll < 0.3
              ? 'striped'
              : 'normal';
      return { species, color };
    });
    return { freed: false, captives };
  });
  return { camps, dark: 'gate', raid: null, powered: {}, won: false, finale: false };
}

/** Camps whose guards are out: forest camps not freed yet, the Dark Town once it opens. */
export function guardedCamps(state: Pick<GameState, 'poachers' | 'farm'>): number[] {
  const { camps, won, dark } = state.poachers;
  const open = FOREST_CAMPS.filter((c) => !camps[c]?.freed);
  // The yard guards come out only once the gate is open.
  return state.farm.stars >= DARK_STARS && !won && dark !== 'gate' ? [...open, DARK_CAMP] : open;
}

/** E at a camp's cage (or at the Dark Town gate). */
export function visitCamp(
  state: GameState,
  camp: number,
  guardsAwake: number,
  rng: Rng,
): GameState {
  const info = state.poachers.camps[camp];
  if (!info) return state;
  if (camp === DARK_CAMP) {
    if (state.poachers.won) return { ...state, message: msg('msg.dark.free') };
    if (state.farm.stars < DARK_STARS) return { ...state, message: msg('msg.dark.locked') };
    if (state.poachers.dark === 'gate')
      return {
        ...state,
        field: { goal: { kind: 'gate' }, puzzle: newPuzzle('wires', 'hard', rng) },
        message: msg('msg.dark.gate'),
      };
    if (guardsAwake > 0) return { ...state, message: msg('msg.dark.yard', { n: guardsAwake }) };
    // The yard sleeps: first the chief's door, with the guards' notes about its code.
    if (state.poachers.dark === 'yard' || state.poachers.dark === 'door')
      return {
        ...state,
        poachers: { ...state.poachers, dark: 'door' },
        field: {
          goal: { kind: 'door' },
          puzzle: { difficulty: 'easy', board: newDoorPuzzle(rng), moves: 0, solved: false },
        },
        message: msg('msg.dark.door'),
      };
  } else if (info.freed) {
    return { ...state, message: msg('msg.camp.empty') };
  }
  if (guardsAwake > 0) return { ...state, message: msg('msg.camp.guards', { n: guardsAwake }) };
  return {
    ...state,
    field: {
      goal: { kind: 'camp', camp },
      puzzle: newPuzzle('lock', camp === DARK_CAMP ? 'hard' : 'easy', rng),
    },
    message: msg(camp === DARK_CAMP ? 'msg.dark.tower' : 'msg.camp.lock'),
  };
}

/** E at a golden crate whose power is off: the "Fix the power" puzzle opens. */
export function lockedCrate(state: GameState, id: string, rng: Rng): GameState {
  if (state.poachers.powered[id]) return state;
  return {
    ...state,
    field: { goal: { kind: 'crate', id }, puzzle: newPuzzle('wires', 'easy', rng) },
    message: msg('msg.crate.locked'),
  };
}

function freeCamp(state: GameState, camp: number): GameState {
  const info = state.poachers.camps[camp];
  if (!info) return state;
  let nextId = state.nextId;
  let dinopedia = state.dinopedia;
  const won = camp === DARK_CAMP;
  // The chief's tower also holds the legend.
  const captives = won
    ? [...info.captives, { species: LEGEND, color: 'normal' as const }]
    : info.captives;
  const freed: Dino[] = captives.map((c) => {
    dinopedia = recordDino(dinopedia, c.species, c.color);
    return {
      id: nextId++,
      species: c.species,
      color: c.color,
      meals: MEALS_TO_GROW,
      pen: null,
      fullness: 0.5,
      work: 0,
      made: 0,
    };
  });
  const camps = state.poachers.camps.map((c, i) =>
    i === camp ? { freed: true, captives: [] } : c,
  );
  const coins = FREE_COINS[camp] ?? 10;
  const next = refreshFarm({
    ...state,
    dinos: [...state.dinos, ...freed],
    nextId,
    dinopedia,
    coins: state.coins + coins,
    tally: { ...state.tally, freed: state.tally.freed + 1 },
    poachers: {
      ...state.poachers,
      camps,
      won: state.poachers.won || won,
      finale: state.poachers.finale || won,
      raid: won ? null : state.poachers.raid,
    },
  });
  return {
    ...next,
    // The last cage goes straight to the trophy.
    field: won ? null : next.field,
    message: msg(won ? 'msg.won' : 'msg.camp.freed', {
      n: freed.length,
      coins,
      species: freed.map((d) => d.species),
    }),
  };
}

/** A press in the puzzle out in the world; solving it opens the cage or the crate. */
export function fieldMove(state: GameState, index: number): GameState {
  const field = state.field;
  if (!field || field.puzzle.solved) return state;
  const puzzle = puzzleMove(field.puzzle, index);
  if (puzzle === field.puzzle) return state;
  const next: GameState = { ...state, field: { ...field, puzzle } };
  if (!puzzle.solved) {
    const was = field.puzzle.board;
    return was.kind === 'dig' && puzzle.board.kind === 'dig'
      ? digProgress(next, was, puzzle.board)
      : next;
  }
  const { goal } = field;
  if (goal.kind === 'camp') return freeCamp(next, goal.camp);
  if (goal.kind === 'dig')
    return puzzle.board.kind === 'dig' ? digDone(next, goal.id, puzzle.board) : next;
  if (goal.kind === 'place') {
    const rng = createRng(next.seed);
    return { ...placeSolved(next, goal.id, puzzle.board, rng), seed: rng.seed };
  }
  if (goal.kind === 'flask') {
    const rng = createRng(next.seed);
    return { ...openedFlask(next, goal.id, goal.biome, rng), seed: rng.seed };
  }
  if (goal.kind === 'door')
    return {
      ...next,
      poachers: { ...next.poachers, dark: 'tower' },
      message: msg('msg.dark.doorOpen'),
    };
  if (goal.kind === 'gate')
    return {
      ...next,
      poachers: { ...next.poachers, dark: 'yard' },
      message: msg('msg.dark.gateOpen'),
    };
  return {
    ...next,
    poachers: { ...next.poachers, powered: { ...next.poachers.powered, [goal.id]: true } },
    message: msg('msg.crate.powered'),
  };
}

/** Housed grown-ups that keep poachers away, and the watchtower. */
export function farmGuard(state: GameState): Msg | null {
  if (state.farm.buildings.some((b) => b.kind === 'tower')) return msg('msg.raid.tower');
  const housed = (role: 'guard' | 'star') =>
    state.dinos.find(
      (d) => hasRole(d, role) && d.pen !== null && isAdult(d) && d.id !== state.riding,
    );
  const guard = housed('guard');
  if (guard) return msg('msg.raid.guard', { species: guard.species });
  const star = housed('star');
  if (star && SPECIES[star.species].predator)
    return msg('msg.raid.star', { species: star.species });
  return null;
}

/** Night falls: sometimes a poacher sets off for the farm. */
export function nightFalls(state: GameState, rng: Rng): GameState {
  const p = state.poachers;
  if (p.won || p.raid || state.farm.stars < 1) return state;
  if (state.dinos.filter((d) => d.pen !== null).length < 2) return state;
  if (rng.next() >= RAID_CHANCE) return state;
  const open = FOREST_CAMPS.filter((c) => !p.camps[c]?.freed);
  const camp = pick(rng, open) ?? DARK_CAMP;
  const species = state.farm.stars >= 3 ? 'trex' : 'raptor';
  return {
    ...state,
    nextId: state.nextId + 1,
    poachers: { ...p, raid: { id: state.nextId, species, camp } },
    message: msg('msg.raid.coming', { species }),
  };
}

/** The hero put the poacher's predator to sleep: the poacher runs away. */
export function raidStopped(state: GameState, id: number): GameState {
  const raid = state.poachers.raid;
  if (raid?.id !== id) return state;
  return {
    ...state,
    poachers: { ...state.poachers, raid: null },
    message: msg('msg.raid.stopped', { species: raid.species }),
  };
}

const DIRS = ['dir.n', 'dir.e', 'dir.s', 'dir.w'] as const;

/** Which way and how far a camp is from the farm, for the message after a raid. */
export function campWay(worldSeed: number, camp: number): { dir: Msg; dist: number } {
  const marks = createLandmarks(worldSeed);
  const to = camp === DARK_CAMP ? marks.dark.gate : (marks.camps[camp] ?? marks.farm);
  const dx = to.x - marks.farm.x;
  const dz = to.z - marks.farm.z;
  // The compass: north is +z, east is -x.
  const quarter = Math.round(Math.atan2(-dx, dz) / (Math.PI / 2));
  const dir = DIRS[(quarter + 4) % 4] ?? 'dir.n';
  return { dir: msg(dir), dist: Math.round(Math.hypot(dx, dz) / 10) * 10 };
}

/** The poacher reached the farm: guards chase him off, or he leads a sad dinosaur away. */
export function raidArrived(state: GameState, id: number): GameState {
  const raid = state.poachers.raid;
  if (raid?.id !== id) return state;
  const done = { ...state.poachers, raid: null };
  const guard = farmGuard(state);
  if (guard) return { ...state, poachers: done, message: guard };
  const sad = state.dinos.find(
    (d) =>
      d.pen !== null &&
      d.id !== state.riding &&
      happiness(d, state.farm, state.dinos).score < SAD_SCORE,
  );
  if (!sad) return { ...state, poachers: done, message: msg('msg.raid.happy') };
  const camps = done.camps.map((c, i) =>
    i === raid.camp
      ? {
          freed: false,
          captives: [
            ...c.captives,
            { species: sad.species, color: sad.color, stolen: true as const },
          ],
        }
      : c,
  );
  return refreshFarm({
    ...state,
    dinos: state.dinos.filter((d) => d.id !== sad.id),
    poachers: { ...done, camps },
    message: msg('msg.raid.took', { species: sad.species, ...campWay(state.worldSeed, raid.camp) }),
  });
}
