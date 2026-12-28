// Bakes the jungle dinosaurs (src/components/jungle/creatures/bakeAll.ts) through Vite, so
// TypeScript and the @ alias work. In the web container:
//   node scripts/bake-creatures.mjs [trex diplodocus ptero]
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { runnerImport } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const { module } = await runnerImport('/src/components/jungle/creatures/bakeAll.ts', {
  configFile: false,
  root,
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  logLevel: 'error',
});
module.bakeAll(process.argv.slice(2), {
  mkdir: (path) => mkdirSync(path, { recursive: true }),
  write: (path, data) => writeFileSync(path, data),
  log: (line) => process.stdout.write(`${line}\n`),
});
