import type { Rect, Vec2 } from '@/game/world3d/geometry';
import type { City } from '@/game/world3d/landmarks';

/** What each tent of the research camp holds (a tab of the camp window). */
export type TentTab = 'shop' | 'quests' | 'nest' | 'work' | 'pedia';
export const TENT_TABS: readonly TentTab[] = ['quests', 'shop', 'nest', 'work', 'pedia'];

export interface Tent {
  tab: TentTab;
  /** Middle of the tent. */
  x: number;
  z: number;
  /** Width along x and depth along z, in metres. */
  w: number;
  d: number;
  /** Where its door looks (a unit step along x or z). */
  door: Vec2;
  /** Right in front of the door: E here opens the tent. */
  front: Vec2;
}

export interface CampLayout {
  tents: Tent[];
  fire: Vec2;
  tower: Vec2;
  helipad: Vec2;
  flag: Vec2;
  /** The fence: stakes all round, with a wide opening at the gate. */
  fence: Rect[];
  /** Everything the hero bumps into. */
  rects: Rect[];
  /** Half the width of the opening in the fence. */
  gateHalf: number;
}

export const TENT_W = 2.8;
export const TENT_D = 2.6;
const FENCE = 0.3;
const GATE_HALF = 2.2;

const rect = (x: number, z: number, w: number, d: number): Rect => ({
  minX: x - w / 2,
  maxX: x + w / 2,
  minZ: z - d / 2,
  maxZ: z + d / 2,
});

/**
 * The research camp in place of the old town: a stake fence with a wide gate (on the +x
 * side), five tents with their doors to the middle, a campfire, a watchtower, a helipad and a
 * flag. Everything is placed from the middle of the camp, so the camp can be walked into.
 */
export function campLayout(home: City): CampLayout {
  const { x, z, half } = home;
  const tent = (tab: TentTab, dx: number, dz: number, door: Vec2): Tent => {
    const across = door.x !== 0;
    const w = across ? TENT_D : TENT_W;
    const d = across ? TENT_W : TENT_D;
    const reach = (across ? w : d) / 2 + 0.9;
    return {
      tab,
      x: x + dx,
      z: z + dz,
      w,
      d,
      door,
      front: { x: x + dx + door.x * reach, z: z + dz + door.z * reach },
    };
  };
  const row = half - 2.2;
  const tents = [
    // Across from the gate: the quest board, the reason people come to camp.
    tent('quests', -row, 0, { x: 1, z: 0 }),
    tent('shop', -3.2, row, { x: 0, z: -1 }),
    tent('nest', 1.6, row, { x: 0, z: -1 }),
    tent('work', -3.2, -row, { x: 0, z: 1 }),
    tent('pedia', 1.6, -row, { x: 0, z: 1 }),
  ];
  const fire = { x: x + 0.6, z };
  const tower = { x: x + half - 1.6, z: z + half - 1.6 };
  const helipad = { x: x + half - 2.1, z: z - half + 2.1 };
  const flag = { x: x + half - 0.6, z: z + GATE_HALF + 0.9 };
  const fence: Rect[] = [
    { minX: x - half, maxX: x + half, minZ: z + half - FENCE, maxZ: z + half },
    { minX: x - half, maxX: x + half, minZ: z - half, maxZ: z - half + FENCE },
    { minX: x - half, maxX: x - half + FENCE, minZ: z - half, maxZ: z + half },
    { minX: x + half - FENCE, maxX: x + half, minZ: z - half, maxZ: z - GATE_HALF },
    { minX: x + half - FENCE, maxX: x + half, minZ: z + GATE_HALF, maxZ: z + half },
  ];
  const rects = [
    ...fence,
    ...tents.map((t) => rect(t.x, t.z, t.w - 0.2, t.d - 0.2)),
    rect(fire.x, fire.z, 1.1, 1.1),
    rect(tower.x, tower.z, 1.6, 1.6),
    // The helicopter's body (its rotor is up high, out of the way).
    rect(helipad.x, helipad.z, 1.2, 3),
    rect(flag.x, flag.z, 0.3, 0.3),
  ];
  return { tents, fire, tower, helipad, flag, fence, rects, gateHalf: GATE_HALF };
}

/** The tent whose door the hero is at, if any. */
export function tentAt(layout: CampLayout, p: Vec2, reach: number): Tent | null {
  let best: Tent | null = null;
  let bestD = reach;
  for (const t of layout.tents) {
    const d = Math.hypot(t.front.x - p.x, t.front.z - p.z);
    if (d < bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}
