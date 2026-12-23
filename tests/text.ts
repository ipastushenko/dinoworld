import { textFor } from '@/i18n/lang';
import type { Msg } from '@/i18n/msg';

/** A message as the Russian player reads it (game logic keeps only keys). */
export const ru = (m: Msg | null | undefined): string => (m ? textFor('ru').t(m) : '');
