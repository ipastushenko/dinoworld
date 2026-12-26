import type { CSSProperties } from 'react';

import type { ActivePuzzle } from '@/game/puzzles';
import type { BonesPuzzle } from '@/game/puzzles/bones';
import { EGG_COLORS, type OddEgg, type OddEggPuzzle } from '@/game/puzzles/oddEgg';
import type { RiddlePuzzle } from '@/game/puzzles/riddle';
import { STARS_H, STARS_W, type StarsPuzzle } from '@/game/puzzles/stars';
import { SPECIES } from '@/game/species';
import { useText } from '@/i18n/lang';

interface CellsProps<B> {
  board: B;
  solved: boolean;
  onMove: (index: number) => void;
}

/** The stones' riddle: the text and three dinosaurs to choose from. */
export function RiddleCells({ board, solved, onMove }: CellsProps<RiddlePuzzle>) {
  const { dict } = useText();
  return (
    <div className="riddle-board">
      <p className="riddle-text">«{dict.riddle[board.answer]}»</p>
      <div className="riddle-options">
        {board.options.map((s, i) => {
          const wrong = board.wrong.includes(i);
          const right = solved && s === board.answer;
          return (
            <button
              key={s}
              type="button"
              className={`riddle-option${wrong ? ' wrong' : ''}${right ? ' right' : ''}`}
              disabled={solved || wrong}
              onClick={() => {
                onMove(i);
              }}
            >
              <span className="big">{SPECIES[s].emoji}</span>
              {dict.species[s].name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** One step of the star map in pixels. */
const STEP = 34;
const PAD = 20;

/** The night sky over the stones: stars to connect into a dinosaur. */
export function StarsCells({ board, solved, onMove }: CellsProps<StarsPuzzle>) {
  const { t } = useText();
  const w = STARS_W * STEP + PAD * 2;
  const h = STARS_H * STEP + PAD * 2;
  const at = (i: number) => {
    const [x, y] = board.stars[i] ?? [0, 0];
    return { x: PAD + x * STEP, y: PAD + y * STEP };
  };
  return (
    <div className="stars-board">
      <p className="about">
        {solved ? t('ui.stars.who', { species: board.species }) : t('ui.stars.guess')}
      </p>
      <div className="stars-sky" style={{ width: w, height: h }}>
        <svg width={w} height={h} aria-hidden="true">
          {board.lines.map(([a, b], i) => {
            const p = at(a);
            const q = at(b);
            const drawn = board.drawn[i] ?? false;
            return (
              <line
                key={i}
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                className={drawn ? 'star-line drawn' : 'star-line'}
              />
            );
          })}
        </svg>
        {board.stars.map((_, i) => {
          const p = at(i);
          return (
            <button
              key={i}
              type="button"
              className={`star${board.from === i ? ' from' : ''}${solved ? ' lit' : ''}`}
              style={{ left: p.x, top: p.y }}
              aria-label={t('ui.stars.star', { n: i + 1 })}
              disabled={solved}
              onClick={() => {
                onMove(i);
              }}
            >
              ★
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A piece of the bones board in pixels (as --p-cell in .bones-grid). */
const PIECE = 92;
/** The part of the picture the skeleton fills (the rest is empty sky around it). */
const CROP = { from: 0.12, span: 0.72 };

/**
 * The giant bones: tiles of the skeleton's picture, each turned. The picture lies on layers of
 * rock, light above and dark below, so even a piece without bones shows which way is up.
 */
export function BonesCells({ board, solved, onMove }: CellsProps<BonesPuzzle>) {
  const { t } = useText();
  const { size } = board;
  const src = `${import.meta.env.BASE_URL}dinos/${board.species}.png`;
  const whole = size * PIECE;
  const pic = whole / CROP.span;
  return (
    <div
      className={`p-grid bones-grid${solved ? ' whole' : ''}`}
      style={{ gridTemplateColumns: `repeat(${size}, var(--p-cell))` }}
    >
      {board.turns.map((turn, i) => {
        const x = (i % size) * PIECE;
        const y = Math.floor(i / size) * PIECE;
        const piece: CSSProperties = {
          backgroundImage: `url(${src}), repeating-linear-gradient(180deg, transparent 0 15px, rgba(70, 45, 20, 0.22) 15px 18px), linear-gradient(180deg, #d9c29a, #6b5238)`,
          backgroundSize: `${pic}px ${pic}px, ${whole}px ${whole}px, ${whole}px ${whole}px`,
          backgroundPosition: `${-(CROP.from * pic + x)}px ${-(CROP.from * pic + y)}px, ${-x}px ${-y}px, ${-x}px ${-y}px`,
          backgroundRepeat: 'no-repeat',
          transform: `rotate(${turn * 90}deg)`,
        };
        return (
          <button
            key={i}
            type="button"
            className="p-cell bone-piece"
            aria-label={t('ui.bones.piece', { n: i + 1 })}
            disabled={solved}
            onClick={() => {
              onMove(i);
            }}
          >
            <span style={piece} />
          </button>
        );
      })}
    </div>
  );
}

function eggStyle(egg: OddEgg): CSSProperties {
  const color = EGG_COLORS[egg.color] ?? '#eee';
  const pattern =
    egg.pattern === 'spots'
      ? 'radial-gradient(circle at 30% 30%, #6b4a2b 0 9%, transparent 10%), radial-gradient(circle at 65% 55%, #6b4a2b 0 8%, transparent 9%), radial-gradient(circle at 40% 78%, #6b4a2b 0 7%, transparent 8%), '
      : egg.pattern === 'stripes'
        ? 'repeating-linear-gradient(0deg, transparent 0 9px, rgba(90, 60, 30, 0.55) 9px 14px), '
        : '';
  return { background: `${pattern}${color}`, transform: `scale(${egg.big ? 1 : 0.8})` };
}

/** The old nests: which egg is not like the others? */
export function OddEggCells({ board, solved, onMove }: CellsProps<OddEggPuzzle>) {
  const { t } = useText();
  return (
    <div className="odd-egg-board">
      <p className="about">
        {t('ui.oddEgg.round', { n: Math.min(board.round + 1, board.rounds), all: board.rounds })}
      </p>
      <div className="odd-eggs">
        {board.eggs.map((egg, i) => (
          <button
            key={`${board.round}-${i}`}
            type="button"
            className={`odd-egg${board.wrong.includes(i) ? ' wrong' : ''}`}
            aria-label={t('ui.oddEgg.egg', { n: i + 1 })}
            disabled={solved || board.wrong.includes(i)}
            onClick={() => {
              onMove(i);
            }}
          >
            <span style={eggStyle(egg)} />
          </button>
        ))}
      </div>
    </div>
  );
}

/** The board of a mystery place's puzzle, or null for other puzzles. */
export function PlaceCells({
  puzzle,
  onMove,
}: {
  puzzle: ActivePuzzle;
  onMove: (index: number) => void;
}) {
  const { board, solved } = puzzle;
  if (board.kind === 'riddle') return <RiddleCells board={board} solved={solved} onMove={onMove} />;
  if (board.kind === 'stars') return <StarsCells board={board} solved={solved} onMove={onMove} />;
  if (board.kind === 'bones') return <BonesCells board={board} solved={solved} onMove={onMove} />;
  if (board.kind === 'oddEgg') return <OddEggCells board={board} solved={solved} onMove={onMove} />;
  return null;
}
