import { describe, expect, it } from 'vitest';

import { gameReducer } from '@/game/game';
import { appendEntry, logEntryFor, type LogEntry } from '@/game/log';
import { loadLog, LOG_KEY, saveLog } from '@/hooks/useGameLog';

import { openForest } from './helpers';

const meta = (n: number) => ({ time: `2026-01-01T00:00:0${n}Z`, session: 's1' });

describe('play log', () => {
  it('records an action with a snapshot of the game', () => {
    const prev = openForest({ screen: 'city', coins: 10 });
    const next = gameReducer(prev, { type: 'buy', item: 'meat' });
    const entry = logEntryFor(prev, { type: 'buy', item: 'meat' }, next, meta(1));
    expect(entry).toMatchObject({
      action: 'buy',
      coins: 6,
      food: 3,
      details: { item: 'meat', paid: 4 },
    });
  });

  it('glues plain walking into one entry and adds up the steps', () => {
    let state = openForest();
    let log: LogEntry[] = [];
    for (let i = 1; i <= 3; i++) {
      const next = gameReducer(state, { type: 'walk', steps: 2 });
      log = appendEntry(log, logEntryFor(state, { type: 'walk', steps: 2 }, next, meta(i)));
      state = next;
    }
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({
      action: 'walk',
      count: 3,
      time: meta(1).time,
      endTime: meta(3).time,
      details: { steps: 6 },
    });
  });

  it('keeps only the newest entries past the limit', () => {
    const state = openForest();
    let log: LogEntry[] = [];
    for (let i = 0; i < 5; i++) {
      log = appendEntry(log, logEntryFor(state, { type: 'closePuzzle' }, state, meta(i)), 3);
    }
    expect(log).toHaveLength(3);
    expect(log[0]!.time).toBe(meta(2).time);
  });

  it('saves to and loads from localStorage, and survives broken data', () => {
    const state = openForest();
    const log = [logEntryFor(state, { type: 'closePuzzle' }, state, meta(1))];
    saveLog(window.localStorage, log);
    expect(loadLog(window.localStorage)).toEqual(log);
    window.localStorage.setItem(LOG_KEY, '{not json');
    expect(loadLog(window.localStorage)).toEqual([]);
    window.localStorage.setItem(LOG_KEY, '{"a":1}');
    expect(loadLog(window.localStorage)).toEqual([]);
    expect(loadLog(undefined)).toEqual([]);
    window.localStorage.clear();
  });
});
