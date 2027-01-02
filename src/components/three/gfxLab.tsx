/**
 * A bench for measuring what the drawing costs (tests and the dev build only): switches that
 * turn one thing off or down at a time (`__dino.setGfx({...})`), and a probe that reads the
 * time of each frame on the processor and, when the browser allows it, on the graphics card
 * (`__dino.gfxStats()`). Nothing here changes the game unless a test switches it.
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { DirectionalLight, Object3D, WebGLRenderer } from 'three';

import { debugApi } from '@/hooks/debugApi';

import { useGfx, type GfxGroup } from './gfxSwitches';

interface TimerExt {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

interface Reading {
  frames: number;
  cpu: number;
  gpu: number;
  gpuFrames: number;
  renders: number;
}

const ZERO: Reading = { frames: 0, cpu: 0, gpu: 0, gpuFrames: 0, renders: 0 };

/**
 * Measures every frame: the processor's time from the first per-frame update to the end of
 * the last draw call, and the graphics card's time of all draw calls (timer queries).
 */
export function GfxProbe({ sun }: { sun: () => DirectionalLight | null }) {
  const get = useThree((st) => st.get);
  const gfx = useGfx();
  const acc = useRef<Reading>({ ...ZERO });
  const frameStart = useRef(0);
  const lastRenderEnd = useRef(0);
  const frameNo = useRef(0);
  const hiding = useRef(false);
  /** `callsBy` waiting for frame starts: true once its one frame is counted. */
  const countFrame = useRef<(() => boolean) | null>(null);

  // Wrap the renderer's draw: count the calls, time them on the graphics card.
  useEffect(() => {
    const renderer = get().gl as WebGLRenderer & { __gfxWrapped?: boolean };
    if (renderer.__gfxWrapped) return;
    const context = renderer.getContext() as WebGL2RenderingContext;
    // `?notimer`: no graphics card timers (they may cost time themselves on some systems).
    const ext = new URLSearchParams(location.search).has('notimer')
      ? null
      : (context.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExt | null);
    const pending: WebGLQuery[] = [];
    const original = renderer.render.bind(renderer);
    renderer.__gfxWrapped = true;
    renderer.render = (s, c) => {
      const query = ext ? context.createQuery() : null;
      if (query && ext) context.beginQuery(ext.TIME_ELAPSED_EXT, query);
      original(s, c);
      if (query && ext) {
        context.endQuery(ext.TIME_ELAPSED_EXT);
        pending.push(query);
      }
      lastRenderEnd.current = performance.now();
      acc.current.renders++;
    };
    const poll = window.setInterval(() => {
      if (!ext) return;
      const disjoint = context.getParameter(ext.GPU_DISJOINT_EXT) as boolean;
      while (pending.length > 0) {
        const q = pending[0];
        if (!q || !(context.getQueryParameter(q, context.QUERY_RESULT_AVAILABLE) as boolean)) break;
        pending.shift();
        const ns = context.getQueryParameter(q, context.QUERY_RESULT) as number;
        context.deleteQuery(q);
        if (!disjoint) acc.current.gpu += ns / 1e6;
      }
    }, 50);
    debugApi.gfxTimer = () => ext !== null;
    return () => {
      window.clearInterval(poll);
    };
  }, [get]);

  // The first update of each frame: the processor's clock starts.
  useFrame(() => {
    const a = acc.current;
    if (frameStart.current > 0 && lastRenderEnd.current > frameStart.current) {
      a.cpu += lastRenderEnd.current - frameStart.current;
      a.frames++;
    }
    frameStart.current = performance.now();
    frameNo.current++;
    if (countFrame.current?.()) countFrame.current = null;
    // Shadows drawn only every N frames.
    const light = sun();
    if (light) {
      const every = gfx.shadowEvery ?? 1;
      light.shadow.autoUpdate = every <= 1;
      if (every > 1 && frameNo.current % every === 0) light.shadow.needsUpdate = true;
      light.castShadow = gfx.shadows !== false;
    }
    // Hidden groups (looked at again now and then: new chunks come in). Only while some are
    // hidden, and once more after: otherwise the game's own hiding (the places' warm copies, far
    // places) stays as the game set it.
    if (frameNo.current % 15 === 0) {
      const hide: GfxGroup[] = [
        ...(gfx.hide ?? []),
        ...(gfx.grass === false ? ['grass' as const] : []),
      ];
      if (hide.length > 0 || hiding.current) {
        get().scene.traverse((o) => {
          if (o.name.startsWith('gfx-')) o.visible = !hide.includes(o.name.slice(4) as GfxGroup);
        });
      }
      hiding.current = hide.length > 0;
    }
  }, -1000);

  // `__dino.callsBy()`: the draw calls of exactly one frame, by the gfx-* group they belong to and by
  // pass (the screen or a shadow map): what makes the many calls.
  useEffect(() => {
    // `deep`: also by the part right under the group (its name, or its kind), to find the many.
    debugApi.callsBy = (deep: boolean | 'all' = false) =>
      new Promise<Record<string, number>>((done) => {
        const gl = get().gl as WebGLRenderer & {
          renderBufferDirect: (...a: unknown[]) => void;
        };
        const original = gl.renderBufferDirect.bind(gl);
        const out: Record<string, number> = {};
        // Exactly one frame: from the start of the next frame to the start of the one after
        // (two animation frames could hold two renders).
        let on = false;
        gl.renderBufferDirect = (...a: unknown[]) => {
          if (!on) {
            original(...a);
            return;
          }
          let o = a[4] as Object3D | null;
          let group = 'other';
          let below: Object3D | null = null;
          while (o) {
            if (o.name.startsWith('gfx-')) {
              group = o.name.slice(4);
              break;
            }
            below = o;
            o = o.parent;
          }
          if (deep && below) group += `:${below.name || below.type}`;
          if (deep === 'all') group += `:${(a[4] as Object3D).type}`;
          const m = a[3] as { isMeshDepthMaterial?: boolean; isMeshDistanceMaterial?: boolean };
          const pass = m.isMeshDepthMaterial || m.isMeshDistanceMaterial ? 'shadow' : 'main';
          const key = `${group}/${pass}`;
          out[key] = (out[key] ?? 0) + 1;
          original(...a);
        };
        countFrame.current = () => {
          if (!on) {
            on = true;
            return false;
          }
          gl.renderBufferDirect = original;
          done(out);
          return true;
        };
      });
  }, [get]);

  useEffect(() => {
    debugApi.gfxStats = () => {
      const a = acc.current;
      const out = {
        frames: a.frames,
        cpuMs: a.frames ? a.cpu / a.frames : 0,
        // Timer results come a few frames late: averaged over the frames counted so far.
        gpuMs: a.frames ? a.gpu / a.frames : 0,
        rendersPerFrame: a.frames ? a.renders / a.frames : 0,
        /** Pixels actually drawn (the canvas's own size). */
        width: get().gl.domElement.width,
        height: get().gl.domElement.height,
      };
      acc.current = { ...ZERO };
      return out;
    };
  }, [get]);
  return null;
}
