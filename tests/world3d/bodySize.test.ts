import { describe, expect, it } from 'vitest';

import { bodyIdOf, bodyOf, BODY_IDS } from '@/components/jungle/creatures/allBodies';
import type { CreatureDesc } from '@/components/jungle/creatures/species';
import { SPECIES } from '@/game/species';
import { BODY_SIZE } from '@/game/world3d/bodySize';

declare const process: { env: Record<string, string | undefined> };
interface Fs {
  writeFileSync: (path: string, text: string) => void;
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;

/** Length (nose to tail tip), width (the widest, wings folded) and height of a body, metres. */
function measure(d: CreatureDesc): { length: number; width: number; height: number } {
  let z0 = Infinity;
  let z1 = -Infinity;
  let x1 = 0;
  let y1 = 0;
  for (const j of d.joints) {
    z0 = Math.min(z0, j.at[2]);
    z1 = Math.max(z1, j.at[2]);
    y1 = Math.max(y1, j.at[1]);
  }
  for (const s of d.shapes) {
    if (s.kind !== 'tube') continue;
    for (const q of s.pts) {
      z0 = Math.min(z0, q.at[2] - q.r);
      z1 = Math.max(z1, q.at[2] + q.r);
      // A flier's wing tubes would make it as wide as its span: the body counts.
      if (!d.gait.wings) x1 = Math.max(x1, Math.abs(q.at[0]) + q.r);
      y1 = Math.max(y1, q.at[1] + q.r);
    }
  }
  if (d.gait.wings || x1 === 0) x1 = (y1 * 0.35) / 2;
  const r = (v: number) => Math.round(v * 100) / 100;
  return { length: r(z1 - z0), width: r(x1 * 2), height: r(y1) };
}

const table = () =>
  Object.fromEntries(
    Object.keys(SPECIES)
      .sort()
      .map((id) => [id, measure(bodyOf(bodyIdOf(id)))]),
  );

describe('body sizes for the rules', () => {
  it('every species of the game has a baked body', () => {
    for (const id of Object.keys(SPECIES)) expect(BODY_IDS).toContain(bodyIdOf(id));
  });

  it('the table in src/game matches the bodies (BODY_WRITE=1 writes it)', async () => {
    const now = table();
    if (process.env.BODY_WRITE) {
      const lines = Object.entries(now).map(
        ([id, s]) => `  ${id}: { length: ${s.length}, width: ${s.width}, height: ${s.height} },`,
      );
      const { writeFileSync } = await nodeFs();
      writeFileSync(
        'src/game/world3d/bodySize.ts',
        `import type { Species } from '@/game/types';

/**
 * How big each species' body is in the world (metres, grown half as big again as the real
 * animal): nose to tail tip, the widest across (wings folded) and the height. Made from the
 * bodies by tests/world3d/bodySize.test.ts (BODY_WRITE=1); the rules use it for the room an
 * animal takes, how near the explorer comes and how far it sees.
 */
export const BODY_SIZE: Record<Species, { length: number; width: number; height: number }> = {
${lines.join('\n')}
};
`,
      );
      return;
    }
    expect(BODY_SIZE).toEqual(now);
  });
});
