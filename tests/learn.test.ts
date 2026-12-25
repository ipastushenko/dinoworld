import { beforeEach, describe, expect, it } from 'vitest';

import {
  forgetLearned,
  getLearned,
  helpLine,
  knows,
  LEARNED_AFTER,
  noteAction,
  padActions,
} from '@/game/learn';

const KEYS = 'WASD — walk · Shift — run · Space — dart · F — cloud · T — net · E — action';
const STILL = { forward: 0, turn: 0, run: false };
const NO = { interact: false, fire: false, cloud: false, trap: false };

describe('learned buttons', () => {
  beforeEach(() => {
    forgetLearned();
  });

  it('a button is known after a few uses and is remembered', () => {
    for (let i = 0; i < LEARNED_AFTER - 1; i++) noteAction('dart');
    expect(knows(getLearned(), 'dart')).toBe(false);
    noteAction('dart');
    expect(knows(getLearned(), 'dart')).toBe(true);
    expect(localStorage.getItem('dinoworld:learned')).toContain('dart');
  });

  it('the help line drops known buttons and tells how to see them all', () => {
    expect(helpLine(KEYS, 'H — all hints', false, {}, false)).toBe(KEYS);
    const line = helpLine(KEYS, 'H — all hints', false, { walk: 3, dart: 3 }, false);
    expect(line).toBe('Shift — run · F — cloud · T — net · E — action · H — all hints');
    expect(helpLine(KEYS, 'H — all hints', false, { walk: 3 }, true)).toBe(KEYS);
  });

  it('the pad line keeps its 🎮 sign', () => {
    const pad = '🎮 Stick — walk · LT — run · RT — dart';
    expect(helpLine(pad, '🎮 Back — backpack', true, { walk: 3 }, false)).toBe(
      '🎮 LT — run · RT — dart · Back — backpack',
    );
  });

  it('a pad walk counts once when it starts, presses and commands at once', () => {
    const walking = { forward: 1, turn: 0, run: false };
    expect(padActions(STILL, { move: walking, presses: NO, commands: [] })).toEqual(['walk']);
    expect(padActions(walking, { move: walking, presses: NO, commands: [] })).toEqual([]);
    expect(
      padActions(STILL, {
        move: STILL,
        presses: { ...NO, fire: true },
        commands: [{ type: 'ride' }, { type: 'zoom' }],
      }),
    ).toEqual(['dart', 'ride']);
  });
});
