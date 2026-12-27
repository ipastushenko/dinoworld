/**
 * Answers to the puzzles: which cells to press. Used by the controls test (pressing them
 * with the gamepad) and by the playthrough robot.
 */

/** What the solvers read from a board. */
export interface Board {
  kind: string;
  size: number;
  tiles: number[];
  lit: boolean[];
  cards: { symbol: string; matched: boolean }[];
  lock: { code: number[] };
  top?: number[];
  bottom?: (number | null)[];
  partner?: number[];
  symbols?: number;
  /** The mystery places' puzzles (riddle, stars, bones, oddEgg). */
  answer?: string;
  options?: string[];
  lines?: [number, number][];
  drawn?: boolean[];
  from?: number | null;
  turns?: number[];
  odd?: number;
  /** The dig: earth on each cell, the finds under it, the tool in hand. */
  layers?: number[];
  finds?: { cells: number[] }[];
  tool?: string;
}

/** A careful digger who knows where the finds lie: the brush, only on the find cells. */
function solveDig(board: Board): number[] {
  const n = board.size * board.size;
  const out = board.tool === 'brush' ? [] : [n + 1];
  for (const f of board.finds ?? [])
    for (const c of f.cells) for (let k = 0; k < (board.layers?.[c] ?? 0); k++) out.push(c);
  return out;
}

/** Star lines one after the other: press the start (unless the line goes on from there). */
function solveStars(board: Board): number[] {
  const { lines = [], drawn = [] } = board;
  const done = [...drawn];
  let from = board.from ?? null;
  const out: number[] = [];
  const press = (i: number) => {
    out.push(i);
    if (from === null) {
      from = i;
      return;
    }
    if (from === i) {
      from = null;
      return;
    }
    const line = lines.findIndex(([x, y]) => (x === from && y === i) || (x === i && y === from));
    if (line >= 0) done[line] = true;
    from = i;
  };
  lines.forEach(([a, b], k) => {
    if (done[k]) return;
    if (from !== a) press(a);
    press(b);
  });
  return out;
}

/**
 * The DNA ladder the way a child works it out: guess a partner for every symbol above, check,
 * cross out the ❌ guesses and keep the ✅ ones (a pair works both ways), check again.
 */
function solveDna(board: Board): number[] {
  const { top = [], partner = [], symbols = 0, bottom = [] } = board;
  const out: number[] = [];
  const cur = [...bottom];
  const known = new Map<number, number>();
  const cand = Array.from({ length: symbols }, (_, s) =>
    Array.from({ length: symbols }, (_, k) => k).filter((k) => k !== s),
  );
  for (let round = 0; round < symbols + 2; round++) {
    top.forEach((t, i) => {
      const want = known.get(t) ?? cand[t]?.[0] ?? 0;
      let c = cur[i] ?? null;
      for (let n = 0; c !== want && n <= symbols; n++) {
        out.push(i);
        c = ((c ?? -1) + 1) % symbols;
      }
      cur[i] = c;
    });
    out.push(99);
    let wrong = 0;
    for (const [i, t] of top.entries()) {
      const c = cur[i] ?? -1;
      if (c === partner[t]) {
        known.set(t, c);
        known.set(c, t);
      } else {
        wrong++;
        cand[t] = (cand[t] ?? []).filter((k) => k !== c);
      }
    }
    // A symbol taken by a known pair is nobody else's partner.
    for (let s = 0; s < symbols; s++)
      if (!known.has(s)) cand[s] = (cand[s] ?? []).filter((k) => !known.has(k));
    if (wrong === 0) break;
  }
  return out;
}

function solveSlide(tiles: number[], size: number): number[] {
  const goal = tiles.map((_, i) => (i + 1) % tiles.length).join(',');
  const start = tiles.join(',');
  const prev = new Map<string, [string, number] | null>([[start, null]]);
  const queue = [start];
  // A big board has far too many states to try them all: give up after a while.
  for (let head = 0; head < queue.length && prev.size < 400000; head++) {
    const cur = queue[head] ?? '';
    if (cur === goal) break;
    const t = cur.split(',').map(Number);
    const gap = t.indexOf(0);
    const gx = gap % size;
    const gy = Math.floor(gap / size);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const x = gx + dx;
      const y = gy + dy;
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const i = y * size + x;
      const n = [...t];
      n[gap] = n[i] ?? 0;
      n[i] = 0;
      const key = n.join(',');
      if (prev.has(key)) continue;
      prev.set(key, [cur, i]);
      queue.push(key);
    }
  }
  const moves: number[] = [];
  if (!prev.has(goal)) return moves;
  for (let at = goal; prev.get(at);) {
    const [from, index] = prev.get(at) ?? ['', 0];
    moves.unshift(index);
    at = from;
  }
  return moves;
}

function solveVolcano(lit: boolean[], size: number): number[] {
  const n = lit.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    const on = [...lit];
    const presses: number[] = [];
    for (let i = 0; i < n; i++) {
      if (!(mask & (1 << i))) continue;
      presses.push(i);
      for (const j of [
        i,
        i - size,
        i + size,
        i % size > 0 ? i - 1 : -1,
        i % size < size - 1 ? i + 1 : -1,
      ])
        if (j >= 0 && j < n) on[j] = !on[j];
    }
    if (on.every((v) => !v)) return presses;
  }
  return [];
}

function solveWires(tiles: number[], size: number): number[] {
  const turn = (m: number) => ((m << 1) | (m >> 3)) & 15;
  const last = size * size - 1;
  const sides: [number, number, number, number][] = [
    [1, 4, 0, -1],
    [2, 8, 1, 0],
    [4, 1, 0, 1],
    [8, 2, -1, 0],
  ];
  const turns = tiles.map(() => 0);
  const used = new Set<number>();
  const walk = (cell: number, from: number): boolean => {
    used.add(cell);
    let m = tiles[cell] ?? 0;
    for (let r = 0; r < 4; r++, m = turn(m)) {
      if ((m & from) === 0) continue;
      turns[cell] = r;
      if (cell === last && (m & 2) !== 0) return true;
      for (const [bit, back, dx, dz] of sides) {
        if ((m & bit) === 0 || bit === from) continue;
        const x = (cell % size) + dx;
        const z = Math.floor(cell / size) + dz;
        if (x < 0 || z < 0 || x >= size || z >= size) continue;
        const next = z * size + x;
        if (!used.has(next) && walk(next, back)) return true;
      }
    }
    used.delete(cell);
    turns[cell] = 0;
    return false;
  };
  walk(0, 8);
  return turns.flatMap((n, i) => Array.from({ length: n }, () => i));
}

/** The presses that solve a board (pairs: one card after the other). */
export function solution(board: Board): number[] {
  if (board.kind === 'slide') return solveSlide(board.tiles, board.size);
  if (board.kind === 'volcano') return solveVolcano(board.lit, board.size);
  if (board.kind === 'wires') return solveWires(board.tiles, board.size);
  if (board.kind === 'lock') return board.lock.code;
  if (board.kind === 'dna') return solveDna(board);
  if (board.kind === 'riddle') return [(board.options ?? []).indexOf(board.answer ?? '')];
  if (board.kind === 'stars') return solveStars(board);
  if (board.kind === 'dig') return solveDig(board);
  if (board.kind === 'bones')
    return (board.turns ?? []).flatMap((t, i) => Array.from({ length: (4 - t) % 4 }, () => i));
  // The odd egg: one round at a time (the next round's eggs are only known then).
  if (board.kind === 'oddEgg') return [board.odd ?? 0];
  const seen = new Map<string, number>();
  const out: number[] = [];
  board.cards.forEach((c, i) => {
    const other = seen.get(c.symbol);
    if (other === undefined) seen.set(c.symbol, i);
    else out.push(other, i);
  });
  return out;
}
