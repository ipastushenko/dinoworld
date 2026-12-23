import { en } from '@/i18n/en';
import { ru } from '@/i18n/ru';
import { sr } from '@/i18n/sr';
import type { Dict, Lang } from '@/i18n/types';

export const DICTS: Record<Lang, Dict> = { en, ru, sr };

/** The languages in the order of the switcher, with their flags. */
export const LANGS: readonly { lang: Lang; flag: string; label: string }[] = [
  { lang: 'en', flag: '🇬🇧', label: 'English' },
  { lang: 'ru', flag: '🇷🇺', label: 'Русский' },
  { lang: 'sr', flag: '🇷🇸', label: 'Srpski' },
];

export const DEFAULT_LANG: Lang = 'en';

export const isLang = (value: unknown): value is Lang =>
  value === 'en' || value === 'ru' || value === 'sr';

export type { Dict, Lang } from '@/i18n/types';
export { msg, joinMsgs, type Msg, type MsgParam, type TextKey } from '@/i18n/msg';
