import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'file:///C:/Users/32647/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp/dist/index.mjs';

const root = path.resolve(import.meta.dirname, '..');
const artRoot = path.join(root, 'assets', 'art_v2');
const manifest = JSON.parse(await fs.readFile(path.join(artRoot, 'manifest.json'), 'utf8'));
const errors = [];

async function expectSize(relativePath, width, height) {
  const absolutePath = path.join(artRoot, relativePath);
  const meta = await sharp(absolutePath).metadata();
  if (meta.width !== width || meta.height !== height) {
    errors.push(`${relativePath}: expected ${width}x${height}, got ${meta.width}x${meta.height}`);
  }
}

for (const [poet, entry] of Object.entries(manifest.portraits)) {
  await expectSize(entry.runtime, 1024, 1418);
  const sourceMeta = await sharp(path.join(artRoot, entry.archival)).metadata();
  if ((sourceMeta.width ?? 0) < 1024 || (sourceMeta.height ?? 0) < 1024) {
    errors.push(`${poet}: archival portrait is below the 1024px sample gate`);
  }
}

const poemEntries = Object.entries(manifest.poems ?? {});
if (poemEntries.length !== 6) errors.push(`expected 6 generated anchor poems, got ${poemEntries.length}`);
for (const [key, poem] of poemEntries) {
  await expectSize(poem.runtime, 2600, 900);
  await expectSize(poem.preview, 2080, 720);
  if (poem.source) {
    const sourceMeta = await sharp(path.join(artRoot, poem.source)).metadata();
    if ((sourceMeta.width ?? 0) < 2000 || (sourceMeta.height ?? 0) < 700) {
      errors.push(`${key}: generated source is below the 2000x700 anchor gate`);
    }
  }
  if (poem.master) await expectSize(poem.master, 8320, 2880);
  for (const slice of poem.slices ?? []) {
    const [poet, title] = key.split('|');
    await expectSize(path.join('poems', poet, title, slice), 2080, 2880);
  }
}

if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else {
  console.log(`ART V2 PASS: ${Object.keys(manifest.portraits).length} portraits, ${poemEntries.length} generated scroll anchors, all runtime/preview dimensions valid.`);
}
