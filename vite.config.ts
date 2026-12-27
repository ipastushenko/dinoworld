import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import { benchSink } from './scripts/benchSink';

export default defineConfig({
  // GitHub Pages serves the game from /<repository>/; locally it lives at /.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), benchSink()],
  // three.js alone is most of the game; one ~1.3 MB file (380 kB gzipped) is fine here.
  build: { chunkSizeWarningLimit: 1600 },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // The Playwright container reaches the dev server by its compose service name.
    allowedHosts: ['web'],
  },
  // A site build measured locally (`vite preview --port 4173`), also from the Windows browser.
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: ['web'] },
});
