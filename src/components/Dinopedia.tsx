import { ALL_SPECIES, COLOR_INFO, DINO_COLORS, SPECIES } from '@/game/species';
import type { Dinopedia as Pedia } from '@/game/types';

/** Album of every species and colour: filled in when you catch, hatch or breed one. */
export function Dinopedia({ pedia }: { pedia: Pedia }) {
  const found = ALL_SPECIES.filter((s) => (pedia[s] ?? []).length > 0).length;
  return (
    <div className="pedia">
      <p className="about">
        Найдено видов: {found} из {ALL_SPECIES.length}. Редкие окрасы ✨❄️🦓 встречаются в долине
        очень редко!
      </p>
      <div className="pedia-grid">
        {ALL_SPECIES.map((s) => {
          const info = SPECIES[s];
          const colors = pedia[s] ?? [];
          const known = colors.length > 0;
          return (
            <div key={s} className={`card ${known ? '' : 'unknown'}`}>
              <span className="big">{known ? info.emoji : '❓'}</span>
              <strong>{known ? info.name : '???'}</strong>
              {known && <span className="about">{info.about}</span>}
              <span className="pedia-colors">
                {DINO_COLORS.map((c) => (
                  <span
                    key={c}
                    title={COLOR_INFO[c].name}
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
