import { useCallback, useEffect, useRef, useState } from 'react';

import type { GameAction } from '@/game/game';
import { appendEntry, logEntryFor, startEntry, type LogEntry } from '@/game/log';
import type { GameState } from '@/game/types';

export const LOG_KEY = 'dinoworld:log:v1';
const SAVE_DELAY_MS = 1000;

function browserStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** Reads the saved log; anything broken in storage gives an empty log instead of an error. */
export function loadLog(storage: Storage | undefined): LogEntry[] {
  try {
    const raw = storage?.getItem(LOG_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LogEntry[]) : [];
  } catch {
    return [];
  }
}

/** Saves the log; if storage is full, keeps the newer half. Returns what was kept. */
export function saveLog(storage: Storage | undefined, log: LogEntry[]): LogEntry[] {
  if (!storage) return log;
  try {
    storage.setItem(LOG_KEY, JSON.stringify(log));
    return log;
  } catch {
    const newer = log.slice(Math.floor(log.length / 2));
    try {
      storage.setItem(LOG_KEY, JSON.stringify(newer));
    } catch {
      // Storage is unavailable: keep the log in memory only.
    }
    return newer;
  }
}

function newSessionId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useGameLog() {
  const logRef = useRef<LogEntry[] | null>(null);
  const sessionRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [count, setCount] = useState(() => loadLog(browserStorage()).length);

  const getEntries = useCallback((): LogEntry[] => {
    logRef.current ??= loadLog(browserStorage());
    return logRef.current;
  }, []);

  const flush = useCallback(() => {
    clearTimeout(timerRef.current);
    if (logRef.current) logRef.current = saveLog(browserStorage(), logRef.current);
  }, []);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [flush]);

  const record = useCallback(
    (prev: GameState, action: GameAction, next: GameState) => {
      const time = new Date().toISOString();
      let log = getEntries();
      if (!sessionRef.current) {
        sessionRef.current = newSessionId();
        log = appendEntry(log, startEntry(prev, { time, session: sessionRef.current }));
      }
      log = appendEntry(
        log,
        logEntryFor(prev, action, next, { time, session: sessionRef.current }),
      );
      if (action.type === 'restart') {
        sessionRef.current = newSessionId();
        log = appendEntry(log, startEntry(next, { time, session: sessionRef.current }));
      }
      logRef.current = log;
      setCount(log.length);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(flush, SAVE_DELAY_MS);
    },
    [getEntries, flush],
  );

  const clear = useCallback(() => {
    clearTimeout(timerRef.current);
    logRef.current = [];
    try {
      browserStorage()?.removeItem(LOG_KEY);
    } catch {
      // Nothing to clear.
    }
    setCount(0);
  }, []);

  return { record, count, getEntries, clear };
}
