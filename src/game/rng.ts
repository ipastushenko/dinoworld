/** Small seeded random generator (mulberry32), so the game logic stays pure and testable. */
export interface Rng {
  /** A number in [0, 1). */
  next: () => number;
  /** Current seed; store it to continue the sequence later. */
  readonly seed: number;
}

export function createRng(seed: number): Rng {
  let s = seed >>> 0;
  return {
    next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    get seed() {
      return s;
    },
  };
}

export function randomInt(rng: Rng, max: number): number {
  return Math.floor(rng.next() * max);
}

export function pick<T>(rng: Rng, list: readonly T[]): T | undefined {
  return list[randomInt(rng, list.length)];
}
