import { frameQueue } from './frameQueue';
import { masksState, setMasks } from './groundMaterial';
import { NEAR_MASK, PLOT_MASK, type MaskData } from './maskBuild';
import type { WorkerJob } from './terrain.worker';

/**
 * Bakes the plot's maps in two workers of their own (the detailed centre and the whole land,
 * at the same time) and hands them to the shaders. Once per page.
 */
export function loadMasks(): () => void {
  let left = 2;
  const workers = [NEAR_MASK, PLOT_MASK].map((region) => {
    const w = new Worker(new URL('./terrain.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ kind: 'masks'; data: MaskData }>) => {
      const data = e.data.data;
      frameQueue.push(() => {
        setMasks(data);
        left--;
        if (left === 0) masksState.ready = true;
      });
      w.terminate();
    };
    const job: WorkerJob = { kind: 'masks', region };
    w.postMessage(job);
    return w;
  });
  return () => {
    for (const w of workers) w.terminate();
  };
}
