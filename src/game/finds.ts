/**
 * Everything archaeology can find: five bones of every kind of animal, fossils, amber and the
 * old expedition's things. A find has an id (`bone:trex:skull`, `fossil:ammonite`...), a
 * shape on the dig's grid and a group (the museum hall it belongs to).
 */
import { EVERY_SPECIES, SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import type { Biome } from '@/game/world3d/noise';
import { msg, type Msg, type TextKey } from '@/i18n/msg';

/** The five bones of a skeleton; flyers have wings and swimmers flippers instead of legs. */
export const BONE_PARTS = ['skull', 'spine', 'ribs', 'limbs', 'tail'] as const;
export type BonePart = (typeof BONE_PARTS)[number];

export const FOSSILS = [
  'ammonite',
  'fern',
  'footprint',
  'egg',
  'tooth',
  'shell',
  'coprolite',
  'feather',
  'fish',
  'dragonfly',
  'seaUrchin',
  'pinecone',
] as const;
export const AMBERS = ['mosquito', 'feather', 'ant', 'spider', 'flower', 'beetle'] as const;
export const ITEMS = [
  'compass',
  'spectacles',
  'watch',
  'notebook',
  'lantern',
  'mapTube',
  'whistle',
  'photo',
  'key',
  'letter',
] as const;

export type FossilId = `fossil:${(typeof FOSSILS)[number]}`;
export type AmberId = `amber:${(typeof AMBERS)[number]}`;
export type ItemId = `item:${(typeof ITEMS)[number]}`;
export type BoneId = `bone:${Species}:${BonePart}`;
export type FindId = BoneId | FossilId | AmberId | ItemId;
export type FindKind = 'bone' | 'fossil' | 'amber' | 'item';

export const boneId = (species: Species, part: BonePart): BoneId => `bone:${species}:${part}`;

export const ALL_BONES: readonly BoneId[] = EVERY_SPECIES.flatMap((s) =>
  BONE_PARTS.map((p) => boneId(s, p)),
);
export const OTHER_FINDS: readonly (FossilId | AmberId | ItemId)[] = [
  ...FOSSILS.map((f): FossilId => `fossil:${f}`),
  ...AMBERS.map((a): AmberId => `amber:${a}`),
  ...ITEMS.map((i): ItemId => `item:${i}`),
];
export const ALL_FINDS: readonly FindId[] = [...ALL_BONES, ...OTHER_FINDS];

export const findKind = (id: FindId): FindKind => id.slice(0, id.indexOf(':')) as FindKind;

/** The kind and part of a bone, or null for any other find. */
export function boneOf(id: FindId): { species: Species; part: BonePart } | null {
  if (!id.startsWith('bone:')) return null;
  const [, species, part] = id.split(':') as [string, Species, BonePart];
  return { species, part };
}

/** The name key of a find's short name (the part for bones). */
export function findNameKey(id: FindId): string {
  const bone = boneOf(id);
  if (bone) return `find.bone.${limbWord(bone.species, bone.part)}`;
  return `find.${id.replace(':', '.')}.name`;
}

/** A find's name as a message: "Triceratops: skull", or the fossil's own name. */
export function findMsg(id: FindId): Msg {
  const bone = boneOf(id);
  const what = msg(findNameKey(id) as TextKey);
  return bone ? msg('find.ofSpecies', { species: bone.species, what }) : what;
}

/** Wings for flyers, flippers for swimmers, legs for the rest. */
export function limbWord(species: Species, part: BonePart): string {
  if (part !== 'limbs') return part;
  const s = SPECIES[species];
  return s.flies ? 'wings' : s.water ? 'flippers' : 'legs';
}

export const FIND_EMOJI: Record<FindKind, string> = {
  bone: '🦴',
  fossil: '🐚',
  amber: '🟠',
  item: '🧭',
};

const ITEM_EMOJI: Record<string, string> = {
  'fossil:ammonite': '🐚',
  'fossil:fern': '🌿',
  'fossil:footprint': '🐾',
  'fossil:egg': '🥚',
  'fossil:tooth': '🦷',
  'fossil:shell': '🦪',
  'fossil:coprolite': '💩',
  'fossil:feather': '🪶',
  'fossil:fish': '🐟',
  'fossil:dragonfly': '🪰',
  'fossil:seaUrchin': '🦔',
  'fossil:pinecone': '🌰',
  'item:compass': '🧭',
  'item:spectacles': '👓',
  'item:watch': '⌚',
  'item:notebook': '📓',
  'item:lantern': '🏮',
  'item:mapTube': '🗺️',
  'item:whistle': '📯',
  'item:photo': '🖼️',
  'item:key': '🗝️',
  'item:letter': '✉️',
};

export const findEmoji = (id: FindId): string =>
  findKind(id) === 'amber' ? '🟠' : (ITEM_EMOJI[id] ?? FIND_EMOJI[findKind(id)]);

/**
 * The find's shape on the dig grid: cells as [column, row] offsets. Long bones lie in a row,
 * a skull or ribs take a square, small things one cell.
 */
export function findShape(id: FindId): readonly (readonly [number, number])[] {
  const bone = boneOf(id);
  if (bone) {
    switch (bone.part) {
      case 'skull':
      case 'ribs':
        return [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ];
      case 'spine':
      case 'tail':
        return [
          [0, 0],
          [1, 0],
          [2, 0],
        ];
      case 'limbs':
        return [
          [0, 0],
          [0, 1],
        ];
    }
  }
  if (findKind(id) === 'item' || id === 'fossil:fern' || id === 'fossil:fish')
    return [
      [0, 0],
      [1, 0],
    ];
  return [[0, 0]];
}

/**
 * Where a kind's bones lie: the lands it lives in. Sea reptiles' bones lie on dry land that
 * was sea floor once (desert and rocks), as they really do.
 */
export function bonesLand(species: Species): readonly Biome[] {
  const s = SPECIES[species];
  if (s.water) return ['desert', 'rocky', 'meadow'];
  const lands = s.live.map(([b]) => b).filter((b) => b !== 'lake');
  // The legend lives nowhere: its bones lie under the volcanoes.
  return lands.length > 0 ? lands : ['volcano', 'rocky'];
}
