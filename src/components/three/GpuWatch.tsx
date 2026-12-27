import { addAfterEffect, addEffect } from '@react-three/fiber';
import { useEffect } from 'react';

import { getGpuState, looksCapped, setGpuState } from '@/game/gpuCheck';

/** The first seconds load the world (uneven frames): the check starts after them. */
const SKIP_MS = 2000;
const CHECK_MS = 5000;

/**
 * Watches the first seconds of the world: are the frames shown only every 33 ms though each
 * takes little to make (the browser lost its graphics card)?
 */
export function GpuWatch() {
  useEffect(() => {
    if (getGpuState().checked || getGpuState().fakeCapped) return;
    const gaps: number[] = [];
    const work: number[] = [];
    const t0 = performance.now();
    let last = 0;
    let begin = 0;
    let done = false;
    const stopBefore = addEffect((now) => {
      if (done) return;
      if (now - t0 >= SKIP_MS && last > 0) gaps.push(now - last);
      last = now;
      begin = performance.now();
    });
    const stopAfter = addAfterEffect((now) => {
      if (done || now - t0 < SKIP_MS) return;
      work.push(performance.now() - begin);
      if (now - t0 < SKIP_MS + CHECK_MS) return;
      done = true;
      setGpuState({ capped: looksCapped(gaps, work), checked: true });
    });
    return () => {
      stopBefore();
      stopAfter();
    };
  }, []);
  return null;
}
