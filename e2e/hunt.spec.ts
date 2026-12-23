import { expect, test, type Page } from '@playwright/test';

import { findBuilding, openGame, shot, teleport, waitForChunks, type Vec2 } from './helpers';

interface Wild extends Vec2 {
  id: string;
  species: string;
  mode: string;
  sleepiness: number;
  netted: boolean;
}

interface HuntSim {
  hero: Vec2 & { angle: number };
  time: number;
  hunt: { wild: Wild[]; traps: unknown[]; courage: number };
}

interface HuntGame {
  darts: number;
  nets: number;
  dinos: { species: string; color: string }[];
  dinopedia: Record<string, string[]>;
  upgrades: { range: boolean; cloud: boolean; net: boolean };
  message: string;
}

const huntSim = (page: Page) => page.evaluate(() => (window.__dino?.sim as () => HuntSim)());

const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => HuntGame)());

/** Puts a wild dinosaur `ahead` metres in front of the hero (sideways by `side`). */
async function place(
  page: Page,
  id: string,
  species: string,
  ahead: number,
  side = 0,
  extra: Record<string, unknown> = { mode: 'idle', until: 1e9, nextThink: 1e9 },
  color = 'normal',
) {
  await page.evaluate(
    ({ id, species, ahead, side, extra, color }) => {
      const d = window.__dino;
      const s = (d?.sim as () => HuntSim)();
      const { x, z, angle } = s.hero;
      const p = {
        id,
        species,
        color,
        baby: false,
        x: x + Math.sin(angle) * ahead + Math.cos(angle) * side,
        z: z + Math.cos(angle) * ahead - Math.sin(angle) * side,
      };
      (d?.placeDino as (spot: unknown, extra: unknown) => void)(p, {
        angle: angle + Math.PI,
        ...extra,
      });
    },
    { id, species, ahead, side, extra, color },
  );
}

interface OpenWorld {
  height: (x: number, z: number) => number;
  biome: (x: number, z: number) => string;
  chunksNear: (p: Vec2, r: number) => { trees: Vec2[]; buildings: Vec2[] }[];
}

/** A wide, open, gentle meadow with no trees or houses around: a clear view to hunt. */
const findOpen = (page: Page, clearance: number) =>
  page.evaluate((minGap) => {
    const w = window.__dino?.world as OpenWorld;
    const gentle = (p: Vec2, h: number) => {
      for (let dx = -15; dx <= 15; dx += 5)
        for (let dz = -15; dz <= 15; dz += 5) {
          const y = w.height(p.x + dx, p.z + dz);
          if (Math.abs(y - h) >= 3 || y <= 0.5) return false;
        }
      return true;
    };
    for (let r = 80; r < 1500; r += 15) {
      for (let a = 0; a < 6.28; a += 0.15) {
        const p = { x: Math.sin(a) * r, z: Math.cos(a) * r };
        const h = w.height(p.x, p.z);
        if (h < 1 || !gentle(p, h)) continue;
        const clear = w
          .chunksNear(p, 45)
          .every(
            (c) =>
              c.trees.every((t) => Math.hypot(t.x - p.x, t.z - p.z) > minGap) &&
              c.buildings.every((b) => Math.hypot(b.x - p.x, b.z - p.z) > 40),
          );
        if (clear) return p;
      }
    }
    return null;
  }, clearance);

/** Teleports the hero `back` metres behind a wild dinosaur, looking at it. */
async function walkUpTo(page: Page, id: string, back: number) {
  const s = await huntSim(page);
  const d = s.hunt.wild.find((w) => w.id === id);
  if (!d) return;
  const angle = Math.atan2(d.x - s.hero.x, d.z - s.hero.z);
  await teleport(page, d.x - Math.sin(angle) * back, d.z - Math.cos(angle) * back, angle, 300);
}

const clearWild = (page: Page) =>
  page.evaluate(() => {
    (window.__dino?.clearWild as () => void)();
  });

const hold = (page: Page, input: Record<string, boolean> | null) =>
  page.evaluate((i) => {
    (window.__dino?.hold as (x: unknown) => void)(i);
  }, input);

async function waitWild(page: Page, id: string, field: 'mode' | 'netted', value: unknown) {
  await page.waitForFunction(
    ([wid, f, v]) => {
      const s = (window.__dino?.sim as () => HuntSim)();
      return s.hunt.wild.find((w) => w.id === wid)?.[f] === v;
    },
    [id, field, value] as const,
    { timeout: 90_000 },
  );
}

test('hunting: darts, sleep, catching, rare colours, crates, cloud, net, courage, Dinopedia', async ({
  page,
}) => {
  test.setTimeout(900_000);
  const errors = await openGame(page);

  // An open meadow to hunt on.
  // Wide open if there is such a place, a smaller clearing otherwise.
  const meadow = (await findOpen(page, 18)) ?? (await findOpen(page, 12));
  expect(meadow).toBeTruthy();
  if (!meadow) return;
  await teleport(page, meadow.x, meadow.z, Math.PI / 4, 500);
  await waitForChunks(page);
  await clearWild(page);

  // A gallery of every species, standing still, so their shapes can be checked.
  const all = ['triceratops', 'longneck', 'ankylo', 'trex', 'raptor', 'spino', 'ptero'];
  for (const [i, sp] of all.entries()) await place(page, `g/${sp}`, sp, 24, (i - 3) * 6);
  await page.waitForTimeout(2500);
  await shot(page, 'hunt-01-gallery');
  await place(page, 'g/gold', 'raptor', 14, -4, undefined, 'gold');
  await place(page, 'g/white', 'longneck', 17, 3, undefined, 'white');
  await place(page, 'g/striped', 'triceratops', 15, 9, undefined, 'striped');
  await page.waitForTimeout(2500);
  await shot(page, 'hunt-02-rare-colours');
  await clearWild(page);

  // A triceratops needs three darts. Shoot it with the space bar.
  const before = await game(page);
  await place(page, 'h/tri', 'triceratops', 16);
  await page.waitForTimeout(1500);
  await shot(page, 'hunt-03-aimed');
  for (let i = 0; i < 12; i++) {
    const s = await huntSim(page);
    const d = s.hunt.wild.find((w) => w.id === 'h/tri');
    if (!d || d.mode === 'sleep') break;
    // It runs away after each hit: follow it.
    if (Math.hypot(d.x - s.hero.x, d.z - s.hero.z) > 14) await walkUpTo(page, 'h/tri', 10);
    await page.keyboard.press('Space');
    if (i === 0) {
      await page.waitForTimeout(150);
      await shot(page, 'hunt-04-dart');
    }
    await page.waitForTimeout(900);
  }
  await waitWild(page, 'h/tri', 'mode', 'sleep');
  const shotState = await game(page);
  expect(before.darts - shotState.darts).toBeGreaterThanOrEqual(3);
  await page.waitForTimeout(1000);
  await shot(page, 'hunt-05-asleep');

  // Walk up and take it home with E.
  const tri = (await huntSim(page)).hunt.wild.find((w) => w.id === 'h/tri');
  expect(tri).toBeTruthy();
  if (!tri) return;
  const hero = (await huntSim(page)).hero;
  await teleport(
    page,
    tri.x - Math.sin(hero.angle) * 2,
    tri.z - Math.cos(hero.angle) * 2,
    hero.angle,
  );
  await shot(page, 'hunt-06-catch-prompt');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(
    (n) => (window.__dino?.state as () => HuntGame)().dinos.length > n,
    before.dinos.length,
    { timeout: 60_000 },
  );
  const caught = await game(page);
  expect(caught.dinos.at(-1)?.species).toBe('triceratops');
  expect(caught.dinopedia.triceratops).toContain('normal');
  await page.waitForTimeout(800);
  await shot(page, 'hunt-07-caught');

  // A golden crate in an abandoned centre gives the first upgrade.
  const centre = await findBuilding(page, 'center');
  expect(centre).toBeTruthy();
  if (!centre) return;
  const crate = (centre.boxes as (Vec2 & { gold?: boolean })[]).find((b) => b.gold);
  expect(crate).toBeTruthy();
  if (!crate) return;
  const b = centre.building;
  // Stand between the middle of the centre and the crate, looking at it.
  const mid = { x: (b.x + crate.x) / 2, z: (b.z + crate.z) / 2 };
  const toCrate = Math.atan2(crate.x - mid.x, crate.z - mid.z);
  await teleport(page, mid.x, mid.z, toCrate, 500);
  if (Math.hypot(crate.x - mid.x, crate.z - mid.z) > 1.6)
    await teleport(
      page,
      crate.x - Math.sin(toCrate) * 1.4,
      crate.z - Math.cos(toCrate) * 1.4,
      toCrate,
      500,
    );
  await waitForChunks(page);
  await page.waitForTimeout(1500);
  await shot(page, 'hunt-08-gold-crate');
  // Its power is off: E opens "Fix the power" (solved in the poachers test); here we
  // switch the power on by hand and press E again.
  await page.keyboard.press('KeyE');
  await expect(page.locator('.field-puzzle')).toBeVisible();
  await page.getByRole('button', { name: /Walk away/ }).click();
  await page.evaluate(
    (id) => {
      const d = window.__dino;
      const s = (d?.state as () => { poachers: object })();
      (d?.give as (p: object) => void)({ poachers: { ...s.poachers, powered: { [id]: true } } });
    },
    (crate as unknown as { id: string }).id,
  );
  await page.locator('.world-canvas canvas').click();
  await page.keyboard.press('KeyE');
  await page.waitForFunction(
    () => (window.__dino?.state as () => HuntGame)().upgrades.range,
    null,
    {
      timeout: 60_000,
    },
  );
  await page.waitForTimeout(800);
  await shot(page, 'hunt-09-gold-opened');
  // The next two crates (found elsewhere) bring the cloud and the net.
  await page.evaluate(() => {
    const dispatch = window.__dino?.dispatch as (a: unknown) => void;
    dispatch({ type: 'goldCrate' });
    dispatch({ type: 'goldCrate' });
  });
  expect((await game(page)).upgrades).toEqual({ range: true, cloud: true, net: true });

  // The sleep cloud puts a pack of raptors to sleep at once.
  await teleport(page, meadow.x, meadow.z, Math.PI / 4, 500);
  await waitForChunks(page);
  await clearWild(page);
  for (const side of [-1.5, 0, 1.5]) await place(page, `c/${side}`, 'raptor', 8, side);
  await hold(page, { cloud: true });
  await page.waitForTimeout(400);
  await shot(page, 'hunt-10-cloud');
  await hold(page, null);
  for (const side of [-1.5, 0, 1.5]) await waitWild(page, `c/${side}`, 'mode', 'sleep');
  await page.waitForTimeout(2000);
  await shot(page, 'hunt-11-pack-asleep');
  await clearWild(page);

  // A net trap catches a triceratops that walks into it.
  const nets = (await game(page)).nets;
  await page.keyboard.press('KeyT');
  await page.waitForFunction(
    () => (window.__dino?.sim as () => HuntSim)().hunt.traps.length > 0,
    null,
    {
      timeout: 60_000,
    },
  );
  expect((await game(page)).nets).toBe(nets - 1);
  await page.waitForTimeout(800);
  await shot(page, 'hunt-12-trap');
  await place(page, 'n/tri', 'triceratops', 1.5, 0, {
    mode: 'wander',
    until: 1e9,
    nextThink: 1e9,
    speed: 1,
  });
  await waitWild(page, 'n/tri', 'netted', true);
  await page.waitForTimeout(800);
  await shot(page, 'hunt-13-netted');
  await clearWild(page);

  // A T. rex gives a fright: courage goes down.
  await place(page, 'p/trex', 'trex', 12, 0, { mode: 'chase', until: 1e9, nextThink: 0 });
  await page.waitForFunction(() => (window.__dino?.sim as () => HuntSim)().hunt.courage < 5, null, {
    timeout: 90_000,
  });
  await shot(page, 'hunt-14-scared');
  await clearWild(page);

  // The Dinopedia in the home city shows the caught triceratops.
  await page.evaluate(() => {
    (window.__dino?.dispatch as (a: unknown) => void)({ type: 'enterCity' });
  });
  await page.getByRole('button', { name: /Dinopedia/ }).click();
  await expect(page.locator('.pedia')).toContainText('Triceratops');
  await shot(page, 'hunt-15-dinopedia');

  expect(errors).toEqual([]);
});
