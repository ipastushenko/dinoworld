import type { HudInfo } from '@/components/three/World3D';
import { MAX_STARS } from '@/game/farm/farm';
import { helpGroups, type HelpGroup } from '@/game/learn';
import { COLOR_INFO, SPECIES } from '@/game/species';
import type { Species } from '@/game/types';
import { clockLabel } from '@/game/world3d/dayNight';
import { COURAGE_MAX } from '@/game/world3d/hunt';
import { WEATHER_ICON } from '@/game/world3d/weather';
import { useText } from '@/i18n/lang';
import { msg, type Msg, type TextKey } from '@/i18n/msg';

import { GraphicsInfo } from './GraphicsInfo';
import { KeyLine, KeyText } from './KeyText';
import { Paper, WoodPanel } from './ui/Wood';

const GROUP_TITLE: Record<HelpGroup, TextKey> = {
  move: 'ui.help.group.move',
  hunt: 'ui.help.group.hunt',
  do: 'ui.help.group.do',
  more: 'ui.help.group.more',
};

interface HudProps {
  hud: HudInfo;
  stars: number;
  building: boolean;
  /** The farm dinosaur the hero rides. */
  riding: Species | null;
  /** A poacher is on the way to the farm. */
  raid: boolean;
  /** A gamepad is plugged in: the Buttons window shows its buttons. */
  pad: boolean;
  /** The next thing to do. */
  goal: Msg;
  /** The Buttons window (H) is open. */
  help: boolean;
  onHelpClose: () => void;
}

export function Hud({
  hud,
  stars,
  building,
  riding,
  raid,
  pad,
  goal,
  help,
  onHelpClose,
}: HudProps) {
  const { t, rt, dict } = useText();
  const night = hud.hour < 6 || hud.hour >= 20;
  return (
    <>
      <div className="hud-right">
        <GraphicsInfo />
        {/* The time, the weather and the farm's stars share one row. */}
        <div className="hud-status w-wood w-nailed">
          <div className="farm-stars" title={t('ui.hud.stars')}>
            {t('ui.hud.farm')} {'⭐'.repeat(stars)}
            {'☆'.repeat(Math.max(0, MAX_STARS - stars))}
          </div>
          <div className="clock">
            {night ? '🌙' : '☀️'} {clockLabel(hud.hour)}
            {hud.weather && WEATHER_ICON[hud.weather] ? ` ${WEATHER_ICON[hud.weather]}` : ''}
          </div>
        </div>
        <Paper pin="nail" className="goal-line" tilt={1.2}>
          <KeyText text={rt(msg('goal.next', { goal }))} />
        </Paper>
        {hud.courage < COURAGE_MAX && (
          <div className="courage w-wood w-thin" title={t('ui.hud.courage')}>
            {t('ui.hud.courage')} {'❤️'.repeat(hud.courage)}
            {'🤍'.repeat(Math.max(0, COURAGE_MAX - hud.courage))}
          </div>
        )}
        {raid && <div className="raid w-wood w-thin">{t('ui.hud.raid')}</div>}
        {riding && (
          <div className="riding w-wood w-thin">{t('ui.hud.riding', { species: riding })}</div>
        )}
      </div>
      {hud.target && (
        <div className="hud-target w-wood w-thin">
          🎯 {SPECIES[hud.target.species].emoji} {dict.species[hud.target.species].name}
          {hud.target.color !== 'normal' && ` ${COLOR_INFO[hud.target.color].emoji}`}
          {' · '}
          {'💜'.repeat(hud.target.sleepiness)}
          {'🤍'.repeat(Math.max(0, hud.target.need - hud.target.sleepiness))} ·{' '}
          <KeyText text={rt('ui.hud.target')} />
        </div>
      )}
      {hud.prompt && (
        <div className="hud-prompt w-wood w-thin">
          <KeyText text={rt(hud.prompt)} />
          <span className="hud-prompt-post" aria-hidden="true" />
        </div>
      )}
      {help && !building && (
        <WoodPanel
          className="hud-help"
          role="dialog"
          title={`${pad ? '🎮' : '⌨️'} ${t('ui.help.title')}`}
          onClose={onHelpClose}
          closeLabel={t('ui.help.close')}
        >
          <div className="help-groups">
            {helpGroups(
              t(pad ? 'ui.help.pad' : 'ui.help.keys'),
              pad,
              pad
                ? []
                : [t('ui.help.lens'), t('ui.help.note'), t('ui.help.bare'), t('ui.help.graphics')],
            ).map(({ group, items }, i) => (
              <Paper key={group} className="help-group" tilt={i % 2 ? 0.8 : -0.8}>
                <h3 className="w-title">{t(GROUP_TITLE[group])}</h3>
                <ul>
                  {items.map((item) => (
                    <li key={item}>
                      <KeyLine text={item} />
                    </li>
                  ))}
                </ul>
              </Paper>
            ))}
          </div>
          {!pad && (
            <p className="help-close">
              <KeyLine text={t('ui.help.close')} />
            </p>
          )}
        </WoodPanel>
      )}
    </>
  );
}
