import { PUZZLE_REWARD, PUZZLE_BONUS } from '@/game/city';
import { PUZZLE_INFO, type ActivePuzzle, type Difficulty, type PuzzleKind } from '@/game/puzzles';

interface PuzzleBoardProps {
  puzzle: ActivePuzzle | null;
  onStart: (kind: PuzzleKind, difficulty: Difficulty) => void;
  onMove: (index: number) => void;
  onClose: () => void;
}

const KINDS: PuzzleKind[] = ['slide', 'pairs', 'volcano'];

function Chooser({ onStart }: Pick<PuzzleBoardProps, 'onStart'>) {
  return (
    <div className="puzzle-chooser">
      <p>
        Реши головоломку и получи монеты! Лёгкая — 🪙{PUZZLE_REWARD.easy}, сложная — 🪙
        {PUZZLE_REWARD.hard}, а если решишь за мало ходов, ещё +🪙{PUZZLE_BONUS}.
      </p>
      {KINDS.map((kind) => (
        <div key={kind} className="card puzzle-card">
          <span className="big">{PUZZLE_INFO[kind].emoji}</span>
          <strong>{PUZZLE_INFO[kind].name}</strong>
          <span className="about">{PUZZLE_INFO[kind].goal}</span>
          <div className="row">
            <button
              type="button"
              onClick={() => {
                onStart(kind, 'easy');
              }}
            >
              Лёгкая
            </button>
            <button
              type="button"
              onClick={() => {
                onStart(kind, 'hard');
              }}
            >
              Сложная
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function Cells({ puzzle, onMove }: { puzzle: ActivePuzzle; onMove: (index: number) => void }) {
  const { board } = puzzle;
  let size: number;
  let cells: { label: string; className: string; aria: string }[];
  if (board.kind === 'slide') {
    size = board.size;
    cells = board.tiles.map((t) => ({
      label: t === 0 ? '' : String(t),
      className: t === 0 ? 'p-cell gap' : 'p-cell tile',
      aria: t === 0 ? 'пусто' : `плитка ${t}`,
    }));
  } else if (board.kind === 'volcano') {
    size = board.size;
    cells = board.lit.map((on) => ({
      label: on ? '🌋' : '⛰️',
      className: `p-cell ${on ? 'lit' : 'calm'}`,
      aria: on ? 'вулкан извергается' : 'вулкан спит',
    }));
  } else {
    size = board.cards.length > 12 ? 5 : 4;
    cells = board.cards.map((c, i) => {
      const faceUp = c.matched || board.open.includes(i);
      return {
        label: faceUp ? c.symbol : '❓',
        className: `p-cell card-face ${c.matched ? 'matched' : faceUp ? 'up' : 'down'}`,
        aria: faceUp ? c.symbol : 'закрытая карточка',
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
  if (!puzzle) return <Chooser onStart={onStart} />;
  const info = PUZZLE_INFO[puzzle.board.kind];
  return (
    <div className="puzzle">
      <h3>
        {info.emoji} {info.name} ({puzzle.difficulty === 'easy' ? 'лёгкая' : 'сложная'})
      </h3>
      <p className="about">{info.goal}</p>
      <p>Ходов: {puzzle.moves}</p>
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
            Ещё одну! 🧩
          </button>
        )}
        <button type="button" onClick={onClose}>
          {puzzle.solved ? 'Выбрать другую' : 'Сдаться и выбрать другую'}
        </button>
      </div>
    </div>
  );
}
