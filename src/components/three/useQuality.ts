import { useCallback, useEffect, useState } from 'react';

import { autoStart, getGpuState, gpuNotWorking, onGpuState, startGpuCheck } from '@/game/gpuCheck';
import {
  getQualityChoice,
  onQualityChoice,
  type Quality,
  type QualityChoice,
} from '@/game/quality';

/** The quality the world uses now: a fixed choice, or "auto" measured from the frames. */
export function useQuality(): {
  level: Quality;
  auto: boolean;
  choseAuto: boolean;
  step: (q: Quality) => void;
} {
  const [choice, setChoice] = useState<QualityChoice>(getQualityChoice);
  // Without a graphics card "auto" starts (and stays) on "Fast".
  const [autoLevel, setAutoLevel] = useState<Quality>(() => autoStart(startGpuCheck()));
  // Once "Beautiful" was too slow, "auto" does not try it again.
  const [tried, setTried] = useState<Quality[]>(() =>
    gpuNotWorking(getGpuState()) ? ['low'] : [],
  );
  useEffect(
    () =>
      onQualityChoice(() => {
        setChoice(getQualityChoice());
      }),
    [],
  );
  // The frames show the browser lost its graphics card: "auto" goes to "Fast" at once.
  useEffect(
    () =>
      onGpuState(() => {
        if (!gpuNotWorking(getGpuState())) return;
        setAutoLevel('low');
        setTried((t) => (t.includes('low') ? t : [...t, 'low']));
      }),
    [],
  );
  const step = useCallback((q: Quality) => {
    setTried((t) => [...t, q]);
    setAutoLevel(q);
  }, []);
  const auto = choice === 'auto' && !tried.includes('low') && tried.length < 2;
  return {
    level: choice === 'auto' ? autoLevel : choice,
    auto,
    choseAuto: choice === 'auto',
    step,
  };
}
