import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'file:///C:/Users/32647/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp/dist/index.mjs';

const projectRoot = path.resolve(import.meta.dirname, '..');
const screenshotDir = path.join(projectRoot, 'docs', 'art-ui', '07_validation', 'before-after');

for (const entry of await fs.readdir(screenshotDir, { withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.png')) continue;
  const filePath = path.join(screenshotDir, entry.name);
  const source = await fs.readFile(filePath);
  const metadata = await sharp(source).metadata();
  if (metadata.format === 'png') continue;
  const normalized = await sharp(source).png({ compressionLevel: 9 }).toBuffer();
  await fs.writeFile(filePath, normalized);
  console.log(`normalized ${entry.name}: ${metadata.format} -> png`);
}
