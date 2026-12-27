import { describe, expect, it } from 'vitest';

import { LOOKS } from '@/components/three/dinoLooks';
import { buildDino } from '@/components/three/dinoShapes';
import { ALL_SPECIES, COMMON_SPECIES, LEGEND, RARE_SPECIES, SPECIES } from '@/game/species';
import { BIOME_INFO } from '@/game/world3d/noise';
import { en } from '@/i18n/en';
import { ru } from '@/i18n/ru';
import { sr } from '@/i18n/sr';

describe('the 99 kinds', () => {
  it('has 99 species, a few of them rare', () => {
    expect(ALL_SPECIES).toHaveLength(99);
    expect(RARE_SPECIES.length).toBeGreaterThanOrEqual(6);
    expect(COMMON_SPECIES.length).toBeGreaterThan(RARE_SPECIES.length);
  });

  it('the legend lives in no forest: only the Dark Town tower holds it', () => {
    expect(SPECIES[LEGEND].legend).toBe(true);
    expect(SPECIES[LEGEND].live).toEqual([]);
    expect(ALL_SPECIES).not.toContain(LEGEND);
    expect(RARE_SPECIES).not.toContain(LEGEND);
    expect(buildDino(LOOKS[LEGEND], LOOKS[LEGEND].palette, 'normal').top).toBeGreaterThan(1);
    for (const dict of [en, ru, sr]) {
      expect(dict.species[LEGEND].name.length).toBeGreaterThan(3);
      expect(dict.riddle[LEGEND].length).toBeGreaterThan(10);
    }
  });

  it('every kind lives somewhere, has a look, a model and texts in three languages', () => {
    for (const s of ALL_SPECIES) {
      const info = SPECIES[s];
      expect(info.live.length).toBeGreaterThan(0);
      for (const [biome] of info.live) expect(BIOME_INFO[biome]).toBeDefined();
      if (info.water) expect(info.live.map(([b]) => b)).toEqual(['lake']);
      const look = LOOKS[s];
      expect(look.stance === 'flyer').toBe(info.flies);
      expect(look.stance === 'swimmer').toBe(info.water);
      const model = buildDino(look, look.palette, 'spotted');
      expect(model.top).toBeGreaterThan(0.3);
      expect(model.body.getAttribute('position').count).toBeGreaterThan(100);
      for (const dict of [en, ru, sr]) {
        expect(dict.species[s].name.length).toBeGreaterThan(2);
        expect(dict.species[s].about.length).toBeGreaterThan(5);
        expect(dict.riddle[s].length).toBeGreaterThan(20);
      }
    }
  });

  it('the rare giants live far away', () => {
    for (const s of ['argentino', 'giganoto', 'quetzal', 'mosa'] as const) {
      expect(SPECIES[s].rare).toBe(true);
      expect(SPECIES[s].from).toBeGreaterThanOrEqual(350);
    }
  });

  it('the neighbours of the dinosaurs are not dinosaurs, and neither are pterosaurs and sea reptiles', () => {
    const neighbours = [
      'deinosuchus',
      'archelon',
      'repenomamus',
      'koolasuchus',
      'beelzebufo',
      'estesia',
    ] as const;
    for (const s of neighbours) expect(SPECIES[s].kin).not.toBe('dino');
    for (const s of ALL_SPECIES) {
      if (SPECIES[s].flies) expect(SPECIES[s].kin).toBe('ptero');
      if (SPECIES[s].water && SPECIES[s].kin !== 'turtle') expect(SPECIES[s].kin).toBe('sea');
    }
    expect(SPECIES.trex.kin).toBe('dino');
    for (const dict of [en, ru, sr]) {
      for (const s of neighbours) expect(dict.species[s].name.length).toBeGreaterThan(3);
    }
  });
});
