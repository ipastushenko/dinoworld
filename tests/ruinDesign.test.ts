import { describe, expect, it } from 'vitest';

import { designKey, designRuin, type RuinDesign } from '@/components/three/ruinDesign';
import type { BuildingStyle, Decay } from '@/game/world3d/chunk';

const STYLES: BuildingStyle[] = [
  'forester',
  'ranger',
  'stilt',
  'adobe',
  'log',
  'cave',
  'fieldLab',
  'hangar',
];
const DECAYS: Decay[] = ['wild', 'half', 'ruin'];
const ids = (n: number) => Array.from({ length: n }, (_, i) => `house:${i * 37 + 5},${i % 7}`);

const designs = (style: BuildingStyle, n = 120): RuinDesign[] =>
  ids(n).map((id, i) => designRuin(id, style, DECAYS[i % 3] ?? 'wild'));

const share = (list: RuinDesign[], test: (d: RuinDesign) => boolean) =>
  list.filter(test).length / list.length;

describe('ruin designs', () => {
  it('the same ruin always looks the same', () => {
    for (const style of STYLES)
      for (const id of ids(10))
        expect(designKey(designRuin(id, style, 'half'))).toBe(
          designKey(designRuin(id, style, 'half')),
        );
  });

  it('ruins of one biome are seldom alike', () => {
    for (const style of STYLES) {
      const list = designs(style);
      const keys = new Set(list.map(designKey));
      expect(keys.size / list.length).toBeGreaterThan(0.95);
      // Each part really changes from ruin to ruin.
      for (const part of ['masonry', 'entrance', 'guards', 'portico', 'motif'] as const)
        expect(new Set(list.map((d) => d[part])).size).toBeGreaterThan(1);
    }
  });

  it('the biome still shows in its ruins', () => {
    const jungle = designs('stilt', 300);
    const desert = designs('adobe', 300);
    const snow = designs('log', 300);
    const meadow = designs('forester', 300);
    const temple = (d: RuinDesign) => d.top === 'temple';
    expect(share(jungle, temple)).toBeGreaterThan(share(meadow, temple) * 2);
    const sandy = (d: RuinDesign) =>
      d.extras.some((e) => e.kind === 'colonnade' || e.kind === 'buriedHead');
    expect(share(desert, sandy)).toBeGreaterThan(0.6);
    expect(share(meadow, sandy)).toBe(0);
    const towers = (d: RuinDesign) => d.towers !== 'none';
    expect(share(snow, towers)).toBeGreaterThan(share(meadow, towers) * 2);
    const plinth = (d: RuinDesign) => d.plinth > 0;
    expect(share(jungle, plinth)).toBeGreaterThan(share(meadow, plinth));
  });

  it('what cannot be: a cave has its cliff for a roof, a ruin no temple or dome', () => {
    for (const d of designs('cave')) expect(d.top).toBe('beams');
    for (const style of STYLES)
      for (const id of ids(40)) {
        const ruin = designRuin(id, style, 'ruin');
        expect(['temple', 'dome']).not.toContain(ruin.top);
        expect(designRuin(id, style, 'half').top).not.toBe('temple');
      }
  });

  it('things around a ruin each have their own place, the door stays free', () => {
    for (const style of STYLES)
      for (const d of designs(style)) {
        expect(d.extras.length).toBeGreaterThanOrEqual(1);
        expect(d.extras.length).toBeLessThanOrEqual(3);
        const slots = d.extras.map((e) => e.slot);
        expect(new Set(slots).size).toBe(slots.length);
        expect(new Set(d.extras.map((e) => e.kind)).size).toBe(d.extras.length);
        // Towers stand at the back corners: nothing else goes to the back then.
        if (d.towers !== 'none') expect(slots).not.toContain('back');
      }
  });
});
