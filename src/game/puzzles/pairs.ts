import { randomInt, type Rng } from '@/game/rng';

export const PAIR_SYMBOLS = ['🦖', '🦕', '🐉', '🦏', '🦅', '🐢', '🐊', '🥚', '🌋', '🦴'];

export interface PairCard {
  symbol: string;
  matched: boolean;
}

/** Memory game: open two cards; equal ones stay open. */
export interface PairsPuzzle {
  kind: 'pairs';
  cards: PairCard[];
  /** Face-up cards that are not matched yet (at most two). */
  open: number[];
}

export function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    const a = result[i];
    const b = result[j];
    if (a === undefined || b === undefined) continue;
    result[i] = b;
    result[j] = a;
  }
  return result;
}

export function newPairs(pairCount: number, rng: Rng): PairsPuzzle {
  const symbols = PAIR_SYMBOLS.slice(0, pairCount);
  const cards = shuffle([...symbols, ...symbols], rng).map((symbol) => ({
    symbol,
    matched: false,
  }));
  return { kind: 'pairs', cards, open: [] };
}

export function isPairsSolved(p: PairsPuzzle): boolean {
  return p.cards.every((c) => c.matched);
}

/**
 * Turns a card face up. Returns null when nothing changes.
 * `turn` is true when this was the second card of a try (that counts as one move).
 */
export function flipCard(
  p: PairsPuzzle,
  index: number,
): { puzzle: PairsPuzzle; turn: boolean } | null {
  const card = p.cards[index];
  if (!card || card.matched) return null;
  const open = p.open.length >= 2 ? [] : p.open;
  if (open.includes(index)) return null;
  const nowOpen = [...open, index];
  if (nowOpen.length < 2) return { puzzle: { ...p, open: nowOpen }, turn: false };
  const [a, b] = nowOpen;
  const same = a !== undefined && b !== undefined && p.cards[a]?.symbol === p.cards[b]?.symbol;
  if (!same) return { puzzle: { ...p, open: nowOpen }, turn: true };
  const cards = p.cards.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
  return { puzzle: { ...p, cards, open: [] }, turn: true };
}
