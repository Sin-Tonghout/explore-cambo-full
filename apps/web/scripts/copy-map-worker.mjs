// MapLibre 6 loads its worker from a separate file, so copy it where the browser can fetch it
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { URL } from 'node:url';

const source = new URL('../node_modules/maplibre-gl/dist/', import.meta.url);
const target = new URL('../public/maplibre/', import.meta.url);

mkdirSync(target, { recursive: true });
for (const file of ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs']) {
  // The first line tells ESLint to skip this third-party code
  writeFileSync(new URL(file, target), '/* eslint-disable */\n' + readFileSync(new URL(file, source), 'utf8'));
}