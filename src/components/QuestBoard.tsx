import { questDone, questProgress, questText, rewardText } from '@/game/quests';
import type { GameState } from '@/game/types';

interface QuestBoardProps {
  state: GameState;
  onClaim: (id: number) => void;
}

/** Requests from the people of the town: do them for coins, planks and rare eggs. */
export function QuestBoard({ state, onClaim }: QuestBoardProps) {
  return (
    <div className="quest-board">
      <p className="hint">Жители города просят о помощи. Выполни задание — и получишь награду!</p>
      <ul className="quests">
        {state.quests.map((q) => {
          const done = questDone(state, q);
          const progress = questProgress(state, q);
          return (
            <li key={q.id} className={`quest-card ${done ? 'done' : ''}`}>
              <div className="quest-from">{q.from}</div>
              <div className="quest-text">{questText(q)}</div>
              <div className="quest-bar" aria-label={`${progress} из ${q.amount}`}>
                <span style={{ width: `${(progress / q.amount) * 100}%` }} />
              </div>
              <div className="quest-progress">
                {progress} из {q.amount}
              </div>
              <div className="quest-reward">Награда: {rewardText(q.reward)}</div>
              <button
                type="button"
                disabled={!done}
                onClick={() => {
                  onClaim(q.id);
                }}
              >
                {done ? '🎁 Получить награду' : '⏳ Ещё не готово'}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
