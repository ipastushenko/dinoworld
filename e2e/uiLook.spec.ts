import { test, type Page } from '@playwright/test';

import { openGame, setLanguage, waitForChunks } from './helpers';

interface Fs {
  writeFileSync: (path: string, text: string) => void;
}
const nodeFs = async () => (await import(/* @vite-ignore */ 'node:' + 'fs')) as Fs;

declare const process: { env: Record<string, string | undefined> };

/**
 * Pictures of the interface, on demand (UI_LOOK=1): the ?gallery=ui sheet and the game's own
 * screens (HUD, camp, backpack, map, settings) in every language, at the size of a laptop and
 * of the parent's wide screen. Pictures go to notes/ui/<UI_TAG>/ (UI_TAG defaults to "now").
 *
 *   docker compose run --rm -e UI_LOOK=1 [-e UI_TAG=before] e2e npx playwright test uiLook
 */
const DIR = `notes/ui/${process.env.UI_TAG ?? 'now'}`;

const SIZES = [
  { name: 'small', width: 1280, height: 720 },
  { name: 'test', width: 1280, height: 800 },
  { name: 'wide', width: 1707, height: 827 },
];
const LANGS = [
  ['en', 'English'],
  ['ru', 'Русский'],
  ['sr', 'Srpski'],
] as const;

const snap = (page: Page, name: string) =>
  page.waitForTimeout(600).then(() => page.screenshot({ path: `${DIR}/${name}.png` }));

/** Windows that do not fit: anything inside the open window that scrolls. */
const scrolls = (page: Page, name: string) =>
  page
    .evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('.overlay *, .overlay')]
        .filter((e) => {
          const o = getComputedStyle(e).overflowY;
          // A window, its pages and the map's side cut what does not fit: that is a miss too.
          // (only when it stands at its tallest: a window shorter than that cuts nothing)
          const tallest = parseFloat(getComputedStyle(e).maxHeight);
          const cuts =
            (o === 'hidden' || o === 'clip') &&
            e.matches('.panel, .pages-flow, .big-map-side') &&
            !(e.getBoundingClientRect().height < tallest - 2);
          return (o === 'auto' || o === 'scroll' || cuts) && e.scrollHeight > e.clientHeight + 2;
        })
        .map((e) => `${e.className} +${e.scrollHeight - e.clientHeight}px`),
    )
    .then((list) => (list.length ? [`${name}: ${list.join(', ')}`] : []));

const give = (page: Page, part: object) =>
  page.evaluate((p) => {
    (window.__dino?.give as (x: object) => void)(p);
  }, part);

const dispatch = (page: Page, action: object) =>
  page.evaluate((a) => {
    (window.__dino?.dispatch as (x: object) => void)(a);
  }, action);

test.describe('the look of the interface (pictures)', () => {
  test.skip(!process.env.UI_LOOK, 'only on demand: UI_LOOK=1');

  test('the ?gallery=ui sheet', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 1000 });
    await page.goto('/?gallery=ui');
    await page.locator('.ui-gallery').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await snap(page, 'gallery-ui');
  });

  for (const size of [SIZES[0], SIZES[2]])
    test(`the puzzles, ${size?.name}`, async ({ page }) => {
      test.setTimeout(240_000);
      if (!size) return;
      await page.setViewportSize(size);
      await openGame(page, { quality: 'low' });
      await setLanguage(page, 'Русский');
      await dispatch(page, { type: 'enterCity', tab: 'work' });
      const tooBig: string[] = [];
      for (const kind of [
        'slide',
        'pairs',
        'volcano',
        'wires',
        'lock',
        'dna',
        'stars',
        'oddEgg',
        'dig',
      ]) {
        await dispatch(page, { type: 'startPuzzle', kind, difficulty: 'easy' });
        await snap(page, `puzzle-${kind}-${size.name}`);
        tooBig.push(...(await scrolls(page, `puzzle-${kind}-${size.name}`)));
      }
      (await nodeFs()).writeFileSync(
        `${DIR}/scroll-puzzles-${size.name}.txt`,
        tooBig.join('\n') + '\n',
      );
    });

  // The puzzles out in the world (a poachers' cage, the Dark Town's gate, door and tower, a
  // golden crate's power), with a long row of tries on the lock: nothing may scroll.
  for (const size of SIZES)
    for (const [lang, label] of LANGS)
      test(`the field puzzles, ${size.name}, ${lang}`, async ({ page }) => {
        test.setTimeout(240_000);
        await page.setViewportSize(size);
        await openGame(page, { quality: 'low' });
        if (lang !== 'en') await setLanguage(page, label);
        const tooBig: string[] = [];
        const tag = `${size.name}-${lang}`;
        const look = async (name: string) => {
          await snap(page, `field-${name}-${tag}`);
          tooBig.push(...(await scrolls(page, `field-${name}-${tag}`)));
        };
        const leave = async () => {
          await give(page, { field: null });
          await page.waitForTimeout(200);
        };
        // A cage: first as it opens, then after many wrong tries.
        await dispatch(page, { type: 'campVisit', camp: 0, guards: 0 });
        await page.locator('.field-puzzle .lock').waitFor();
        await look('camp-lock');
        const slots = await page.locator('.field-puzzle .lock-slot').count();
        for (let n = 0; n < 12; n++) {
          if ((await page.locator('.field-puzzle .lock').count()) === 0) break;
          if (await page.locator('.field-puzzle .lock-open, .field-puzzle button.attack').count())
            break;
          for (let k = 0; k < slots; k++)
            await page
              .locator('.field-puzzle .lock-keys button:not(.erase):enabled')
              .nth(n % 2)
              .click({ timeout: 5000 });
        }
        await look('camp-lock-tries');
        await leave();
        // A golden crate's power.
        await dispatch(page, { type: 'crateLocked', id: 'ui-look' });
        await page.locator('.field-puzzle').waitFor();
        await look('crate-wires');
        await leave();
        // The Dark Town: gate, door (with the guards' notes), tower.
        for (const dark of ['gate', 'door', 'tower'] as const) {
          const st = await page.evaluate(() =>
            (window.__dino?.state as () => { poachers: object; farm: object })(),
          );
          await give(page, {
            poachers: { ...st.poachers, dark },
            farm: { ...st.farm, stars: 99 },
          });
          await dispatch(page, { type: 'campVisit', camp: 3, guards: 0 });
          await page.locator('.field-puzzle').waitFor();
          await look(`dark-${dark}`);
          await leave();
        }
        (await nodeFs()).writeFileSync(`${DIR}/scroll-field-${tag}.txt`, tooBig.join('\n') + '\n');
      });

  /** Long windows turn in pages: a picture of the second page too, then back to the first. */
  const pageTwo = async (page: Page, name: string) => {
    const next = page.locator('.pages-next');
    if ((await next.count()) === 0 || (await next.isDisabled())) return;
    await next.click();
    await page.waitForTimeout(400);
    await snap(page, `${name}-p2`);
    await page.locator('.pages-prev').click();
  };

  for (const size of SIZES)
    for (const [lang, label] of LANGS)
      test(`the game's screens, ${size.name}, ${lang}`, async ({ page }) => {
        test.setTimeout(480_000);
        await page.setViewportSize(size);
        await openGame(page, { quality: 'high' });
        await waitForChunks(page);
        const tooBig: string[] = [];
        {
          if (lang !== 'en') await setLanguage(page, label);
          const tag = `${size.name}-${lang}`;
          await snap(page, `hud-${tag}`);
          await page.keyboard.press('KeyL');
          await snap(page, `lens-${tag}`);
          await page.keyboard.press('KeyL');
          for (const message of [
            { key: 'msg.grown', params: { species: 'trex' } },
            { key: 'msg.diary.found', params: { n: 5, total: 16, title: '…' } },
            { key: 'msg.star', params: { stars: 2 } },
          ])
            await dispatch(page, { type: 'note', message });
          await snap(page, `notes-${tag}`);
          await page.keyboard.press('KeyH');
          await snap(page, `help-${tag}`);
          await page.keyboard.press('KeyH');
          await dispatch(page, { type: 'enterCity', tab: 'quests' });
          for (const tab of ['quests', 'shop', 'nest', 'work', 'pedia']) {
            await dispatch(page, { type: 'cityTab', tab });
            await snap(page, `camp-${tab}-${tag}`);
            await pageTwo(page, `camp-${tab}-${tag}`);
            tooBig.push(...(await scrolls(page, `camp-${tab}-${tag}`)));
          }
          await dispatch(page, { type: 'leaveCity' });
          await page.keyboard.press('KeyJ');
          for (const tab of await page.locator('.journal-tabs button').all()) {
            await tab.click();
            const id = (await tab.getAttribute('data-tab')) ?? '?';
            await snap(page, `journal-${id}-${tag}`);
            await pageTwo(page, `journal-${id}-${tag}`);
            tooBig.push(...(await scrolls(page, `journal-${id}-${tag}`)));
          }
          await page.keyboard.press('Escape');
          await page.keyboard.press('KeyM');
          await snap(page, `map-${tag}`);
          tooBig.push(...(await scrolls(page, `map-${tag}`)));
          await page.keyboard.press('Escape');
          await page.locator('.settings-button').click();
          await snap(page, `settings-${tag}`);
          await page.keyboard.press('Escape');
          await dispatch(page, { type: 'farmMenu', menu: { kind: 'board' } });
          await page.locator('.overlay.farm-menu').waitFor();
          await snap(page, `farm-board-${tag}`);
          tooBig.push(...(await scrolls(page, `farm-board-${tag}`)));
          await dispatch(page, { type: 'farmMenu', menu: null });
          // Cards and shows are off in tests; these pictures want them.
          await page.evaluate(() => {
            (window.__dino as Record<string, unknown>).noShows = false;
          });
          await give(page, { newKinds: [{ species: 'trex', color: 'gold' }] });
          await page.locator('.overlay.new-kind').waitFor();
          await snap(page, `new-kind-${tag}`);
          tooBig.push(...(await scrolls(page, `new-kind-${tag}`)));
          await dispatch(page, { type: 'seenNewKind' });
          await page.locator('.overlay.new-kind').waitFor({ state: 'detached' });
          await page.evaluate(() => {
            (window.__dino as Record<string, unknown>).noShows = true;
          });
          // Z hides the whole interface, and brings it back.
          await page.keyboard.press('KeyZ');
          await page.locator('main.game.bare').waitFor();
          await snap(page, `bare-${tag}`);
          await page.keyboard.press('KeyZ');
        }
        // The trophy screen at the very end (after its show).
        if (lang === 'en')
          await page.evaluate(() => {
            const d = window.__dino;
            (d as Record<string, unknown>).noShows = false;
            const st = (d?.state as () => { poachers: Record<string, unknown> })();
            (d?.give as (p: unknown) => void)({
              poachers: { ...st.poachers, won: true, finale: true },
            });
          });
        if (lang === 'en') {
          await page.locator('.overlay.finale').waitFor({ timeout: 20_000 });
          await snap(page, `finale-${size.name}`);
          tooBig.push(...(await scrolls(page, `finale-${size.name}`)));
        }
        (await nodeFs()).writeFileSync(
          `${DIR}/scroll-${size.name}-${lang}.txt`,
          tooBig.join('\n') + '\n',
        );
      });
});
