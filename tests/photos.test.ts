import { describe, expect, it } from 'vitest';

import { gameReducer, newGame } from '@/game/game';
import { ALBUM_SIZE, type Shot } from '@/game/photos';
import { newQuest, questDone, questProgress, type Quest } from '@/game/quests';
import { createRng } from '@/game/rng';
import { decodeSave, encodeSave } from '@/game/save';
import type { GameState } from '@/game/types';
import { createSim } from '@/game/world3d/sim';
import { createWorld } from '@/game/world3d/world';

const forest = (): GameState => ({ ...newGame(7), screen: 'forest' });
const shot = (extra: Partial<Shot> = {}): Shot => ({
  species: 'raptor',
  color: 'normal',
  sleep: false,
  night: false,
  biome: 'meadow',
  ...extra,
});

describe('photos', () => {
  it('keeps what the photo shows and marks a new kind as seen', () => {
    const s = gameReducer(forest(), { type: 'photo', id: 1, shot: shot() });
    expect(s.photos).toEqual([{ id: 1, ...shot() }]);
    expect(s.seen.raptor).toBe(true);
    expect(s.tally.photoKinds).toBe(1);
    expect(s.message?.key).toBe('msg.photo.seen');
    // The same kind again is no new kind.
    const again = gameReducer(s, {
      type: 'photo',
      id: 2,
      shot: shot({ sleep: true, night: true }),
    });
    expect(again.tally.photoKinds).toBe(1);
    expect(again.tally.photoNight).toBe(1);
    expect(again.tally.photoSleep?.raptor).toBe(1);
    expect(again.photos).toHaveLength(2);
  });

  it('a view with no dinosaur is kept but counts for nothing', () => {
    const s = gameReducer(forest(), {
      type: 'photo',
      id: 1,
      shot: shot({ species: null, color: null }),
    });
    expect(s.photos).toHaveLength(1);
    expect(s.seen).toEqual({});
    expect(s.message?.key).toBe('msg.photo.view');
  });

  it('a full album keeps no more photos but still counts them', () => {
    const photos = Array.from({ length: ALBUM_SIZE }, (_, i) => ({ id: i, ...shot() }));
    const s = gameReducer(
      { ...forest(), photos },
      { type: 'photo', id: 99, shot: shot({ species: 'trex' }) },
    );
    expect(s.photos).toHaveLength(ALBUM_SIZE);
    expect(s.seen.trex).toBe(true);
    expect(s.message?.key).toBe('msg.photo.full');
    const less = gameReducer(s, { type: 'deletePhoto', id: 3 });
    expect(less.photos).toHaveLength(ALBUM_SIZE - 1);
  });

  it('photo quests count photos taken after they were given', () => {
    let s = forest();
    const quests: Quest[] = [];
    const rng = createRng(5);
    for (let i = 0; i < 200 && quests.length < 3; i++) {
      const q = newQuest(s, rng, [], i);
      if (q.kind.startsWith('photo') && !quests.some((x) => x.kind === q.kind)) quests.push(q);
    }
    expect(quests.map((q) => q.kind).sort()).toEqual(['photoKinds', 'photoNight', 'photoSleep']);
    s = { ...s, quests };
    const sleepy = quests.find((q) => q.kind === 'photoSleep');
    s = gameReducer(s, {
      type: 'photo',
      id: 1,
      shot: shot({ species: sleepy?.species ?? 'raptor', sleep: true, night: true }),
    });
    for (const q of quests) {
      if (q.kind === 'photoKinds') expect(questProgress(s, q)).toBe(1);
      else expect(questDone(s, q)).toBe(true);
    }
  });

  it('old saves get an empty album', () => {
    const sim = createSim(createWorld(3));
    const old = JSON.parse(encodeSave(newGame(3), sim, 0)) as { game: Record<string, unknown> };
    delete old.game.photos;
    delete old.game.seen;
    const back = decodeSave(JSON.stringify(old));
    expect(back?.game.photos).toEqual([]);
    expect(back?.game.seen).toEqual({});
  });
});
