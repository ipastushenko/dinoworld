import { useState } from 'react';

import { Meter, Paper, PlankButton, Rope, SignTabs, WoodPanel } from '@/components/ui/Wood';
import { LANGS } from '@/i18n/index';
import { textFor } from '@/i18n/lang';
import '@/styles/wood.css';
import '@/styles/uiVines.css';

/** The UI vines' pictures (scripts/ui-vines.py), by place: ui-vine-<place>. */
const VINES = import.meta.glob<string>('../../assets/ui/ui-vine-*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});
const vine = (place: string) => VINES[`../../assets/ui/ui-vine-${place}.svg`] ?? '';

/**
 * The UI vines on a window and the resource board, and one close up. The minimap's ring has
 * none: its edge is for the far places' signs.
 */
function VineLooks() {
  return (
    <div className="uv-looks">
      {[0, 1].map((n) => (
        <section key={n} className="uv-look">
          <div className="uv-window w-wood w-nailed">
            <img className="uv uv-corner" src={vine('corner')} alt="" />
            <img className="uv uv-corner2" src={vine('corner2')} alt="" />
            <Paper className="uv-sheet">
              <p>{textFor('ru').t('guide.rare')}</p>
            </Paper>
          </div>
          <div className="uv-hud">
            <div className="uv-board w-wood w-thin">
              <img className="uv uv-board-vine" src={vine('board')} alt="" />
              <span>🎒 ❓</span>
              <span>⚙️</span>
              <hr />
              <span>🪙 999</span>
              <span>💉 20</span>
              <span>🪵 120</span>
              <span>🔩 40</span>
            </div>
            {n === 0 ? (
              <div className="uv-zoom w-wood">
                <img className="uv uv-corner" src={vine('corner')} alt="" />
              </div>
            ) : null}
          </div>
        </section>
      ))}
    </div>
  );
}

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
      <VineLooks />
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
