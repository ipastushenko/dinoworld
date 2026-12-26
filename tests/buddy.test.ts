import { describe, expect, it } from 'vitest';

import { canBuddy, noBuddyReason, walkingBuddy } from '@/game/buddy';
import { farmDinoSpots } from '@/game/farm/farm';
import { gameReducer, newGame } from '@/game/game';
import { decodeSave, encodeSave } from '@/game/save';
import { actionFor } from '@/game/simActions';
import { MEALS_TO_GROW } from '@/game/species';
import type { Dino, GameState } from '@/game/types';
import { createSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

const dino = (
  id: number,
  species: Dino['species'],
  meals: number,
  pen: number | null = 1,
): Dino => ({
  id,
  species,
  color: 'normal',
  meals,
  pen,
  fullness: 0.5,
  work: 0,
  made: 0,
});

/** A forest game with a plant pen (id 1) and a meat pen (id 2). */
function farmGame(dinos: Dino[]): GameState {
  const s = newGame(7);
  return {
    ...s,
    screen: 'forest',
    veg: 3,
    food: 0,
    dinos,
    farm: {
      ...s.farm,
      buildings: [
        { id: 1, kind: 'penPlants', i: 2, j: 2, rot: 0, stock: 0, timer: 0 },
        { id: 2, kind: 'penMeat', i: 9, j: 2, rot: 0, stock: 0, timer: 0 },
      ],
    },
  };
}

describe('a buddy', () => {
  it('can be a baby or a small grown-up, not a big, swimming or flying one', () => {
    expect(canBuddy(dino(1, 'triceratops', 0))).toBe(true);
    expect(noBuddyReason(dino(1, 'longneck', MEALS_TO_GROW))).toBe('big');
    expect(canBuddy(dino(1, 'raptor', MEALS_TO_GROW, 2))).toBe(true);
    expect(noBuddyReason(dino(1, 'plesio', 0))).toBe('water');
    expect(noBuddyReason(dino(1, 'ptero', 0))).toBe('water');
    expect(noBuddyReason(dino(1, 'raptor', 0, null))).toBe('pen');
  });

  it('comes along, waits while the hero rides, and goes home again', () => {
    let s = farmGame([dino(5, 'triceratops', 0), dino(6, 'raptor', MEALS_TO_GROW, 2)]);
    s = gameReducer(s, { type: 'buddy', id: 5 });
    expect(s.buddy).toBe(5);
    expect(s.message?.key).toBe('msg.buddy.along');
    expect(walkingBuddy(s)?.id).toBe(5);
    expect(walkingBuddy({ ...s, riding: 6 })).toBeNull();
    // Its card opens with E wherever it is, with its own words.
    const spots = farmDinoSpots(s, new Map([[5, { x: 1, z: 1 }]]));
    expect(spots[0]?.label.key).toBe('prompt.buddy');
    s = gameReducer(s, { type: 'buddy', id: 5 });
    expect(s.buddy).toBeNull();
    expect(s.message?.key).toBe('msg.buddy.home');
    // A big one stays.
    const big = farmGame([dino(7, 'longneck', MEALS_TO_GROW)]);
    expect(gameReducer(big, { type: 'buddy', id: 7 }).buddy).toBeNull();
  });

  it('grows when fed from the barn, as its pen eats', () => {
    let s = farmGame([dino(5, 'triceratops', MEALS_TO_GROW - 2)]);
    s = gameReducer(s, { type: 'buddy', id: 5 });
    s = gameReducer(s, { type: 'feedBuddy' });
    expect(s.veg).toBe(2);
    expect(s.dinos[0]?.meals).toBe(MEALS_TO_GROW - 1);
    expect(s.message?.key).toBe('msg.buddy.fed');
    s = gameReducer(s, { type: 'feedBuddy' });
    expect(s.dinos[0]?.meals).toBe(MEALS_TO_GROW);
    expect(s.message?.key).toBe('msg.buddy.grew');
    // A raptor eats meat, and there is none.
    let r = farmGame([dino(6, 'raptor', 0, 2)]);
    r = gameReducer(gameReducer(r, { type: 'buddy', id: 6 }), { type: 'feedBuddy' });
    expect(r.message?.key).toBe('msg.buddy.noFood');
  });

  it('sniffs things out for the compass, until the hero gets there', () => {
    let s = gameReducer(farmGame([dino(5, 'triceratops', 0)]), { type: 'buddy', id: 5 });
    const at = { x: 10, z: 20, what: 'crate' as const };
    s = gameReducer(s, actionFor({ type: 'sniff', at }));
    expect(s.sniff).toEqual(at);
    expect(s.message?.key).toBe('msg.buddy.sniff');
    s = gameReducer(s, actionFor({ type: 'sniff', at: null }));
    expect(s.sniff).toBeNull();
    expect(actionFor({ type: 'buddyFriends', species: 'triceratops' })).toMatchObject({
      type: 'note',
    });
  });

  it('survives saving; an old save has no buddy', () => {
    const sim = createSim(createWorld(7));
    const s = gameReducer(farmGame([dino(5, 'triceratops', 0)]), { type: 'buddy', id: 5 });
    expect(decodeSave(encodeSave(s, sim, 0))?.game.buddy).toBe(5);
    const old = JSON.parse(encodeSave(newGame(3), sim, 0)) as { game: Record<string, unknown> };
    delete old.game.buddy;
    delete old.game.sniff;
    const back = decodeSave(JSON.stringify(old));
    expect(back?.game.buddy).toBeNull();
    expect(back?.game.sniff).toBeNull();
  });
});
