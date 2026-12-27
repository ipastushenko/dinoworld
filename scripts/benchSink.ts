import { mkdirSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

import type { Plugin } from 'vite';

/**
 * Receives the in-game speed bench (`?bench`, src/dev/bench.ts) on the dev and preview
 * servers: POST /__bench writes notes/bench/<time>-<name>.json and a short table beside it.
 * Only the local servers have it; the site (GitHub Pages) has no server.
 */
export function benchSink(): Plugin {
  const handle = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url?.endsWith('/__bench') || req.method !== 'POST') {
      next();
      return;
    }
    let body = '';
    req.on('data', (c: Buffer) => {
      body += c.toString();
    });
    req.on('end', () => {
      try {
        const data = JSON.parse(body) as BenchResult;
        const safe = (data.name || 'bench').replace(/[^\w.-]/g, '_');
        const base = `notes/bench/${new Date().toISOString().slice(0, 16).replace(':', '-')}-${safe}`;
        mkdirSync('notes/bench', { recursive: true });
        writeFileSync(`${base}.json`, JSON.stringify(data, null, 1));
        writeFileSync(`${base}.md`, table(data));
        res.statusCode = 200;
        res.end('ok');
      } catch (e) {
        res.statusCode = 400;
        res.end(String(e));
      }
    });
  };
  // JS Self-Profiling needs this header on the page.
  const policy = (_req: IncomingMessage, res: ServerResponse, next: () => void) => {
    res.setHeader('Document-Policy', 'js-profiling');
    next();
  };
  return {
    name: 'bench-sink',
    configureServer(server) {
      server.middlewares.use(policy);
      server.middlewares.use(handle);
    },
    configurePreviewServer(server) {
      server.middlewares.use(policy);
      server.middlewares.use(handle);
    },
  };
}

interface Frames {
  fps: number;
  mean: number;
  p50: number;
  p95: number;
  p99: number;
  max: number;
  over33: number;
  over50: number;
  over100: number;
}
interface Row {
  scene: string;
  change: string;
  frames: Frames;
  cpuMs: number;
  gpuMs: number;
  renders: number;
  calls: number;
  triangles: number;
  programs: number;
  longTasks: { count: number; totalMs: number; maxMs: number };
}
interface Run extends Omit<Row, 'scene' | 'change'> {
  newShaders?: string[];
  programChecks?: string[];
  profile?: {
    self: { fn: string; pct: number }[];
    spikeMs: number;
    spikes: { fn: string; pct: number }[];
  } | null;
}
interface BenchResult {
  name: string;
  when: string;
  userAgent: string;
  gpu: { renderer: string; vendor: string };
  gpuTimer: boolean;
  screen: { css: string; dpr: number; canvas: string };
  quality: string;
  url: string;
  rows: Row[];
  standing: Run;
  flight: Run;
  run: Run;
}

const line = (name: string, r: Run | Row) =>
  `| ${name} | ${r.frames.fps} | ${r.frames.mean} | ${r.frames.p50} | ${r.frames.p95} | ${r.frames.p99} | ${r.frames.max} | ${r.frames.over33}/${r.frames.over50}/${r.frames.over100} | ${r.cpuMs} | ${r.gpuMs} | ${r.renders} | ${r.calls} | ${r.triangles} | ${r.programs} | ${r.longTasks.count}/${r.longTasks.maxMs} |`;

function table(d: BenchResult) {
  const head =
    '| what | fps | mean ms | p50 | p95 | p99 | max | >33/>50/>100 | cpu ms | gpu ms | renders | calls | tris | programs | long tasks n/max |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|';
  const prof = (name: string, r: Run) =>
    r.profile
      ? [
          `### Profile: ${name}`,
          '',
          ...r.profile.self.map((p) => `- ${p.pct}% ${p.fn}`),
          '',
          `### In the long tasks of ${name} (${r.profile.spikeMs} ms sampled, with callees)`,
          '',
          ...r.profile.spikes.map((p) => `- ${p.pct}% ${p.fn}`),
          '',
          ...(r.programChecks
            ? [`Shader checks during ${name}: ${r.programChecks.join('; ') || 'none'}`, '']
            : []),
          ...(r.newShaders
            ? [`New shaders during ${name}: ${r.newShaders.join(', ') || 'none'}`, '']
            : []),
        ]
      : [];
  return [
    `# Bench ${d.name} (${d.when})`,
    '',
    `- GPU: ${d.gpu.renderer} (${d.gpu.vendor}); timer: ${d.gpuTimer}`,
    `- Browser: ${d.userAgent}`,
    `- Screen: ${d.screen.css} css @${d.screen.dpr}, canvas ${d.screen.canvas}; quality ${d.quality}; ${d.url}`,
    '',
    head,
    ...d.rows.map((r) => line(`${r.scene}: ${r.change}`, r)),
    line('standing (profiled)', d.standing),
    line('flight over new places', d.flight),
    line('running over new places', d.run),
    '',
    ...prof('standing', d.standing),
    ...prof('flight over new places', d.flight),
  ].join('\n');
}
