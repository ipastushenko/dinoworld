import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages serves the game from /<repository>/; locally it lives at /.
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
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
});
