import { describe, expect, it } from 'vitest';

import { bodyOf } from '@/components/jungle/creatures/allBodies';
import { bakeCreature } from '@/components/jungle/creatures/bake';
import { hybridDesc } from '@/components/jungle/creatures/hybrid';
import type { CreatureDesc } from '@/components/jungle/creatures/species';

/** Every bone a description names is one of its joints, and the skeleton hangs together. */
function problems(d: CreatureDesc): string[] {
  const names = new Set(d.joints.map((j) => j.name));
  const out: string[] = [];
  const need = (n: string, what: string) => {
    if (!names.has(n)) out.push(`${what}: ${n}`);
  };
  if (names.size !== d.joints.length) out.push('two joints share a name');
  for (const j of d.joints) if (j.parent !== null) need(j.parent, `parent of ${j.name}`);
  for (const s of d.shapes) {
    if (s.kind === 'tube') for (const p of s.pts) need(p.bone, 'tube');
    if (s.kind === 'sheet') for (const p of s.tri) need(p.bone, 'sheet');
  }
  for (const e of d.eyes) need(e.bone, 'eye');
  for (const t of d.teeth) need(t.bone, 'teeth');
  for (const c of d.claws) need(c.bone, 'claw');
  const g = d.gait;
  for (const n of [g.head, g.jaw, ...g.brows, ...g.neck, ...g.spine, ...g.tail]) need(n, 'gait');
  for (const l of g.legs) for (const n of [l.hip, l.knee, l.ankle, l.foot, l.toe]) need(n, 'leg');
  return out;
}

const PAIRS: [string, string][] = [
  ['trex', 'triceratops'],
  ['diplodocus', 'trex'],
  ['triceratops', 'corythosaurus'],
  ['stegosaurus', 'ptero'],
  ['ptero', 'trex'],
];

describe('lab hybrids: the head of one species on the neck of another', () => {
  for (const [a, b] of PAIRS) {
    it(`${a} with the head of ${b}: a sound description`, () => {
      const A = bodyOf(a);
      const B = bodyOf(b);
      const d = hybridDesc(A, B);
      expect(problems(d)).toEqual([]);
      // The body's eyes are gone and the head's have come, as many as the head had.
      expect(d.eyes.length).toBe(B.eyes.length);
      expect(d.eyes.every((e) => e.bone === A.gait.head || e.bone.startsWith('x:'))).toBe(true);
      // The head sits where the body's head was.
      const head = d.joints.find((j) => j.name === A.gait.head);
      expect(head?.at).toEqual(A.joints.find((j) => j.name === A.gait.head)?.at);
      // The legs, gait and colours are the body's.
      expect(d.gait.legs).toBe(A.gait.legs);
      expect(d.colorings).toBe(A.colorings);
    });
  }

  it('bakes into a closed body with bones of its own', () => {
    const d = hybridDesc(bodyOf('trex'), bodyOf('triceratops'));
    const baked = bakeCreature(d);
    expect(baked.joints).toBe(d.joints.length);
    expect(baked.near.index.length / 3).toBeGreaterThan(1000);
    const n = baked.near.positions.length / 3;
    for (let i = 0; i < n * 4; i++) {
      if ((baked.near.skinWeight[i] ?? 0) > 0)
        expect(baked.near.skinIndex[i] ?? 0).toBeLessThan(d.joints.length);
    }
  }, 60_000);
});
