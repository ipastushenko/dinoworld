import type { GameState } from '@/game/types';
import { msg, type TextKey } from '@/i18n/msg';

/**
 * The diary of the lost expedition: 16 pages lie in old houses and lost labs. Whatever spot
 * the explorer finds first, it holds the next page of the story, so the pages are read in
 * order. `diary` keeps, for each page found, the spot it came from.
 */
export const DIARY_PAGES = 16;

export type Diary = Readonly<Record<number, string>>;

/** In the scene's list of things gone: all pages are found, so none lies about any more. */
export const NO_PAGES = 'diary:all';

/** Spots whose page was taken (and NO_PAGES once the diary is full). */
export function pagesGone(diary: Diary): string[] {
  const ids = Object.values(diary);
  return nextPage(diary) === null ? [...ids, NO_PAGES] : ids;
}

export const pagesFound = (diary: Diary): number => Object.keys(diary).length;

/** The next page of the story, or null when all are found. */
export function nextPage(diary: Diary): number | null {
  for (let n = 1; n <= DIARY_PAGES; n++) if (!diary[n]) return n;
  return null;
}

/** Can this spot still give a page? Not when it gave one, or all pages are found. */
export function pageWaits(diary: Diary, id: string): boolean {
  return nextPage(diary) !== null && !Object.values(diary).includes(id);
}

/** E at a page spot: the next page goes into the diary. */
export function pickPage(state: GameState, id: string): GameState {
  if (!pageWaits(state.diary, id)) return state;
  const n = nextPage(state.diary);
  if (n === null) return state;
  const diary = { ...state.diary, [n]: id };
  const done = n === DIARY_PAGES || pagesFound(diary) === DIARY_PAGES;
  return {
    ...state,
    diary,
    message: done
      ? msg('msg.diary.done')
      : msg('msg.diary.found', { n, total: DIARY_PAGES, title: msg(pageTitle(n)) }),
  };
}

export const pageTitle = (n: number) => `diary.title.${n}` as TextKey;
export const pageText = (n: number) => `diary.text.${n}` as TextKey;
