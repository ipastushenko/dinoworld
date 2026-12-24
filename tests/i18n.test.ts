import { describe, expect, it } from 'vitest';

import { newGame } from '@/game/game';
import { DICTS, LANGS } from '@/i18n';
import { KEY_CLOSE, KEY_OPEN, plainText, pluralForm } from '@/i18n/format';
import { getLang, LANG_KEY, setLang, textFor } from '@/i18n/lang';
import { msg, type TextKey } from '@/i18n/msg';

const placeholders = (text: string) =>
  [...new Set([...text.matchAll(/\{(@?[\w.]+)(?::\w+)?(?:#[^}]*)?\}/g)].map((m) => m[1]))].sort();

/** Every source file's text. */
const SOURCES = import.meta.glob<string>('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('languages', () => {
  it('every dictionary has the same sentences with the same placeholders', () => {
    const en = DICTS.en;
    for (const { lang } of LANGS) {
      const dict = DICTS[lang];
      expect(Object.keys(dict.text).sort()).toEqual(Object.keys(en.text).sort());
      for (const [key, text] of Object.entries(en.text)) {
        const other = dict.text[key as keyof typeof en.text];
        expect([lang, key, placeholders(other)]).toEqual([lang, key, placeholders(text)]);
      }
      for (const table of ['species', 'color', 'item', 'job', 'person', 'shop', 'puzzle'] as const)
        expect(Object.keys(dict[table]).sort()).toEqual(Object.keys(en[table]).sort());
    }
  });

  it('no Cyrillic text outside the language module', () => {
    const files = Object.entries(SOURCES);
    expect(files.length).toBeGreaterThan(50);
    const offenders = files
      .filter(([path, text]) => !path.startsWith('/src/i18n/') && /[\u0400-\u04FF]/.test(text))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });

  it('Serbian is written in Latin letters', () => {
    expect(JSON.stringify(DICTS.sr)).not.toMatch(/[\u0400-\u04FF]/);
  });

  it('fills in names, numbers and word forms', () => {
    const m = msg('msg.dartHit', { species: 'raptor', left: 2 });
    expect(textFor('en').t(m)).toBe('🎯 Hit! 🐉 Raptor: 2 more darts and it falls asleep.');
    expect(textFor('ru').t(m)).toBe('🎯 Попал! 🐉 Раптор: ещё 2 дротика — и уснёт.');
    expect(textFor('sr').t(m)).toBe('🎯 Pogodak! 🐉 Raptor: još 2 strelice — i zaspaće.');
    expect(textFor('ru').t('msg.darts.box', { n: 5 })).toContain('5 дротиков');
    expect(textFor('ru').t('msg.darts.box', { n: 21 })).toContain('21 дротик!');
    expect(textFor('en').t('msg.darts.box', { n: 1 })).toContain('1 dart in');
  });

  it('names keys or gamepad buttons in hints', () => {
    expect(textFor('en', 'keys').t('prompt.box')).toBe('E — open the box 📦');
    expect(textFor('en', 'pad').t('prompt.box')).toBe('A — open the box 📦');
    expect(textFor('ru', 'keys').t('ui.hud.target')).toBe('пробел — дротик');
    expect(textFor('ru', 'pad').t('ui.hud.target')).toBe('RT — дротик');
  });

  it('rich text marks key names so the page draws them as buttons', () => {
    const rich = textFor('en', 'pad').rt('prompt.box');
    expect(rich).toBe(`${KEY_OPEN}A${KEY_CLOSE} — open the box 📦`);
    expect(plainText(rich)).toBe(textFor('en', 'pad').t('prompt.box'));
    expect(textFor('ru', 'keys').rt('ui.hud.target')).toBe(
      `${KEY_OPEN}пробел${KEY_CLOSE} — дротик`,
    );
    // Plain text never carries the marks.
    for (const { lang } of LANGS)
      for (const c of ['keys', 'pad'] as const)
        for (const key of Object.keys(DICTS[lang].text) as TextKey[])
          expect(textFor(lang, c).t(key)).not.toMatch(/[\uE000\uE001]/);
  });

  it('the gamepad notes exist in every language', () => {
    for (const { lang } of LANGS) {
      expect(textFor(lang).t('ui.pad.on')).toContain('🎮');
      expect(textFor(lang).t('ui.pad.off')).toContain('🎮');
    }
  });

  it('nested messages and lists of buildings', () => {
    const star = textFor('ru').t(
      msg('join', {
        parts: [msg('msg.star', { stars: 2 }), msg('msg.star.opened', { items: ['tree', 'pond'] })],
      }),
    );
    expect(star).toBe(
      '⭐ Ферма получила 2-ю звезду! Теперь можно строить: 🌳 Дерево, 🐟 Рыбный пруд.',
    );
  });

  it('Slavic plural forms', () => {
    expect([1, 2, 5, 11, 12, 21, 22, 25, 111].map((n) => pluralForm('ru', n))).toEqual([
      0, 1, 2, 2, 2, 0, 1, 2, 2,
    ]);
    expect([1, 2, 0].map((n) => pluralForm('en', n))).toEqual([0, 1, 1]);
  });

  it('starts in English and remembers the choice', () => {
    expect(getLang()).toBe('en');
    setLang('sr');
    expect(localStorage.getItem(LANG_KEY)).toBe('sr');
    expect(document.documentElement.lang).toBe('sr');
    setLang('en');
  });

  it('every message of a new game can be shown in every language', () => {
    const state = newGame(5);
    for (const { lang } of LANGS) {
      const text = textFor(lang).t(state.message ?? msg('join'));
      expect(text).not.toMatch(/[{}]/);
      expect(text.length).toBeGreaterThan(20);
    }
  });
});
