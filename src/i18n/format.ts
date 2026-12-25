import { SHOP_ITEMS } from '@/game/city';
import { ITEM } from '@/game/farm/catalog';
import { ROLES } from '@/game/farm/jobs';
import { PUZZLE_INFO } from '@/game/puzzles';
import { PEOPLE } from '@/game/quests';
import { COLOR_INFO, SPECIES } from '@/game/species';
import { BIOME_INFO } from '@/game/world3d/noise';
import type { Msg, MsgParam } from '@/i18n/msg';
import type { Dict, Lang } from '@/i18n/types';

/** Which table a parameter's id is looked up in, by the parameter's name. */
const TABLES = {
  species: 'species',
  finder: 'species',
  body: 'species',
  parts: 'species',
  a: 'job',
  b: 'job',
  item: 'item',
  items: 'item',
  color: 'color',
  person: 'person',
  job: 'job',
  shop: 'shop',
  puzzle: 'puzzle',
  biomes: 'biome',
} as const;
type Table = (typeof TABLES)[keyof typeof TABLES];

type EmojiTable = Partial<Record<string, { emoji: string }>>;
const byId = (list: readonly { id: string; emoji: string }[]): EmojiTable =>
  Object.fromEntries(list.map((x) => [x.id, x]));

const EMOJI: Record<Table, EmojiTable> = {
  species: SPECIES,
  item: ITEM,
  color: COLOR_INFO,
  person: PEOPLE,
  job: ROLES,
  shop: byId(SHOP_ITEMS),
  puzzle: PUZZLE_INFO,
  biome: BIOME_INFO,
};

/** How keys and buttons are called in hints like "{@E} — open". */
export type Controls = 'keys' | 'pad';

const KEYS: Record<Controls, Record<string, string>> = {
  keys: { E: 'E', B: 'B', R: 'R', F: 'F', T: 'T', Q: 'Q', RUN: 'Shift', FWD: 'W' },
  pad: { E: 'A', B: 'Start', R: 'Y', F: 'X', T: '↓', Q: 'X', RUN: 'LT', FIRE: 'RT', FWD: '🕹️↑' },
};

/** Which plural form (0, 1 or 2) a number takes. */
export function pluralForm(lang: Lang, n: number): number {
  if (lang === 'en') return n === 1 ? 0 : 1;
  const ones = n % 10;
  const tens = n % 100;
  if (ones === 1 && tens !== 11) return 0;
  if (ones >= 2 && ones <= 4 && (tens < 12 || tens > 14)) return 1;
  return 2;
}

const PLACEHOLDER = /\{(@?)([\w.]+)(?::(\w+))?(?:#([^}]*))?\}/g;

interface Ctx {
  dict: Dict;
  lang: Lang;
  controls: Controls;
  /** Mark key names with KEY_OPEN…KEY_CLOSE, so the page can draw them as buttons. */
  rich?: boolean;
}

/** Around a key name in rich text: `<KeyText>` draws it as a key or a gamepad button. */
export const KEY_OPEN = '\uE000';
export const KEY_CLOSE = '\uE001';
/** Rich text without its key marks. */
export const plainText = (s: string) => s.replace(/[\uE000\uE001]/g, '');

function entryText(
  ctx: Ctx,
  table: Table,
  id: string,
  mod: string | undefined,
): string | undefined {
  const entry: unknown = (ctx.dict[table] as Record<string, unknown>)[id];
  if (typeof entry === 'string') return entry;
  if (typeof entry !== 'object' || entry === null) return undefined;
  const fields = entry as Record<string, string | undefined>;
  if (mod && mod in fields) return fields[mod];
  return fields.name;
}

function paramText(ctx: Ctx, name: string, value: MsgParam, mod: string | undefined): string {
  if (Array.isArray(value)) {
    return value
      .map((v: MsgParam) => paramText(ctx, name, v, mod))
      .join(mod === 'list' ? ', ' : ' ');
  }
  if (typeof value === 'number') return String(value);
  if (typeof value === 'object') return formatMsg(ctx, value as Msg);
  const table: Table | undefined = (TABLES as Record<string, Table | undefined>)[name];
  if (!table) return value;
  const emoji = EMOJI[table][value]?.emoji ?? '';
  if (mod === 'emoji') return emoji;
  if (mod === 'list') return `${emoji} ${entryText(ctx, table, value, undefined) ?? value}`.trim();
  const text = entryText(ctx, table, value, mod) ?? value;
  return mod === 'lc' ? text.toLocaleLowerCase(ctx.lang) : text;
}

export function formatMsg(ctx: Ctx, m: Msg): string {
  // A key from somewhere else (an old save) shows nothing instead of breaking the page.
  const template = (ctx.dict.text as Partial<Record<string, string>>)[m.key];
  if (template === undefined) return '';
  const params = m.params ?? {};
  return template
    .replace(PLACEHOLDER, (_all, at: string, name: string, mod?: string, forms?: string) => {
      if (at) {
        const key =
          name === 'FIRE' && ctx.controls === 'keys'
            ? ctx.dict.text['key.space']
            : (KEYS[ctx.controls][name] ?? name);
        return ctx.rich ? KEY_OPEN + key + KEY_CLOSE : key;
      }
      const value = params[name];
      if (forms !== undefined) {
        const n = typeof value === 'number' ? value : 0;
        const list = forms.split('|');
        return list[Math.min(pluralForm(ctx.lang, n), list.length - 1)] ?? '';
      }
      return value === undefined ? '' : paramText(ctx, name, value, mod);
    })
    .replace(/ {2,}/g, ' ')
    .trim();
}
