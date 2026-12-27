import { useState, useSyncExternalStore } from 'react';

import { browserLostGpu, getGpuState, onGpuState } from '@/game/gpuCheck';
import { getQualityChoice, onQualityChoice, setQualityChoice } from '@/game/quality';
import { useText } from '@/i18n/lang';

/** Closed once: the note does not come back until the page is opened again. */
let closed = false;

/**
 * The graphics card is not drawing the game: the browser lost it (close it and open it
 * again), or the computer has none. If a level was picked by hand, offers "⚡ Fast"; "auto"
 * goes there by itself.
 */
export function GpuNote() {
  const gpu = useSyncExternalStore(onGpuState, getGpuState, getGpuState);
  const choice = useSyncExternalStore(onQualityChoice, getQualityChoice, getQualityChoice);
  const [hidden, setHidden] = useState(closed);
  const { t } = useText();
  const lost = browserLostGpu(gpu);
  const offerFast = choice !== 'auto' && choice !== 'low' && (lost || gpu.kind === 'none');
  if (hidden || (!lost && !offerFast)) return null;
  const close = () => {
    closed = true;
    setHidden(true);
  };
  return (
    <div className="gpu-note" role="status" data-kind={lost ? 'lost' : 'none'}>
      <p>{t(lost ? 'ui.gpu.lost' : 'ui.gpu.none')}</p>
      <div className="gpu-note-buttons">
        {offerFast ? (
          <>
            <button
              type="button"
              className="gpu-note-fast"
              onClick={() => {
                setQualityChoice('low');
                close();
              }}
            >
              {t('ui.gpu.toFast')}
            </button>
            <button type="button" className="gpu-note-keep" onClick={close}>
              {t('ui.gpu.keep')}
            </button>
          </>
        ) : (
          <button type="button" className="gpu-note-ok" onClick={close}>
            {t('ui.gpu.ok')}
          </button>
        )}
      </div>
    </div>
  );
}
