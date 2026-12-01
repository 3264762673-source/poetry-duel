import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const htmlPath = path.join(root, "诗战4.7·千秋诗宴.html");
const html = fs.readFileSync(htmlPath, "utf8");

function extractAssigned(name) {
  const needle = `const ${name}`;
  const startDecl = html.indexOf(needle);
  if (startDecl < 0) throw new Error(`Missing declaration: ${name}`);
  const equals = html.indexOf("=", startDecl + needle.length);
  if (equals < 0) throw new Error(`Missing assignment: ${name}`);
  let i = equals + 1;
  while (/\s/.test(html[i])) i += 1;
  const open = html[i];
  const close = open === "{" ? "}" : open === "[" ? "]" : null;
  if (!close) throw new Error(`Unsupported initializer for ${name}`);
  let depth = 0;
  let quote = "";
  let escaped = false;
  for (let j = i; j < html.length; j += 1) {
    const ch = html[j];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return html.slice(i, j + 1);
    }
  }
  throw new Error(`Unclosed initializer for ${name}`);
}

function evaluateLiteral(name) {
  const literal = extractAssigned(name);
  return Function(`"use strict"; return (${literal});`)();
}

const pools = evaluateLiteral("POOLS");
const scenes = evaluateLiteral("SCENES");
const heroScenes = evaluateLiteral("HERO_SCENE");
const pageScenes = evaluateLiteral("PAGE_SCENE");
const fxMeta = evaluateLiteral("FX_META");
const poetPassives = evaluateLiteral("POET_PASSIVE");

const data = {
  version: "4.7",
  source: path.basename(htmlPath),
  limits: {
    chainCap: 4,
    armorCap: 15,
    handCapDefault: 7,
    heroPoints: 3,
    minimumPoems: 2,
  },
  wuxing: ["金", "木", "水", "火", "土"],
  colorHex: {
    金: "#d9a314",
    木: "#36a565",
    水: "#2f7fbd",
    火: "#cf3e32",
    土: "#8a6135",
  },
  allTags: ["月", "酒", "剑", "山", "水", "花", "雪", "风", "雁", "舟", "思", "禅", "军", "情", "春", "秋"],
  fxMeta,
  poetPassives,
  statMeta: [
    { key: "initHand", label: "初始手牌数", desc: "开局抽到的手牌", min: 3, max: 7 },
    { key: "drawPerTurn", label: "每回合抽牌数", desc: "每轮准备阶段抽牌", min: 1, max: 4 },
    { key: "maxPoems", label: "携带诗上限", desc: "卡组最多携带几首诗(每首4张)", min: 2, max: 4 },
    { key: "handCap", label: "手牌上限", desc: "手牌满后抽牌/寻句不入手", min: 5, max: 9 },
  ],
  pools,
};

const art = { scenes, heroScenes, pageScenes };

const summary = {
  poets: pools.length,
  heroes: pools.reduce((n, p) => n + p.heroes.length, 0),
  poems: pools.reduce((n, p) => n + p.poems.length, 0),
  cards: pools.reduce((n, p) => n + p.poems.reduce((m, poem) => m + poem.cards.length, 0), 0),
  sceneVerses: Object.keys(scenes).length,
  poetNames: pools.map((p) => p.poet),
  poemCounts: Object.fromEntries(pools.map((p) => [p.poet, p.poems.length])),
};

const outputDir = path.join(root, "data");
fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(path.join(outputDir, "game_data.json"), `${JSON.stringify(data, null, 2)}\n`);
fs.writeFileSync(path.join(outputDir, "art_scenes.json"), `${JSON.stringify(art, null, 2)}\n`);
fs.writeFileSync(path.join(outputDir, "source_summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
