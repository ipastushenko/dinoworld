import { PuzzleCells } from '@/components/PuzzleBoard';
import { DARK_CAMP, type FieldPuzzle as Field } from '@/game/poachers';
import { PUZZLE_INFO, type PuzzleKind } from '@/game/puzzles';
import { useText } from '@/i18n/lang';
import type { TextKey } from '@/i18n/msg';

/** The title over a mystery place's puzzle. */
const PLACE_TITLE: Partial<Record<PuzzleKind, TextKey>> = {
  riddle: 'ui.field.place.stones',
  stars: 'ui.field.place.stars',
  bones: 'ui.field.place.bones',
  oddEgg: 'ui.field.place.nest',
};

interface FieldPuzzleProps {
  field: Field;
  onMove: (index: number) => void;
  onClose: () => void;
}

/** A puzzle out in the world: the lock of a poachers' cage or the power of a safe. */
export function FieldPuzzle({ field, onMove, onClose }: FieldPuzzleProps) {
  const { t, dict } = useText();
  const { puzzle } = field;
  const { kind } = puzzle.board;
  const { goal } = field;
  const title =
    goal.kind === 'place'
      ? PLACE_TITLE[kind]
      : goal.kind === 'dig'
        ? 'ui.field.dig'
        : goal.kind === 'gate'
          ? 'ui.field.gate'
          : goal.kind === 'door'
            ? 'ui.field.door'
            : goal.kind === 'crate'
              ? 'ui.field.crate'
              : goal.kind === 'flask'
                ? 'ui.field.flask'
                : goal.camp === DARK_CAMP
                  ? 'ui.field.tower'
                  : 'ui.field.camp';
  return (
    <div className="overlay field-overlay">
      <div className="panel puzzle field-puzzle">
        <h2>{t(title ?? 'ui.field.place.stones')}</h2>
        <p className="about">
          {PUZZLE_INFO[kind].emoji} {dict.puzzle[kind].goal}
        </p>
        <PuzzleCells puzzle={puzzle} onMove={onMove} />
        <div className="row">
          <button type="button" className={puzzle.solved ? 'attack' : ''} onClick={onClose}>
            {t(puzzle.solved ? 'ui.field.done' : 'ui.field.leave')}
          </button>
        </div>
      </div>
    </div>
  );
}
