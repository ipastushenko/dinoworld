import { Dinopedia } from '@/components/Dinopedia';
import { FarmPanel } from '@/components/FarmPanel';
import { LabPanel } from '@/components/LabPanel';
import { Nest } from '@/components/Nest';
import { PuzzleBoard } from '@/components/PuzzleBoard';
import { QuestBoard } from '@/components/QuestBoard';
import { Shop } from '@/components/Shop';
import { HOME_PRICE_FACTOR } from '@/game/city';
import { ITEM } from '@/game/farm/catalog';
import type { GameAction } from '@/game/game';
import type { CityTab, GameState } from '@/game/types';
import { useText } from '@/i18n/lang';
import type { TextKey } from '@/i18n/msg';

const TABS: { tab: CityTab; label: TextKey }[] = [
  { tab: 'farm', label: 'ui.tab.farm' },
  { tab: 'quests', label: 'ui.tab.quests' },
  { tab: 'nest', label: 'ui.tab.nest' },
  { tab: 'shop', label: 'ui.tab.shop' },
  { tab: 'work', label: 'ui.tab.work' },
  { tab: 'pedia', label: 'ui.tab.pedia' },
  { tab: 'lab', label: 'ui.tab.lab' },
];

/** The lab tab shows up once the lab can be built. */
const LAB_STARS = ITEM.lab.stars;

interface CityViewProps {
  state: GameState;
  dispatch: (action: GameAction) => void;
}

export function CityView({ state, dispatch }: CityViewProps) {
  const { t } = useText();
  return (
    <section className="city">
      <h2>{t('ui.city.title')}</h2>
      <nav className="tabs">
        {TABS.filter((tab) => tab.tab !== 'lab' || state.farm.stars >= LAB_STARS).map((tab) => (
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
        <button
          type="button"
          className="leave"
          onClick={() => {
            dispatch({ type: 'leaveCity' });
          }}
        >
          {t('ui.toForest')}
        </button>
      </nav>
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
          coins={state.coins}
          priceFactor={HOME_PRICE_FACTOR}
          onBuy={(item) => {
            dispatch({ type: 'buy', item });
          }}
        />
      )}
      {state.cityTab === 'pedia' && (
        <Dinopedia pedia={state.dinopedia} hybrids={state.lab.hybrids} />
      )}
      {state.cityTab === 'lab' && <LabPanel state={state} dispatch={dispatch} />}
      {state.cityTab === 'farm' && <FarmPanel state={state} dispatch={dispatch} />}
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
    </section>
  );
}
