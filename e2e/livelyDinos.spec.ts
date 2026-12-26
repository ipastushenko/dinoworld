import { expect, test, type Page } from '@playwright/test';

import { openGame, shot, teleport } from './helpers';

/**
 * Lively wild dinosaurs (a visual detail, not tagged): grown-ups graze with the head down,
 * look round and scratch; a baby plays round and round and walks back to its mother; a
 * sleeper lies on its side under a big Zzz that floats up above the grass.
 */
interface Wild {
  id: string;
  x: number;
  z: number;
  mode: string;
  act?: string;
}
interface HeroSim {
  hero: { x: number; z: number; angle: number };
  hunt: { wild: Wild[] };
}

async function place(
  page: Page,
  id: string,
  species: string,
  ahead: number,
  side: number,
  extra: Record<string, unknown>,
  baby = false,
) {
  await page.evaluate(
    ({ id, species, ahead, side, extra, baby }) => {
      const d = window.__dino;
      const { x, z, angle } = (d?.sim as () => HeroSim)().hero;
      const spot = {
        id,
        species,
        color: 'normal',
        baby,
        x: x + Math.sin(angle) * ahead + Math.cos(angle) * side,
        z: z + Math.cos(angle) * ahead - Math.sin(angle) * side,
      };
      (d?.placeDino as (spot: unknown, extra: unknown) => void)(spot, {
        angle: angle + Math.PI / 2,
        ...extra,
      });
    },
    { id, species, ahead, side, extra, baby },
  );
}

const wild = (page: Page) => page.evaluate(() => (window.__dino?.sim as () => HeroSim)().hunt.wild);

test('lively dinosaurs: grazing, looking round, scratching, playing and sleeping', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = await openGame(page);
  const hero = await page.evaluate(() => (window.__dino?.sim as () => HeroSim)().hero);
  await teleport(page, hero.x, hero.z, hero.angle, 1500);
  await page.evaluate(() => {
    (window.__dino?.clearWild as () => void)();
  });

  const stand = (act: string) => ({ mode: 'idle', act, nextThink: 1e9 });
  await place(page, 'l/graze', 'triceratops', 15, -5, stand('graze'));
  await place(page, 'l/look', 'stegosaurus', 17, 0, stand('look'));
  await place(page, 'l/scratch', 'paraso', 15, 5, stand('scratch'));
  await place(
    page,
    'l/play',
    'triceratops',
    18,
    -3,
    { mode: 'wander', act: 'play', nextThink: 1e9 },
    true,
  );
  await page.waitForTimeout(1200);
  await shot(page, 'lively-1-calm');
  const calm = await wild(page);
  expect(calm.find((d) => d.id === 'l/graze')?.act).toBe('graze');
  expect(calm.find((d) => d.id === 'l/play')?.mode).toBe('wander');

  // A sleeper close by, lying on its side under the Zzz.
  await page.evaluate(() => {
    (window.__dino?.clearWild as () => void)();
  });
  await place(page, 'l/sleep', 'triceratops', 7, 0, { mode: 'sleep', until: 1e9, sleepiness: 3 });
  await page.waitForTimeout(1500);
  await shot(page, 'lively-2-sleep');

  // A baby far from its mother walks back to her.
  await page.evaluate(() => {
    (window.__dino?.clearWild as () => void)();
  });
  await place(page, 'l/mum', 'triceratops', 22, 0, { mode: 'idle', act: 'graze', nextThink: 1e9 });
  await place(page, 'l/kid', 'triceratops', 30, 6, { mode: 'idle', nextThink: 0 }, true);
  await expect
    .poll(
      async () => {
        const w = await wild(page);
        const mum = w.find((d) => d.id === 'l/mum');
        const kid = w.find((d) => d.id === 'l/kid');
        return mum && kid ? Math.hypot(mum.x - kid.x, mum.z - kid.z) : 99;
      },
      { timeout: 30_000 },
    )
    .toBeLessThan(7);
  await shot(page, 'lively-3-mother');
  expect(errors).toEqual([]);
});
