import { PEOPLE, questDone, questProgress, questText, rewardText } from '@/game/quests';
import type { GameState } from '@/game/types';
import { useText } from '@/i18n/lang';

interface QuestBoardProps {
  state: GameState;
  onClaim: (id: number) => void;
}

/** Requests from the people of the town: do them for coins, planks and rare eggs. */
export function QuestBoard({ state, onClaim }: QuestBoardProps) {
  const { t, dict } = useText();
  return (
    <div className="quest-board">
      <p className="hint">{t('ui.quests.hint')}</p>
      <ul className="quests">
        {state.quests.map((q) => {
          const done = questDone(state, q);
          const progress = questProgress(state, q);
          return (
            <li key={q.id} className={`quest-card ${done ? 'done' : ''}`}>
              <div className="quest-from">
                {PEOPLE[q.from].emoji} {dict.person[q.from]}
              </div>
              <div className="quest-text">{t(questText(q))}</div>
              <div
                className="quest-bar"
                aria-label={t('ui.quests.progress', { have: progress, need: q.amount })}
              >
                <span style={{ width: `${(progress / q.amount) * 100}%` }} />
              </div>
              <div className="quest-progress">
                {t('ui.quests.progress', { have: progress, need: q.amount })}
              </div>
              <div className="quest-reward">
                {t('ui.quests.reward', { reward: rewardText(q.reward) })}
              </div>
              <button
                type="button"
                disabled={!done}
                onClick={() => {
                  onClaim(q.id);
                }}
              >
                {t(done ? 'ui.quests.claim' : 'ui.quests.notYet')}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
