import { useEffect } from 'react';

import { Dinopedia } from '@/components/Dinopedia';
import { LabPanel } from '@/components/LabPanel';
import { Nest } from '@/components/Nest';
import { PuzzleBoard } from '@/components/PuzzleBoard';
import { QuestBoard } from '@/components/QuestBoard';
import { Shop } from '@/components/Shop';
import { HOME_PRICE_FACTOR } from '@/game/city';
import type { GameAction } from '@/game/game';
import { openedCount } from '@/game/lostLabs';
import { wholeSkeletons } from '@/game/museum';
import type { GameState } from '@/game/types';
import type { TentTab } from '@/game/world3d/camp';
import { useText } from '@/i18n/lang';
import type { TextKey } from '@/i18n/msg';

import { Pages } from './ui/Pages';

/** The five tents of the research camp, as small buttons to go from one to another. */
const TABS: { tab: TentTab; label: TextKey }[] = [
  { tab: 'work', label: 'ui.tab.work' },
  { tab: 'quests', label: 'ui.tab.quests' },
  { tab: 'shop', label: 'ui.tab.shop' },
  { tab: 'nest', label: 'ui.tab.nest' },
  { tab: 'pedia', label: 'ui.tab.pedia' },
];

interface CityViewProps {
  state: GameState;
  dispatch: (action: GameAction) => void;
}

/** Inside a tent of the camp (or in the lab on the farm). */
export function CityView({ state, dispatch }: CityViewProps) {
  const { t } = useText();
  const inLab = state.cityTab === 'lab';
  // Esc goes back outside (not in the middle of a puzzle or a DNA study: they close first).
  const busy = state.puzzle !== null || state.lab.study !== null;
  useEffect(() => {
    if (busy) return;
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return;
      e.preventDefault();
      dispatch({ type: 'leaveCity' });
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [busy, dispatch]);
  return (
    <section className={`city ${inLab ? 'in-lab' : 'in-camp'}`}>
      <header className="city-head">
        <h2>{t(inLab ? 'ui.tab.lab' : 'ui.city.title')}</h2>
        <button
          type="button"
          className="leave"
          onClick={() => {
            dispatch({ type: 'leaveCity' });
          }}
        >
          {t('ui.camp.close')}
        </button>
      </header>
      {!inLab && (
        <nav className="tabs tents">
          {TABS.map((tab) => (
            <button
              key={tab.tab}
              type="button"
              aria-pressed={state.cityTab === tab.tab}
              onClick={() => {
                dispatch({ type: 'cityTab', tab: tab.tab });
              }}
            >
              {t(tab.label)}
            </button>
          ))}
        </nav>
      )}
      {/* Lists turn in pages; a puzzle being played stays whole on one page. */}
      <Pages
        key={state.cityTab}
        className="city-page"
        whole={(state.cityTab === 'work' && state.puzzle !== null) || inLab}
        column={state.cityTab === 'work' ? 4000 : 300}
      >
        {state.cityTab === 'nest' && (
          <Nest
            eggs={state.eggs}
            dinos={state.dinos}
            hybrids={state.lab.hybrids}
            feasts={state.feasts}
            onFeed={(dinoId) => {
              dispatch({ type: 'feed', dinoId });
            }}
            onFeast={(dinoId) => {
              dispatch({ type: 'feast', dinoId });
            }}
          />
        )}
        {state.cityTab === 'shop' && (
          <Shop
            state={state}
            priceFactor={HOME_PRICE_FACTOR}
            onBuy={(item) => {
              dispatch({ type: 'buy', item });
            }}
            onWear={(part, id) => {
              dispatch({ type: 'wear', part, id });
            }}
            onLook={(look) => {
              dispatch({ type: 'look', ...look });
            }}
          />
        )}
        {state.cityTab === 'pedia' && (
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
        {state.cityTab === 'lab' && <LabPanel state={state} dispatch={dispatch} />}
        {state.cityTab === 'quests' && (
          <QuestBoard
            state={state}
            onClaim={(id) => {
              dispatch({ type: 'claimQuest', id });
            }}
          />
        )}
        {state.cityTab === 'work' && (
          <PuzzleBoard
            puzzle={state.puzzle}
            onStart={(kind, difficulty) => {
              dispatch({ type: 'startPuzzle', kind, difficulty });
            }}
            onMove={(index) => {
              dispatch({ type: 'puzzleMove', index });
            }}
            onClose={() => {
              dispatch({ type: 'closePuzzle' });
            }}
          />
        )}
      </Pages>
    </section>
  );
}
