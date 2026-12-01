import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'file:///C:/Users/32647/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp/dist/index.mjs';

const projectRoot = path.resolve(import.meta.dirname, '..');
const artRoot = path.join(projectRoot, 'assets', 'art_v2');

const anchors = [
  { poet: '李白', title: '静夜思', generatedFile: 'exec-05bc1760-4186-454e-9811-4bafe440c084.png' },
  { poet: '杜甫', title: '春望', generatedFile: 'exec-3d278418-ce95-48ff-a1f2-c9d79600c8da.png' },
  { poet: '王维', title: '山居秋暝', generatedFile: 'exec-bf842524-c699-484e-9e17-7c810c1c9a1a.png' },
  { poet: '白居易', title: '钱塘湖春行', generatedFile: 'exec-6b9573fb-b0f9-44d7-b909-ef7b5d5be649.png' },
  { poet: '贾岛', title: '题李凝幽居', generatedFile: 'exec-96edc6f9-749c-4a2e-8374-de5415f1a67b.png' },
  { poet: '高适', title: '别董大·其一', generatedFile: 'exec-629a98f3-2bdd-483e-bc08-b8071dbb3f7b.png' },
];

const manifestPath = path.join(artRoot, 'manifest.json');
const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
manifest.version = 'art-v2-anchors-2026-09-01';
manifest.poems ??= {};

for (const anchor of anchors) {
  const poemDir = path.join(artRoot, 'poems', anchor.poet, anchor.title);
  const sourcePath = path.join(poemDir, 'source.png');
  await fs.access(sourcePath);

  await sharp(sourcePath)
    .resize({ width: 2600, height: 900, fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .webp({ quality: 92, effort: 6 })
    .toFile(path.join(poemDir, 'runtime.webp'));

  await sharp(sourcePath)
    .resize({ width: 2080, height: 720, fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .webp({ quality: 88, effort: 5 })
    .toFile(path.join(poemDir, 'preview.webp'));

  const key = `${anchor.poet}|${anchor.title}`;
  manifest.poems[key] = {
    ...(manifest.poems[key] ?? {}),
    source: `poems/${anchor.poet}/${anchor.title}/source.png`,
    generatedFile: anchor.generatedFile,
    runtime: `poems/${anchor.poet}/${anchor.title}/runtime.webp`,
    preview: `poems/${anchor.poet}/${anchor.title}/preview.webp`,
    productionMode: 'generated-anchor-panorama',
    note: 'Source is a native ultra-wide generated panorama. Runtime and preview are deterministic derivatives; 2K card slices are built by tools/export_all_card_art.mjs.',
  };
}

await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`Processed ${anchors.length} generated mother-scroll anchors.`);
