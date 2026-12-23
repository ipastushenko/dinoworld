import { isAdult } from '@/game/nest';
import { COLOR_INFO, MEALS_TO_GROW, SPECIES } from '@/game/species';
import type { Dino, Egg } from '@/game/types';

interface NestProps {
  eggs: readonly Egg[];
  dinos: readonly Dino[];
  feasts: number;
  onFeed: (dinoId: number) => void;
  onFeast: (dinoId: number) => void;
}

export function Nest({ eggs, dinos, feasts, onFeed, onFeast }: NestProps) {
  if (eggs.length === 0 && dinos.length === 0) {
    return <p className="empty">Гнездо пустое. Найди яйца 🥚 в кустах 🌿 или купи в магазине!</p>;
  }
  return (
    <div className="nest">
      {eggs.map((egg) => (
        <div key={egg.id} className={`card ${egg.rare ? 'rare' : ''}`}>
          <span className="big">🥚</span>
          {egg.rare && <strong>✨ Редкое</strong>}
          {egg.color !== 'normal' && (
            <strong>
              {COLOR_INFO[egg.color].emoji} {COLOR_INFO[egg.color].name} малыш!
            </strong>
          )}
          <span>Вылупится через {egg.stepsLeft} шагов</span>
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
            <span className="big">{info.emoji}</span>
            <strong>
              {info.name} {adult ? '' : '(малыш)'}
            </strong>
            {dino.color !== 'normal' && (
              <span className="color-badge">
                {COLOR_INFO[dino.color].emoji} {COLOR_INFO[dino.color].name}
              </span>
            )}
            <span className="about">{info.about}</span>
            {adult ? (
              <span>💪 Взрослый</span>
            ) : (
              <>
                <span aria-label={`Покормлен ${dino.meals} из ${MEALS_TO_GROW}`}>
                  {(info.diet === 'plants' ? '🥕' : '🍖').repeat(dino.meals)}
                  {'▫️'.repeat(MEALS_TO_GROW - dino.meals)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onFeed(dino.id);
                  }}
                >
                  Покормить {info.diet === 'plants' ? '🥕' : '🍖'}
                </button>
                {feasts > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onFeast(dino.id);
                    }}
                  >
                    Большой обед 🥩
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
