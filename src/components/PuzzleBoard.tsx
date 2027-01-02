import type { ReactNode } from 'react';

import { PUZZLE_REWARD, PUZZLE_BONUS } from '@/game/city';
import { PUZZLE_INFO, type ActivePuzzle, type Difficulty, type PuzzleKind } from '@/game/puzzles';
import { DNA_CHECK, DNA_SYMBOLS, type DnaPuzzle } from '@/game/puzzles/dna';
import { LOCK_ERASE, LOCK_SYMBOLS, type LockClue, type LockPuzzle } from '@/game/puzzles/lock';
import { E, N, poweredTiles, S, W, type WiresPuzzle } from '@/game/puzzles/wires';
import { useText } from '@/i18n/lang';

import { DigCells } from './DigCells';
import { PlaceCells } from './PlacePuzzles';

interface PuzzleBoardProps {
  puzzle: ActivePuzzle | null;
  onStart: (kind: PuzzleKind, difficulty: Difficulty) => void;
  onMove: (index: number) => void;
  onClose: () => void;
}

const KINDS: PuzzleKind[] = ['slide', 'pairs', 'volcano', 'wires', 'lock'];

function Chooser({ onStart }: Pick<PuzzleBoardProps, 'onStart'>) {
  const { t, dict } = useText();
  return (
    <div className="puzzle-chooser">
      <p>
        {t('ui.work.intro', {
          easy: PUZZLE_REWARD.easy,
          hard: PUZZLE_REWARD.hard,
          bonus: PUZZLE_BONUS,
        })}
      </p>
      {KINDS.map((kind) => (
        <div key={kind} className="card puzzle-card">
          <span className="big">{PUZZLE_INFO[kind].emoji}</span>
          <strong>{dict.puzzle[kind].name}</strong>
          <span className="about">{dict.puzzle[kind].goal}</span>
          <div className="row">
            <button
              type="button"
              onClick={() => {
                onStart(kind, 'easy');
              }}
            >
              {t('ui.work.easy')}
            </button>
            <button
              type="button"
              onClick={() => {
                onStart(kind, 'hard');
              }}
            >
              {t('ui.work.hard')}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

const WIRE_ENDS: [number, number, number][] = [
  [N, 5, 0],
  [E, 10, 5],
  [S, 5, 10],
  [W, 0, 5],
];

/** One piece of wire, drawn from the middle of the tile to each side it connects. */
function Wire({ mask, lit }: { mask: number; lit: boolean }) {
  const color = lit ? '#ff9f1c' : '#6d6d6d';
  return (
    <svg viewBox="0 0 10 10" className="wire" aria-hidden="true">
      {WIRE_ENDS.filter(([bit]) => (mask & bit) !== 0).map(([bit, x, z]) => (
        <line
          key={bit}
          x1={5}
          y1={5}
          x2={x}
          y2={z}
          stroke={color}
          strokeWidth={2.6}
          strokeLinecap="round"
        />
      ))}
      <circle cx={5} cy={5} r={1.5} fill={color} />
    </svg>
  );
}

function WiresCells({
  board,
  solved,
  onMove,
}: {
  board: WiresPuzzle;
  solved: boolean;
  onMove: (index: number) => void;
}) {
  const { t } = useText();
  const lit = poweredTiles(board);
  const { size } = board;
  const items: ReactNode[] = [];
  for (let z = 0; z < size; z++) {
    items.push(
      <span key={`b${z}`} className="p-side" aria-hidden="true">
        {z === 0 ? '🔋' : ''}
      </span>,
    );
    for (let x = 0; x < size; x++) {
      const i = z * size + x;
      items.push(
        <button
          key={i}
          type="button"
          className={`p-cell wire-cell ${lit.has(i) ? 'lit' : ''}`}
          aria-label={t(lit.has(i) ? 'ui.work.wireOn' : 'ui.work.wireOff')}
          disabled={solved}
          onClick={() => {
            onMove(i);
          }}
        >
          <Wire mask={board.tiles[i] ?? 0} lit={lit.has(i)} />
        </button>,
      );
    }
    items.push(
      <span key={`d${z}`} className="p-side" aria-hidden="true">
        {z === size - 1 ? (solved ? '💡' : '🚪') : ''}
      </span>,
    );
  }
  return (
    <div
      className="p-grid"
      style={{ gridTemplateColumns: `2rem repeat(${size}, var(--p-cell)) 2rem` }}
    >
      {items}
    </div>
  );
}

type T = ReturnType<typeof useText>['t'];

/** One guard's note about the code, in words. */
function clueText(t: T, c: LockClue): string {
  const sym = (i: number) => LOCK_SYMBOLS[i] ?? '?';
  switch (c.kind) {
    case 'at':
      return t('ui.clue.at', { sym: sym(c.sym), pos: c.pos + 1 });
    case 'notAt':
      return t('ui.clue.notAt', { sym: sym(c.sym), pos: c.pos + 1 });
    case 'out':
      return t('ui.clue.out', { sym: sym(c.sym) });
    case 'leftOf':
      return t('ui.clue.leftOf', { first: sym(c.a), second: sym(c.b) });
  }
}

function LockCells({ board, onMove }: { board: LockPuzzle; onMove: (index: number) => void }) {
  const { t } = useText();
  const { lock, attempt } = board;
  const slots = lock.code.map((_, i) => attempt[i]);
  return (
    <div className="lock">
      {board.clues && board.clues.length > 0 && (
        <div className="lock-clues">
          <strong>{t('ui.clue.title')}</strong>
          <ul>
            {board.clues.map((c, i) => (
              <li key={i}>{clueText(t, c)}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="about lock-help">{t('ui.work.lockHelp')}</p>
      <ol className="lock-tries">
        {lock.guesses.map((g, i) => (
          <li key={i} aria-label={t('ui.work.lockTry', { exact: g.exact, present: g.present })}>
            <span className="lock-n">{i + 1}.</span>
            <span className="lock-symbols">{g.attempt.map((s) => LOCK_SYMBOLS[s]).join(' ')}</span>
            <span className="lock-arrow">→</span>
            <span className="lock-score">
              {'🟢'.repeat(g.exact)}
              {'🟡'.repeat(g.present)}
              {g.exact + g.present === 0 ? '⚪' : ''}
            </span>
          </li>
        ))}
      </ol>
      <div className="lock-pad">
        <div className="lock-slots" aria-label={t('ui.work.lockNow')}>
          {slots.map((s, i) => (
            <span key={i} className="lock-slot">
              {s === undefined ? '' : LOCK_SYMBOLS[s]}
            </span>
          ))}
        </div>
        {!lock.open && (
          <div className="lock-keys">
            {LOCK_SYMBOLS.map((symbol, i) => (
              <button
                key={symbol}
                type="button"
                className="p-cell"
                disabled={attempt.includes(i)}
                onClick={() => {
                  onMove(i);
                }}
              >
                {symbol}
              </button>
            ))}
            <button
              type="button"
              className="p-cell erase"
              aria-label={t('ui.work.erase')}
              disabled={attempt.length === 0}
              onClick={() => {
                onMove(LOCK_ERASE);
              }}
            >
              ⌫
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** The DNA ladder: the upper strand is given, the child fills the lower one and checks. */
function DnaCells({
  board,
  solved,
  onMove,
}: {
  board: DnaPuzzle;
  solved: boolean;
  onMove: (index: number) => void;
}) {
  const { t } = useText();
  const full = board.bottom.every((b) => b !== null);
  return (
    <div className="dna">
      <div
        className="dna-ladder"
        style={{ gridTemplateColumns: `repeat(${board.top.length}, var(--p-cell))` }}
      >
        {board.top.map((s, i) => (
          <span key={`t${i}`} className="p-cell dna-top" aria-hidden="true">
            {DNA_SYMBOLS[s]}
          </span>
        ))}
        {board.top.map((_, i) => (
          <span key={`r${i}`} className="dna-rung" aria-hidden="true">
            {board.marks[i] === true ? '✅' : board.marks[i] === false ? '❌' : '┃'}
          </span>
        ))}
        {board.bottom.map((b, i) => (
          <button
            key={`b${i}`}
            type="button"
            className={`p-cell dna-bottom ${board.marks[i] === true ? 'matched' : ''}`}
            aria-label={t('ui.lab.slot', { n: i + 1 })}
            disabled={solved || board.marks[i] === true}
            onClick={() => {
              onMove(i);
            }}
          >
            {b === null ? '❔' : DNA_SYMBOLS[b]}
          </button>
        ))}
      </div>
      {!solved && (
        <button
          type="button"
          className="dna-check"
          disabled={!full}
          onClick={() => {
            onMove(DNA_CHECK);
          }}
        >
          {t('ui.lab.check')}
        </button>
      )}
      <p className="about">{t('ui.lab.dnaHelp')}</p>
    </div>
  );
}

/** The board of any puzzle (at work in town, or out in the world). */
export function PuzzleCells({
  puzzle,
  onMove,
}: {
  puzzle: ActivePuzzle;
  onMove: (index: number) => void;
}) {
  const { t } = useText();
  const { board } = puzzle;
  if (board.kind === 'wires')
    return <WiresCells board={board} solved={puzzle.solved} onMove={onMove} />;
  if (board.kind === 'lock') return <LockCells board={board} onMove={onMove} />;
  if (board.kind === 'dna')
    return <DnaCells board={board} solved={puzzle.solved} onMove={onMove} />;
  if (board.kind === 'dig') return <DigCells board={board} onMove={onMove} />;
  if (board.kind === 'riddle' || board.kind === 'stars' || board.kind === 'oddEgg')
    return <PlaceCells puzzle={puzzle} onMove={onMove} />;
  let size: number;
  let cells: { label: string; className: string; aria: string }[];
  if (board.kind === 'slide') {
    size = board.size;
    cells = board.tiles.map((tile) => ({
      label: tile === 0 ? '' : String(tile),
      className: tile === 0 ? 'p-cell gap' : 'p-cell tile',
      aria: tile === 0 ? t('ui.work.empty') : t('ui.work.tile', { n: tile }),
    }));
  } else if (board.kind === 'volcano') {
    size = board.size;
    cells = board.lit.map((on) => ({
      label: on ? '🌋' : '⛰️',
      className: `p-cell ${on ? 'lit' : 'calm'}`,
      aria: t(on ? 'ui.work.volcanoOn' : 'ui.work.volcanoOff'),
    }));
  } else {
    size = board.cards.length > 12 ? 5 : 4;
    cells = board.cards.map((c, i) => {
      const faceUp = c.matched || board.open.includes(i);
      return {
        label: faceUp ? c.symbol : '❓',
        className: `p-cell card-face ${c.matched ? 'matched' : faceUp ? 'up' : 'down'}`,
        aria: faceUp ? c.symbol : t('ui.work.cardDown'),
      };
    });
  }
  return (
    <div className="p-grid" style={{ gridTemplateColumns: `repeat(${size}, var(--p-cell))` }}>
      {cells.map((c, i) => (
        <button
          key={i}
          type="button"
          className={c.className}
          aria-label={c.aria}
          disabled={puzzle.solved}
          onClick={() => {
            onMove(i);
          }}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

export function PuzzleBoard({ puzzle, onStart, onMove, onClose }: PuzzleBoardProps) {
  const { t, dict } = useText();
  if (!puzzle) return <Chooser onStart={onStart} />;
  const { kind } = puzzle.board;
  return (
    <div className="puzzle">
      <h3>
        {PUZZLE_INFO[kind].emoji} {dict.puzzle[kind].name} (
        {t(puzzle.difficulty === 'easy' ? 'ui.work.easyLc' : 'ui.work.hardLc')})
      </h3>
      <p className="about">{dict.puzzle[kind].goal}</p>
      <p>{t('ui.work.moves', { n: puzzle.moves })}</p>
      <PuzzleCells puzzle={puzzle} onMove={onMove} />
      <div className="row">
        {puzzle.solved && (
          <button
            type="button"
            className="attack"
            onClick={() => {
              onStart(puzzle.board.kind, puzzle.difficulty);
            }}
          >
            {t('ui.work.again')}
          </button>
        )}
        <button type="button" onClick={onClose}>
          {t(puzzle.solved ? 'ui.work.other' : 'ui.work.giveUp')}
        </button>
      </div>
    </div>
  );
}
