import { describe, expect, it } from 'vitest';

import { gameReducer, newGame } from '@/game/game';

describe('the big card for a new kind', () => {
  it('waits after the first catch of a kind, not after the second; looking at it clears it', () => {
    let s = newGame(1);
    expect(s.newKinds).toEqual([]);
    s = gameReducer(s, { type: 'caught', species: 'trex', color: 'normal', baby: false });
    expect(s.newKinds).toEqual([{ species: 'trex', color: 'normal' }]);
    s = gameReducer(s, { type: 'caught', species: 'trex', color: 'gold', baby: false });
    expect(s.newKinds).toHaveLength(1);
    s = gameReducer(s, { type: 'caught', species: 'estesia', color: 'normal', baby: true });
    expect(s.newKinds).toHaveLength(2);
    s = gameReducer(s, { type: 'seenNewKind' });
    expect(s.newKinds).toEqual([{ species: 'estesia', color: 'normal' }]);
    s = gameReducer(s, { type: 'seenNewKind' });
    expect(s.newKinds).toEqual([]);
  });
});
