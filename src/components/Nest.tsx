import type { Hybrid } from '@/game/lab';
import { isAdult } from '@/game/nest';
import { COLOR_INFO, MEALS_TO_GROW, SPECIES } from '@/game/species';
import type { Dino, Egg } from '@/game/types';
import { useText } from '@/i18n/lang';

interface NestProps {
  eggs: readonly Egg[];
  dinos: readonly Dino[];
  /** New kinds from the lab, for their names. */
  hybrids: readonly Hybrid[];
  feasts: number;
  onFeed: (dinoId: number) => void;
  onFeast: (dinoId: number) => void;
}

export function Nest({ eggs, dinos, hybrids, feasts, onFeed, onFeast }: NestProps) {
  const { t, dict } = useText();
  if (eggs.length === 0 && dinos.length === 0) {
    return <p className="empty">{t('ui.nest.empty')}</p>;
  }
  return (
    <div className="nest">
      {eggs.map((egg) => (
        <div key={egg.id} className={`card ${egg.rare ? 'rare' : ''}`}>
          <span className="big">🥚</span>
          {egg.rare && <strong>{t('ui.nest.rare')}</strong>}
          {egg.color !== 'normal' && (
            <strong>{t('ui.nest.colorBaby', { color: egg.color })}</strong>
          )}
          <span>{t('ui.nest.hatchIn', { n: egg.stepsLeft })}</span>
        </div>
      ))}
      {dinos.map((dino) => {
        const info = SPECIES[dino.species];
        const adult = isAdult(dino);
        return (
          <div
            key={dino.id}
            className={`card ${adult ? 'adult' : 'baby'} ${info.rare || dino.color !== 'normal' ? 'rare' : ''}`}
          >
            <span className="big">
              {info.emoji}
              {dino.hybrid && SPECIES[dino.hybrid.parts].emoji}
            </span>
            <strong>
              {hybrids.find((h) => h.id === dino.hybrid?.id)?.name ??
                dict.species[dino.species].name}{' '}
              {adult ? '' : t('ui.nest.baby')}
            </strong>
            {dino.color !== 'normal' && (
              <span className="color-badge">
                {COLOR_INFO[dino.color].emoji} {dict.color[dino.color]}
              </span>
            )}
            <span className="about">{dict.species[dino.species].about}</span>
            {adult ? (
              <span>{t('ui.nest.adult')}</span>
            ) : (
              <>
                <span aria-label={t('ui.nest.fedAria', { have: dino.meals, need: MEALS_TO_GROW })}>
                  {(info.diet === 'plants' ? '🥕' : '🍖').repeat(dino.meals)}
                  {'▫️'.repeat(MEALS_TO_GROW - dino.meals)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onFeed(dino.id);
                  }}
                >
                  {t('ui.nest.feed', { food: info.diet === 'plants' ? '🥕' : '🍖' })}
                </button>
                {feasts > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onFeast(dino.id);
                    }}
                  >
                    {t('ui.nest.feast')}
                  </button>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
