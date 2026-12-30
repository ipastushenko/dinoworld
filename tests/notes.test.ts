import { describe, expect, it } from 'vitest';

import { addNote, expire, isImportant, MAX_NOTES, nextExpiry, noteLife } from '@/game/notes';
import { joinMsgs, msg } from '@/i18n/msg';

describe('notes on the rope', () => {
  it('ordinary notes go by themselves, longer ones stay longer', () => {
    const list = addNote([], msg('msg.grown', { species: 'trex' }), 40, 0, 1);
    expect(list[0]?.until).toBe(noteLife(40));
    expect(noteLife(200)).toBeGreaterThan(noteLife(40));
    expect(noteLife(10_000)).toBe(15_000);
    expect(expire(list, noteLife(40) - 1)).toHaveLength(1);
    expect(expire(list, noteLife(40))).toHaveLength(0);
    expect(nextExpiry(list)).toBe(noteLife(40));
  });

  it('important news stays until taken down, also inside a joined message', () => {
    const page = msg('msg.diary.found', { n: 1, of: 16 });
    expect(isImportant(page)).toBe(true);
    expect(
      isImportant(joinMsgs(msg('msg.grown', { species: 'trex' }), msg('msg.star', { stars: 2 }))),
    ).toBe(true);
    const list = addNote([], page, 30, 0, 1);
    expect(list[0]?.until).toBeNull();
    expect(expire(list, 1e9)).toHaveLength(1);
    expect(nextExpiry(list)).toBeNull();
  });

  it('keeps at most three, the oldest ordinary one makes room first', () => {
    let list = addNote([], msg('msg.welcome'), 50, 0, 1);
    for (let i = 2; i <= 5; i++)
      list = addNote(list, msg('msg.grown', { species: `k${i}` }), 20, i, i);
    expect(list).toHaveLength(MAX_NOTES);
    expect(list.map((n) => n.id)).toEqual([1, 4, 5]);
  });

  it('the same note again does not pile up: it comes to the top with a fresh time', () => {
    const a = msg('msg.grown', { species: 'trex' });
    let list = addNote([], a, 20, 0, 1);
    list = addNote(list, msg('msg.grown', { species: 'raptor' }), 20, 1, 2);
    list = addNote(list, a, 20, 5000, 3);
    expect(list.map((n) => n.id)).toEqual([2, 3]);
    expect(list[1]?.until).toBe(5000 + noteLife(20));
  });
});
