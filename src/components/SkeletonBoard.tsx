import { useEffect, useMemo, useState, type DragEvent } from 'react';

import { skeletonOf, type Stroke } from '@/components/three/skeletonShapes';
import { boneId, boneOf, BONE_PARTS, limbWord, type BonePart, type FindId } from '@/game/finds';
import type { GameAction } from '@/game/game';
import { bonesToPlace, hallOf, kindsIn } from '@/game/museum';
import type { GameState, Species } from '@/game/types';
import { useText } from '@/i18n/lang';
import type { TextKey } from '@/i18n/msg';

import { useFindName } from './useFindName';

interface Props {
  species: Species;
  state: GameState;
  dispatch: (a: GameAction) => void;
  onClose: () => void;
}

interface Note {
  kind: 'right' | 'whole' | 'otherKind' | 'otherPlace' | 'pick';
  about?: FindId;
}

const PAD = 0.25;

/** The flat side view's box, for the SVG's viewBox (y points down in SVG). */
function viewOf(side: Record<BonePart, Stroke[]>): string {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of BONE_PARTS)
    for (const s of side[p])
      for (const [x, y] of [s.a, s.b]) {
        minX = Math.min(minX, x - s.w);
        maxX = Math.max(maxX, x + s.w);
        minY = Math.min(minY, -y - s.w);
        maxY = Math.max(maxY, -y + s.w);
      }
  const w = maxX - minX + PAD * 2;
  const h = Math.max(maxY, 0) - minY + PAD * 2;
  return `${(minX - PAD).toFixed(2)} ${(minY - PAD).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`;
}

/**
 * At a pedestal: the skeleton's outline in chalk, the bones of this hall from the bag, and
 * putting them in place (drag a bone onto its place, or click the bone and then the place;
 * the arrows, E and the gamepad do the same). A bone of another animal, or one put in the
 * wrong place, gets a kind word and stays in the bag.
 */
export function SkeletonBoard({ species, state, dispatch, onClose }: Props) {
  const { t, dict } = useText();
  const findName = useFindName();
  const skeleton = skeletonOf(species);
  const view = useMemo(() => viewOf(skeleton.side), [skeleton]);
  const placed = state.arch.museum.placed;
  const known = (state.dinopedia[species] ?? []).length > 0;
  const hallKinds = useMemo(() => new Set(kindsIn(hallOf(species))), [species]);
  const bag = bonesToPlace(state.arch).filter((id) => {
    const b = boneOf(id);
    return b !== null && hallKinds.has(b.species);
  });
  const [chosen, setChosen] = useState<FindId | null>(null);
  const [slot, setSlot] = useState<BonePart>('skull');
  const [note, setNote] = useState<Note | null>(null);
  const isIn = (p: BonePart) => placed[boneId(species, p)] === true;
  const count = BONE_PARTS.filter(isIn).length;
  const partName = (s: Species, p: BonePart) => t(`find.bone.${limbWord(s, p)}` as TextKey);

  const put = (id: FindId | null, part: BonePart) => {
    if (!id) {
      setNote({ kind: 'pick' });
      return;
    }
    const bone = boneOf(id);
    if (!bone) return;
    if (bone.species !== species) {
      setNote({ kind: 'otherKind', about: id });
      return;
    }
    if (bone.part !== part) {
      setNote({ kind: 'otherPlace', about: id });
      return;
    }
    dispatch({ type: 'placeBone', id });
    setChosen(null);
    setNote({ kind: count + 1 === BONE_PARTS.length ? 'whole' : 'right' });
  };

  // The keyboard: arrows choose, E (or Enter) puts, Esc walks away.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
      else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        if (bag.length === 0) return;
        const i = chosen ? bag.indexOf(chosen) : -1;
        const step = e.code === 'ArrowLeft' ? -1 : 1;
        setChosen(bag[(i + step + bag.length) % bag.length] ?? null);
      } else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        const i = BONE_PARTS.indexOf(slot);
        const step = e.code === 'ArrowUp' ? -1 : 1;
        setSlot(BONE_PARTS[(i + step + BONE_PARTS.length) % BONE_PARTS.length] ?? 'skull');
      } else if (e.code === 'KeyE' || e.code === 'Enter') put(chosen, slot);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
    };
  });

  const onDrop = (part: BonePart) => (e: DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain');
    setSlot(part);
    put(id === '' ? chosen : (id as FindId), part);
  };
  const allowDrop = (e: DragEvent) => {
    e.preventDefault();
  };

  const noteText = (() => {
    if (!note) return null;
    const about = note.about ? boneOf(note.about) : null;
    if (note.kind === 'otherKind' && about)
      return t('museum.board.otherKind', { name: dict.species[about.species].name });
    if (note.kind === 'otherPlace' && about)
      return t('museum.board.otherPlace', { part: partName(about.species, about.part) });
    if (note.kind === 'whole') return t('museum.board.whole');
    if (note.kind === 'right') return t('museum.board.right');
    return t('museum.board.pick');
  })();

  return (
    <div className="skeleton-board" role="dialog" data-species={species}>
      <h2>
        {t('museum.board.title', {
          name: known ? dict.species[species].name : t('museum.board.unknown'),
        })}
      </h2>
      <p className="skeleton-count">{t('museum.board.count', { n: count })}</p>
      {known && <p className="skeleton-fact">🦴 {t(`skeleton.fact.${species}` as TextKey)}</p>}
      <svg className="skeleton-outline" viewBox={view} role="img">
        {BONE_PARTS.map((p) => (
          <g
            key={p}
            data-part={p}
            className={`skeleton-part${isIn(p) ? ' in' : ''}${slot === p ? ' chosen' : ''}`}
            onDragOver={allowDrop}
            onDrop={onDrop(p)}
            onClick={() => {
              setSlot(p);
              if (chosen) put(chosen, p);
            }}
          >
            {skeleton.side[p].map((s, i) => (
              <line
                key={i}
                x1={s.a[0]}
                y1={-s.a[1]}
                x2={s.b[0]}
                y2={-s.b[1]}
                strokeWidth={Math.max(s.w, 0.025)}
              />
            ))}
          </g>
        ))}
      </svg>
      <div className="skeleton-places" aria-label={t('museum.board.places')}>
        {BONE_PARTS.map((p) => (
          <button
            key={p}
            type="button"
            data-place={p}
            className={`skeleton-place${isIn(p) ? ' in' : ''}${slot === p ? ' chosen' : ''}`}
            disabled={isIn(p)}
            onDragOver={allowDrop}
            onDrop={onDrop(p)}
            onClick={() => {
              setSlot(p);
              if (chosen) put(chosen, p);
            }}
          >
            {isIn(p) ? '🦴 ' : '▫️ '}
            {partName(species, p)}
          </button>
        ))}
      </div>
      <h3>{t('museum.board.bag')}</h3>
      {bag.length === 0 ? (
        <p className="skeleton-empty">{t('museum.board.empty')}</p>
      ) : (
        <div className="skeleton-bag">
          {bag.map((id) => (
            <button
              key={id}
              type="button"
              data-bone={id}
              draggable
              className={`skeleton-bone${chosen === id ? ' chosen' : ''}`}
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', id);
                setChosen(id);
              }}
              onClick={() => {
                setChosen(id);
              }}
            >
              {boneOf(id)?.part === 'skull' ? '💀 ' : '🦴 '}
              {findName(id)}
            </button>
          ))}
        </div>
      )}
      {noteText && (
        <p className={`skeleton-note ${note?.kind ?? ''}`} aria-live="polite">
          {noteText}
        </p>
      )}
      <p className="skeleton-howto">{t('museum.board.howto')}</p>
      <p className="skeleton-keys">{t('museum.board.keys')}</p>
      <button type="button" className="skeleton-close" onClick={onClose}>
        {t('museum.board.close')}
      </button>
    </div>
  );
}
