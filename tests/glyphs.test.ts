import { describe, expect, it } from 'vitest';

import { GLYPHS, glyphPath } from '@/game/glyphs';

describe('the ancient signs', () => {
  it('no two signs are the same', () => {
    const key = (i: number) => {
      const s = GLYPHS[i];
      if (!s) return '';
      // A stroke drawn either way is the same stroke.
      const strokes = s.lines.flatMap((l) =>
        l.length === 1 ? [`.${l[0]}`] : l.slice(1).map((p, k) => [l[k], p].sort().join('-')),
      );
      return [...new Set(strokes)].sort().join(' ') + ' o' + [...s.rings].sort().join('');
    };
    const seen = new Map<string, number>();
    GLYPHS.forEach((_, i) => {
      const k = key(i);
      expect(seen.get(k), `sign ${i} repeats sign ${seen.get(k)}`).toBeUndefined();
      seen.set(k, i);
    });
  });
  it('every sign lies on its grid and draws as a path', () => {
    for (const s of GLYPHS) {
      for (const l of s.lines) for (const p of l) expect(p >= 0 && p <= 8).toBe(true);
      expect(glyphPath(s).startsWith('M')).toBe(true);
    }
    expect(GLYPHS.length).toBeGreaterThanOrEqual(36);
  });
});
