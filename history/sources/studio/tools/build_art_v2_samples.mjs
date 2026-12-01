import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'file:///C:/Users/32647/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp/dist/index.mjs';

const projectRoot = path.resolve(import.meta.dirname, '..');
const generatedRoot = 'C:/Users/32647/.codex/generated_images/01a0568b-2216-7863-b1ec-777abe6cbddc';

const portraits = {
  '李白': 'exec-59004aad-5fd1-47b1-b98b-ecfb61499e7f.png',
  '杜甫': 'exec-d91123ea-54b0-4d3d-923f-fb145768bc1e.png',
  '王维': 'exec-fd12906c-f5b2-4438-ac2d-75b05653b2bb.png',
  '白居易': 'exec-fe056f0e-4dbc-49c5-bdde-3df5a4360f40.png',
  '贾岛': 'exec-28d2a0aa-07ec-4a02-97f8-2b5f61b6094f.png',
  '高适': 'exec-6656d502-afbd-44c7-b266-69ad9c7da1d7.png',
};

const portraitDir = path.join(projectRoot, 'assets', 'art_v2', 'portraits');
await fs.mkdir(portraitDir, { recursive: true });
for (const [poet, filename] of Object.entries(portraits)) {
  const source = path.join(generatedRoot, filename);
  const target = path.join(portraitDir, `${poet}.png`);
  await fs.copyFile(source, target);
  await sharp(source)
    .resize({ width: 1024, height: 1418, fit: 'cover', position: 'attention' })
    .webp({ quality: 90, effort: 5 })
    .toFile(path.join(portraitDir, `${poet}.webp`));
}

const poemDir = path.join(projectRoot, 'assets', 'art_v2', 'poems', '李白', '静夜思');
await fs.mkdir(poemDir, { recursive: true });
const panoramaSource = path.join(generatedRoot, 'exec-05bc1760-4186-454e-9811-4bafe440c084.png');

await fs.copyFile(panoramaSource, path.join(poemDir, 'source.png'));
await sharp(panoramaSource)
  .resize({ width: 2600, height: 900, fit: 'fill', kernel: sharp.kernel.lanczos3 })
  .webp({ quality: 90, effort: 6 })
  .toFile(path.join(poemDir, 'runtime.webp'));
await sharp(panoramaSource)
  .resize({ width: 2080, height: 720, fit: 'fill', kernel: sharp.kernel.lanczos3 })
  .webp({ quality: 88, effort: 5 })
  .toFile(path.join(poemDir, 'preview.webp'));

const master = await sharp(panoramaSource)
  .resize({ width: 8320, height: 2880, fit: 'fill', kernel: sharp.kernel.lanczos3 })
  .png({ compressionLevel: 9, adaptiveFiltering: true })
  .toBuffer();
await fs.writeFile(path.join(poemDir, 'master_8320x2880.png'), master);
for (let index = 0; index < 4; index += 1) {
  await sharp(master)
    .extract({ left: index * 2080, top: 0, width: 2080, height: 2880 })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(path.join(poemDir, `${String(index + 1).padStart(2, '0')}.png`));
}

const manifest = {
  version: 'art-v2-sample-2026-09-01',
  generatedRoot,
  portraits: Object.fromEntries(Object.keys(portraits).map(poet => [poet, {
    source: portraits[poet],
    runtime: `portraits/${poet}.webp`,
    archival: `portraits/${poet}.png`,
  }])),
  poems: {
    '李白|静夜思': {
      source: 'exec-05bc1760-4186-454e-9811-4bafe440c084.png',
      runtime: 'poems/李白/静夜思/runtime.webp',
      preview: 'poems/李白/静夜思/preview.webp',
      master: 'poems/李白/静夜思/master_8320x2880.png',
      slices: ['01.png', '02.png', '03.png', '04.png'],
      note: 'Prototype source was enlarged to exact production dimensions for seam and UI testing; native-detail 8K repaint remains a print-production gate.',
    },
  },
};
await fs.writeFile(
  path.join(projectRoot, 'assets', 'art_v2', 'manifest.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
  'utf8',
);

console.log(`Built ${Object.keys(portraits).length} portraits and the 静夜思 four-card prototype in ${path.join(projectRoot, 'assets', 'art_v2')}`);
