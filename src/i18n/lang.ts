import { useSyncExternalStore } from 'react';

import { formatMsg, type Controls } from '@/i18n/format';
import { DEFAULT_LANG, DICTS, isLang } from '@/i18n/index';
import type { Msg, MsgParam, TextKey } from '@/i18n/msg';
import type { Dict, Lang } from '@/i18n/types';

export const LANG_KEY = 'dinoworld:lang';

function readLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    return isLang(saved) ? saved : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

let lang: Lang = readLang();
let controls: Controls = 'keys';
const listeners = new Set<() => void>();
const notify = () => {
  listeners.forEach((l) => {
    l();
  });
};

if (typeof document !== 'undefined') document.documentElement.lang = lang;

export const getLang = (): Lang => lang;

/** Switches the language and remembers it for the next visit. */
export function setLang(next: Lang): void {
  if (next === lang) return;
  lang = next;
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  notify();
}

/** Hints name gamepad buttons while a gamepad is plugged in. */
export function setControls(next: Controls): void {
  if (next === controls) return;
  controls = next;
  notify();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

type Translate = (key: TextKey | Msg, params?: Readonly<Record<string, MsgParam>>) => string;

export interface Text {
  lang: Lang;
  dict: Dict;
  /** Keys or gamepad: which one the hints talk about. */
  controls: Controls;
  /** A sentence from the dictionary, by its key and parameters or as a whole message. */
  t: Translate;
  /** The same with key names marked, for `<KeyText>` to draw them as buttons. */
  rt: Translate;
}

const cache = new Map<string, Text>();

export function textFor(l: Lang, c: Controls = 'keys'): Text {
  const id = `${l}|${c}`;
  let text = cache.get(id);
  if (!text) {
    const ctx = { dict: DICTS[l], lang: l, controls: c };
    const rich = { ...ctx, rich: true };
    const asMsg = (key: TextKey | Msg, params?: Readonly<Record<string, MsgParam>>): Msg =>
      typeof key === 'string' ? (params ? { key, params } : { key }) : key;
    text = {
      lang: l,
      dict: ctx.dict,
      controls: c,
      t: (key, params) => formatMsg(ctx, asMsg(key, params)),
      rt: (key, params) => formatMsg(rich, asMsg(key, params)),
    };
    cache.set(id, text);
  }
  return text;
}

const snapshot = () => textFor(lang, controls);

/** The texts in the chosen language; the component redraws when the language changes. */
export const useText = (): Text => useSyncExternalStore(subscribe, snapshot, snapshot);
