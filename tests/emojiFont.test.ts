import { describe, expect, it } from 'vitest';

/**
 * Emoji 13 and newer are missing on older computers (Windows 10 shows an empty box), so the
 * game brings them in its own font (src/assets/fonts/dino-emoji.woff2, scripts/emoji-font.sh).
 * Every such emoji used anywhere in the game must be in that font's unicode-range.
 */
const files = import.meta.glob<string>('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});
/** The stylesheet as it is (vitest hands CSS imports over empty). */
const FS = 'node:fs';
const fs = (await import(/* @vite-ignore */ FS)) as {
  readFileSync: (path: string, encoding: 'utf8') => string;
};
const css = fs.readFileSync('src/styles/global.css', 'utf8');

/** In the U+1FA70 block these are Emoji 12 (Windows 10 has them). */
const OLD_IN_BLOCK = new Set([
  0x1fa70, 0x1fa71, 0x1fa72, 0x1fa73, 0x1fa78, 0x1fa79, 0x1fa7a, 0x1fa80, 0x1fa81, 0x1fa82, 0x1fa90,
  0x1fa91, 0x1fa92, 0x1fa93, 0x1fa94, 0x1fa95,
]);
/** Emoji 13 and newer outside that block. */
const NEW_ELSEWHERE = new Set([
  0x1f6d6, 0x1f6d7, 0x1f6dc, 0x1f6dd, 0x1f6de, 0x1f6df, 0x1f6fb, 0x1f6fc, 0x1f7f0, 0x1f90c, 0x1f972,
  0x1f977, 0x1f978, 0x1f979, 0x1f9a3, 0x1f9a4, 0x1f9ab, 0x1f9ac, 0x1f9ad, 0x1f9cb, 0x1f9cc,
]);
const isNew = (c: number) =>
  (c >= 0x1fa70 && c <= 0x1faff && !OLD_IN_BLOCK.has(c)) || NEW_ELSEWHERE.has(c);

describe('our emoji font', () => {
  it('has every new emoji the game uses', () => {
    const range = /unicode-range:([^;]+);/.exec(css)?.[1] ?? '';
    const inFont = new Set(
      [...range.matchAll(/U\+([0-9A-F]+)/gi)].map((m) => parseInt(m[1] ?? '0', 16)),
    );
    expect(inFont.size).toBeGreaterThan(10);
    const missing = new Map<string, string>();
    for (const [path, text] of Object.entries(files)) {
      for (const ch of text) {
        const c = ch.codePointAt(0) ?? 0;
        if (isNew(c) && !inFont.has(c)) missing.set(ch, path);
      }
    }
    expect([...missing].map(([ch, path]) => `${ch} in ${path}`)).toEqual([]);
  });
});
