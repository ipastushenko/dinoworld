import { PUZZLE_REWARD, PUZZLE_BONUS } from '@/game/city';
import { PUZZLE_INFO, type ActivePuzzle, type Difficulty, type PuzzleKind } from '@/game/puzzles';
import { useText } from '@/i18n/lang';

interface PuzzleBoardProps {
  puzzle: ActivePuzzle | null;
  onStart: (kind: PuzzleKind, difficulty: Difficulty) => void;
  onMove: (index: number) => void;
  onClose: () => void;
}

const KINDS: PuzzleKind[] = ['slide', 'pairs', 'volcano'];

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

function Cells({ puzzle, onMove }: { puzzle: ActivePuzzle; onMove: (index: number) => void }) {
  const { t } = useText();
  const { board } = puzzle;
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
      <Cells puzzle={puzzle} onMove={onMove} />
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
