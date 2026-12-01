/**
 * 5.12 纯数值平衡提案的可复算模型。
 *
 * 约束：仅读取 web-5.12；提案只改变现有 number literal / value 字段，
 * 不加入、删除或重定义卡牌类型、字段、连携判定、结算顺序或被动条件。
 * 本脚本不会修改 web-5.12 中任何文件。
 *
 * 运行：node pure_numeric_balance_model.mjs
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const gameRoot = path.resolve(here, "../../../../");
const dataFile = path.join(gameRoot, "web-5.12", "game-data.js");
const engineFile = path.join(gameRoot, "web-5.12", "engine.js");
const appFile = path.join(gameRoot, "web-5.12", "app.js");
const readmeFile = path.join(gameRoot, "web-5.12", "README.md");
const testsDir = path.join(gameRoot, "web-5.12", "tests");
const outputDir = here;

function extractPools(source) {
  const marker = "const POOLS = ";
  const start = source.indexOf(marker);
  const end = source.indexOf("\nconst WUXING", start);
  if (start < 0 || end < 0) throw new Error("未找到 game-data.js 的 POOLS 常量。");
  let literal = source.slice(start + marker.length, end);
  literal = literal.slice(0, literal.lastIndexOf("]") + 1);
  return Function(`"use strict"; return (${literal});`)();
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function n(value, digits = 2) {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

function sum(items, get) {
  return items.reduce((total, item) => total + get(item), 0);
}

function combinations(nValue, kValue) {
  if (kValue < 0 || kValue > nValue) return 0;
  const k = Math.min(kValue, nValue - kValue);
  let result = 1;
  for (let i = 1; i <= k; i += 1) result = (result * (nValue - k + i)) / i;
  return result;
}

function atLeastOneWholeProbability(poems, visible) {
  const cards = poems * 4;
  const total = combinations(cards, visible);
  let favourable = 0;
  for (let j = 1; j <= poems; j += 1) {
    favourable += (j % 2 ? 1 : -1) * combinations(poems, j) * combinations(cards - 4 * j, visible - 4 * j);
  }
  return total ? favourable / total : 0;
}

function visibilityCurve({ poems, initHand, drawPerTurn, rounds = 8 }) {
  return Array.from({ length: rounds }, (_, index) => {
    const round = index + 1;
    const visible = Math.min(poems * 4, initHand + (round - 1) * drawPerTurn);
    return { round, visible, probability: n(atLeastOneWholeProbability(poems, visible), 4) };
  });
}

const sourceText = fs.readFileSync(dataFile, "utf8");
const basePools = extractPools(sourceText);

/*
 * 纯数字修改清单。数组位置严格对应原数据同位置的 cards/full.ops/resonanceOps；
 * 因此不会改变 type、color、tags、extraAccept、诗句、操作数量或顺序。
 */
const poemOverrides = {
  "李白|静夜思": { full: [2, 5, 5] },
  "李白|望庐山瀑布": { full: [4, 2] },
  "李白|早发白帝城": { full: [2, 4] },
  "李白|赠汪伦": { full: [5, 5, 1] },
  "李白|望天门山": { full: [4, 5] },
  "李白|独坐敬亭山": { full: [5, 5] },
  "李白|客中行": { cards: [1, 2, 2, 3], full: [5, 3] },
  "李白|将进酒·节选": { cards: [2, 1, 3, 2], full: [4, 4, 1], resonance: [2] },
  "李白|月下独酌·节选": { full: [4, 2, 4] },

  "杜甫|春望": { full: [5, 4], resonance: [1, 2] },
  "杜甫|登高": { full: [1, 4] },
  "杜甫|绝句": { full: [2, 5, 4] },
  "杜甫|望岳": { full: [6, 2] },
  "杜甫|春夜喜雨": { full: [5, 5] },
  "杜甫|闻官军收河南河北": { full: [6, 2] },
  "杜甫|江南逢李龟年": { full: [5, 2, 4] },
  "杜甫|赠花卿": { full: [5, 2] },
  "杜甫|蜀相": { full: [4, 5], resonance: [2, 1] },
  "杜甫|月夜忆舍弟": { full: [5, 5], resonance: [2, 1] },
  "杜甫|茅屋为秋风所破歌·节选": { full: [5, 4], resonance: [3] },

  "王维|鹿柴": { cards: [2, 2, 2, 4], full: [1, 4, 4] },
  "王维|竹里馆": { cards: [4, 2, 2, 1], full: [2, 5, 4] },
  "王维|相思": { full: [6, 5] },
  "王维|九月九日忆山东兄弟": { full: [5, 4, 3] },
  "王维|送元二使安西": { full: [4, 2], resonance: [1, 1] },
  "王维|鸟鸣涧": { full: [6, 2] },
  "王维|山居秋暝": { cards: [4, 4, 1, 2], full: [4, 4, 3] },
  "王维|使至塞上": { cards: [1, 1, 3, 2], full: [3, 2] },
  "王维|杂诗·其二": { full: [5, 3, 4] },
  "王维|山中送别": { cards: [3, 3, 3, 2], full: [5, 4, 3] },
  "王维|终南别业": { full: [5, 2, 4] },
  "王维|辛夷坞": { full: [4, 5] },

  "白居易|赋得古原草送别": { full: [5, 2, 5] },
  "白居易|大林寺桃花": { full: [2, 5, 5] },
  "白居易|暮江吟": { full: [4, 3] },
  "白居易|夜雪": { full: [5, 5] },
  "白居易|池上": { full: [3, 2, 4] },
  "白居易|钱塘湖春行": { full: [2, 5, 4] },
  "白居易|琵琶行·节选": { full: [1, 2] },
  "白居易|长恨歌·节选": { full: [1, 5], resonance: [1] },
  "白居易|忆江南·其一": { full: [5, 4, 1] },
  "白居易|卖炭翁·节选": { cards: [2, 1, 4, 3], full: [3, 3] },
  "白居易|花非花": { full: [3, 2] },

  "贾岛|寻隐者不遇": { full: [5, 2, 3] },
  "贾岛|剑客": { cards: [2, 2, 2, 3], full: [7, 2], resonance: [2] },
  "贾岛|题诗后": { full: [2, 5, 4] },
  "贾岛|题李凝幽居": { full: [2, 5, 3] },
  "贾岛|忆江上吴处士": { full: [4, 2, 1], resonance: [1] },
  "贾岛|暮过山村": { cards: [2, 2, 4, 3], full: [5, 5, 3] },
  "贾岛|宿山寺": { full: [3, 5] },
  "贾岛|送无可上人": { full: [3, 5, 5] },
  "贾岛|病蝉": { full: [5, 5, 4] },
  "贾岛|寄韩潮州愈": { full: [5, 5, 1], resonance: [2] },
  "贾岛|三月晦日赠刘评事": { full: [3, 5, 4] },
  "贾岛|雪晴晚望": { full: [5, 4, 1], resonance: [2] },

  "高适|别董大·其一": { full: [4, 4] },
  "高适|塞上听吹笛": { full: [3, 4, 3], resonance: [2, 1] },
  "高适|除夜作": { full: [5, 5] },
  "高适|营州歌": { full: [4, 3] },
  "高适|燕歌行·节选": { resonance: [2] },
  "高适|送李少府贬峡中王少府贬长沙": { full: [2, 5, 4] },
  "高适|蓟中作·节选": { full: [2, 3] },
  "高适|塞下曲·节选": { full: [2, 2], resonance: [2] },
  "高适|金城北楼": { full: [3, 5, 4] },
  "高适|醉后赠张九旭": { full: [3, 6] },
  "高适|咏史": { full: [5, 5, 1] },
  "高适|别董大·其二": { resonance: [1, 1] },
};

const systemNumberChanges = [
  { file: "game-data.js", path: "ARMOR_CAP", old: 15, next: 12, reason: "压缩一次整诗叠满15甲后的无交互拖局；仍保留约两张护甲4的缓冲。" },
  { file: "engine.js", path: "MIN_POEMS", old: 2, next: 4, reason: "产品构筑下限为16张；消除2/3首高密度成诗套利。" },
  { file: "game-data.js", path: "POEM47_RULES.rules.minPoems", old: 2, next: 4, reason: "只读规则出口与实际MIN_POEMS一致，避免外部验收工具读到旧下限。" },
  { file: "game-data.js", path: "HERO_POINTS", old: 3, next: 1, reason: "禁止起手、回抽、手上限三项同时叠高压缩R1–R2。" },
  { file: "game-data.js", path: "STAT_META.initHand.max", old: 7, next: 5, reason: "4首快形态加点后最多5起手，避免16张牌库在R2过早完成整诗。" },
  { file: "game-data.js", path: "STAT_META.drawPerTurn.max", old: 4, next: 2, reason: "标准模式不再存在3/4回抽。" },
  { file: "game-data.js", path: "STAT_META.maxPoems.min", old: 2, next: 4, reason: "元数据下限与16张产品构筑一致；不改变选诗流程。" },
  { file: "engine.js", path: "高适被动追加破军 value", old: 2, next: 1, reason: "保留触发条件和机制，仅将每次普通攻击链的无视护甲收益减半。" },
];

const heroNumberChanges = [];

function applyPoolProposal(base) {
  const proposal = deepClone(base);
  const seenOverrideKeys = new Set();
  for (const pool of proposal) {
    const key = pool.poet;
    const oldFast = { ...pool.heroes[0].base };
    const oldSlow = { ...pool.heroes[2].base };
    pool.heroes[0].base = { initHand: 5, drawPerTurn: 2, maxPoems: 4, handCap: 7 };
    pool.heroes[1].base = { initHand: 4, drawPerTurn: 2, maxPoems: 4, handCap: 8 };
    pool.heroes[2].base = { initHand: 4, drawPerTurn: 2, maxPoems: 4, handCap: 9 };
    for (const stat of Object.keys(oldFast)) {
      if (oldFast[stat] !== pool.heroes[0].base[stat]) {
        heroNumberChanges.push({ poet: key, hero: pool.heroes[0].name, path: `base.${stat}`, old: oldFast[stat], next: pool.heroes[0].base[stat] });
      }
      if (oldSlow[stat] !== pool.heroes[2].base[stat]) {
        heroNumberChanges.push({ poet: key, hero: pool.heroes[2].name, path: `base.${stat}`, old: oldSlow[stat], next: pool.heroes[2].base[stat] });
      }
      if (pool.heroes[1].base[stat] !== base.find((entry) => entry.poet === key).heroes[1].base[stat]) {
        heroNumberChanges.push({ poet: key, hero: pool.heroes[1].name, path: `base.${stat}`, old: base.find((entry) => entry.poet === key).heroes[1].base[stat], next: pool.heroes[1].base[stat] });
      }
    }
    for (const poem of pool.poems) {
      const override = poemOverrides[`${pool.poet}|${poem.title}`];
      if (!override) continue;
      seenOverrideKeys.add(`${pool.poet}|${poem.title}`);
      if (override.cards) {
        if (override.cards.length !== poem.cards.length) throw new Error(`${pool.poet}|${poem.title} cards 数量不一致`);
        poem.cards.forEach((card, index) => { card.value = override.cards[index]; });
      }
      if (override.full) {
        if (override.full.length !== poem.full.ops.length) throw new Error(`${pool.poet}|${poem.title} full ops 数量不一致`);
        poem.full.ops.forEach((op, index) => { op.value = override.full[index]; });
      }
      if (override.resonance) {
        if (override.resonance.length !== poem.full.resonanceOps.length) throw new Error(`${pool.poet}|${poem.title} resonance ops 数量不一致`);
        poem.full.resonanceOps.forEach((op, index) => { op.value = override.resonance[index]; });
      }
    }
  }
  const unknownOverrides = Object.keys(poemOverrides).filter((key) => !seenOverrideKeys.has(key));
  if (unknownOverrides.length) throw new Error(`不存在的诗歌覆盖项：${unknownOverrides.join("、")}`);
  return proposal;
}

const proposedPools = applyPoolProposal(basePools);

const AP = Object.freeze({ attack: 1, pierce: 1.25, defense: 0.7, mend: 0.65, draw: 0.6, seek: 0.85, chainatk: 1, shred: 0.5 });
const NAMES = Object.freeze({ attack: "攻击", defense: "护甲", draw: "抽牌", pierce: "破军", mend: "归卷", seek: "寻句", chainatk: "势", shred: "裂甲" });

function apOf(op, chain = 1) {
  return (Number(op.value) || 0) * (AP[op.type] || 0) * (op.type === "chainatk" ? chain : 1);
}

function directOf(op, chain = 1) {
  const value = (Number(op.value) || 0) * (op.type === "chainatk" ? chain : 1);
  if (op.type === "attack" || op.type === "chainatk") return { attack: value, pierce: 0, shred: 0 };
  if (op.type === "pierce") return { attack: 0, pierce: value, shred: 0 };
  if (op.type === "shred") return { attack: 0, pierce: 0, shred: value };
  return { attack: 0, pierce: 0, shred: 0 };
}

function addDirect(a, b) {
  return { attack: a.attack + b.attack, pierce: a.pierce + b.pierce, shred: a.shred + b.shred };
}

function passiveOps(poet, poem, { gaoPierce = 2 } = {}) {
  const ops = [];
  if (poet === "李白") ops.push({ type: "attack", value: 2 });
  if (poet === "杜甫") {
    const defenseEffects = [...poem.cards, ...poem.full.ops].filter((op) => op.type === "defense").length;
    for (let i = 0; i < defenseEffects; i += 1) ops.push({ type: "defense", value: 1 });
  }
  if (poet === "王维") for (const op of poem.full.ops) ops.push({ type: op.type, value: 1 });
  if (poet === "高适" && poem.cards.some((card) => card.type === "attack" || card.type === "chainatk")) ops.push({ type: "pierce", value: gaoPierce });
  return ops;
}

function summaryForPools(pools, { gaoPierce = 2 } = {}) {
  const rows = [];
  for (const pool of pools) {
    for (const poem of pool.poems) {
      const baseOps = poem.cards.map((card) => ({ type: card.type, value: card.value }));
      const fullOps = poem.full.ops || [];
      const resOps = poem.full.resonanceOps || [];
      const passive = passiveOps(pool.poet, poem, { gaoPierce });
      const all = [...baseOps, ...fullOps, ...passive];
      const allWithRes = [...all, ...resOps];
      const direct = all.reduce((acc, op) => addDirect(acc, directOf(op, 4)), { attack: 0, pierce: 0, shred: 0 });
      const directRes = allWithRes.reduce((acc, op) => addDirect(acc, directOf(op, 4)), { attack: 0, pierce: 0, shred: 0 });
      rows.push({
        poet: pool.poet,
        poem: poem.title,
        cardTypes: poem.cards.map((card) => `${NAMES[card.type]}${card.value}`).join("、"),
        fullTypes: fullOps.map((op) => `${NAMES[op.type]}${op.value}`).join("、"),
        resonanceTypes: resOps.map((op) => `${NAMES[op.type]}${op.value}`).join("、") || "—",
        eventAP: n(sum(all, (op) => apOf(op, 4))),
        eventAPWithRes: n(sum(allWithRes, (op) => apOf(op, 4))),
        rawAttack: direct.attack,
        rawPierce: direct.pierce,
        rawShred: direct.shred,
        rawAttackWithRes: directRes.attack,
        rawPierceWithRes: directRes.pierce,
        fullShare: n(sum([...fullOps, ...passive], (op) => apOf(op, 4)) / Math.max(0.001, sum(all, (op) => apOf(op, 4))), 4),
      });
    }
  }
  return rows;
}

const oldSummary = summaryForPools(basePools, { gaoPierce: 2 });
const newSummary = summaryForPools(proposedPools, { gaoPierce: 1 });

function byPoet(rows) {
  return basePools.map((pool) => {
    const list = rows.filter((row) => row.poet === pool.poet);
    return {
      poet: pool.poet,
      avgEventAP: n(sum(list, (row) => row.eventAP) / list.length),
      avgEventAPWithRes: n(sum(list, (row) => row.eventAPWithRes) / list.length),
      avgDirect: n(sum(list, (row) => row.rawAttack + row.rawPierce) / list.length),
      maxEventAP: Math.max(...list.map((row) => row.eventAP)),
      minEventAP: Math.min(...list.map((row) => row.eventAP)),
      avgFullShare: n(sum(list, (row) => row.fullShare) / list.length, 4),
    };
  });
}

function makePoemDiff() {
  const rows = [];
  for (let poolIndex = 0; poolIndex < basePools.length; poolIndex += 1) {
    const beforePool = basePools[poolIndex];
    const afterPool = proposedPools[poolIndex];
    for (let poemIndex = 0; poemIndex < beforePool.poems.length; poemIndex += 1) {
      const before = beforePool.poems[poemIndex];
      const after = afterPool.poems[poemIndex];
      const fieldChanges = [];
      before.cards.forEach((card, index) => {
        if (card.value !== after.cards[index].value) fieldChanges.push({ path: `cards[${index}].value`, type: card.type, old: card.value, next: after.cards[index].value });
      });
      before.full.ops.forEach((op, index) => {
        if (op.value !== after.full.ops[index].value) fieldChanges.push({ path: `full.ops[${index}].value`, type: op.type, old: op.value, next: after.full.ops[index].value });
      });
      (before.full.resonanceOps || []).forEach((op, index) => {
        if (op.value !== after.full.resonanceOps[index].value) fieldChanges.push({ path: `full.resonanceOps[${index}].value`, type: op.type, old: op.value, next: after.full.resonanceOps[index].value });
      });
      const beforeStats = oldSummary.find((row) => row.poet === beforePool.poet && row.poem === before.title);
      const afterStats = newSummary.find((row) => row.poet === beforePool.poet && row.poem === before.title);
      rows.push({
        poet: beforePool.poet,
        poem: before.title,
        changed: fieldChanges.length > 0,
        fieldChanges,
        oldCards: before.cards.map((card) => `${NAMES[card.type]}${card.value}`).join("、"),
        newCards: after.cards.map((card) => `${NAMES[card.type]}${card.value}`).join("、"),
        oldFull: before.full.ops.map((op) => `${NAMES[op.type]}${op.value}`).join("、"),
        newFull: after.full.ops.map((op) => `${NAMES[op.type]}${op.value}`).join("、"),
        oldResonance: (before.full.resonanceOps || []).map((op) => `${NAMES[op.type]}${op.value}`).join("、") || "—",
        newResonance: (after.full.resonanceOps || []).map((op) => `${NAMES[op.type]}${op.value}`).join("、") || "—",
        oldEventAP: beforeStats.eventAP,
        newEventAP: afterStats.eventAP,
        oldDirect: beforeStats.rawAttack + beforeStats.rawPierce,
        newDirect: afterStats.rawAttack + afterStats.rawPierce,
      });
    }
  }
  return rows;
}

const poemDiff = makePoemDiff();

function nonNumericShape(value) {
  if (typeof value === "number") return "<number>";
  if (Array.isArray(value)) return value.map(nonNumericShape);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, nonNumericShape(value[key])]));
  }
  return value;
}

function numericDiffs(before, after, path = "") {
  if (typeof before === "number" && typeof after === "number") {
    return before === after ? [] : [{ path, old: before, next: after }];
  }
  if (Array.isArray(before) && Array.isArray(after)) {
    if (before.length !== after.length) throw new Error(`数组长度被改变：${path}`);
    return before.flatMap((value, index) => numericDiffs(value, after[index], `${path}[${index}]`));
  }
  if (before && after && typeof before === "object" && typeof after === "object") {
    const leftKeys = Object.keys(before).sort();
    const rightKeys = Object.keys(after).sort();
    if (leftKeys.join("|") !== rightKeys.join("|")) throw new Error(`字段集合被改变：${path}`);
    return leftKeys.flatMap((key) => numericDiffs(before[key], after[key], path ? `${path}.${key}` : key));
  }
  if (before !== after) throw new Error(`非数值内容被改变：${path}`);
  return [];
}

const baseShape = JSON.stringify(nonNumericShape(basePools));
const proposalShape = JSON.stringify(nonNumericShape(proposedPools));
if (baseShape !== proposalShape) throw new Error("提案修改了卡池结构或非数值内容。");
const poolNumberDiffs = numericDiffs(basePools, proposedPools);
const allowedPoolNumberPath = /^(?:\[\d+\]\.heroes\[\d+\]\.base\.(?:initHand|drawPerTurn|maxPoems|handCap)|\[\d+\]\.poems\[\d+\]\.(?:cards\[\d+\]\.value|full\.ops\[\d+\]\.value|full\.resonanceOps\[\d+\]\.value))$/;
const illegalPoolNumberDiffs = poolNumberDiffs.filter((change) => !allowedPoolNumberPath.test(change.path));
if (illegalPoolNumberDiffs.length) throw new Error(`存在白名单外数值修改：${JSON.stringify(illegalPoolNumberDiffs)}`);
const sourceConstantChecks = [
  { file: "game-data.js", path: "ARMOR_CAP", baselineNeedle: "const ARMOR_CAP = 15" },
  { file: "engine.js", path: "MIN_POEMS", baselineNeedle: "const MIN_POEMS = 2" },
  { file: "game-data.js", path: "POEM47_RULES.rules.minPoems", baselineNeedle: "minPoems:2, maxPoems:4, lightArmorPerMissingPoem:4" },
  { file: "game-data.js", path: "HERO_POINTS", baselineNeedle: "const HERO_POINTS = 3" },
  { file: "game-data.js", path: "STAT_META.initHand.max", baselineNeedle: "min:3, max:7" },
  { file: "game-data.js", path: "STAT_META.drawPerTurn.max", baselineNeedle: "min:1, max:4" },
  { file: "game-data.js", path: "STAT_META.maxPoems.min", baselineNeedle: "min:2, max:4" },
  { file: "engine.js", path: "高适被动追加破军 value", baselineNeedle: "{type:'pierce',value:2}" },
].map((check) => {
  const fileText = check.file === "game-data.js" ? sourceText : fs.readFileSync(engineFile, "utf8");
  const occurrences = fileText.split(check.baselineNeedle).length - 1;
  return { ...check, occurrences, found: occurrences === 1 };
});
if (sourceConstantChecks.some((check) => !check.found)) throw new Error(`源基线常数不匹配或定位不唯一：${JSON.stringify(sourceConstantChecks.filter((check) => !check.found))}`);
const diffVerification = {
  passed: true,
  baselineShapeSha256: crypto.createHash("sha256").update(baseShape, "utf8").digest("hex"),
  proposalShapeSha256: crypto.createHash("sha256").update(proposalShape, "utf8").digest("hex"),
  structuralChanges: 0,
  illegalNumberChanges: illegalPoolNumberDiffs.length,
  poolNumberChanges: poolNumberDiffs,
  allowedPoolNumberPath: String(allowedPoolNumberPath),
  sourceConstantChecks,
};

/* ===== 可控 bot 金鱼模拟：复制当前结算顺序，但不是人类胜率预测。 ===== */
function seededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6D2B79F5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, rng) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const index = Math.floor(rng() * (i + 1));
    [copy[i], copy[index]] = [copy[index], copy[i]];
  }
  return copy;
}

function randomSubset(items, count, rng) {
  return shuffle(items, rng).slice(0, count);
}

function makeDeck(pool, titles, rng) {
  const poems = pool.poems.filter((poem) => titles.includes(poem.title));
  const deck = [];
  poems.forEach((poem) => poem.cards.forEach((card, lineIndex) => {
    const nextColor = lineIndex + 1 < poem.cards.length ? [poem.cards[lineIndex + 1].color] : [];
    deck.push({
      uid: `${pool.poet}|${poem.title}|${lineIndex}|${rng()}`,
      poet: pool.poet,
      poem: poem.title,
      tags: poem.tags || [],
      lineNo: lineIndex + 1,
      maxLine: poem.cards.length,
      color: card.color,
      accept: [...new Set([...nextColor, ...(card.extraAccept || [])])],
      type: card.type,
      value: card.value,
      fullOps: deepClone(poem.full.ops || []),
      resonanceTag: poem.full.resonanceTag || null,
      resonanceOps: deepClone(poem.full.resonanceOps || []),
    });
  }));
  return shuffle(deck, rng);
}

function draw(player, amount) {
  let got = 0;
  while (amount > 0 && player.deck.length && player.hand.length < player.stats.handCap) {
    player.hand.push(player.deck.shift());
    got += 1;
    amount -= 1;
  }
  return got;
}

function damage(target, amount) {
  let left = amount;
  const blocked = Math.min(target.armor, left);
  target.armor -= blocked;
  left -= blocked;
  let deckLost = 0;
  let handLost = 0;
  while (left > 0 && target.deck.length) {
    target.grave.push(target.deck.shift());
    left -= 1;
    deckLost += 1;
  }
  while (left > 0 && target.hand.length) {
    target.grave.push(target.hand.shift());
    left -= 1;
    handLost += 1;
  }
  return { blocked, deckLost, handLost };
}

function isWhole(cards) {
  if (!cards.length) return false;
  const first = cards[0];
  if (cards.length !== first.maxLine || !cards.every((card) => card.poet === first.poet && card.poem === first.poem)) return false;
  const nums = cards.map((card) => card.lineNo).sort((a, b) => a - b);
  return nums[0] === 1 && nums[nums.length - 1] === first.maxLine;
}

function canConnect(left, right) {
  return Array.isArray(left.accept) && left.accept.includes(right.color);
}

function orderedChain(cards, chainCap = 4) {
  if (!cards.length || cards.length > chainCap) return null;
  if (isWhole(cards)) {
    const sorted = [...cards].sort((a, b) => a.lineNo - b.lineNo);
    if (sorted.every((card, index) => index === sorted.length - 1 || canConnect(card, sorted[index + 1]))) return sorted;
  }
  let found = null;
  function search(path, rest) {
    if (found) return;
    if (!rest.length) {
      found = path;
      return;
    }
    const last = path[path.length - 1];
    rest.forEach((next, index) => {
      if (canConnect(last, next)) search([...path, next], [...rest.slice(0, index), ...rest.slice(index + 1)]);
    });
  }
  cards.forEach((card, index) => search([card], [...cards.slice(0, index), ...cards.slice(index + 1)]));
  return found;
}

function allChains(hand, cap = 4) {
  const chains = [];
  function visit(path, rest) {
    if (path.length) chains.push(path);
    if (path.length >= cap) return;
    if (!path.length) {
      rest.forEach((card, index) => visit([card], [...rest.slice(0, index), ...rest.slice(index + 1)]));
      return;
    }
    const last = path[path.length - 1];
    rest.forEach((card, index) => {
      if (canConnect(last, card)) visit([...path, card], [...rest.slice(0, index), ...rest.slice(index + 1)]);
    });
  }
  visit([], hand);
  return chains;
}

const aiWeights = Object.freeze({ attack: 1, pierce: 1.2, defense: 0.95, draw: 0.8, mend: 1.35, seek: 1.6, chainatk: 2.2, shred: 0.45 });

function chooseChain(me, foe, config) {
  for (const poemKey of new Set(me.hand.map((card) => `${card.poet}|${card.poem}`))) {
    const group = me.hand.filter((card) => `${card.poet}|${card.poem}` === poemKey);
    if (isWhole(group)) return orderedChain(group, 4);
  }
  const groups = new Map();
  me.hand.forEach((card) => {
    const key = `${card.poet}|${card.poem}`;
    const list = groups.get(key) || [];
    list.push(card);
    groups.set(key, list);
  });
  const protecting = new Set();
  if (me.hand.length < me.stats.handCap) {
    groups.forEach((group, key) => {
      const missing = group[0].maxLine - group.length;
      const inDeck = me.deck.filter((card) => `${card.poet}|${card.poem}` === key).length;
      const completed = me.fullDone.some((entry) => entry.title === group[0].poem);
      if (!completed && missing >= 1 && missing <= 2 && inDeck >= missing) protecting.add(key);
    });
  }
  let best = null;
  let bestScore = -Infinity;
  for (const chain of allChains(me.hand, 4)) {
    let score = chain.length * 0.3;
    const chainAttack = sum(chain, (card) => card.type === "attack" ? card.value : card.type === "pierce" ? card.value : card.type === "chainatk" ? card.value * chain.length : 0);
    for (const card of chain) {
      score += (aiWeights[card.type] || 0) * card.value;
      const key = `${card.poet}|${card.poem}`;
      if (protecting.has(key)) score -= 5.5;
      if (card.type === "seek" && protecting.size) score += 1.2;
      if (card.type === "shred") score += foe.armor > 0 ? Math.min(card.value, foe.armor) * 0.7 : -card.value * 0.3;
    }
    if (me.hand.length >= me.stats.handCap) score += chain.length * 1.2;
    if (me.poet === "李白" && chain.length >= 4) score += 1.8;
    if (me.poet === "白居易" && new Set(chain.map((card) => card.poem)).size >= 2) score += 1.1;
    if (me.poet === "高适" && chain.length >= 2 && chain.some((card) => card.type === "attack" || card.type === "chainatk")) score += 1;
    if (chainAttack >= foe.deck.length + foe.hand.length + foe.armor) score += 200;
    if (score > bestScore) {
      bestScore = score;
      best = chain;
    }
  }
  return best || [];
}

function applyOp(actor, target, op, context, config) {
  const value = Number(op.value) || 0;
  switch (op.type) {
    case "attack": damage(target, value); break;
    case "defense": {
      const actual = value + (actor.poet === "杜甫" ? 1 : 0);
      actor.armor = Math.min(config.armorCap, actor.armor + actual);
      break;
    }
    case "shred": target.armor = Math.max(0, target.armor - value); break;
    case "draw": draw(actor, value); break;
    case "pierce": {
      let left = value;
      while (left > 0 && target.deck.length) { target.grave.push(target.deck.shift()); left -= 1; }
      break;
    }
    case "mend": {
      const available = Math.max(0, actor.grave.length - (context.keepPlayed ? actor.played.length : 0));
      const take = Math.min(value, available);
      actor.deck.push(...actor.grave.splice(0, take));
      break;
    }
    case "seek": {
      const count = value + (actor.poet === "贾岛" ? 1 : 0);
      for (let i = 0; i < count && actor.hand.length < actor.stats.handCap; i += 1) {
        const index = actor.deck.findIndex((card) => card.poet === context.card.poet && card.poem === context.card.poem);
        if (index < 0) break;
        actor.hand.push(actor.deck.splice(index, 1)[0]);
      }
      break;
    }
    case "chainatk": damage(target, context.chainLen * value); break;
    default: break;
  }
}

function resolve(actor, target, picked, config, round) {
  const cards = orderedChain(picked, 4);
  if (!cards?.length) return;
  const context = { chainLen: cards.length, keepPlayed: true };
  cards.forEach((card) => applyOp(actor, target, { type: card.type, value: card.value }, { ...context, card }, config));
  if (actor.poet === "李白" && cards.length >= 4) applyOp(actor, target, { type: "attack", value: 2 }, context, config);
  if (actor.poet === "高适" && cards.length >= 2 && cards.some((card) => card.type === "attack" || card.type === "chainatk")) {
    applyOp(actor, target, { type: "pierce", value: config.gaoPierce }, context, config);
  }
  if (actor.poet === "白居易" && new Set(cards.map((card) => card.poem)).size >= 2) applyOp(actor, target, { type: "draw", value: 1 }, context, config);
  if (!isWhole(cards)) return;
  const first = cards[0];
  if (actor.fullDone.some((entry) => entry.title === first.poem)) return;
  const resonanceHit = first.resonanceTag && actor.fullDone.some((entry) => entry.title !== first.poem && entry.tags.includes(first.resonanceTag));
  const fullOps = first.fullOps.map((op) => actor.poet === "王维" ? { type: op.type, value: op.value + 1 } : op);
  fullOps.forEach((op) => applyOp(actor, target, op, { ...context, card: first }, config));
  if (resonanceHit) first.resonanceOps.forEach((op) => applyOp(actor, target, op, { ...context, card: first }, config));
  actor.fullDone.push({ title: first.poem, tags: first.tags });
  actor.wholeRounds.push(round);
}

function createPlayer(pool, titles, stats, rng, lightArmorPerMissingPoem = 4) {
  const deck = makeDeck(pool, titles, rng);
  const armor = Math.max(0, 4 - titles.length) * lightArmorPerMissingPoem;
  return { poet: pool.poet, deck, hand: [], grave: [], armor, played: [], fullDone: [], wholeRounds: [], stats };
}

function dead(player) {
  return player.deck.length === 0 && player.hand.length === 0;
}

function playMatch(pools, config, rng, forcedPoet = null, deckPoems = 4, stats = { initHand: 5, drawPerTurn: 2, maxPoems: 4, handCap: 7 }) {
  const candidates = forcedPoet ? pools.filter((pool) => pool.poet === forcedPoet) : pools;
  const poolA = candidates[Math.floor(rng() * candidates.length)];
  const opponentCandidates = pools.filter((pool) => pool.poet !== poolA.poet);
  const poolB = opponentCandidates[Math.floor(rng() * opponentCandidates.length)];
  const a = createPlayer(poolA, randomSubset(poolA.poems.map((poem) => poem.title), deckPoems, rng), stats, rng, config.lightArmorPerMissingPoem);
  const b = createPlayer(poolB, randomSubset(poolB.poems.map((poem) => poem.title), deckPoems, rng), stats, rng, config.lightArmorPerMissingPoem);
  draw(a, stats.initHand);
  draw(b, stats.initHand);
  let outcome = "timeout";
  let rounds = 0;
  for (let round = 1; round <= 12; round += 1) {
    rounds = round;
    const ca = chooseChain(a, b, config);
    const cb = chooseChain(b, a, config);
    a.played = ca;
    b.played = cb;
    ca.forEach((card) => { a.hand = a.hand.filter((x) => x.uid !== card.uid); a.grave.push(card); });
    cb.forEach((card) => { b.hand = b.hand.filter((x) => x.uid !== card.uid); b.grave.push(card); });
    resolve(a, b, ca, config, round);
    resolve(b, a, cb, config, round);
    a.played = [];
    b.played = [];
    if (dead(a) || dead(b)) { outcome = dead(a) && dead(b) ? "draw" : dead(b) ? "a" : "b"; break; }
    draw(a, stats.drawPerTurn);
    draw(b, stats.drawPerTurn);
  }
  return { poetA: a.poet, poetB: b.poet, outcome, rounds, aWhole: a.wholeRounds, bWhole: b.wholeRounds };
}

function simulate(pools, config, seed, { perPoet = 300, deckPoems = 4, stats = { initHand: 5, drawPerTurn: 2, maxPoems: 4, handCap: 7 }, profile = "标准" } = {}) {
  const rng = seededRng(seed);
  const all = [];
  for (const pool of pools) {
    for (let i = 0; i < perPoet; i += 1) all.push(playMatch(pools, config, rng, pool.poet, deckPoems, stats));
  }
  const firstWhole = [];
  const secondWhole = [];
  const perPoetRows = pools.map((pool) => {
    const own = all.filter((match) => match.poetA === pool.poet);
    const whole = own.flatMap((match) => match.aWhole);
    own.forEach((match) => {
      if (match.aWhole[0]) firstWhole.push(match.aWhole[0]);
      if (match.aWhole[1]) secondWhole.push(match.aWhole[1]);
    });
    return {
      poet: pool.poet,
      matches: own.length,
      winRate: n(own.filter((match) => match.outcome === "a").length / own.length, 4),
      drawRate: n(own.filter((match) => match.outcome === "draw").length / own.length, 4),
      timeoutRate: n(own.filter((match) => match.outcome === "timeout").length / own.length, 4),
      avgRounds: n(sum(own, (match) => match.rounds) / own.length),
      firstWholeRate: n(own.filter((match) => match.aWhole.length >= 1).length / own.length, 4),
      secondWholeRate: n(own.filter((match) => match.aWhole.length >= 2).length / own.length, 4),
      avgWholeEvents: n(sum(own, (match) => match.aWhole.length) / own.length),
    };
  });
  const distribution = (rounds) => Array.from({ length: 8 }, (_, index) => n(rounds.filter((round) => round <= index + 1).length / Math.max(1, all.length), 4));
  return {
    seed,
    matches: all.length,
    model: `${deckPoems}首随机构筑、${stats.initHand}起/${stats.drawPerTurn}回抽/${stats.handCap}手上限、${profile}；当前AI同型保护整诗评分、按引擎先A后B结算；不代表人类胜率。`,
    overall: {
      avgRounds: n(sum(all, (match) => match.rounds) / all.length),
      timeoutRate: n(all.filter((match) => match.outcome === "timeout").length / all.length, 4),
      firstWholeCumulativeR1toR8: distribution(firstWhole),
      secondWholeCumulativeR1toR8: distribution(secondWhole),
    },
    poets: perPoetRows,
  };
}

const simulation = {
  baseline2PoemFast: simulate(basePools, { armorCap: 15, gaoPierce: 2, lightArmorPerMissingPoem: 4 }, 0x51200001, { deckPoems: 2, stats: { initHand: 6, drawPerTurn: 3, maxPoems: 3, handCap: 7 }, profile: "当前快英雄" , perPoet: 240 }),
  baseline3PoemFast: simulate(basePools, { armorCap: 15, gaoPierce: 2, lightArmorPerMissingPoem: 4 }, 0x51200002, { deckPoems: 3, stats: { initHand: 6, drawPerTurn: 3, maxPoems: 3, handCap: 7 }, profile: "当前快英雄" , perPoet: 240 }),
  baseline4PoemMid: simulate(basePools, { armorCap: 15, gaoPierce: 2, lightArmorPerMissingPoem: 4 }, 0x51200004, { deckPoems: 4, stats: { initHand: 5, drawPerTurn: 2, maxPoems: 4, handCap: 7 }, profile: "当前中英雄" , perPoet: 240 }),
  rejected12PoemMid: simulate(proposedPools, { armorCap: 12, gaoPierce: 1, lightArmorPerMissingPoem: 2 }, 0x51800000, { deckPoems: 3, stats: { initHand: 4, drawPerTurn: 2, maxPoems: 3, handCap: 8 }, profile: "第一版（产品否决）的12张中形态" , perPoet: 240 }),
  retainOriginal4Fast: simulate(basePools, { armorCap: 15, gaoPierce: 2, lightArmorPerMissingPoem: 4 }, 0x51810001, { deckPoems: 4, stats: { initHand: 6, drawPerTurn: 3, maxPoems: 4, handCap: 7 }, profile: "候选A：保留原快参数" , perPoet: 240 }),
  retainOriginal5Mid: simulate(basePools, { armorCap: 15, gaoPierce: 2, lightArmorPerMissingPoem: 4 }, 0x51810002, { deckPoems: 5, stats: { initHand: 5, drawPerTurn: 2, maxPoems: 5, handCap: 7 }, profile: "候选A：保留原中参数" , perPoet: 240 }),
  retainOriginal6Slow: simulate(basePools, { armorCap: 15, gaoPierce: 2, lightArmorPerMissingPoem: 4 }, 0x51810003, { deckPoems: 6, stats: { initHand: 4, drawPerTurn: 1, maxPoems: 6, handCap: 9 }, profile: "候选A：保留原慢参数" , perPoet: 240 }),
  proposal4Fast: simulate(proposedPools, { armorCap: 12, gaoPierce: 1, lightArmorPerMissingPoem: 4 }, 0x51820001, { deckPoems: 4, stats: { initHand: 5, drawPerTurn: 2, maxPoems: 4, handCap: 7 }, profile: "推荐B：快形态" , perPoet: 240 }),
  analysis4FastDraw3: simulate(proposedPools, { armorCap: 12, gaoPierce: 1, lightArmorPerMissingPoem: 4 }, 0x51820006, { deckPoems: 4, stats: { initHand: 5, drawPerTurn: 3, maxPoems: 4, handCap: 7 }, profile: "分析用：快形态把唯一加点投回抽" , perPoet: 240 }),
  proposal4Mid: simulate(proposedPools, { armorCap: 12, gaoPierce: 1, lightArmorPerMissingPoem: 4 }, 0x51820007, { deckPoems: 4, stats: { initHand: 4, drawPerTurn: 2, maxPoems: 4, handCap: 8 }, profile: "主方案：中形态" , perPoet: 240 }),
  analysis4SlowDraw1: simulate(proposedPools, { armorCap: 12, gaoPierce: 1, lightArmorPerMissingPoem: 4 }, 0x51820008, { deckPoems: 4, stats: { initHand: 4, drawPerTurn: 1, maxPoems: 4, handCap: 9 }, profile: "分析用：慢形态保留原回抽1" , perPoet: 240 }),
  proposal4Slow: simulate(proposedPools, { armorCap: 12, gaoPierce: 1, lightArmorPerMissingPoem: 4 }, 0x51820009, { deckPoems: 4, stats: { initHand: 4, drawPerTurn: 2, maxPoems: 4, handCap: 9 }, profile: "主方案：慢形态" , perPoet: 240 }),
  proposal5Mid: simulate(proposedPools, { armorCap: 12, gaoPierce: 1, lightArmorPerMissingPoem: 4 }, 0x51820002, { deckPoems: 5, stats: { initHand: 5, drawPerTurn: 2, maxPoems: 5, handCap: 8 }, profile: "推荐B：中形态" , perPoet: 240 }),
  proposal6Slow: simulate(proposedPools, { armorCap: 12, gaoPierce: 1, lightArmorPerMissingPoem: 4 }, 0x51820003, { deckPoems: 6, stats: { initHand: 4, drawPerTurn: 2, maxPoems: 6, handCap: 9 }, profile: "推荐B：慢形态（回抽补偿）" , perPoet: 240 }),
  proposal6SlowPlusInit: simulate(proposedPools, { armorCap: 12, gaoPierce: 1, lightArmorPerMissingPoem: 4 }, 0x51820004, { deckPoems: 6, stats: { initHand: 5, drawPerTurn: 2, maxPoems: 6, handCap: 9 }, profile: "备选B+：慢形态起手补偿" , perPoet: 240 }),
  analysis6SlowDraw3: simulate(proposedPools, { armorCap: 12, gaoPierce: 1, lightArmorPerMissingPoem: 4 }, 0x51820005, { deckPoems: 6, stats: { initHand: 4, drawPerTurn: 3, maxPoems: 6, handCap: 9 }, profile: "分析用：慢形态回抽3" , perPoet: 240 }),
};

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const aggregate = {
  source: {
    gameDataSha256: crypto.createHash("sha256").update(sourceText, "utf8").digest("hex"),
    engineSha256: crypto.createHash("sha256").update(fs.readFileSync(engineFile, "utf8"), "utf8").digest("hex"),
    appSha256: crypto.createHash("sha256").update(fs.readFileSync(appFile, "utf8"), "utf8").digest("hex"),
    readmeSha256: crypto.createHash("sha256").update(fs.readFileSync(readmeFile, "utf8"), "utf8").digest("hex"),
    tests: fs.readdirSync(testsDir).filter((name) => name.endsWith(".mjs")).sort(),
  },
  constraints: {
    allowed: "仅修改已有数值；不增删字段、机制、操作、标签、颜色、诗句或结算顺序。",
    unchangedMechanismLocks: ["CHAIN_CAP=4", "八类卡牌type不变", "整诗4句同回合判定不变", "seek/mend/draw结算顺序不变", "共鸣前置完成判定不变", "每诗绝技每局一次不变", "六诗人被动触发条件不变"],
  },
  systemNumberChanges,
  heroNumberChanges,
  diffVerification,
  oldByPoet: byPoet(oldSummary),
  newByPoet: byPoet(newSummary),
  visibility: {
    current2PoemFast: visibilityCurve({ poems: 2, initHand: 6, drawPerTurn: 3 }),
    current3PoemFast: visibilityCurve({ poems: 3, initHand: 6, drawPerTurn: 3 }),
    current4PoemMid: visibilityCurve({ poems: 4, initHand: 5, drawPerTurn: 2 }),
    rejected12PoemMid: visibilityCurve({ poems: 3, initHand: 4, drawPerTurn: 2 }),
    retainOriginal4Fast: visibilityCurve({ poems: 4, initHand: 6, drawPerTurn: 3 }),
    retainOriginal5Mid: visibilityCurve({ poems: 5, initHand: 5, drawPerTurn: 2 }),
    retainOriginal6Slow: visibilityCurve({ poems: 6, initHand: 4, drawPerTurn: 1 }),
    proposal4Fast: visibilityCurve({ poems: 4, initHand: 5, drawPerTurn: 2 }),
    analysis4FastDraw3: visibilityCurve({ poems: 4, initHand: 5, drawPerTurn: 3 }),
    proposal4Mid: visibilityCurve({ poems: 4, initHand: 4, drawPerTurn: 2 }),
    analysis4SlowDraw1: visibilityCurve({ poems: 4, initHand: 4, drawPerTurn: 1 }),
    proposal4Slow: visibilityCurve({ poems: 4, initHand: 4, drawPerTurn: 2 }),
    proposal5Mid: visibilityCurve({ poems: 5, initHand: 5, drawPerTurn: 2 }),
    proposal6Slow: visibilityCurve({ poems: 6, initHand: 4, drawPerTurn: 2 }),
    proposal6SlowPlusInit: visibilityCurve({ poems: 6, initHand: 5, drawPerTurn: 2 }),
    analysis6SlowDraw3: visibilityCurve({ poems: 6, initHand: 4, drawPerTurn: 3 }),
  },
  oldSummary,
  newSummary,
  poemDiff,
  simulation,
};

const jsonFile = path.join(outputDir, "纯数值平衡提案数据.json");
const csvFile = path.join(outputDir, "72诗数值旧新对照.csv");
const simFile = path.join(outputDir, "纯数值模型模拟结果.json");
const diffFile = path.join(outputDir, "纯数值可验证diff.json");
const tableFile = path.join(outputDir, "72诗逐字段旧新表.md");
const profileFile = path.join(outputDir, "5.18-balanced-profile.json");
fs.writeFileSync(jsonFile, `${JSON.stringify(aggregate, null, 2)}\n`, "utf8");
fs.writeFileSync(simFile, `${JSON.stringify(simulation, null, 2)}\n`, "utf8");
fs.writeFileSync(diffFile, `${JSON.stringify({
  source: aggregate.source,
  whitelist: {
    sourcePoolNumbers: diffVerification.allowedPoolNumberPath,
    sourceConstants: systemNumberChanges.map(({ file, path: field }) => ({ file, path: field })),
  },
  systemNumberChanges,
  heroNumberChanges,
  poolNumberChanges: diffVerification.poolNumberChanges,
  verification: {
    passed: diffVerification.passed,
    structuralChanges: diffVerification.structuralChanges,
    illegalNumberChanges: diffVerification.illegalNumberChanges,
    sourceConstantChecks: diffVerification.sourceConstantChecks,
    baselineShapeSha256: diffVerification.baselineShapeSha256,
    proposalShapeSha256: diffVerification.proposalShapeSha256,
  },
}, null, 2)}\n`, "utf8");

/*
 * 机器消费的最终 profile 必须只来自刚写入的 numeric-only diff；不要把分析用的
 * 12/20/24 张场景、模拟结果或说明文字混进去。数组按 target 排序，hash 使用递归
 * 键排序的 JSON，避免运行环境的对象插入顺序影响校验值。
 */
function textCompare(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort(textCompare).map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}
function sha256(value) { return crypto.createHash("sha256").update(value, "utf8").digest("hex"); }
function assertUniqueTargets(label, entries) {
  const seen = new Set();
  for (const entry of entries) {
    if (!entry.target || seen.has(entry.target)) throw new Error(`profile ${label} target 不唯一：${entry.target}`);
    seen.add(entry.target);
  }
}
function profilePoolEntry(change) {
  const heroMatch = /^\[(\d+)\]\.heroes\[(\d+)\]\.(.+)$/.exec(change.path);
  if (heroMatch) {
    const pool = basePools[Number(heroMatch[1])];
    const hero = pool && pool.heroes[Number(heroMatch[2])];
    if (!hero) throw new Error(`profile 无法解析英雄路径：${change.path}`);
    return {
      target: `POOLS[${heroMatch[1]}].heroes[${heroMatch[2]}].${heroMatch[3]}`,
      poet: pool.poet,
      heroId: hero.id,
      heroName: hero.name,
      old: change.old,
      next: change.next,
    };
  }
  const poemMatch = /^\[(\d+)\]\.poems\[(\d+)\]\.(.+)$/.exec(change.path);
  if (poemMatch) {
    const pool = basePools[Number(poemMatch[1])];
    const poem = pool && pool.poems[Number(poemMatch[2])];
    if (!poem) throw new Error(`profile 无法解析诗路径：${change.path}`);
    return {
      target: `POOLS[${poemMatch[1]}].poems[${poemMatch[2]}].${poemMatch[3]}`,
      poet: pool.poet,
      poem: poem.title,
      old: change.old,
      next: change.next,
    };
  }
  throw new Error(`profile 遇到白名单外卡池路径：${change.path}`);
}

const emittedDiff = JSON.parse(fs.readFileSync(diffFile, "utf8"));
if (!emittedDiff.verification || !emittedDiff.verification.passed) throw new Error("拒绝从未通过校验的 numeric-only diff 生成 profile。");
if (emittedDiff.verification.baselineShapeSha256 !== emittedDiff.verification.proposalShapeSha256) throw new Error("提案 shape hash 不一致，拒绝生成 profile。");
const sourceNeedleByTarget = new Map(emittedDiff.verification.sourceConstantChecks.map((check) => [`${check.file}:${check.path}`, check.baselineNeedle]));
const systemChangesForProfile = emittedDiff.systemNumberChanges.map(({ file, path: field, old, next }) => {
  const target = `${file}:${field}`;
  const sourceNeedle = sourceNeedleByTarget.get(target);
  if (!sourceNeedle) throw new Error(`profile 缺少系统数值的源定位 needle：${target}`);
  return { target, file, path: field, old, next, sourceNeedle, expectedOccurrences: 1 };
}).sort((a, b) => textCompare(a.target, b.target));
const poolEntriesForProfile = emittedDiff.poolNumberChanges.map(profilePoolEntry).sort((a, b) => textCompare(a.target, b.target));
const heroChangesForProfile = poolEntriesForProfile.filter((entry) => entry.target.includes(".heroes["));
const poolNumericChangesForProfile = poolEntriesForProfile.filter((entry) => entry.target.includes(".poems["));
assertUniqueTargets("systemChanges", systemChangesForProfile);
assertUniqueTargets("heroChanges", heroChangesForProfile);
assertUniqueTargets("poolNumericChanges", poolNumericChangesForProfile);
assertUniqueTargets("全部", [...systemChangesForProfile, ...heroChangesForProfile, ...poolNumericChangesForProfile]);
if (heroChangesForProfile.length + poolNumericChangesForProfile.length !== emittedDiff.poolNumberChanges.length) throw new Error("profile 未覆盖全部 poolNumberChanges。");

const profilePayload = {
  schema: "godotpoemfight.balance-profile/v1",
  version: "5.18",
  edition: "5.18-balanced",
  sourceHashes: {
    gameDataSha256: emittedDiff.source.gameDataSha256,
    engineSha256: emittedDiff.source.engineSha256,
    appSha256: emittedDiff.source.appSha256,
    readmeSha256: emittedDiff.source.readmeSha256,
  },
  source: {
    diffFile: "纯数值可验证diff.json",
    diffSha256: sha256(fs.readFileSync(diffFile, "utf8")),
  },
  shapeHash: emittedDiff.verification.baselineShapeSha256,
  systemChanges: systemChangesForProfile,
  heroChanges: heroChangesForProfile,
  poolNumericChanges: poolNumericChangesForProfile,
};
const profile = {
  ...profilePayload,
  selfCheck: {
    canonicalization: "递归按 Unicode 代码点排序对象键；数组保持文件顺序；UTF-8 SHA-256；hash 范围不含 selfCheck。",
    counts: {
      systemChanges: systemChangesForProfile.length,
      heroChanges: heroChangesForProfile.length,
      poolNumericChanges: poolNumericChangesForProfile.length,
      totalChanges: systemChangesForProfile.length + heroChangesForProfile.length + poolNumericChangesForProfile.length,
    },
    uniqueTargets: true,
    payloadSha256: sha256(stableJson(profilePayload)),
  },
};
const { selfCheck: generatedSelfCheck, ...payloadForVerification } = profile;
if (generatedSelfCheck.payloadSha256 !== sha256(stableJson(payloadForVerification))) throw new Error("profile payload hash 自校验失败。");
if (generatedSelfCheck.counts.totalChanges !== profile.systemChanges.length + profile.heroChanges.length + profile.poolNumericChanges.length) throw new Error("profile 计数自校验失败。");
fs.writeFileSync(profileFile, `${JSON.stringify(profile, null, 2)}\n`, "utf8");

const columns = ["poet", "poem", "changed", "oldCards", "newCards", "oldFull", "newFull", "oldResonance", "newResonance", "oldEventAP", "newEventAP", "oldDirect", "newDirect"];
const csv = [columns.join(","), ...poemDiff.map((row) => columns.map((column) => csvCell(row[column])).join(","))].join("\n");
fs.writeFileSync(csvFile, `\ufeff${csv}\n`, "utf8");
const poemTable = [
  "| 诗人 | 诗 | 逐字段数值变更（旧→新；—=未改） | 卡牌效果旧→新 | 整诗绝技旧→新 | 共鸣旧→新 | 静态AP旧→新 |",
  "|---|---|---|---|---|---|---:|",
  ...poemDiff.map((row) => {
    const changes = row.fieldChanges.map((change) => `${change.path} ${change.old}→${change.next}`).join("；") || "—";
    return `| ${row.poet} | 《${row.poem}》 | ${changes} | ${row.oldCards} → ${row.newCards} | ${row.oldFull} → ${row.newFull} | ${row.oldResonance} → ${row.newResonance} | ${row.oldEventAP}→${row.newEventAP} |`;
  }),
].join("\n");
fs.writeFileSync(tableFile, `${poemTable}\n`, "utf8");

console.log(JSON.stringify({ jsonFile, csvFile, simFile, diffFile, profileFile, profileSelfCheck: profile.selfCheck, tableFile, changedPoems: poemDiff.filter((row) => row.changed).length, simulation }, null, 2));
