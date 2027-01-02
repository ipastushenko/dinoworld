import { Vector3 } from 'three';

import { GROUPS } from '@/components/jungle/creatures/catalog';

/** Where everyone lives in the dinosaur park (zoo.tsx): paddocks round a pond. */
export const POND_R = 36;
export type Kind = 'walk' | 'fly' | 'swim';
export interface Spot {
  id: string;
  kind: Kind;
  /** The middle and size of its round; its paddock's feeding place. */
  cx: number;
  cz: number;
  r: number;
  feed: Vector3;
  /** Flying height, or swimming depth. */
  h: number;
}

const SECTORS: { group: readonly string[]; from: number; to: number }[] = [
  { group: GROUPS.hunters, from: -0.35, to: 1.25 },
  { group: GROUPS.longnecks, from: 1.35, to: 2.55 },
  { group: GROUPS.plantEaters, from: 2.65, to: 4.25 },
  { group: GROUPS.neighbours, from: 4.35, to: 5.05 },
  { group: GROUPS.fliers, from: 5.15, to: 5.85 },
];

/** How big a round each one walks: by its length. */
const roundOf = (len: number) => Math.max(2.1, Math.min(16.5, len * 0.42));

/** Laying out the park: each paddock in rows along its arc, the biggest farthest out. */
export function layout(lengths: Record<string, number>, water: Set<string>): Spot[] {
  const spots: Spot[] = [];
  for (const s of SECTORS) {
    const ids = s.group
      .filter((id) => !water.has(id))
      .sort((a, b) => (lengths[a] ?? 1) - (lengths[b] ?? 1));
    let rr = POND_R + 13;
    let along = 0;
    let row = 0;
    const mid = (s.from + s.to) / 2;
    const feed = new Vector3(Math.cos(mid) * (POND_R + 9), 0, Math.sin(mid) * (POND_R + 9));
    for (const id of ids) {
      const r = roundOf(lengths[id] ?? 2);
      const w = 2 * r + 2.2;
      if (along + w > rr * (s.to - s.from)) {
        rr += row + 3;
        along = 0;
        row = 0;
      }
      const a = s.from + (along + w / 2) / rr;
      along += w;
      row = Math.max(row, 2 * r);
      const fly = s.group === GROUPS.fliers;
      spots.push({
        id,
        kind: fly ? 'fly' : 'walk',
        cx: Math.cos(a) * (rr + r),
        cz: Math.sin(a) * (rr + r),
        r: fly ? r * 2.2 : r,
        feed,
        h: fly ? 13 + (spots.length % 5) * 4.5 : 0,
      });
    }
  }
  // The pond: each swimmer on its own ring round the middle.
  const swimmers = [...water];
  swimmers.forEach((id, k) => {
    spots.push({
      id,
      kind: 'swim',
      cx: 0,
      cz: 0,
      r: 9 + (k / Math.max(1, swimmers.length - 1)) * (POND_R - 18),
      feed: new Vector3(0, 0, 0),
      h: 0,
    });
  });
  return spots;
}
