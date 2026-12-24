import { Trophies } from '@/components/Trophies';
import { LEGEND, SPECIES } from '@/game/species';
import type { GameState } from '@/game/types';
import { useText } from '@/i18n/lang';

/** The end of the poachers: the chief runs away, the legend is free, a party on the farm. */
export function Finale({ state, onClose }: { state: GameState; onClose: () => void }) {
  const { t } = useText();
  return (
    <div className="overlay finale">
      <div className="panel">
        <p className="finale-trophy" aria-hidden="true">
          🏆 {SPECIES[LEGEND].emoji} 🎉
        </p>
        <h2>{t('ui.finale.title')}</h2>
        <p>{t('ui.finale.text')}</p>
        <p>{t('ui.finale.legend', { species: LEGEND })}</p>
        <Trophies state={state} />
        <p className="about">{t('ui.finale.next')}</p>
        <button type="button" className="attack" onClick={onClose}>
          {t('ui.finale.go')}
        </button>
      </div>
    </div>
  );
}
