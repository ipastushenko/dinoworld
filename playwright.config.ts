import { availableParallelism } from 'node:os';

import { defineConfig } from '@playwright/test';

/** A real GPU (WSL2 through Mesa d3d12, see docker-compose.gpu.yml), or software WebGL. */
const GPU = process.env.E2E_GPU === '1';
const GPU_ARGS = [
  '--use-gl=angle',
  '--use-angle=gl-egl',
  '--ignore-gpu-blocklist',
  '--enable-gpu',
  // UNCAPPED=1: frames as fast as they come (no 60 Hz cap), to see the real cost of a frame.
  ...(process.env.UNCAPPED ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
];
const SOFTWARE_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
/**
 * Specs run side by side, each in its own browser. With software WebGL every browser eats
 * several cores, so fewer of them run at once.
 */
const WORKERS = Number(
  process.env.E2E_WORKERS ?? Math.max(1, Math.floor(availableParallelism() / (GPU ? 3 : 4))),
);

/** Browser tests. Run inside the Playwright container: `docker compose run --rm e2e`. */
export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.results',
  timeout: 120_000,
  workers: WORKERS,
  fullyParallel: false,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5174',
    viewport: { width: 1280, height: 800 },
    launchOptions: { args: GPU ? GPU_ARGS : SOFTWARE_ARGS },
  },
});
