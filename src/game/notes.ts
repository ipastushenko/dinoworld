import type { Msg, TextKey } from '@/i18n/msg';

/**
 * The notes on the rope (left, under the top board): at most three; an ordinary one goes by
 * itself once there was time to read it, an important one stays until taken down; the same
 * note again does not pile up but comes to the top with a fresh time.
 */

export const MAX_NOTES = 3;

/** News worth keeping on the rope until the player takes the note down. */
export const IMPORTANT: ReadonlySet<TextKey> = new Set<TextKey>([
  'msg.welcome',
  'msg.diary.found',
  'msg.diary.done',
  'msg.star',
  'msg.star.dream',
  'msg.collection',
  'msg.museum.reward',
  'msg.lab.new',
  'msg.hatched',
  'msg.incubator.hatched',
]);

export function isImportant(m: Msg): boolean {
  if (IMPORTANT.has(m.key)) return true;
  const parts = m.params?.parts;
  return Array.isArray(parts) && parts.some((p) => typeof p === 'object' && isImportant(p as Msg));
}

/** How long an ordinary note stays: a few seconds, plus time to read longer ones. */
export const noteLife = (chars: number): number => Math.min(15_000, 4000 + chars * 55);

export interface Note {
  id: number;
  msg: Msg;
  important: boolean;
  /** When it goes by itself (ms, the page's clock); null: it stays. */
  until: number | null;
  /** How long it stays in all (ms; for its fading), null: it stays. */
  life: number | null;
}

const same = (a: Msg, b: Msg) => JSON.stringify(a) === JSON.stringify(b);

/** A new note on top (the newest is last); the oldest ordinary one makes room first. */
export function addNote(
  list: readonly Note[],
  msg: Msg,
  chars: number,
  now: number,
  id: number,
): Note[] {
  const important = isImportant(msg);
  const life = important ? null : noteLife(chars);
  const next: Note[] = [
    ...list.filter((n) => !same(n.msg, msg)),
    { id, msg, important, until: life === null ? null : now + life, life },
  ];
  while (next.length > MAX_NOTES) {
    const ordinary = next.findIndex((n) => !n.important);
    next.splice(ordinary >= 0 && ordinary < next.length - 1 ? ordinary : 0, 1);
  }
  return next;
}

/** The notes still there at this moment. */
export const expire = (list: readonly Note[], now: number): Note[] =>
  list.filter((n) => n.until === null || n.until > now);

/** The next moment a note goes, or null when none will by itself. */
export const nextExpiry = (list: readonly Note[]): number | null =>
  list.reduce<number | null>(
    (t, n) => (n.until === null ? t : t === null ? n.until : Math.min(t, n.until)),
    null,
  );
