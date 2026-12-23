import type { GameState } from '@/game/types';
import { useText } from '@/i18n/lang';

/** The end of the poachers: the player is the keeper of the valley. */
export function Finale({ state, onClose }: { state: GameState; onClose: () => void }) {
  const { t } = useText();
  return (
    <div className="overlay finale">
      <div className="panel">
        <p className="finale-trophy" aria-hidden="true">
          🏆
        </p>
        <h2>{t('ui.finale.title')}</h2>
        <p>{t('ui.finale.text')}</p>
        <p className="about">
          {t('ui.finale.stats', {
            dinos: state.dinos.length,
            stars: state.farm.stars,
            freed: state.tally.freed,
          })}
        </p>
        <button type="button" className="attack" onClick={onClose}>
          {t('ui.finale.go')}
        </button>
      </div>
    </div>
  );
}
