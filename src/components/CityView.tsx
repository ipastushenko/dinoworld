import { Dinopedia } from '@/components/Dinopedia';
import { FarmPanel } from '@/components/FarmPanel';
import { Nest } from '@/components/Nest';
import { PuzzleBoard } from '@/components/PuzzleBoard';
import { QuestBoard } from '@/components/QuestBoard';
import { Shop } from '@/components/Shop';
import { HOME_PRICE_FACTOR } from '@/game/city';
import type { GameAction } from '@/game/game';
import type { CityTab, GameState } from '@/game/types';

const TABS: { tab: CityTab; label: string }[] = [
  { tab: 'farm', label: '🏡 Ферма' },
  { tab: 'quests', label: '📋 Задания' },
  { tab: 'nest', label: '🪺 Гнездо' },
  { tab: 'shop', label: '🏪 Магазин' },
  { tab: 'work', label: '🧩 Работа' },
  { tab: 'pedia', label: '📖 Динопедия' },
];

interface CityViewProps {
  state: GameState;
  dispatch: (action: GameAction) => void;
}

export function CityView({ state, dispatch }: CityViewProps) {
  return (
    <section className="city">
      <h2>🏘️ Твой город</h2>
      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.tab}
            type="button"
            aria-pressed={state.cityTab === t.tab}
            onClick={() => {
              dispatch({ type: 'cityTab', tab: t.tab });
            }}
          >
            {t.label}
          </button>
        ))}
        <button
          type="button"
          className="leave"
          onClick={() => {
            dispatch({ type: 'leaveCity' });
          }}
        >
          🌲 В лес
        </button>
      </nav>
      {state.cityTab === 'nest' && (
        <Nest
          eggs={state.eggs}
          dinos={state.dinos}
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
      {state.cityTab === 'pedia' && <Dinopedia pedia={state.dinopedia} />}
      {state.cityTab === 'farm' && <FarmPanel state={state} />}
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
