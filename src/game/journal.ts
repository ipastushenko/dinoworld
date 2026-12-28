/** The tabs of the explorer's journal, in their order. */
export const JOURNAL_TABS = ['bag', 'books', 'pedia', 'finds', 'photos', 'trophies'] as const;
export type JournalTab = (typeof JOURNAL_TABS)[number];

/** The tab `step` places away from `tab`, round the ends. */
export function stepTab(tab: JournalTab, step: number): JournalTab {
  const n = JOURNAL_TABS.length;
  const i = JOURNAL_TABS.indexOf(tab);
  return JOURNAL_TABS[(((i + step) % n) + n) % n] ?? 'bag';
}
