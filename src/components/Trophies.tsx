import { MAX_STARS } from '@/game/farm/farm';
import { FOREST_CAMPS } from '@/game/poachers';
import { ALL_SPECIES, LEGEND, SPECIES } from '@/game/species';
import type { GameState } from '@/game/types';
import { useText } from '@/i18n/lang';

/** What the keeper of the valley has won: camps, the Dark Town, the legend, the collection. */
function trophyStats(state: GameState) {
  const pedia = state.dinopedia;
  return {
    camps: FOREST_CAMPS.filter((c) => state.poachers.camps[c]?.freed).length,
    campsAll: FOREST_CAMPS.length,
    legend: (pedia[LEGEND] ?? []).length > 0,
    stars: state.farm.stars,
    starsAll: MAX_STARS,
    species: ALL_SPECIES.filter((s) => (pedia[s] ?? []).length > 0).length,
    speciesAll: ALL_SPECIES.length,
    hybrids: state.lab.hybrids.length,
    colors: Object.values(pedia).reduce(
      (n, colors) => n + colors.filter((c) => c !== 'normal').length,
      0,
    ),
  };
}

/** The trophy shelf: shown on the farm once the Dark Town is free, and on the big screen. */
export function Trophies({ state }: { state: GameState }) {
  const { t } = useText();
  const s = trophyStats(state);
  return (
    <div className="trophies">
      <h3>{t('ui.trophy.title')}</h3>
      <ul>
        <li>{t('ui.trophy.camps', { have: s.camps, need: s.campsAll })}</li>
        <li>{t('ui.trophy.dark')}</li>
        {s.legend && (
          <li>{t('ui.trophy.legend', { emoji: SPECIES[LEGEND].emoji, species: LEGEND })}</li>
        )}
        <li>{t('ui.trophy.stars', { have: s.stars, need: s.starsAll })}</li>
        <li>{t('ui.trophy.species', { have: s.species, need: s.speciesAll })}</li>
        <li>{t('ui.trophy.colors', { n: s.colors })}</li>
        <li>{t('ui.trophy.hybrids', { n: s.hybrids })}</li>
      </ul>
    </div>
  );
}
