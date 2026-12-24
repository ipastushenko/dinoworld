import { useState } from 'react';

import { useText } from '@/i18n/lang';

/** "🎮 Gamepad connected" (or disconnected) for a few seconds when that changes. */
export function PadNote() {
  const { t, controls } = useText();
  const [prev, setPrev] = useState(controls);
  const [changed, setChanged] = useState(false);
  if (prev !== controls) {
    setPrev(controls);
    setChanged(true);
  }
  if (!changed && controls === 'keys') return null;
  return (
    <p key={controls} className={`pad-note pad-note-${controls}`} role="status">
      {t(controls === 'pad' ? 'ui.pad.on' : 'ui.pad.off')}
    </p>
  );
}

/** 🎮 in the top bar while a gamepad is plugged in. */
export function PadBadge() {
  const { t, controls } = useText();
  if (controls !== 'pad') return null;
  return (
    <span className="pad-badge" title={t('ui.pad.badge')} aria-label={t('ui.pad.badge')}>
      🎮
    </span>
  );
}
