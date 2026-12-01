/**
 * Export the complete 5.15 card-art staging package.
 *
 * This tool reads only from assets/ and writes only to:
 *   deliverables/staging/card-art-5.15/
 *
 * It deliberately does not create a ZIP archive.  The staging directory is
 * intended to be inspected/reviewed before a release archive is made.
 *
 * Usage:
 *   node tools/export_all_card_art.mjs
 *   node tools/export_all_card_art.mjs --clean  # replace an existing staging run
 *
 * Optional environment override when Sharp lives elsewhere:
 *   POEMFIGHT_SHARP_MODULE=C:/path/to/sharp/dist/index.mjs node tools/export_all_card_art.mjs
 */

import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const outputRoot = path.join(projectRoot, 'deliverables', 'staging', 'card-art-5.15');
const svgRoot = path.join(projectRoot, 'assets', 'art', 'poems');
const artV2Root = path.join(projectRoot, 'assets', 'art_v2');
const artV2PoemRoot = path.join(artV2Root, 'poems');
const artV2PortraitRoot = path.join(artV2Root, 'portraits');

const runtimeWidth = 2600;
const runtimeHeight = 900;
const masterWidth = 8320;
const masterHeight = 2880;
const cardWidth = 2080;
const cardHeight = 2880;
const cardsPerPoem = 4;

const expectedPoets = ['李白', '杜甫', '王维', '白居易', '贾岛', '高适'];
const expectedPoemCount = 72;
const expectedCardCount = expectedPoemCount * cardsPerPoem;
const clean = process.argv.includes('--clean');

const defaultSharpModule = 'file:///C:/Users/32647/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp/dist/index.mjs';

async function loadSharp() {
  const candidates = [];
  if (process.env.POEMFIGHT_SHARP_MODULE) {
    const supplied = process.env.POEMFIGHT_SHARP_MODULE;
    candidates.push(supplied.includes('://') ? supplied : pathToFileURL(path.resolve(supplied)).href);
  }
  candidates.push('sharp', defaultSharpModule);

  const attempted = [];
  for (const candidate of candidates) {
    try {
      const module = await import(candidate);
      return module.default;
    } catch (error) {
      attempted.push(`${candidate}: ${error.code ?? error.message}`);
    }
  }
  throw new Error(`Unable to load Sharp. Tried:\n${attempted.join('\n')}`);
}

const sharp = await loadSharp();
sharp.concurrency(2);

function toPosix(value) {
  return value.split(path.sep).join('/');
}

function relativeToProject(absolutePath) {
  return toPosix(path.relative(projectRoot, absolutePath));
}

function relativeToOutput(absolutePath) {
  return toPosix(path.relative(outputRoot, absolutePath));
}

function safeFileStem(value) {
  return value
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
}

function poemStem(poet, title) {
  return `${safeFileStem(poet)}__${safeFileStem(title)}`;
}

function canonicalPoemName(value) {
  // Source SVG filenames use underscores for several “其一/其二” titles,
  // while incoming art_v2 folders may use a middle dot. Treat those as the
  // same title for source discovery while retaining the original game title
  // in output filenames and manifests.
  return value
    .normalize('NFKC')
    .replace(/[·・•．.]/g, '_')
    .replace(/\s+/g, '')
    .toLowerCase();
}

function sortChinese(a, b) {
  return a.localeCompare(b, 'zh-Hans-CN');
}

function humanBytes(value) {
  if (value < 1024) return `${value} B`;
  const units = ['KiB', 'MiB', 'GiB', 'TiB'];
  let amount = value;
  let index = -1;
  do {
    amount /= 1024;
    index += 1;
  } while (amount >= 1024 && index < units.length - 1);
  return `${amount.toFixed(amount >= 100 ? 0 : 1)} ${units[index]}`;
}

async function pathExists(absolutePath) {
  try {
    await fs.access(absolutePath);
    return true;
  } catch {
    return false;
  }
}

async function statOrNull(absolutePath) {
  try {
    return await fs.stat(absolutePath);
  } catch {
    return null;
  }
}

async function readDirectoryOrEmpty(absolutePath) {
  try {
    return await fs.readdir(absolutePath, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function sha256File(absolutePath) {
  const hash = createHash('sha256');
  await new Promise((resolve, reject) => {
    const input = createReadStream(absolutePath);
    input.on('data', (chunk) => hash.update(chunk));
    input.on('end', resolve);
    input.on('error', reject);
  });
  return hash.digest('hex');
}

function sha256Buffer(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

async function getImageMetadata(absolutePath) {
  return sharp(absolutePath, { limitInputPixels: false }).metadata();
}

async function assertDimensions(absolutePath, width, height, label) {
  const metadata = await getImageMetadata(absolutePath);
  if (metadata.width !== width || metadata.height !== height) {
    throw new Error(`${label}: expected ${width}x${height}, got ${metadata.width}x${metadata.height}`);
  }
  return metadata;
}

async function assetDescriptor(absolutePath, width, height, extra = {}) {
  const metadata = await assertDimensions(absolutePath, width, height, relativeToOutput(absolutePath));
  const stats = await fs.stat(absolutePath);
  return {
    path: relativeToOutput(absolutePath),
    format: metadata.format,
    width: metadata.width,
    height: metadata.height,
    bytes: stats.size,
    sha256: await sha256File(absolutePath),
    ...extra,
  };
}

async function listSourcePoems() {
  const entries = await readDirectoryOrEmpty(svgRoot);
  const sourcePoets = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  const unexpectedPoets = sourcePoets.filter((poet) => !expectedPoets.includes(poet));
  const missingPoets = expectedPoets.filter((poet) => !sourcePoets.includes(poet));
  if (unexpectedPoets.length || missingPoets.length) {
    throw new Error(`Unexpected source-poet set. Missing: ${missingPoets.join(', ') || 'none'}; unexpected: ${unexpectedPoets.join(', ') || 'none'}`);
  }

  const poems = [];
  for (const poet of expectedPoets) {
    const poetDirectory = path.join(svgRoot, poet);
    const poemEntries = (await readDirectoryOrEmpty(poetDirectory))
      .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.svg'))
      .sort((a, b) => sortChinese(a.name, b.name));
    if (poemEntries.length !== 12) {
      throw new Error(`${poet}: expected 12 source SVGs, found ${poemEntries.length}`);
    }
    for (const entry of poemEntries) {
      const title = path.basename(entry.name, '.svg');
      poems.push({ poet, title, svgPath: path.join(poetDirectory, entry.name) });
    }
  }

  if (poems.length !== expectedPoemCount) {
    throw new Error(`Expected ${expectedPoemCount} source poems, found ${poems.length}`);
  }
  return poems;
}

async function loadArtV2Manifest() {
  const manifestPath = path.join(artV2Root, 'manifest.json');
  if (!(await pathExists(manifestPath))) return {};
  return JSON.parse(await fs.readFile(manifestPath, 'utf8'));
}

async function resolveArtV2PoemDirectory(poet, title) {
  const poetDirectory = path.join(artV2PoemRoot, poet);
  const exactDirectory = path.join(poetDirectory, title);
  const exactStats = await statOrNull(exactDirectory);
  if (exactStats?.isDirectory()) return exactDirectory;

  const canonical = canonicalPoemName(title);
  const matches = (await readDirectoryOrEmpty(poetDirectory))
    .filter((entry) => entry.isDirectory() && canonicalPoemName(entry.name) === canonical)
    .map((entry) => path.join(poetDirectory, entry.name));
  if (matches.length > 1) {
    throw new Error(`Ambiguous art_v2 poem directories for ${poet}·${title}: ${matches.join(', ')}`);
  }
  return matches[0] ?? exactDirectory;
}

function findArtV2ManifestEntry(poet, title, artV2Manifest) {
  const poems = artV2Manifest?.poems ?? {};
  const exactKey = `${poet}|${title}`;
  if (poems[exactKey]) return { key: exactKey, entry: poems[exactKey] };
  const matches = Object.entries(poems)
    .filter(([key]) => {
      const separator = key.indexOf('|');
      return separator > 0
        && key.slice(0, separator) === poet
        && canonicalPoemName(key.slice(separator + 1)) === canonicalPoemName(title);
    });
  if (matches.length > 1) {
    throw new Error(`Ambiguous art_v2 manifest entries for ${poet}·${title}: ${matches.map(([key]) => key).join(', ')}`);
  }
  return matches.length ? { key: matches[0][0], entry: matches[0][1] } : null;
}

async function preferredArtV2Source(poet, title, artV2Manifest) {
  // Priority is intentionally fixed so a later runtime convenience image can
  // never displace an actual mother sheet:
  // master_8320x2880.png > source.png > runtime.webp > legacy source SVG.
  const manifestMatch = findArtV2ManifestEntry(poet, title, artV2Manifest);
  const manifestEntry = manifestMatch?.entry;
  const directory = await resolveArtV2PoemDirectory(poet, title);
  const conventionalMaster = path.join(directory, 'master_8320x2880.png');
  const declaredMaster = manifestEntry?.master
    ? path.join(artV2Root, ...String(manifestEntry.master).split('/'))
    : null;
  const candidates = [
    {
      kind: 'art_v2_master',
      path: conventionalMaster,
      requireMasterDimensions: true,
      manifestDeclared: Boolean(declaredMaster && path.normalize(declaredMaster) === path.normalize(conventionalMaster)),
    },
    {
      kind: 'art_v2_source',
      path: path.join(directory, 'source.png'),
      manifestDeclared: Boolean(manifestEntry?.source),
    },
    {
      kind: 'art_v2_runtime',
      path: path.join(directory, 'runtime.webp'),
      manifestDeclared: Boolean(manifestEntry?.runtime),
    },
  ];

  const seen = new Set();
  for (const candidate of candidates) {
    const normalized = path.normalize(candidate.path);
    if (seen.has(normalized) || !(await pathExists(normalized))) continue;
    seen.add(normalized);
    try {
      const metadata = await getImageMetadata(normalized);
      const hasPixels = (metadata.width ?? 0) > 0 && (metadata.height ?? 0) > 0;
      const isRequiredMaster = !candidate.requireMasterDimensions
        || (metadata.width === masterWidth && metadata.height === masterHeight);
      if (hasPixels && isRequiredMaster) {
        return {
          kind: candidate.kind,
          path: normalized,
          manifestDeclared: Boolean(candidate.manifestDeclared),
        };
      }
    } catch {
      // A malformed optional input is not usable; continue down the fixed priority chain.
    }
  }
  return null;
}

async function rasteriseSvgAtNativeSize(svgPath) {
  // The legacy source SVGs are natively 720x960. Rasterising at their authored
  // dimensions avoids a costly high-resolution SVG turbulence pass, then the
  // entire image is scaled as one continuous scroll without crop boundaries.
  return sharp(svgPath, { density: 72, limitInputPixels: false })
    .png({ compressionLevel: 6, adaptiveFiltering: true })
    .toBuffer();
}

const runtimeWebpOptions = { quality: 92, effort: 4 };
const losslessWebpOptions = { lossless: true, effort: 0 };

async function renderPoemBuffers(source) {
  const sourceImage = source.kind === 'svg_fallback'
    ? await rasteriseSvgAtNativeSize(source.path)
    : source.path;

  const [runtimeBuffer, masterBuffer] = await Promise.all([
    sharp(sourceImage, { limitInputPixels: false })
      .resize({ width: runtimeWidth, height: runtimeHeight, fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .webp(runtimeWebpOptions)
      .toBuffer(),
    sharp(sourceImage, { limitInputPixels: false })
      .resize({ width: masterWidth, height: masterHeight, fit: 'fill', kernel: sharp.kernel.lanczos3 })
      .webp(losslessWebpOptions)
      .toBuffer(),
  ]);

  return { runtimeBuffer, masterBuffer };
}

async function writeFile(absolutePath, data) {
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await fs.writeFile(absolutePath, data);
}

async function writeCardsFromMaster(masterBuffer, poet, title) {
  const cardDirectory = path.join(outputRoot, '02_单卡2K', safeFileStem(poet));
  const stem = poemStem(poet, title);
  const cardPaths = [];
  for (let index = 0; index < cardsPerPoem; index += 1) {
    const cardPath = path.join(cardDirectory, `${stem}__卡_${String(index + 1).padStart(2, '0')}of04__2080x2880.webp`);
    await fs.mkdir(path.dirname(cardPath), { recursive: true });
    await sharp(masterBuffer, { limitInputPixels: false })
      .extract({ left: index * cardWidth, top: 0, width: cardWidth, height: cardHeight })
      .webp(losslessWebpOptions)
      .toFile(cardPath);
    cardPaths.push(cardPath);
  }
  return cardPaths;
}

async function verifySeamlessReassembly(masterPath, cardPaths) {
  const master = await sharp(masterPath, { limitInputPixels: false })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (master.info.width !== masterWidth || master.info.height !== masterHeight || master.info.channels !== 4) {
    throw new Error(`Unexpected decoded master layout for seam verification: ${JSON.stringify(master.info)}`);
  }

  const reassembled = Buffer.alloc(master.data.length);
  const sourceRowBytes = cardWidth * 4;
  const targetRowBytes = masterWidth * 4;
  for (let index = 0; index < cardPaths.length; index += 1) {
    const card = await sharp(cardPaths[index], { limitInputPixels: false })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    if (card.info.width !== cardWidth || card.info.height !== cardHeight || card.info.channels !== 4) {
      throw new Error(`Unexpected decoded card layout for seam verification: ${cardPaths[index]}`);
    }
    for (let row = 0; row < cardHeight; row += 1) {
      const sourceOffset = row * sourceRowBytes;
      const targetOffset = row * targetRowBytes + index * sourceRowBytes;
      card.data.copy(reassembled, targetOffset, sourceOffset, sourceOffset + sourceRowBytes);
    }
  }

  const masterRawSha256 = sha256Buffer(master.data);
  const reassembledRawSha256 = sha256Buffer(reassembled);
  const passed = masterRawSha256 === reassembledRawSha256;
  if (!passed) {
    throw new Error(`Seam verification failed for ${relativeToOutput(masterPath)}: decoded card reassembly differs from master.`);
  }
  return { passed, method: 'decoded RGBA byte-for-byte reassembly', masterRawSha256, reassembledRawSha256 };
}

function csvEscape(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function makeCsv(rows) {
  const headers = [
    'kind', 'poet', 'poem', 'card_index', 'source_kind', 'source_path', 'output_path',
    'format', 'width', 'height', 'bytes', 'sha256', 'seam_check',
  ];
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map((header) => csvEscape(row[header])).join(','));
  }
  return `\ufeff${lines.join('\r\n')}\r\n`;
}

async function listFilesRecursively(directory) {
  const files = [];
  for (const entry of await readDirectoryOrEmpty(directory)) {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listFilesRecursively(absolutePath));
    } else if (entry.isFile()) {
      files.push(absolutePath);
    }
  }
  return files;
}

async function directoryByteSize(directory) {
  let bytes = 0;
  for (const file of await listFilesRecursively(directory)) {
    bytes += (await fs.stat(file)).size;
  }
  return bytes;
}

async function prepareOutput() {
  const stagingRoot = path.join(projectRoot, 'deliverables', 'staging');
  const relative = path.relative(stagingRoot, outputRoot);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Refusing to prepare an unsafe output path: ${outputRoot}`);
  }

  const existing = await statOrNull(outputRoot);
  if (existing) {
    if (!existing.isDirectory()) {
      throw new Error(`Output path exists but is not a directory: ${outputRoot}`);
    }
    const contents = await readDirectoryOrEmpty(outputRoot);
    if (contents.length && !clean) {
      throw new Error(`Output directory already contains files: ${outputRoot}\nRe-run with --clean to replace only this staging directory.`);
    }
    if (contents.length && clean) {
      await fs.rm(outputRoot, { recursive: true, force: true });
    }
  }
  await fs.mkdir(outputRoot, { recursive: true });
}

function buildReadme(manifest) {
  const fallbackCount = manifest.poems.filter((poem) => poem.source.kind === 'svg_fallback').length;
  const v2MasterCount = manifest.poems.filter((poem) => poem.source.kind === 'art_v2_master').length;
  const v2InputCount = manifest.poems.length - fallbackCount;
  return `# 《诗战》全卡图导出暂存包（5.15）

本目录是 ZIP 打包前的可审计暂存内容。工具**不会**在此流程创建最终 ZIP。

## 内容与计数

- 逻辑诗母卷：${manifest.counts.logicalPoemScrolls} 首（${manifest.counts.runtimeScrolls} 个 2600×900 运行母卷 + ${manifest.counts.masterScrolls} 个 8320×2880 无损 WebP 母版）
- 单卡 2K：${manifest.counts.cards} 张，每张 2080×2880 WebP（65:90）
- 诗人立绘：${manifest.counts.portraits} 张 PNG
- 可追踪图片资产：${manifest.counts.imageAssets} 个；目录内文件总数（含 3 个清单/说明文件）：${manifest.counts.stagingFiles}

## 来源策略

- art_v2 输入优先：${v2InputCount} 首（其中真实 8320×2880 母版 ${v2MasterCount} 首）。
- 固定优先级：master_8320x2880.png → source.png → runtime.webp → 原始 SVG。
- SVG 回退：${fallbackCount} 首。回退诗作先以原 SVG 的 720×960 作者尺寸光栅化，再完整拉伸为 2600×900 运行母卷；随后从同一连续 8320×2880 母版精确切出四张单卡。因此没有裁切缝、重叠或空隙。
- SVG 回退产物为尺寸合规的放大版，并非原生 8K 重绘。

## 命名与复拼

- 母卷：01_整诗母卷/<诗人>/<诗人>__<诗名>__运行母卷_2600x900.webp 和 ...__母卷_8320x2880.webp
- 单卡：02_单卡2K/<诗人>/<诗人>__<诗名>__卡_01of04__2080x2880.webp 至 04of04
- 立绘：03_诗人立绘/<诗人>__立绘.png

四张单卡按 01of04 → 04of04 从左到右并排即可重拼为对应 8320×2880 母版。导出时已将四张卡解码、按坐标重组，并与母版进行逐 RGBA 字节 SHA-256 校验；结果均记录在 manifest.json。

## 清单

- manifest.json：完整来源、尺寸、哈希、逐诗无缝复拼校验与计数。
- manifest.csv：每个图片资产一行，便于 Excel 筛选。

生成时间：${manifest.generatedAt}
`;
}

async function main() {
  console.log('Auditing source assets…');
  const [poems, artV2Manifest] = await Promise.all([listSourcePoems(), loadArtV2Manifest()]);
  await prepareOutput();

  const csvRows = [];
  const poemRecords = [];
  const outputMasterDirectory = path.join(outputRoot, '01_整诗母卷');
  const outputPortraitDirectory = path.join(outputRoot, '03_诗人立绘');

  for (let index = 0; index < poems.length; index += 1) {
    const poem = poems[index];
    const artV2Source = await preferredArtV2Source(poem.poet, poem.title, artV2Manifest);
    const source = artV2Source ?? { kind: 'svg_fallback', path: poem.svgPath, manifestDeclared: false };
    const sourcePath = relativeToProject(source.path);
    const sourceLabel = {
      art_v2_master: 'art_v2 母版',
      art_v2_source: 'art_v2 source.png',
      art_v2_runtime: 'art_v2 runtime.webp',
      svg_fallback: 'SVG 回退',
    }[source.kind] ?? source.kind;
    console.log(`[${String(index + 1).padStart(2, '0')}/${poems.length}] ${poem.poet}·${poem.title} — ${sourceLabel}`);

    const { runtimeBuffer, masterBuffer } = await renderPoemBuffers(source);
    const stem = poemStem(poem.poet, poem.title);
    const poemMasterDirectory = path.join(outputMasterDirectory, safeFileStem(poem.poet));
    const runtimePath = path.join(poemMasterDirectory, `${stem}__运行母卷_2600x900.webp`);
    const masterPath = path.join(poemMasterDirectory, `${stem}__母卷_8320x2880.webp`);
    await Promise.all([writeFile(runtimePath, runtimeBuffer), writeFile(masterPath, masterBuffer)]);

    const runtime = await assetDescriptor(runtimePath, runtimeWidth, runtimeHeight);
    const master = await assetDescriptor(masterPath, masterWidth, masterHeight);
    const cardPaths = await writeCardsFromMaster(masterBuffer, poem.poet, poem.title);
    const cards = [];
    for (let cardIndex = 0; cardIndex < cardPaths.length; cardIndex += 1) {
      cards.push(await assetDescriptor(cardPaths[cardIndex], cardWidth, cardHeight, { index: cardIndex + 1 }));
    }
    const seamCheck = await verifySeamlessReassembly(masterPath, cardPaths);

    const record = {
      poet: poem.poet,
      title: poem.title,
      source: {
        kind: source.kind,
        path: sourcePath,
        manifestDeclared: source.manifestDeclared,
      },
      runtimeScroll: runtime,
      master,
      cards,
      seamCheck,
    };
    poemRecords.push(record);
    csvRows.push({
      kind: 'runtime_scroll', poet: poem.poet, poem: poem.title, card_index: '', source_kind: source.kind,
      source_path: sourcePath, output_path: runtime.path, format: runtime.format, width: runtime.width,
      height: runtime.height, bytes: runtime.bytes, sha256: runtime.sha256, seam_check: 'n/a',
    });
    csvRows.push({
      kind: 'master_scroll', poet: poem.poet, poem: poem.title, card_index: '', source_kind: source.kind,
      source_path: sourcePath, output_path: master.path, format: master.format, width: master.width,
      height: master.height, bytes: master.bytes, sha256: master.sha256, seam_check: seamCheck.passed ? 'pass' : 'fail',
    });
    for (const card of cards) {
      csvRows.push({
        kind: 'card_2k', poet: poem.poet, poem: poem.title, card_index: card.index, source_kind: source.kind,
        source_path: sourcePath, output_path: card.path, format: card.format, width: card.width,
        height: card.height, bytes: card.bytes, sha256: card.sha256, seam_check: seamCheck.passed ? 'pass' : 'fail',
      });
    }
  }

  const portraits = [];
  for (const poet of expectedPoets) {
    const sourcePath = path.join(artV2PortraitRoot, `${poet}.png`);
    if (!(await pathExists(sourcePath))) {
      throw new Error(`Missing required art_v2 portrait: ${relativeToProject(sourcePath)}`);
    }
    const sourceMetadata = await getImageMetadata(sourcePath);
    if ((sourceMetadata.width ?? 0) < 1024 || (sourceMetadata.height ?? 0) < 1024) {
      throw new Error(`${poet} portrait is below the 1024px source gate: ${sourceMetadata.width}x${sourceMetadata.height}`);
    }
    const targetPath = path.join(outputPortraitDirectory, `${safeFileStem(poet)}__立绘.png`);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.copyFile(sourcePath, targetPath);
    const metadata = await getImageMetadata(targetPath);
    const stats = await fs.stat(targetPath);
    const portrait = {
      poet,
      source: relativeToProject(sourcePath),
      path: relativeToOutput(targetPath),
      format: metadata.format,
      width: metadata.width,
      height: metadata.height,
      bytes: stats.size,
      sha256: await sha256File(targetPath),
    };
    portraits.push(portrait);
    csvRows.push({
      kind: 'portrait', poet, poem: '', card_index: '', source_kind: 'art_v2_portrait', source_path: portrait.source,
      output_path: portrait.path, format: portrait.format, width: portrait.width, height: portrait.height,
      bytes: portrait.bytes, sha256: portrait.sha256, seam_check: 'n/a',
    });
  }

  const fallbackCount = poemRecords.filter((poem) => poem.source.kind === 'svg_fallback').length;
  const v2MasterCount = poemRecords.filter((poem) => poem.source.kind === 'art_v2_master').length;
  const v2SourceCount = poemRecords.filter((poem) => poem.source.kind === 'art_v2_source').length;
  const v2RuntimeCount = poemRecords.filter((poem) => poem.source.kind === 'art_v2_runtime').length;
  const v2InputCount = v2MasterCount + v2SourceCount + v2RuntimeCount;
  const imageAssets = csvRows.length;
  if (poemRecords.length !== expectedPoemCount || portraits.length !== expectedPoets.length || imageAssets !== 438) {
    throw new Error(`Unexpected export counts: poems=${poemRecords.length}, portraits=${portraits.length}, imageAssets=${imageAssets}`);
  }
  if (poemRecords.some((poem) => poem.cards.length !== cardsPerPoem || !poem.seamCheck.passed)) {
    throw new Error('Card count or seamless-reassembly validation failed.');
  }

  const manifest = {
    schema: 'poemfight-card-art-export/v1',
    generatedAt: new Date().toISOString(),
    stagingRoot: 'deliverables/staging/card-art-5.15',
    zipCreated: false,
    dimensions: {
      runtimeScroll: `${runtimeWidth}x${runtimeHeight}`,
      masterScroll: `${masterWidth}x${masterHeight}`,
      card: `${cardWidth}x${cardHeight}`,
      cardAspect: '65:90',
    },
    counts: {
      poets: expectedPoets.length,
      logicalPoemScrolls: poemRecords.length,
      runtimeScrolls: poemRecords.length,
      masterScrolls: poemRecords.length,
      cards: poemRecords.length * cardsPerPoem,
      portraits: portraits.length,
      imageAssets,
      stagingFiles: imageAssets + 3,
      artV2Inputs: v2InputCount,
      artV2Masters: v2MasterCount,
      artV2SourcePngs: v2SourceCount,
      artV2RuntimeWebps: v2RuntimeCount,
      svgFallbacks: fallbackCount,
    },
    poetOrder: expectedPoets,
    warnings: fallbackCount
      ? [`${fallbackCount} poem(s) use legacy 720x960 SVG fallback and are dimensionally upscaled; they are not native-detail 8K repaints.`]
      : [],
    poems: poemRecords,
    portraits,
    verification: {
      sourceSvgPoemsExpected: expectedPoemCount,
      sourceSvgPoemsFound: poems.length,
      cardCountExpected: expectedCardCount,
      cardCountFound: poemRecords.reduce((total, poem) => total + poem.cards.length, 0),
      allSeamChecksPassed: poemRecords.every((poem) => poem.seamCheck.passed),
      imageAssetsExpected: 438,
      imageAssetsFound: imageAssets,
    },
  };

  const manifestPath = path.join(outputRoot, 'manifest.json');
  const csvPath = path.join(outputRoot, 'manifest.csv');
  const readmePath = path.join(outputRoot, 'README.md');
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  await writeFile(csvPath, makeCsv(csvRows));
  await writeFile(readmePath, buildReadme(manifest));

  const allFiles = await listFilesRecursively(outputRoot);
  const outputBytes = await directoryByteSize(outputRoot);
  if (allFiles.length !== manifest.counts.stagingFiles) {
    throw new Error(`Staging file count mismatch: expected ${manifest.counts.stagingFiles}, found ${allFiles.length}`);
  }
  console.log('');
  console.log('EXPORT PASS');
  console.log(`Logical poem scrolls: ${manifest.counts.logicalPoemScrolls}`);
  console.log(`Runtime scrolls: ${manifest.counts.runtimeScrolls}`);
  console.log(`Master scrolls: ${manifest.counts.masterScrolls}`);
  console.log(`2K cards: ${manifest.counts.cards}`);
  console.log(`Portraits: ${manifest.counts.portraits}`);
  console.log(`Images: ${manifest.counts.imageAssets}; all staging files: ${allFiles.length}`);
  console.log(`Art-v2 inputs: ${v2InputCount} (masters=${v2MasterCount}, source.png=${v2SourceCount}, runtime.webp=${v2RuntimeCount}); SVG fallbacks: ${fallbackCount}`);
  console.log(`Decoded RGBA seam checks: ${manifest.verification.allSeamChecksPassed ? 'PASS' : 'FAIL'} (${poemRecords.length}/${poemRecords.length})`);
  console.log(`Staging size: ${humanBytes(outputBytes)} (${outputBytes} bytes)`);
  console.log(`ZIP created: no`);
}

main().catch((error) => {
  console.error(`EXPORT FAILED: ${error.stack ?? error.message}`);
  process.exitCode = 1;
});
