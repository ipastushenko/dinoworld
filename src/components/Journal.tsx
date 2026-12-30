import { useEffect, useState } from 'react';

import { JOURNAL_TABS, stepTab, type JournalTab } from '@/game/journal';
import { openedCount } from '@/game/lostLabs';
import { wholeSkeletons } from '@/game/museum';
import type { GameState } from '@/game/types';
import { useText } from '@/i18n/lang';

import { Album } from './Album';
import { Dinopedia } from './Dinopedia';
import { FindsBook } from './FindsBook';
import { BagList, DiaryBook, GameKeys, MapNotes, NatureNotes } from './journalParts';
import { KeyLine } from './KeyText';
import { Trophies } from './Trophies';
import { Pages } from './ui/Pages';

/**
 * The explorer's journal: one window with tabs for the backpack, the books, the Dinopedia, the
 * photo album and the trophies. Q and E (or the pad's bumpers) turn the tabs.
 */
export function Journal({
  state,
  pad,
  tab,
  onTab,
  onClose,
  onDeletePhoto,
}: {
  state: GameState;
  pad: boolean;
  tab: JournalTab;
  onTab: (tab: JournalTab) => void;
  onClose: () => void;
  onDeletePhoto: (id: number) => void;
}) {
  const { t } = useText();
  const [reading, setReading] = useState<number | null>(null);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyJ') {
        if (reading !== null && e.code === 'Escape') setReading(null);
        else onClose();
      } else if (e.code === 'KeyQ' || e.code === 'KeyE') {
        setReading(null);
        onTab(stepTab(tab, e.code === 'KeyE' ? 1 : -1));
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [onClose, onTab, reading, tab]);
  return (
    <div className="overlay backpack-overlay">
      <div className="panel backpack journal" role="dialog" aria-label={t('ui.journal')}>
        <header className="journal-head">
          <h2>{t('ui.journal')}</h2>
          <button type="button" className="bag-close" onClick={onClose}>
            {t('ui.bag.close')}
          </button>
        </header>
        <nav className="tabs journal-tabs">
          {JOURNAL_TABS.map((id) => (
            <button
              key={id}
              type="button"
              data-tab={id}
              aria-pressed={tab === id}
              onClick={() => {
                setReading(null);
                onTab(id);
              }}
            >
              {t(`ui.journal.tab.${id}`)}
            </button>
          ))}
        </nav>
        <p className="journal-keys">
          <KeyLine text={t(pad ? 'ui.journal.keys.pad' : 'ui.journal.keys')} />
        </p>
        <Pages
          key={`${tab}-${reading ?? ''}`}
          className="journal-page"
          data-page-tab={tab}
          column={tab === 'books' ? 340 : 300}
        >
          {tab === 'bag' && (
            <>
              <h3>{t('ui.bag')}</h3>
              <BagList state={state} />
              <GameKeys pad={pad} />
            </>
          )}
          {tab === 'books' && (
            <>
              <DiaryBook diary={state.diary} reading={reading} onRead={setReading} />
              <MapNotes maps={state.maps} />
              <NatureNotes volcano={state.volcanoSeen === true} />
            </>
          )}
          {tab === 'pedia' && (
            <Dinopedia
              pedia={state.dinopedia}
              hybrids={state.lab.hybrids}
              claimed={state.collections}
              worldSeed={state.worldSeed}
              labsOpened={openedCount(state)}
              skeletons={wholeSkeletons(state.arch.museum)}
              seen={state.seen}
            />
          )}
          {tab === 'finds' && <FindsBook state={state} />}
          {tab === 'photos' && <Album photos={state.photos} onDelete={onDeletePhoto} />}
          {tab === 'trophies' && <Trophies state={state} />}
        </Pages>
      </div>
    </div>
  );
}
