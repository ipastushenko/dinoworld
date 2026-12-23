import { newGame } from '@/game/game';
import type { GameState } from '@/game/types';

/** A fresh game in the forest with nothing collected, for predictable tests. */
export function openForest(overrides: Partial<GameState> = {}): GameState {
  return { ...newGame(42), coins: 0, planks: 0, ...overrides };
}

export const adult = (id: number, species: GameState['dinos'][number]['species'] = 'trex') => ({
  id,
  species,
  meals: 3,
  color: 'normal' as const,
  pen: null,
  fullness: 1,
  work: 0,
  made: 0,
});
