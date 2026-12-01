import {build} from 'esbuild';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
await build({entryPoints:[path.join(root,'table3d.mjs')],outfile:path.join(root,'table3d.bundle.js'),bundle:true,minify:true,format:'iife',target:['es2022'],legalComments:'eof'});
await fs.copyFile(path.join(root,'node_modules/three/LICENSE'),path.join(root,'vendor/LICENSE-three.txt'));
console.log('6.3 local Three.js bundle built.');
