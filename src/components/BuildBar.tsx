import type { BuildMode, BuildTool } from '@/game/farm/buildMode';
import { costText, FARM_GROUPS, itemsIn, type FarmGroup, type FarmKind } from '@/game/farm/catalog';
import { useText } from '@/i18n/lang';
import type { Msg, TextKey } from '@/i18n/msg';

import { KeyLine, KeyText } from './KeyText';

interface BuildBarProps {
  mode: BuildMode;
  stars: number;
  status: { ok: boolean; text: Msg } | null;
  onSelect: (kind: FarmKind | BuildTool) => void;
  onGroup: (group: FarmGroup) => void;
  /** A gamepad is plugged in: show its buttons. */
  pad: boolean;
}

const GROUP_NAME = {
  pens: 'ui.build.group.pens',
  care: 'ui.build.group.care',
  beauty: 'ui.build.group.beauty',
  grand: 'ui.build.group.grand',
  special: 'ui.build.group.special',
} as const satisfies Record<FarmGroup, TextKey>;

const TOOLS = [
  { tool: 'remove', key: 'X', emoji: '🧹', name: 'ui.build.remove', cost: 'ui.build.removeCost' },
  { tool: 'move', key: 'M', emoji: '✋', name: 'ui.build.move', cost: 'ui.build.moveCost' },
] as const satisfies {
  tool: BuildTool;
  key: string;
  emoji: string;
  name: TextKey;
  cost: TextKey;
}[];

/** The farm buildings shown while building (B): tabs, the buildings of one tab, and tools. */
export function BuildBar({ mode, stars, status, onSelect, onGroup, pad }: BuildBarProps) {
  const { t, rt, dict } = useText();
  return (
    <div
      className="build-bar"
      role="toolbar"
      aria-label={t('ui.build.toolbar')}
      data-rot={mode.rot}
    >
      <div className="build-tabs">
        {FARM_GROUPS.map(({ group, emoji }) => (
          <button
            key={group}
            type="button"
            className="build-tab"
            data-group={group}
            aria-pressed={mode.group === group}
            onClick={() => {
              onGroup(group);
            }}
          >
            {emoji} {t(GROUP_NAME[group])}
          </button>
        ))}
      </div>
      <div className="build-items">
        {itemsIn(mode.group).map((item, index) => {
          const locked = stars < item.stars;
          return (
            <button
              key={item.kind}
              type="button"
              className={`build-item ${locked ? 'locked' : ''}`}
              data-kind={item.kind}
              aria-pressed={mode.kind === item.kind}
              title={dict.item[item.kind].about}
              onClick={() => {
                onSelect(item.kind);
              }}
            >
              <span className="key">{index + 1}</span>
              <span className="big">{locked ? '🔒' : item.emoji}</span>
              <span className="name">{dict.item[item.kind].name}</span>
              <span className="cost">
                {locked ? t('ui.build.stars', { stars: item.stars }) : costText(item.cost)}
              </span>
            </button>
          );
        })}
        {TOOLS.map((tool) => (
          <button
            key={tool.tool}
            type="button"
            className={`build-item tool ${tool.tool}`}
            aria-pressed={mode.kind === tool.tool}
            onClick={() => {
              onSelect(tool.tool);
            }}
          >
            <span className="key">{tool.key}</span>
            <span className="big">{tool.emoji}</span>
            <span className="name">{t(tool.name)}</span>
            <span className="cost">{t(tool.cost)}</span>
          </button>
        ))}
      </div>
      <div className={`build-status ${status?.ok ? 'ok' : 'bad'}`}>
        {status ? <KeyText text={rt(status.text)} /> : ''}
        <span className="build-keys">
          <KeyLine text={t(pad ? 'ui.build.pad' : 'ui.build.keys')} />
        </span>
      </div>
    </div>
  );
}
