/**
 * The signs of the ancient people who built the ruins and the portal arches. Each sign is a few
 * strokes on a 3×3 grid of points (0 top left, 2 top right, 8 bottom right), and maybe a small
 * ring round a point. The arches carve them in stone, the cipher puzzle draws them, the diary's
 * dictionary lists them: one set for all, so a sign looks the same everywhere.
 */

export interface Glyph {
  /** Polylines through grid points. */
  lines: readonly (readonly number[])[];
  /** Small rings round grid points. */
  rings: readonly number[];
}

const g = (lines: string, rings = ''): Glyph => ({
  lines: lines
    .split(' ')
    .filter(Boolean)
    .map((s) => s.split('').map(Number)),
  rings: rings.split('').map(Number),
});

/**
 * 36 signs: enough for every letter of the three alphabets' words, and the number signs apart.
 * Each differs from the others at a glance (checked by a test: no two the same).
 */
export const GLYPHS: readonly Glyph[] = [
  g('036 345'),
  g('0246'),
  g('258 345', '0'),
  g('048 26'),
  g('01258'),
  g('6308'),
  g('147 35'),
  g('0128'),
  g('2036'),
  g('3148'),
  g('642 4', '1'),
  g('036 678', '4'),
  g('012 147'),
  g('0367 25'),
  g('3012 58'),
  g('68 741'),
  g('0426'),
  g('1375'),
  g('036 12', '8'),
  g('258 67', '0'),
  g('0148'),
  g('2146'),
  g('345 0 2', '7'),
  g('678 14', '1'),
  g('0248'),
  g('6402'),
  g('3678 1'),
  g('5210 7'),
  g('1357 4'),
  g('036 258 4'),
  g('048 2 6', '4'),
  g('147', '35'),
  g('0122 678'),
  g('64 48 12'),
  g('345 147', '0'),
  g('0 2 6 8', '4'),
];

/** The grid point's place in the sign's square, 0..1, y down. */
export function glyphPoint(p: number): { x: number; y: number } {
  return { x: (p % 3) / 2, y: Math.floor(p / 3) / 2 };
}

/** A sign as an SVG path (strokes; rings apart), in a 0..1 square. */
export function glyphPath(glyph: Glyph): string {
  return glyph.lines
    .map((line) =>
      line
        .map((p, k) => {
          const { x, y } = glyphPoint(p);
          return `${k === 0 ? 'M' : 'L'}${x} ${y}`;
        })
        .join(' '),
    )
    .join(' ');
}
