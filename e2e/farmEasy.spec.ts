import { expect, test, type Page } from '@playwright/test';

import { openGame, shot, teleport, waitForChunks, type Vec2 } from './helpers';

interface Plot extends Vec2 {
  half: number;
  rect: { minX: number; maxX: number; minZ: number; maxZ: number };
  entrance: Vec2;
}

interface Building {
  id: number;
  kind: string;
  i: number;
  j: number;
  rot: number;
  stock: number;
}

interface FarmGame {
  coins: number;
  metal: number;
  riding: number | null;
  farmMenu: { kind: string; id?: number } | null;
  dinos: { id: number; species: string; pen: number | null }[];
  farm: { stars: number; grow: number; buildings: Building[] };
}

const CELL = 2;

const basePlot = (page: Page) =>
  page.evaluate(() => (window.__dino?.world as { landmarks: { farm: Plot } }).landmarks.farm);

const game = (page: Page) => page.evaluate(() => (window.__dino?.state as () => FarmGame)());

const give = (page: Page, patch: Record<string, unknown>) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: unknown) => void)(p);
  }, patch);

const dispatch = (page: Page, action: Record<string, unknown>) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: unknown) => void)(a);
  }, action);

async function waitGame(page: Page, check: (g: FarmGame) => boolean, what: string) {
  for (let k = 0; k < 300; k++) {
    if (check(await game(page))) return;
    await page.waitForTimeout(100);
  }
  throw new Error(`waited too long for: ${what}`);
}

/** The farm plot grown by `grow` cells on every side (the middle stays put). */
function grown(base: Plot, grow: number): Plot {
  const d = grow * CELL;
  return {
    ...base,
    half: base.half + d,
    rect: {
      minX: base.rect.minX - d,
      maxX: base.rect.maxX + d,
      minZ: base.rect.minZ - d,
      maxZ: base.rect.maxZ + d,
    },
  };
}

/** The world point of cell (i, j)'s corner. */
const at = (plot: Plot, i: number, j: number): Vec2 => ({
  x: plot.rect.minX + i * CELL,
  z: plot.rect.minZ + j * CELL,
});

/**
 * Building tabs, moving a pen with everything in it, the farm board, a dinosaur's card,
 * the help signs, the farm growing, and metal from the shop.
 */
test(
  'an easier farm: tabs, moving, the board, dinosaur cards, growing, metal',
  { tag: '@critical' },
  async ({ page }) => {
    test.setTimeout(600_000);
    const errors = await openGame(page);
    const base = await basePlot(page);
    const start = await game(page);
    await give(page, {
      coins: 900,
      planks: 200,
      metal: 0,
      veg: 20,
      food: 20,
      farm: { ...start.farm, stars: 2 },
    });
    // Two plant-eaters' pens and a meat-eaters' pen; water inside the first one.
    await dispatch(page, { type: 'build', kind: 'penPlants', i: 2, j: 2, rot: 0 });
    await give(page, { metal: 20 });
    await dispatch(page, { type: 'build', kind: 'trough', i: 3, j: 3, rot: 0 });
    await dispatch(page, { type: 'build', kind: 'penPlants', i: 2, j: 14, rot: 0 });
    await dispatch(page, { type: 'build', kind: 'penMeat', i: 14, j: 14, rot: 0 });
    for (const species of ['triceratops', 'stegosaurus', 'raptor']) {
      await dispatch(page, { type: 'caught', species, color: 'normal', baby: false });
    }
    let g = await game(page);
    expect(g.farm.buildings).toHaveLength(4);
    const [pen1, , meat] = g.farm.buildings.filter((b) => b.kind !== 'trough');
    if (!pen1 || !meat) throw new Error('pens not built');
    let plot = grown(base, g.farm.grow);

    // ---------- Build tabs ----------
    const corner = at(plot, 9, 1);
    await teleport(page, corner.x, corner.z, 0, 1200);
    await waitForChunks(page);
    await page.keyboard.press('KeyB');
    const bar = page.locator('.build-bar');
    await expect(bar).toBeVisible();
    await shot(page, 'easy-01-tab-pens');
    await page.locator('.build-tab[data-group="care"]').click();
    await expect(page.locator('.build-item[data-kind="garden"]')).toBeVisible();
    await shot(page, 'easy-02-tab-care');
    await page.locator('.build-tab[data-group="special"]').click();
    await shot(page, 'easy-03-tab-special');

    // ---------- Moving a pen: its dinosaurs, food and water come along ----------
    await dispatch(page, { type: 'farmUse', id: pen1.id });
    g = await game(page);
    const stock = g.farm.buildings.find((b) => b.id === pen1.id)?.stock ?? 0;
    expect(stock).toBeGreaterThan(0);
    const front = at(plot, 4.5, 1);
    await teleport(page, front.x, front.z, 0, 1000);
    await page.keyboard.press('KeyM');
    await expect(page.locator('.build-item.move')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.build-status')).toContainText('pick up', { timeout: 20_000 });
    await shot(page, 'easy-04-move-pick');
    await page.keyboard.press('KeyE');
    await expect(page.locator('.build-status')).toContainText('put', { timeout: 20_000 });
    // Carry it to the right: the pen will stand at cells (12, 2).
    const there = at(plot, 14.5, 4.5 - 3.25);
    await teleport(page, there.x, there.z, 0, 1200);
    await expect(page.locator('.build-status.ok')).toBeVisible({ timeout: 20_000 });
    await shot(page, 'easy-05-move-carry');
    await page.keyboard.press('KeyE');
    await waitGame(page, (x) => x.farm.buildings.find((b) => b.id === pen1.id)?.i !== 2, 'moved');
    g = await game(page);
    const moved = g.farm.buildings.find((b) => b.id === pen1.id);
    const trough = g.farm.buildings.find((b) => b.kind === 'trough');
    expect(moved?.stock).toBe(stock);
    expect(trough && moved && trough.i >= moved.i && trough.i < moved.i + 5).toBe(true);
    expect(g.dinos.filter((d) => d.pen === pen1.id).length).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await expect(bar).toBeHidden();
    await page.waitForTimeout(1500);
    await shot(page, 'easy-06-moved');

    // ---------- Signs over pens that need help ----------
    const view = at(plot, 8, 30);
    await teleport(page, view.x, view.z, Math.PI, 2500);
    await shot(page, 'easy-07-alerts');

    // ---------- The farm board: E next to it ----------
    const out = { x: Math.sign(plot.entrance.x - plot.x), z: Math.sign(plot.entrance.z - plot.z) };
    const alongX = out.x === 0;
    const board = {
      x: plot.entrance.x + out.x * 1.5 + (alongX ? 5 : 0),
      z: plot.entrance.z + out.z * 1.5 + (alongX ? 0 : 5),
    };
    await teleport(page, board.x + out.x * 1.5, board.z + out.z * 1.5, 0, 1200);
    await expect(page.locator('.hud-prompt')).toContainText('board', {
      timeout: 20_000,
    });
    await page.keyboard.press('KeyE');
    const menu = page.locator('.farm-menu');
    await expect(menu).toBeVisible({ timeout: 20_000 });
    await expect(menu.locator('.farm-help')).toBeVisible();
    await shot(page, 'easy-08-board');
    // The second pen has no water: the help list puts a trough in the hands at once.
    const troughButton = menu.locator('.help-build');
    await expect(troughButton).toBeVisible();
    await troughButton.click();
    await expect(menu).toBeHidden();
    await expect(page.locator('.build-item[data-kind="trough"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await shot(page, 'easy-08b-trough-in-hands');
    await page.keyboard.press('Escape');
    await expect(page.locator('.build-bar')).toBeHidden();

    // ---------- A dinosaur's card: move it to the other pen ----------
    const tri = g.dinos.find((d) => d.species === 'triceratops');
    if (!tri) throw new Error('no triceratops');
    await dispatch(page, { type: 'farmMenu', menu: { kind: 'dino', id: tri.id } });
    await expect(menu).toBeVisible();
    await expect(menu.locator('.move-to')).toHaveCount(1);
    await shot(page, 'easy-09-dino-card');
    await menu.locator('.move-to').first().click();
    await waitGame(page, (x) => x.dinos.find((d) => d.id === tri.id)?.pen !== tri.pen, 'rehomed');
    await expect(menu.locator('.move-to')).toHaveCount(1); // and back again
    await shot(page, 'easy-10-dino-moved');
    await menu.locator('.close').click();
    await expect(menu).toBeHidden();

    // Riding from the card.
    const raptor = (await game(page)).dinos.find((d) => d.species === 'raptor');
    if (!raptor) throw new Error('no raptor');
    await dispatch(page, { type: 'farmMenu', menu: { kind: 'dino', id: raptor.id } });
    await menu.locator('.ride').click();
    await waitGame(page, (x) => x.riding === raptor.id, 'riding');
    await expect(menu).toBeHidden();
    await page.keyboard.press('KeyR');
    await waitGame(page, (x) => x.riding === null, 'off');

    // ---------- The town shop: metal and more land ----------
    await dispatch(page, { type: 'enterCity' });
    await page.locator('.tabs button', { hasText: 'Shop' }).click();
    const metal = page.locator('.shop .card[data-item="metal"]');
    const land = page.locator('.shop .card[data-item="land"]');
    await expect(metal).toBeVisible();
    await expect(land).toBeVisible();
    await shot(page, 'easy-11-shop');
    const before = await game(page);
    await metal.getByRole('button').click();
    await waitGame(page, (x) => x.metal === before.metal + 3, 'metal');
    const grow = before.farm.grow;
    await land.getByRole('button').click();
    await waitGame(page, (x) => x.farm.grow === grow + 1, 'land');
    g = await game(page);
    // Every building keeps its place: its cells now count from the new corner.
    for (const b of g.farm.buildings) {
      const old = before.farm.buildings.find((o) => o.id === b.id);
      expect(b.i).toBe((old?.i ?? 0) + 1);
      expect(b.j).toBe((old?.j ?? 0) + 1);
    }
    await page.locator('.city .leave').click();
    plot = grown(base, g.farm.grow);
    const edge = at(plot, 1, 1);
    await teleport(page, edge.x, edge.z, Math.PI / 4, 1500);
    await page.keyboard.press('KeyB');
    await page.waitForTimeout(800);
    await shot(page, 'easy-12-grown');
    // A garden bed fits on the new strip of land.
    await page.locator('.build-tab[data-group="care"]').click();
    await page.keyboard.press('Digit1');
    const count = g.farm.buildings.length;
    const stripe = at(plot, 1.5, 0);
    await teleport(page, stripe.x, stripe.z - 2.4, 0, 1000);
    await page.keyboard.press('KeyE');
    await waitGame(page, (x) => x.farm.buildings.length === count + 1, 'garden on new land');
    await page.keyboard.press('Escape');

    expect(errors).toEqual([]);
  },
);
