import type { HudInfo } from '@/components/three/World3D';
import { MAX_STARS } from '@/game/farm/farm';
import { COLOR_INFO, SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import { clockLabel } from '@/game/world3d/dayNight';
import { COURAGE_MAX } from '@/game/world3d/hunt';
import type { Heat } from '@/game/world3d/sim';

const HEAT_TEXT: Record<Heat, string> = {
  hot: '🔥 Горячо! Яйцо совсем рядом!',
  warm: '🙂 Тепло…',
  cold: '🥶 Холодно',
  none: '🤷 Яиц не видно',
};

interface HudProps {
  hud: HudInfo;
  stars: number;
  building: boolean;
  /** The farm dinosaur the hero rides. */
  riding: Species | null;
  /** A gamepad is plugged in: show its buttons in the help line. */
  pad: boolean;
}

export function Hud({ hud, stars, building, riding, pad }: HudProps) {
  const night = hud.hour < 6 || hud.hour >= 20;
  return (
    <>
      <div className="hud-right">
        <div className="clock">
          {night ? '🌙' : '☀️'} {clockLabel(hud.hour)}
        </div>
        <div className="farm-stars" title="Звёзды фермы">
          Ферма {'⭐'.repeat(stars)}
          {'☆'.repeat(Math.max(0, MAX_STARS - stars))}
        </div>
        <div className="courage" title="Смелость">
          Смелость {'❤️'.repeat(hud.courage)}
          {'🤍'.repeat(Math.max(0, COURAGE_MAX - hud.courage))}
        </div>
        {riding && (
          <div className="riding">
            {SPECIES[riding].emoji} Верхом на динозавре · {pad ? 'Y' : 'R'} — слезть
          </div>
        )}
        <div className={`heat heat-${hud.heat}`}>🔍 Детектор яиц: {HEAT_TEXT[hud.heat]}</div>
        {hud.glowLeft !== null && (
          <div className="glow-timer">
            ✨ Светящееся яйцо рядом! Исчезнет через {hud.glowLeft} с
          </div>
        )}
      </div>
      {hud.target && (
        <div className="hud-target">
          🎯 {SPECIES[hud.target.species].emoji} {SPECIES[hud.target.species].name}
          {hud.target.color !== 'normal' && ` ${COLOR_INFO[hud.target.color].emoji}`}
          {' · '}
          {'💜'.repeat(hud.target.sleepiness)}
          {'🤍'.repeat(Math.max(0, hud.target.need - hud.target.sleepiness))} · пробел — дротик
        </div>
      )}
      {hud.prompt && <div className="hud-prompt">{hud.prompt}</div>}
      {!building && (
        <div className="hud-help">
          {pad
            ? '🎮 Стик — ходить · LT — бежать · RT — дротик · A — действие · X — облако · ↓ — сетка · Y — верхом · Start — стройка'
            : 'WASD — ходить · Shift — бежать · Пробел — дротик · F — облако · T — сетка · E — действие · B — стройка · R — верхом'}
        </div>
      )}
    </>
  );
}
