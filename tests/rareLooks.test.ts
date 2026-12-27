import { describe, expect, it } from 'vitest';

import { LOOKS } from '@/components/three/dinoLooks';
import { buildDino, paletteFor } from '@/components/three/dinoShapes';
import type { DinoColor, Species } from '@/game/types';

const KINDS: Species[] = ['trex', 'stegosaurus', 'ptero', 'plesio'];

const model = (s: Species, c: DinoColor) => buildDino(LOOKS[s], paletteFor(LOOKS[s], c), c).body;

function darkVertices(s: Species, c: DinoColor): number {
  const col = model(s, c).getAttribute('color');
  let n = 0;
  for (let i = 0; i < col.count; i++) {
    if (col.getX(i) + col.getY(i) + col.getZ(i) < 0.3) n++;
  }
  return n;
}

describe('golden and white dinosaurs', () => {
  it('have dark pupils, like every other dinosaur', () => {
    for (const s of KINDS) {
      for (const c of ['gold', 'white'] as const) expect(darkVertices(s, c)).toBeGreaterThan(0);
    }
  });

  it('keep the pattern of their kind: two kinds of one rare colour differ', () => {
    for (const c of ['gold', 'white'] as const) {
      const a = paletteFor(LOOKS.trex, c);
      const b = paletteFor(LOOKS.stegosaurus, c);
      expect(a).not.toEqual(b);
      // Crests and plates stand out from the body.
      expect(a.accent).not.toBe(a.main);
    }
  });

  it('have their own marks (coins, frost) on every kind of body', () => {
    for (const s of KINDS) {
      const plain = model(s, 'normal').getAttribute('position').count;
      expect(model(s, 'gold').getAttribute('position').count).toBeGreaterThan(plain);
      expect(model(s, 'white').getAttribute('position').count).toBeGreaterThan(plain);
    }
  });
});
