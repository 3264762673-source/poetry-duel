import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const source = JSON.parse(fs.readFileSync(path.join(root, "data", "game_data.json"), "utf8"));
const payload = {
  version: "5.9",
  sourceVersion: source.version,
  wuxing: source.wuxing,
  colorHex: source.colorHex,
  allTags: source.allTags,
  fxMeta: source.fxMeta,
  poetPassives: source.poetPassives,
  pools: source.pools,
};

const outDir = path.join(root, "web-5.9");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, "game-data.js"),
  `/* 由 data/game_data.json 生成；保留4.7完整卡池，供5.9规则层读取。 */\nwindow.POEM_CARD_DATA = ${JSON.stringify(payload, null, 2)};\n`,
  "utf8",
);

const poems = payload.pools.reduce((n, pool) => n + pool.poems.length, 0);
const cards = payload.pools.reduce((n, pool) => n + pool.poems.reduce((m, poem) => m + poem.cards.length, 0), 0);
console.log(`5.9数据已生成：${payload.pools.length}位诗人 / ${poems}首诗 / ${cards}张牌`);
