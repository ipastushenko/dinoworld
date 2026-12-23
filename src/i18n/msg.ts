import type { TextKey } from '@/i18n/en';

/** A parameter of a message: a number, an id (translated by the parameter's name) or more text. */
export type MsgParam = string | number | Msg | readonly MsgParam[];

/** Meta information about a sentence: which one and what to put in it. The text comes later. */
export interface Msg {
  key: TextKey;
  params?: Readonly<Record<string, MsgParam>>;
}

export type { TextKey };

export function msg(key: TextKey, params?: Readonly<Record<string, MsgParam>>): Msg {
  return params ? { key, params } : { key };
}

/** Several messages shown one after another. */
export const joinMsgs = (...parts: (Msg | null)[]): Msg =>
  msg('join', { parts: parts.filter((p): p is Msg => p !== null) });
