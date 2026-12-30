import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { addNote, expire, nextExpiry, type Note } from '@/game/notes';
import { useText } from '@/i18n/lang';
import { msg, type Msg } from '@/i18n/msg';

import { KeyText } from './KeyText';
import { Paper, Rope } from './ui/Wood';

interface NotesProps {
  /** The game's latest message: each new one becomes a note. */
  message: Msg | null;
  /** A window is open (or the camp): only the newest note shows, at its bottom. */
  inWindow: boolean;
  /** Keys work: N takes the newest note down. */
  keys: boolean;
  /** A gamepad is plugged in (the first hint about H is for the keyboard). */
  pad: boolean;
}

/**
 * The notes on a rope at the left, under the top board (src/game/notes.ts): the newest on top
 * with the class `hud-message`, ordinary ones go by themselves, important ones (yellow, with a
 * ×) stay until clicked or N. Every message still goes to the log for grown-ups as before.
 */
export function Notes({ message, inWindow, keys, pad }: NotesProps) {
  const { rt, t } = useText();
  const [notes, setNotes] = useState<Note[]>([]);
  const nextId = useRef(1);

  // A new message from the game (a new object, even with the same words).
  useEffect(() => {
    if (!message) return;
    const now = performance.now();
    const add = (list: Note[], m: Msg) =>
      addNote(expire(list, now), m, rt(m).length, now, nextId.current++);
    setNotes((list) =>
      // A new game: under the welcome, how to see every button.
      message.key === 'msg.welcome' && !pad
        ? add(add(list, msg('msg.help.first')), message)
        : add(list, message),
    );
    // Only a new message counts, not a new language or a plugged-in pad.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message]);

  // Ordinary notes go when their time is up.
  useEffect(() => {
    const at = nextExpiry(notes);
    if (at === null) return;
    const timer = window.setTimeout(
      () => {
        setNotes((list) => expire(list, performance.now()));
      },
      Math.max(0, at - performance.now()) + 20,
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [notes]);

  useEffect(() => {
    if (!keys) return;
    const down = (e: KeyboardEvent) => {
      if (e.code === 'KeyN' && !e.repeat) setNotes((list) => list.slice(0, -1));
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [keys]);

  // Over a window only what came while it is open: old news stays on the rope outside.
  const lastId = notes.at(-1)?.id ?? 0;
  const [since, setSince] = useState({ inWindow, id: 0 });
  if (since.inWindow !== inWindow) setSince({ inWindow, id: inWindow ? lastId : 0 });
  const shown = inWindow ? notes.filter((n) => n.id > since.id) : notes;

  if (shown.length === 0) return null;
  const newestFirst = [...shown].reverse();
  return (
    <div className={`notes ${inWindow ? 'in-window' : ''}`} aria-live="polite">
      {!inWindow && <Rope vertical className="notes-rope" />}
      {newestFirst.map((n, i) => {
        const text = rt(n.msg);
        return (
          <Paper
            key={n.id}
            pin="none"
            tone={n.important ? 'gold' : 'plain'}
            tilt={inWindow ? 0 : ([-0.8, 0.9, -0.5][i] ?? 0)}
            className={`note ${i === 0 ? 'hud-message' : 'older'} ${n.important ? 'important' : ''}`}
            style={n.life === null ? undefined : ({ '--life': `${n.life}ms` } as CSSProperties)}
            title={t('ui.notes.dismiss')}
            onClick={() => {
              setNotes((list) => list.filter((x) => x.id !== n.id));
            }}
          >
            <span className="note-clip" aria-hidden="true" />
            {n.important && (
              <span className="note-x" aria-hidden="true">
                ×
              </span>
            )}
            <KeyText text={text} />
          </Paper>
        );
      })}
    </div>
  );
}
