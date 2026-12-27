import { expect, test } from '@playwright/test';

import { openGame, shot } from './helpers';

/** The journal: J opens it, Q and E turn the tabs, each tab shows its own page. */
test('the journal opens with J and its tabs turn with Q and E', async ({ page }) => {
  await openGame(page);
  const journal = page.locator('.journal');
  await page.keyboard.press('KeyJ');
  await expect(journal).toBeVisible();
  const page_ = journal.locator('.journal-page');
  await expect(page_).toHaveAttribute('data-page-tab', 'bag');
  await expect(journal.locator('.bag-list li')).toHaveCount(10);
  await shot(page, 'journal-bag');

  for (const [tab, what] of [
    ['books', '.diary-pages'],
    ['pedia', '.collections'],
    ['finds', '.finds-book'],
    ['photos', '.album-count'],
    ['trophies', '.trophies'],
  ] as const) {
    await page.keyboard.press('KeyE');
    await expect(page_).toHaveAttribute('data-page-tab', tab);
    await expect(journal.locator(what).first()).toBeVisible();
    await shot(page, `journal-${tab}`);
  }
  // Round the end and back.
  await page.keyboard.press('KeyE');
  await expect(page_).toHaveAttribute('data-page-tab', 'bag');
  await page.keyboard.press('KeyQ');
  await expect(page_).toHaveAttribute('data-page-tab', 'trophies');
  // A click on a tab works too.
  await journal.locator('.journal-tabs [data-tab="books"]').click();
  await expect(page_).toHaveAttribute('data-page-tab', 'books');

  await page.keyboard.press('KeyJ');
  await expect(journal).toHaveCount(0);
  // The backpack button opens it again, on the tab left open.
  await page.locator('button.inventory').click();
  await expect(page_).toHaveAttribute('data-page-tab', 'books');
  await page.keyboard.press('Escape');
  await expect(journal).toHaveCount(0);
});
