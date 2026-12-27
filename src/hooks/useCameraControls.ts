import { useEffect, useState } from 'react';

import { noteAction } from '@/game/learn';
import type { CameraView } from '@/game/world3d/camera';
import { cameraView, cycleCamera, onCameraChange, zoomCamera } from '@/game/world3d/cameraView';
import { look, MOUSE_TURN, turnLook } from '@/game/world3d/lookAround';

/** How long the name of a new view stays on screen. */
export const CAMERA_HINT_MS = 3500;

/**
 * V changes the view, the mouse wheel over the world brings the camera nearer or farther,
 * and dragging with a mouse button held looks around.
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
    // Holding a mouse button over the world and moving the mouse looks around and up to the
    // sky; letting go and walking brings the view back behind the hero.
    let last: { x: number; y: number } | null = null;
    let moved = 0;
    const press = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !(e.target instanceof HTMLCanvasElement)) return;
      if (e.button !== 0 && e.button !== 2) return;
      last = { x: e.clientX, y: e.clientY };
      moved = 0;
      look.mouse = true;
    };
    const drag = (e: PointerEvent) => {
      if (!last) return;
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      moved += Math.abs(dx) + Math.abs(dy);
      turnLook(look, dx * MOUSE_TURN, -dy * MOUSE_TURN);
      last = { x: e.clientX, y: e.clientY };
    };
    const release = () => {
      // A real look around (not a click) teaches the hint.
      if (last && moved > 40) noteAction('look');
      last = null;
      look.mouse = false;
    };
    const noMenu = (e: MouseEvent) => {
      if (e.target instanceof HTMLCanvasElement) e.preventDefault();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('pointerdown', press);
    window.addEventListener('pointermove', drag);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    window.addEventListener('contextmenu', noMenu);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('pointerdown', press);
      window.removeEventListener('pointermove', drag);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
      window.removeEventListener('contextmenu', noMenu);
      release();
    };
  }, [enabled]);

  return { view, hint };
}
