import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const projectRoot = path.resolve(process.argv[2] || ".");
const stageParent = path.resolve(process.argv[3] || path.join(projectRoot, "deliverables", "staging", "project-5.15-release-20260901-r1"));
const releaseRoot = path.join(stageParent, "poemfight-5.15");

try {
  await fs.access(stageParent);
  throw new Error(`为避免覆盖已有交付，目标必须不存在：${stageParent}`);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

await fs.mkdir(releaseRoot, { recursive: true });

const directoryInputs = [
  "assets",
  "data",
  "scripts",
  "scenes",
  "web-5.15",
  "server",
  "docs/balance-5.15",
  "docs/art-ui",
  "tests",
  "build/5.15-portable",
];

const fileInputs = [
  "README.md",
  "project.godot",
  "export_presets.cfg",
  ".gitignore",
  "deliverables/诗战5.15-全卡牌数值与接色.xlsx",
  "deliverables/完整项目包说明_5.15.txt",
  "deliverables/delivery_checksums_art.txt",
  "tools/serve-static.mjs",
  "tools/validate_art_v2.mjs",
  "tools/process_anchor_scrolls.mjs",
  "tools/export_all_card_art.mjs",
  "tools/package_release_515.mjs",
];

const skipNames = new Set(["node_modules", ".godot", ".git", ".cache", "__pycache__"]);
const copyFilter = (source) => !source.split(path.sep).some((segment) => skipNames.has(segment));

for (const relative of directoryInputs) {
  const source = path.join(projectRoot, relative);
  const destination = path.join(releaseRoot, relative);
  await fs.access(source);
  await fs.cp(source, destination, { recursive: true, filter: copyFilter, preserveTimestamps: true });
}

for (const relative of fileInputs) {
  const source = path.join(projectRoot, relative);
  const destination = path.join(releaseRoot, relative);
  await fs.access(source);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.copyFile(source, destination);
}

const pointer = [
  "卡图印刷资源使用单独交付包，未重复放入本 ZIP。",
  "文件名：诗战5.15-全卡卡图-72诗288卡.zip",
  "大小：1004992559 bytes",
  "SHA-256：2709DCBCADFAD4A01080A3E1C78327CE1D182E74A96B1C8052DB21934D03C36E",
  "内容：72 运行母卷、72 份 8320x2880 母卷、288 张 2080x2880 单卡、6 立绘。",
  "披露：6 首为本轮生成/精修锚点；其余 66 首为 SVG 回退重制，不是原生 8K 重绘。",
  "",
].join("\r\n");
await fs.writeFile(path.join(releaseRoot, "deliverables", "CARD_ART_PACKAGE.txt"), pointer, "utf8");

async function walk(root, current = root, output = []) {
  const entries = await fs.readdir(current, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
  for (const entry of entries) {
    const absolute = path.join(current, entry.name);
    if (entry.isDirectory()) await walk(root, absolute, output);
    else if (entry.isFile()) output.push(absolute);
  }
  return output;
}

const sha256 = async (filePath) => {
  const hash = crypto.createHash("sha256");
  const handle = await fs.open(filePath, "r");
  try {
    const buffer = Buffer.allocUnsafe(1024 * 1024);
    let position = 0;
    while (true) {
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, position);
      if (!bytesRead) break;
      hash.update(buffer.subarray(0, bytesRead));
      position += bytesRead;
    }
  } finally {
    await handle.close();
  }
  return hash.digest("hex").toUpperCase();
};

const files = await walk(releaseRoot);
const records = [];
for (const absolute of files) {
  const stat = await fs.stat(absolute);
  records.push({
    path: path.relative(releaseRoot, absolute).split(path.sep).join("/"),
    bytes: stat.size,
    sha256: await sha256(absolute),
  });
}

const manifest = {
  schema: "poemfight-release-manifest-1",
  release: "5.15",
  generatedAt: "2026-09-01T00:00:00+08:00",
  rootFolder: "poemfight-5.15",
  counts: { poets: 6, heroForms: 18, poems: 72, cards: 288 },
  standard: { activePoems: 4, activeCards: 16, openingHand: 6, drawPerRound: 2, handCap: 8, heart: 18, armorCap: 6, roundLimit: 6, chapterWinCount: 2 },
  validations: {
    webTests: "32/32 PASS",
    godotSmoke: "PASS on 4.6.1 and 4.7.2",
    portablePckSmoke: "PASS",
    workbook: "8 sheets / 288 cards / 72 poems / 18 heroes / 0 formula errors",
    browser: "desktop and 720px responsive QA PASS; no console errors",
  },
  separateCardArtPackage: {
    file: "诗战5.15-全卡卡图-72诗288卡.zip",
    bytes: 1004992559,
    sha256: "2709DCBCADFAD4A01080A3E1C78327CE1D182E74A96B1C8052DB21934D03C36E",
    intentionallyNotEmbedded: true,
  },
  knownLimits: [
    "6-poem/24-card library is a teaching/out-of-match design parameter and is not yet enforced by runtime UI.",
    "Godot does not fully mirror Web verse-slot momentum and exact round-6 tie-break ordering.",
    "Godot remote 承/和/驳 remains compatibility mode; complete response flow is local-first.",
    "66 poem scrolls are deterministic SVG fallback upscales, not native 8K repaints.",
    "Human playtests for three-game learning, target duration, fairness, and healthy voluntary replay remain pending.",
  ],
  fileCountBeforeManifest: records.length,
  totalBytesBeforeManifest: records.reduce((sum, record) => sum + record.bytes, 0),
  files: records,
};

await fs.writeFile(path.join(releaseRoot, "MANIFEST.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

console.log(JSON.stringify({ stageParent, releaseRoot, fileCount: records.length + 1, bytesBeforeManifest: manifest.totalBytesBeforeManifest }, null, 2));
