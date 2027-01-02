import { withExtras, type Extra } from '../addons';
import { grown, SIZE, type Coloring, type CreatureDesc } from '../species';
import { extent, warp, type Warp } from '../warp';

/**
 * Making a species from a body plan: reshape the base animal (warp), add what makes it itself
 * (horns, plates, a sail…), then grow it to its real length and paint it.
 */

/** One colouring, short: back, belly, pattern, pattern kind (0 none, 1 stripes, 2 spots,
 * 3 blotches), pattern size (m), accent, iris. */
export type Paint = readonly [string, string, string, number, number, string, string];

const coloring = ([back, belly, pattern, kind, size, accent, iris]: Paint): Coloring => ({
  back,
  belly,
  pattern,
  kind,
  size,
  accent,
  iris,
});

const hex = (s: string) => {
  const n = parseInt(s.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
};
const toHex = (c: readonly number[]) =>
  `#${c
    .map((v) =>
      Math.round(Math.max(0, Math.min(255, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
const mixHex = (a: string, b: string, k: number) => {
  const x = hex(a);
  const y = hex(b);
  return toHex(x.map((v, i) => v + ((y[i] ?? 0) - v) * k));
};

/**
 * The five colourings by place (the child's rule): 1 jungle and swamp, 2 dry lands, 3 rocks
 * and volcano; then 4 pine forest (the jungle one, darker and greener) and 5 snow (paler).
 */
export function paints(jungle: Paint, dry: Paint, rocks: Paint): CreatureDesc['colorings'] {
  const [b, be, pa, k, s, ac, ir] = jungle;
  const pine: Paint = [mixHex(b, '#24402e', 0.35), be, mixHex(pa, '#1d2c26', 0.3), k, s, ac, ir];
  const [rb, rbe, rpa, rk, rs, rac, rir] = rocks;
  const snow: Paint = [
    mixHex(rb, '#e6e9ec', 0.72),
    mixHex(rbe, '#f6f6f4', 0.6),
    mixHex(rpa, '#7c8894', 0.5),
    rk,
    rs,
    mixHex(rac, '#5a6a7c', 0.4),
    rir,
  ];
  return [coloring(jungle), coloring(dry), coloring(rocks), coloring(pine), coloring(snow)];
}

export interface Make {
  id: string;
  base: CreatureDesc;
  shape: Warp;
  extras?: (d: CreatureDesc) => Extra[];
  /** Nose to tail tip, metres (the real animal's size; drawn `SIZE` times bigger). */
  length: number;
  colors: CreatureDesc['colorings'];
  headAccent?: boolean;
  /** Coarser (> 1) or finer bake for bodies with big sails or long snouts (more skin). */
  detail?: number;
  /** Smooth skin without scales (fur, a frog's skin). */
  smooth?: boolean;
}

export function make(m: Make): CreatureDesc {
  const shaped: CreatureDesc = { ...warp(m.base, m.shape), id: m.id };
  const dressed = withExtras(shaped, ...(m.extras?.(shaped) ?? []));
  const sized = grown(dressed, (m.length * SIZE) / extent(dressed).length);
  const cell = sized.cell * (m.detail ?? 1);
  // Thin parts (feathers, crests, frills) no thinner than the bake's cell, or they vanish.
  const shapes = sized.shapes.map((sh) =>
    sh.kind === 'sheet' && sh.half < cell * 0.75
      ? { ...sh, half: cell * 0.75, blend: Math.max(sh.blend, cell * 0.75) }
      : sh,
  );
  return {
    ...sized,
    shapes,
    id: m.id,
    cell,
    ...(m.smooth ? { scaleBig: cell * 0.3, scaleSmall: cell * 0.3 } : {}),
    ...(m.headAccent ? { headAccent: true } : {}),
    // Pattern sizes are given in real metres: not grown with the body.
    colorings: m.colors,
  };
}
