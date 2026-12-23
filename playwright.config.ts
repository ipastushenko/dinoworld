import { defineConfig } from '@playwright/test';

/** Browser tests. Run inside the Playwright container: `docker compose run --rm e2e`. */
export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.results',
  timeout: 120_000,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5174',
    viewport: { width: 1280, height: 800 },
    launchOptions: {
      // Software WebGL, so the 3D scene renders without a GPU.
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
});
