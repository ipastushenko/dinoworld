import { habitatText } from '@/game/guide';
import { ALL_SPECIES, COLOR_INFO, DINO_COLORS, SPECIES } from '@/game/species';
import type { Dinopedia as Pedia } from '@/game/types';
import { useText } from '@/i18n/lang';

/** Album of every species and colour: filled in when you catch, hatch or breed one. */
export function Dinopedia({ pedia }: { pedia: Pedia }) {
  const { t, dict } = useText();
  const found = ALL_SPECIES.filter((s) => (pedia[s] ?? []).length > 0).length;
  return (
    <div className="pedia">
      <p className="about">{t('ui.pedia.found', { have: found, need: ALL_SPECIES.length })}</p>
      <div className="pedia-grid">
        {ALL_SPECIES.map((s) => {
          const info = SPECIES[s];
          const colors = pedia[s] ?? [];
          const known = colors.length > 0;
          return (
            <div key={s} className={`card ${known ? '' : 'unknown'}`}>
              <span className="big">{known ? info.emoji : '❓'}</span>
              <strong>{known ? dict.species[s].name : t('ui.pedia.unknown')}</strong>
              {known ? (
                <span className="about">{dict.species[s].about}</span>
              ) : (
                <>
                  <span className="riddle">«{dict.riddle[s]}»</span>
                  <span className="about">{t(habitatText(s))}</span>
                </>
              )}
              <span className="pedia-colors">
                {DINO_COLORS.map((c) => (
                  <span
                    key={c}
                    title={dict.color[c]}
                    className={colors.includes(c) ? 'have' : 'missing'}
                  >
                    {c === 'normal' ? '🟢' : COLOR_INFO[c].emoji}
                  </span>
                ))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
