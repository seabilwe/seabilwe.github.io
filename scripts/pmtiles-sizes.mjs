// Runs after `astro build`. Records the byte size of every PMTiles file in dist/
// so worker/index.js can answer byte-range requests (inside the Worker, the
// file's size is not available from the asset response).
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = 'dist';
const sizes = {};
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else if (name.endsWith('.pmtiles')) sizes['/' + relative(root, p).split(sep).join('/')] = s.size;
  }
};
walk(root);
writeFileSync('worker/pmtiles-sizes.json', JSON.stringify(sizes, null, 2) + '\n');
console.log(`pmtiles-sizes: ${Object.keys(sizes).length} file(s) recorded`);
