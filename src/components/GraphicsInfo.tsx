import { useEffect, useRef, useSyncExternalStore } from 'react';

import { browserLostGpu, getGpuState, onGpuState, shortGpuName } from '@/game/gpuCheck';
import {
  BAD_FPS,
  fpsTone,
  getInfoShown,
  getStats,
  GOOD_FPS,
  HISTORY_LENGTH,
  onInfoShown,
  onStats,
  toggleInfo,
} from '@/game/graphicsStats';
import { useText } from '@/i18n/lang';

const TONE_COLOR = { good: '#2e9d4f', ok: '#d79b00', bad: '#d23b3b' } as const;
/** The chart's top: anything faster is drawn at the top. */
const CHART_MAX = 70;

/** A little chart of frames a second over the last half minute. */
function FpsChart({ history }: { history: readonly number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { width: w, height: h } = canvas;
    ctx.clearRect(0, 0, w, h);
    const y = (fps: number) => h - (Math.min(fps, CHART_MAX) / CHART_MAX) * h;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
    for (const line of [BAD_FPS, GOOD_FPS]) {
      ctx.beginPath();
      ctx.moveTo(0, y(line));
      ctx.lineTo(w, y(line));
      ctx.stroke();
    }
    const step = w / (HISTORY_LENGTH - 1);
    const start = HISTORY_LENGTH - history.length;
    history.forEach((fps, i) => {
      ctx.fillStyle = TONE_COLOR[fpsTone(fps)];
      const x = (start + i) * step;
      ctx.fillRect(x - step / 2, y(fps), Math.max(1, step - 1), h - y(fps));
    });
  }, [history]);
  return <canvas ref={ref} className="gfx-chart" width={260} height={36} aria-hidden="true" />;
}

const round = (n: number) => Math.round(n).toLocaleString('en').replace(/,/g, ' ');

/** F1: how the 3D world is drawn right now (not the settings: those are under ⚙️). */
export function GraphicsInfo() {
  const shown = useSyncExternalStore(onInfoShown, getInfoShown, getInfoShown);
  const s = useSyncExternalStore(onStats, getStats, getStats);
  const gpu = useSyncExternalStore(onGpuState, getGpuState, getGpuState);
  const { t } = useText();
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'F1' || e.repeat) return;
      // The browser's own help stays closed.
      e.preventDefault();
      toggleInfo();
    };
    window.addEventListener('keydown', down);
    return () => {
      window.removeEventListener('keydown', down);
    };
  }, []);
  if (!shown) return null;
  const tone = fpsTone(s.fps);
  const gpuStatus = browserLostGpu(gpu)
    ? 'ui.gfx.gpuLost'
    : gpu.kind === 'none'
      ? 'ui.gfx.gpuNone'
      : gpu.kind === 'integrated'
        ? 'ui.gfx.gpuChip'
        : gpu.kind === 'discrete'
          ? 'ui.gfx.gpuWorks'
          : 'ui.gfx.gpuUnknown';
  const level = (q: string) => t(`ui.quality.${q}` as 'ui.quality.high');
  return (
    <div className="graphics-info" data-level={s.level} data-fps={Math.round(s.fps)}>
      <strong>{t('ui.gfx.title')}</strong>
      <div className={`gfx-fps gfx-${tone}`}>{t('ui.gfx.fps', { n: Math.round(s.fps) })}</div>
      <FpsChart history={s.history} />
      <div>{t('ui.gfx.frame', { avg: s.frameAvg.toFixed(1), worst: s.frameWorst.toFixed(0) })}</div>
      <div>
        {t('ui.gfx.level', { level: level(s.level) })} ·{' '}
        {t(s.auto ? 'ui.gfx.byItself' : 'ui.gfx.byHand')}
      </div>
      {s.auto && s.measure && (
        <div className="gfx-measure">
          {s.measure.kind === 'wait'
            ? t('ui.gfx.wait', { n: s.measure.left })
            : s.measure.to
              ? t('ui.gfx.measured', { n: s.measure.fps, level: level(s.measure.to) })
              : t('ui.gfx.stay', { n: s.measure.fps })}
        </div>
      )}
      <div className="gfx-gpu" data-kind={gpu.kind} data-lost={browserLostGpu(gpu) ? '1' : '0'}>
        {t('ui.gfx.gpu', { name: shortGpuName(gpu.renderer) || '?' })} · {t(gpuStatus)}
      </div>
      <div>{t('ui.gfx.draw', { w: s.draw.w, h: s.draw.h })}</div>
      <div>{t('ui.gfx.screen', { tri: round(s.triangles), calls: s.calls })}</div>
      <div>{t('ui.gfx.world', { loaded: s.chunks.loaded, wanted: s.chunks.wanted })}</div>
      <div>{t('ui.gfx.memory', { geo: s.geometries, tex: s.textures, prog: s.programs })}</div>
      {s.heapMb !== null && <div>{t('ui.gfx.heap', { mb: Math.round(s.heapMb) })}</div>}
      <small>{t('ui.gfx.hide')}</small>
    </div>
  );
}
