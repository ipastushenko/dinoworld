import type { HudInfo } from '@/components/three/World3D';
import { MAX_STARS } from '@/game/farm/farm';
import { helpLine, type Learned } from '@/game/learn';
import { COLOR_INFO, SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import { clockLabel } from '@/game/world3d/dayNight';
import { COURAGE_MAX } from '@/game/world3d/hunt';
import type { Heat } from '@/game/world3d/sim';
import { WEATHER_ICON } from '@/game/world3d/weather';
import { useText } from '@/i18n/lang';
import { msg, type Msg } from '@/i18n/msg';

import { GraphicsInfo } from './GraphicsInfo';
import { KeyLine, KeyText } from './KeyText';

const HEAT_KEY = {
  hot: 'ui.heat.hot',
  warm: 'ui.heat.warm',
  cold: 'ui.heat.cold',
  none: 'ui.heat.none',
} as const satisfies Record<Heat, string>;

/** How many bars of the thermometer glow. */
const HEAT_LEVEL: Record<Heat, number> = { none: 0, cold: 1, warm: 2, hot: 3 };

interface HudProps {
  hud: HudInfo;
  stars: number;
  building: boolean;
  /** The farm dinosaur the hero rides. */
  riding: Species | null;
  /** A poacher is on the way to the farm. */
  raid: boolean;
  /** A gamepad is plugged in: show its buttons in the help line. */
  pad: boolean;
  /** The next thing to do. */
  goal: Msg;
  /** Buttons the player knows: their hints leave the help line. */
  learned: Learned;
  /** H was pressed: every hint again. */
  showAll: boolean;
}

export function Hud({ hud, stars, building, riding, raid, pad, goal, learned, showAll }: HudProps) {
  const { t, rt, dict } = useText();
  const night = hud.hour < 6 || hud.hour >= 20;
  return (
    <>
      <div className="hud-right">
        <GraphicsInfo />
        {/* The time, the weather and the farm's stars share one row. */}
        <div className="hud-status">
          <div className="farm-stars" title={t('ui.hud.stars')}>
            {t('ui.hud.farm')} {'⭐'.repeat(stars)}
            {'☆'.repeat(Math.max(0, MAX_STARS - stars))}
          </div>
          <div className="clock">
            {night ? '🌙' : '☀️'} {clockLabel(hud.hour)}
            {hud.weather && WEATHER_ICON[hud.weather] ? ` ${WEATHER_ICON[hud.weather]}` : ''}
          </div>
        </div>
        <div className="goal-line">
          <KeyText text={rt(msg('goal.next', { goal }))} />
        </div>
        {hud.courage < COURAGE_MAX && (
          <div className="courage" title={t('ui.hud.courage')}>
            {t('ui.hud.courage')} {'❤️'.repeat(hud.courage)}
            {'🤍'.repeat(Math.max(0, COURAGE_MAX - hud.courage))}
          </div>
        )}
        {raid && <div className="raid">{t('ui.hud.raid')}</div>}
        {riding && <div className="riding">{t('ui.hud.riding', { species: riding })}</div>}
        <div className={`heat heat-${hud.heat}`}>
          <span>{t('ui.hud.detector', { heat: t(HEAT_KEY[hud.heat]) })}</span>
          <div className="heat-bar" aria-hidden="true">
            {[1, 2, 3].map((n) => (
              <span key={n} className={n <= HEAT_LEVEL[hud.heat] ? 'on' : ''} />
            ))}
          </div>
        </div>
        {hud.glowLeft !== null && (
          <div className="glow-timer">{t('ui.hud.glow', { n: hud.glowLeft })}</div>
        )}
      </div>
      {hud.target && (
        <div className="hud-target">
          🎯 {SPECIES[hud.target.species].emoji} {dict.species[hud.target.species].name}
          {hud.target.color !== 'normal' && ` ${COLOR_INFO[hud.target.color].emoji}`}
          {' · '}
          {'💜'.repeat(hud.target.sleepiness)}
          {'🤍'.repeat(Math.max(0, hud.target.need - hud.target.sleepiness))} ·{' '}
          <KeyText text={rt('ui.hud.target')} />
        </div>
      )}
      {hud.prompt && (
        <div className="hud-prompt">
          <KeyText text={rt(hud.prompt)} />
        </div>
      )}
      {!building && (
        <div className="hud-help">
          <KeyLine
            text={
              helpLine(
                t(pad ? 'ui.help.pad' : 'ui.help.keys'),
                t(pad ? 'ui.help.allPad' : 'ui.help.all'),
                pad,
                learned,
                showAll,
              ) + (showAll && !pad ? ` · ${t('ui.help.graphics')}` : '')
            }
          />
        </div>
      )}
    </>
  );
}
