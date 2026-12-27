/**
 * Every ancient ruin is put together from parts by its own id, so two ruins of the same biome
 * are seldom alike: the shade of the stone, how the blocks are laid, the entrance, what guards
 * it, columns in front, towers at the corners, what is left on top, a plinth, the carvings,
 * and a few things standing around it. The biome still shows: its stone, and its own things
 * come more often (a stepped top in the jungle, a colonnade in the desert, towers in the
 * snow...).
 *
 * Only the look: the walls that stop the hero, the doors and the crates stay as chunk.ts made
 * them, and nothing here is solid.
 */
import type { BuildingStyle, Decay } from '@/game/world3d/chunk';

import { hash } from './util';

export type Masonry = 'ashlar' | 'big' | 'bricks';
export type Entrance = 'lintel' | 'arch' | 'stepped';
export type Guards = 'heads' | 'obelisks' | 'braziers' | 'none';
export type Towers = 'none' | 'one' | 'two';
export type TowerShape = 'round' | 'square';
export type Top = 'beams' | 'temple' | 'dome' | 'open';
export type Motif = 'dino' | 'spiral' | 'sun' | 'paw';
export type Extra =
  | 'colonnade'
  | 'fallenColumn'
  | 'buriedHead'
  | 'giantHead'
  | 'stoneRing'
  | 'arch'
  | 'standingStone'
  | 'basalt'
  | 'boulders'
  | 'obelisk'
  | 'altar'
  | 'wallStub'
  | 'stele';

/** Where an extra stands around the ruin (the way to the door stays free). */
export type Slot = 'left' | 'right' | 'back' | 'frontLeft' | 'frontRight' | 'around';

export interface Tint {
  color: string;
  mix: number;
}

export interface RuinDesign {
  tint: Tint | null;
  masonry: Masonry;
  entrance: Entrance;
  guards: Guards;
  /** Columns along the front: none, at the corners, or a portico of four. */
  portico: 0 | 2 | 4;
  towers: Towers;
  towerShape: TowerShape;
  top: Top;
  /** Steps of a stone base under the walls. */
  plinth: 0 | 1 | 2;
  motif: Motif;
  /** Carved slabs on the walls (side walls first, then the back). */
  carvings: 0 | 1 | 2 | 3;
  extras: { kind: Extra; slot: Slot }[];
}

const TINTS: readonly (Tint | null)[] = [
  null,
  { color: '#b08a5a', mix: 0.18 },
  { color: '#6a7a8a', mix: 0.15 },
  { color: '#5a7a3a', mix: 0.14 },
  { color: '#ece4d0', mix: 0.2 },
];

/** Things each biome likes to have around its ruins (more weight, more often). */
const EXTRAS_OF: Record<BuildingStyle, Partial<Record<Extra, number>>> = {
  forester: { arch: 4, fallenColumn: 2, standingStone: 1, wallStub: 2, stele: 1, altar: 1 },
  ranger: { standingStone: 4, stele: 2, fallenColumn: 2, arch: 1, altar: 1, obelisk: 1 },
  stilt: { giantHead: 4, stele: 2, fallenColumn: 1, altar: 2, wallStub: 1 },
  adobe: { colonnade: 4, buriedHead: 4, obelisk: 2, fallenColumn: 1, altar: 1 },
  log: { standingStone: 2, wallStub: 2, stele: 2, obelisk: 1, fallenColumn: 1 },
  cave: { boulders: 5, standingStone: 1, stele: 1, wallStub: 1 },
  fieldLab: { basalt: 5, obelisk: 2, altar: 1, boulders: 1 },
  hangar: { stoneRing: 6, altar: 2, obelisk: 1 },
};

/** Extras that take the whole space around the ruin. */
const AROUND: readonly Extra[] = ['stoneRing', 'basalt', 'boulders'];

function seeded(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100003;
  let k = 0;
  return () => hash(h, 4000 + k++);
}

function choose<T>(roll: number, options: readonly (readonly [T, number])[]): T {
  const total = options.reduce((s, [, w]) => s + w, 0);
  let at = roll * total;
  for (const [value, w] of options) {
    if (at < w) return value;
    at -= w;
  }
  const last = options[options.length - 1];
  if (!last) throw new Error('no options');
  return last[0];
}

/** The design of one ruin: always the same for the same id. */
export function designRuin(id: string, style: BuildingStyle, decay: Decay): RuinDesign {
  const next = seeded(id);
  const tint = choose(
    next(),
    TINTS.map((t, i) => [t, i === 0 ? 2 : 1] as const),
  );
  const masonry = choose<Masonry>(next(), [
    ['ashlar', 3],
    ['big', 2],
    ['bricks', 2],
  ]);
  const entrance = choose<Entrance>(next(), [
    ['lintel', 3],
    ['arch', style === 'adobe' || style === 'forester' ? 4 : 2],
    ['stepped', style === 'stilt' ? 4 : 2],
  ]);
  const guards = choose<Guards>(next(), [
    ['heads', 3],
    ['obelisks', style === 'adobe' || style === 'fieldLab' ? 3 : 1.5],
    ['braziers', 1.5],
    ['none', 1],
  ]);
  const portico = choose<0 | 2 | 4>(next(), [
    [0, 1.5],
    [2, 3],
    [4, style === 'adobe' || style === 'hangar' ? 3 : 1.5],
  ]);
  const towers = choose<Towers>(next(), [
    ['none', style === 'log' ? 0.5 : 4],
    ['one', style === 'log' ? 4 : 1.5],
    ['two', style === 'log' ? 2 : 0.8],
  ]);
  const towerShape = choose<TowerShape>(next(), [
    ['round', style === 'log' ? 4 : 2],
    ['square', 2],
  ]);
  // A cave has the cliff for a roof; only a whole ruin keeps a temple top or a dome.
  const whole = decay === 'wild';
  const top =
    style === 'cave'
      ? 'beams'
      : choose<Top>(next(), [
          ['beams', 3],
          ['temple', whole ? (style === 'stilt' ? 6 : 1.5) : 0],
          ['dome', decay === 'ruin' ? 0 : style === 'log' || style === 'hangar' ? 2.5 : 1],
          ['open', 1.5],
        ]);
  const plinth = choose<0 | 1 | 2>(next(), [
    [0, 3],
    [1, style === 'stilt' ? 4 : 2],
    [2, style === 'stilt' ? 2 : 0.8],
  ]);
  const motif = choose<Motif>(next(), [
    ['dino', 3],
    ['spiral', 2],
    ['sun', style === 'adobe' || style === 'stilt' ? 3 : 1.5],
    ['paw', 1.5],
  ]);
  const carvings = choose<0 | 1 | 2 | 3>(next(), [
    [0, 0.6],
    [1, 1.5],
    [2, 3],
    [3, 1.5],
  ]);

  // One to three things around it, each in its own place. The biome's own things first.
  const weights = Object.entries(EXTRAS_OF[style]) as [Extra, number][];
  const count = choose<number>(next(), [
    [1, 1],
    [2, 3],
    [3, 2],
  ]);
  const free: Slot[] = ['left', 'right', 'back', 'frontLeft', 'frontRight'];
  // Towers stand at the back corners: keep the back for them.
  if (towers !== 'none') free.splice(free.indexOf('back'), 1);
  const extras: { kind: Extra; slot: Slot }[] = [];
  const taken = new Set<Extra>();
  for (let i = 0; i < count && free.length > 0; i++) {
    const left = weights.filter(([k]) => !taken.has(k));
    if (left.length === 0) break;
    const kind = choose(next(), left);
    taken.add(kind);
    if (AROUND.includes(kind)) {
      if (extras.some((e) => e.slot === 'around')) continue;
      extras.push({ kind, slot: 'around' });
      continue;
    }
    const at = Math.floor(next() * free.length);
    const slot = free[at] ?? 'left';
    free.splice(at, 1);
    extras.push({ kind, slot });
  }
  return {
    tint,
    masonry,
    entrance,
    guards,
    portico,
    towers,
    towerShape,
    top,
    plinth,
    motif,
    carvings,
    extras,
  };
}

/** A short name of a design, to compare designs in tests. */
export const designKey = (d: RuinDesign) =>
  [
    d.tint?.color ?? '-',
    d.masonry,
    d.entrance,
    d.guards,
    d.portico,
    d.towers,
    d.towerShape,
    d.top,
    d.plinth,
    d.motif,
    d.carvings,
    ...d.extras.map((e) => `${e.kind}@${e.slot}`),
  ].join('|');
