import { useState } from 'react';

import { Meter, Paper, PlankButton, Rope, SignTabs, WoodPanel } from '@/components/ui/Wood';
import { LANGS } from '@/i18n/index';
import { textFor } from '@/i18n/lang';
import '@/styles/wood.css';

const TABS = [
  { id: 'quests', label: '📋' },
  { id: 'shop', label: '🏪' },
  { id: 'nest', label: '🪺' },
  { id: 'pedia', label: '📖' },
] as const;

/**
 * Only for development (?gallery=ui): every piece of the "wooden camp" look on one sheet, with
 * real texts in every language, to check how they look together.
 */
export function UiGallery() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('quests');
  const title = (lang: (typeof LANGS)[number]['lang']) => textFor(lang).t('ui.city.title');
  return (
    <div className="ui-gallery">
      <WoodPanel
        className="ui-gallery-board"
        title={title('en')}
        onClose={() => undefined}
        closeLabel="×"
      >
        <SignTabs tabs={TABS} value={tab} onChange={setTab} />
        <div className="ui-gallery-row">
          <PlankButton>🔨 Plank</PlankButton>
          <PlankButton look="moss">🎁 Moss</PlankButton>
          <PlankButton look="gold">📜 Gold</PlankButton>
          <PlankButton className="w-pressed">Pressed</PlankButton>
          <PlankButton disabled>Disabled</PlankButton>
          <PlankButton round>🎒</PlankButton>
          <span className="w-key">E</span>
          <span className="w-key">Shift</span>
        </div>
        <Rope className="ui-gallery-rope" />
        <div className="ui-gallery-row">
          {LANGS.map(({ lang, flag }, i) => (
            <Paper key={lang} className="ui-gallery-sheet" tilt={i - 1}>
              <h3 className="w-title">
                {flag} {title(lang)}
              </h3>
              <p>{textFor(lang).t('guide.rare')}</p>
              <Meter value={0.6} />
            </Paper>
          ))}
        </div>
        <div className="ui-gallery-row">
          <Paper pin="green" tone="green" className="ui-gallery-sheet">
            <Meter value={0.8} kind="food" />
            <br />
            <Meter value={0.45} kind="joy" />
          </Paper>
          <Paper pin="nail" tone="gold" className="ui-gallery-sheet">
            <span className="w-caps">🎯</span>
            <p>{title('sr')}</p>
          </Paper>
        </div>
        {[400, 600, 700, 800, 900].map((w) => (
          <p key={w} style={{ fontWeight: w }} className="ui-gallery-weight">
            {w} {LANGS.map(({ lang }) => title(lang)).join(' ')}
          </p>
        ))}
      </WoodPanel>
    </div>
  );
}
