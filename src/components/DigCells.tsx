import { useEffect, useState } from 'react';

import { findEmoji } from '@/game/finds';
import {
  cellNumber,
  digResult,
  isDigOver,
  isOut,
  toolIndex,
  type DigPuzzle,
  type DigTool,
} from '@/game/puzzles/dig';
import { useText } from '@/i18n/lang';
import type { TextKey } from '@/i18n/msg';

import { useFindName } from './useFindName';

const TOOLS: readonly { tool: DigTool; emoji: string; key: string; text: TextKey }[] = [
  { tool: 'brush', emoji: '🖌️', key: 'Digit1', text: 'ui.dig.brush' },
  { tool: 'shovel', emoji: '🪏', key: 'Digit2', text: 'ui.dig.shovel' },
  { tool: 'lens', emoji: '🔍', key: 'Digit3', text: 'ui.dig.lens' },
];

const LAST_TEXT: Partial<Record<NonNullable<DigPuzzle['last']>['what'], TextKey>> = {
  hard: 'ui.dig.hard',
  broke: 'ui.dig.broke',
};

/**
 * The dig: the tools, the strength left and the square of earth. Deeper earth is darker and
 * has more dots; open cells show their number; a find shows itself bit by bit.
 */
export function DigCells({ board, onMove }: { board: DigPuzzle; onMove: (i: number) => void }) {
  const { t } = useText();
  const name = useFindName();
  const over = isDigOver(board);
  const n = board.size * board.size;
  // The rules wait under ℹ️ (I), so the field and the tools get the room.
  const [rules, setRules] = useState(false);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'KeyI') {
        e.preventDefault();
        setRules((x) => !x);
        return;
      }
      const tool = TOOLS.find((x) => x.key === e.code);
      if (!tool || over) return;
      e.preventDefault();
      onMove(toolIndex(board.size, tool.tool));
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [board.size, onMove, over]);
  const findOf = (i: number) => board.finds.find((f) => f.cells.includes(i));
  const lastText = board.last ? LAST_TEXT[board.last.what] : undefined;
  const lastOut =
    board.last?.what === 'out'
      ? board.finds.find((f) => f.cells.includes(board.last?.cell ?? -1))
      : undefined;
  const result = over ? digResult(board) : null;
  const dugOut = board.finds.filter((f) => isOut(board, f));
  const hidden = board.finds.filter((f) => !f.broken && !isOut(board, f)).length;
  return (
    <div className="dig">
      <div className="dig-side">
        <div className="dig-tools">
          {TOOLS.filter((x) => x.tool !== 'lens' || board.lens > 0).map((x) => (
            <button
              key={x.tool}
              type="button"
              className="dig-tool"
              data-tool={x.tool}
              aria-pressed={board.tool === x.tool}
              disabled={over}
              onClick={() => {
                onMove(toolIndex(board.size, x.tool));
              }}
            >
              {x.emoji} {t(x.text)}
              {x.tool === 'lens' ? ` ×${board.lens}` : ''}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="dig-info"
          aria-expanded={rules}
          onClick={() => {
            setRules((x) => !x);
          }}
        >
          ℹ️ {t('ui.dig.info')} <kbd className="key">I</kbd>
        </button>
        <div className="dig-strength" data-strength={board.strength}>
          <span>{t('ui.dig.strength', { n: board.strength, max: board.strengthMax })}</span>
          <span className="dig-bar" aria-hidden="true">
            <span style={{ width: `${(100 * board.strength) / board.strengthMax}%` }} />
          </span>
        </div>
        {!over && (
          <div className="dig-count" data-hidden={hidden}>
            <span className="dig-dots" aria-hidden="true">
              {board.finds.map((f) => (
                <span
                  key={f.id}
                  className={f.broken ? 'broken' : isOut(board, f) ? 'out' : 'hidden'}
                >
                  {f.broken ? '💥' : isOut(board, f) ? '●' : '○'}
                </span>
              ))}
            </span>
            <strong>
              {hidden === 0
                ? t('ui.dig.allOut')
                : t(
                    dugOut.length > 0 || board.finds.some((f) => f.broken)
                      ? 'ui.dig.hiddenMore'
                      : 'ui.dig.hidden',
                    {
                      n: hidden,
                    },
                  )}
            </strong>
            {dugOut.length > 0 && (
              <span className="dig-dug">
                {t('ui.dig.dugOut')}{' '}
                {dugOut.map((f) => `${findEmoji(f.id)} ${name(f.id)}`).join(', ')}
              </span>
            )}
          </div>
        )}
        {lastText && !over && (
          <p className={`dig-last-text dig-${board.last?.what}`}>{t(lastText)}</p>
        )}
        {lastOut && !over && (
          <p className="dig-last-text dig-out">
            {t('ui.dig.out', { name: `${findEmoji(lastOut.id)} ${name(lastOut.id)}` })}
          </p>
        )}
        {result && (
          <div className="dig-result">
            {result.found.length > 0 && (
              <>
                <h4>{t('ui.dig.found')}</h4>
                <ul>
                  {result.found.map((f) => (
                    <li key={f} data-find={f}>
                      {findEmoji(f)} {name(f)}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {result.broken.length > 0 && (
              <>
                <h4>{t('ui.dig.brokenList')}</h4>
                <ul className="dig-lost">
                  {result.broken.map((f) => (
                    <li key={f}>💥 {name(f)}</li>
                  ))}
                </ul>
              </>
            )}
            {result.left.length > 0 && (
              <>
                <h4>{t('ui.dig.leftList')}</h4>
                <ul className="dig-lost">
                  {result.left.map((f) => (
                    <li key={f}>⛰️ {name(f)}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>
      {rules && <p className="dig-tip">{t('ui.dig.tip')}</p>}
      <div
        className="p-grid dig-grid"
        style={{ gridTemplateColumns: `repeat(${board.size}, var(--p-cell))` }}
      >
        {Array.from({ length: n }, (_, i) => {
          const left = board.layers[i] ?? 0;
          const find = findOf(i);
          const num = cellNumber(board, i);
          const peek = board.peeked.includes(i);
          let label = '';
          let cls = 'p-cell dig-cell';
          let aria: string;
          if (left > 0) {
            cls += board.rock[i] ? ' dig-rock' : ` dig-earth dig-l${left}`;
            label = board.rock[i] ? '🪨' : '•'.repeat(left);
            aria = t(board.rock[i] ? 'ui.dig.rockCell' : 'ui.dig.earthCell', { n: left });
            if (peek) {
              cls += ' dig-peeked';
              label = find ? findEmoji(find.id) : '·';
            }
          } else if (find) {
            cls += find.broken ? ' dig-find dig-broken' : ' dig-find';
            label = find.broken ? '💥' : findEmoji(find.id);
            aria = find.broken ? t('ui.dig.brokenCell') : name(find.id);
          } else {
            cls += ` dig-open dig-n${num ?? 0}`;
            label = num ? String(num) : '';
            aria = t('ui.dig.openCell', { n: num ?? 0 });
          }
          if (board.last?.cell === i) cls += ' dig-last';
          return (
            <button
              key={i}
              type="button"
              className={cls}
              data-cell={i}
              aria-label={aria}
              disabled={over || left === 0}
              onClick={() => {
                onMove(i);
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
