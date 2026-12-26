import { useCallback, useEffect, useRef, useState } from 'react';

import type { GameAction } from '@/game/game';
import type { Shot } from '@/game/photos';
import { savePicture } from '@/storage/photoStore';

import { frameState } from './three/frameState';

/**
 * Photo mode: P (or LB on the gamepad) looks through the camera, P again takes the picture,
 * Escape puts the camera away. Leaving the forest or opening a window puts it away too.
 */
export function usePhotoMode(enabled: boolean, dispatch: (action: GameAction) => void) {
  const [on, setOn] = useState(false);
  const [flash, setFlash] = useState(0);
  const onRef = useRef(false);
  const set = useCallback((v: boolean) => {
    onRef.current = v;
    frameState.photo.on = v;
    setOn(v);
  }, []);
  const press = useCallback(() => {
    if (!onRef.current) {
      set(true);
      return;
    }
    // The camera stays in photo mode until the picture is taken (PhotoCamera puts it away).
    frameState.photo.snap = true;
    onRef.current = false;
    setOn(false);
  }, [set]);
  useEffect(() => {
    if (!enabled && onRef.current) set(false);
  }, [enabled, set]);
  useEffect(() => {
    if (!enabled) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyP') {
        e.preventDefault();
        press();
      } else if (e.code === 'Escape' && onRef.current) set(false);
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, [enabled, press, set]);
  const onPhoto = useCallback(
    (url: string, shot: Shot) => {
      const id = Date.now();
      setFlash((n) => n + 1);
      void savePicture(id, url).then(() => {
        dispatch({ type: 'photo', id, shot });
      });
    },
    [dispatch],
  );
  const cancel = useCallback(() => {
    set(false);
  }, [set]);
  return { on, flash, press, cancel, onPhoto };
}
