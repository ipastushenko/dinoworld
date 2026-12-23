import { randomInt, type Rng } from '@/game/rng';

/** Pressing a volcano flips it and its neighbours; goal is to calm every volcano. */
export interface VolcanoPuzzle {
  kind: 'volcano';
  size: number;
  /** true = erupting. */
  lit: boolean[];
}

export function pressVolcano(p: VolcanoPuzzle, index: number): VolcanoPuzzle | null {
  if (index < 0 || index >= p.lit.length) return null;
  const x = index % p.size;
  const flip = new Set([index]);
  if (x > 0) flip.add(index - 1);
  if (x < p.size - 1) flip.add(index + 1);
  if (index - p.size >= 0) flip.add(index - p.size);
  if (index + p.size < p.lit.length) flip.add(index + p.size);
  return { ...p, lit: p.lit.map((on, i) => (flip.has(i) ? !on : on)) };
}

export function isVolcanoSolved(p: VolcanoPuzzle): boolean {
  return p.lit.every((on) => !on);
}

/** Starts calm and presses random distinct cells, so the puzzle can always be solved. */
export function newVolcano(size: number, presses: number, rng: Rng): VolcanoPuzzle {
  const cells = size * size;
  for (;;) {
    let p: VolcanoPuzzle = {
      kind: 'volcano',
      size,
      lit: Array.from({ length: cells }, () => false),
    };
    const pressed = new Set<number>();
    while (pressed.size < Math.min(presses, cells)) pressed.add(randomInt(rng, cells));
    for (const i of pressed) p = pressVolcano(p, i) ?? p;
    if (!isVolcanoSolved(p)) return p;
  }
}
