import type { ReactNode } from 'react';

import { KEY_CLOSE, KEY_OPEN, type Controls } from '@/i18n/format';
import { useText } from '@/i18n/lang';

/** The four face buttons get their colours, like on the gamepad itself. */
const FACE = new Set(['A', 'B', 'X', 'Y']);

/** One key or gamepad button, drawn like the real thing. */
export function Key({ name, controls }: { name: string; controls: Controls }) {
  if (controls === 'keys') return <kbd className="key">{name}</kbd>;
  const face = FACE.has(name);
  return (
    <kbd className={face ? `btn btn-face btn-${name.toLowerCase()}` : 'btn btn-pill'}>{name}</kbd>
  );
}

const MARKED = new RegExp(`${KEY_OPEN}([^${KEY_CLOSE}]*)${KEY_CLOSE}`, 'g');

/** Rich text (from `rt`) with its key names drawn as keys or gamepad buttons. */
export function KeyText({ text }: { text: string }) {
  const { controls } = useText();
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(MARKED)) {
    out.push(text.slice(last, m.index));
    out.push(<Key key={m.index} name={m[1] ?? ''} controls={controls} />);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return <>{out}</>;
}

/**
 * A help line like "WASD — walk · Shift — run": the part before each "—" is drawn as keys
 * ("Z/C" as two keys, "🎮 A" as the 🎮 sign and a button).
 */
export function KeyLine({ text }: { text: string }) {
  const { controls } = useText();
  const parts = text.split(' · ');
  return (
    <>
      {parts.map((part, i) => {
        const cut = part.indexOf(' — ');
        if (cut < 0)
          return (
            <span key={i}>
              {i > 0 && ' · '}
              {part}
            </span>
          );
        let keys = part.slice(0, cut);
        const pad = keys.startsWith('🎮 ');
        if (pad) keys = keys.slice(3);
        const names = keys.split('/');
        return (
          <span key={i} className="key-part">
            {i > 0 && ' · '}
            {pad && '🎮 '}
            {names.map((n, j) => (
              <span key={n}>
                {j > 0 && '/'}
                <Key name={n} controls={controls} />
              </span>
            ))}
            {part.slice(cut)}
          </span>
        );
      })}
    </>
  );
}
