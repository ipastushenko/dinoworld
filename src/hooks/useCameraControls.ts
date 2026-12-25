import { useEffect, useState } from 'react';

import type { CameraView } from '@/game/world3d/camera';
import { cameraView, cycleCamera, onCameraChange, zoomCamera } from '@/game/world3d/cameraView';

/** How long the name of a new view stays on screen. */
export const CAMERA_HINT_MS = 3500;

/**
 * V changes the view, the mouse wheel over the world brings the camera nearer or farther.
 * Returns the view and whether its name should show now (just after a change).
 */
export function useCameraControls(enabled: boolean): { view: CameraView; hint: boolean } {
  const [view, setView] = useState<CameraView>(() => ({ ...cameraView }));
  const [hint, setHint] = useState(false);

  useEffect(() => {
    let timer = 0;
    let mode = cameraView.mode;
    const off = onCameraChange((next) => {
      setView(next);
      if (next.mode === mode) return;
      mode = next.mode;
      setHint(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setHint(false);
      }, CAMERA_HINT_MS);
    });
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.code !== 'KeyV') return;
      e.preventDefault();
      cycleCamera();
    };
    const wheel = (e: WheelEvent) => {
      // Only over the 3D world: lists and panels keep their own scrolling.
      if (!(e.target instanceof HTMLCanvasElement)) return;
      zoomCamera(Math.sign(e.deltaY) * 0.12);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('wheel', wheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('wheel', wheel);
    };
  }, [enabled]);

  return { view, hint };
}
