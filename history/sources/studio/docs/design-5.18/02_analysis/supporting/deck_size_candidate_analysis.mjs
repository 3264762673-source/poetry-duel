/**
 * 5.12 的 16/20/24 张（4/5/6 首）构筑候选：可复算的只读概率审计。
 *
 * 这不是对局胜率模型。它精确计算：在不考虑出牌、伤害、抽牌效果、寻句和手牌上限
 * 造成的实际留牌损失时，前 m 张“已见过的牌”中至少含一首/两首完整四句诗的概率。
 * 因而它是整诗可见性的乐观上界；实际可同时打出的概率不会更高。
 *
 * 运行：node deck_size_candidate_analysis.mjs
 * 只读取 web-5.12；仅在本 supporting 目录写出 JSON 结果。
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const gameRoot = path.resolve(here, "../../../../");
const engineFile = path.join(gameRoot, "web-5.12", "engine.js");
const dataFile = path.join(gameRoot, "web-5.12", "game-data.js");
const engine = fs.readFileSync(engineFile, "utf8");
const data = fs.readFileSync(dataFile, "utf8");

const sourceChecks = [
  { file: "engine.js", needle: "const lightArmor=Math.max(0,(4-nP))*4", meaning: "轻装公式" },
  { file: "engine.js", needle: "while(n-- >0 && p.deck.length && p.hand.length<cap)", meaning: "抽牌受手牌上限约束" },
  { file: "engine.js", needle: "while(left>0 && target.deck.length)", meaning: "普通攻击先削牌库" },
  { file: "game-data.js", needle: "{\"initHand\": 6, \"drawPerTurn\": 3, \"maxPoems\": 3, \"handCap\": 7}", meaning: "原快英雄" },
  { file: "game-data.js", needle: "{\"initHand\": 5, \"drawPerTurn\": 2, \"maxPoems\": 4, \"handCap\": 7}", meaning: "原中英雄" },
  { file: "game-data.js", needle: "{\"initHand\": 4, \"drawPerTurn\": 1, \"maxPoems\": 4, \"handCap\": 9}", meaning: "原慢英雄" },
].map((check) => ({ ...check, found: (check.file === "engine.js" ? engine : data).includes(check.needle) }));
if (sourceChecks.some((check) => !check.found)) {
  throw new Error(`5.12 基线不匹配：${JSON.stringify(sourceChecks.filter((check) => !check.found))}`);
}

function combinations(nValue, kValue) {
  if (kValue < 0 || kValue > nValue) return 0;
  const k = Math.min(kValue, nValue - kValue);
  let result = 1;
  for (let i = 1; i <= k; i += 1) result = (result * (nValue - k + i)) / i;
  return result;
}

/*
 * K = 前 visible 张里完整出现的四句诗首数。
 * E[C(K,j)] = C(poems,j) C(N-4j, visible-4j) / C(N,visible)。
 * 用 sieve identity P(K >= q)=Σ(-1)^(j-q)C(j-1,q-1)E[C(K,j)]。
 */
function probabilityAtLeastCompletedPoems(poems, visible, q = 1) {
  const cards = poems * 4;
  const total = combinations(cards, visible);
  if (!total || q > poems) return 0;
  let numerator = 0;
  for (let j = q; j <= poems; j += 1) {
    const sign = (j - q) % 2 === 0 ? 1 : -1;
    numerator += sign * combinations(j - 1, q - 1) * combinations(poems, j) * combinations(cards - 4 * j, visible - 4 * j);
  }
  return numerator / total;
}

function round4(value) {
  return Math.round(value * 10000) / 10000;
}

function rawVisible(deckCards, profile, round) {
  return Math.min(deckCards, profile.initHand + (round - 1) * profile.drawPerTurn);
}

function curve(poems, profile, q, rounds = 16) {
  return Array.from({ length: rounds }, (_, index) => {
    const round = index + 1;
    const visible = rawVisible(poems * 4, profile, round);
    return {
      round,
      visible,
      probability: round4(probabilityAtLeastCompletedPoems(poems, visible, q)),
    };
  });
}

function firstRoundAtOrAbove(entries, threshold) {
  const hit = entries.find((entry) => entry.probability >= threshold);
  return hit ? hit.round : null;
}

const profiles = [
  { id: "原快", initHand: 6, drawPerTurn: 3, maxPoems: 3, handCap: 7 },
  { id: "原中", initHand: 5, drawPerTurn: 2, maxPoems: 4, handCap: 7 },
  { id: "原慢", initHand: 4, drawPerTurn: 1, maxPoems: 4, handCap: 9 },
];
const candidates = [4, 5, 6].map((poems) => ({ poems, cards: poems * 4 }));

const candidateRows = candidates.map((candidate) => ({
  ...candidate,
  lightArmor: Math.max(0, (4 - candidate.poems) * 4),
  deckAndInitialArmor: candidate.cards + Math.max(0, (4 - candidate.poems) * 4),
  extraCardsVs16: candidate.cards - 16,
  extraLifeVs16: candidate.cards + Math.max(0, (4 - candidate.poems) * 4) - 16,
  relativeLifeVs16: round4((candidate.cards + Math.max(0, (4 - candidate.poems) * 4)) / 16),
  byOriginalHero: profiles.map((profile) => {
    const first = curve(candidate.poems, profile, 1);
    const second = curve(candidate.poems, profile, 2);
    const noPlayVisible = Math.min(candidate.cards, profile.handCap);
    return {
      ...profile,
      firstWholeByRoundR1toR8: first.slice(0, 8),
      secondWholeByRoundR1toR8: second.slice(0, 8),
      firstWholeRaw50PercentRound: firstRoundAtOrAbove(first, 0.5),
      secondWholeRaw50PercentRound: firstRoundAtOrAbove(second, 0.5),
      noPlayHandCapPlateau: {
        visible: noPlayVisible,
        firstWholeUpperBound: round4(probabilityAtLeastCompletedPoems(candidate.poems, noPlayVisible, 1)),
        secondWholeUpperBound: round4(probabilityAtLeastCompletedPoems(candidate.poems, noPlayVisible, 2)),
      },
    };
  }),
}));

const result = {
  purpose: "16/20/24 张（4/5/6 首）纯数值构筑候选的可复算只读审计；整诗概率为原始可见性上界，不是实战触发率。",
  source: {
    gameDataSha256: crypto.createHash("sha256").update(data, "utf8").digest("hex"),
    engineSha256: crypto.createHash("sha256").update(engine, "utf8").digest("hex"),
    sourceChecks,
  },
  formulas: {
    rawVisibility: "m_r = min(4n, initHand + (r-1)*drawPerTurn)",
    firstWhole: "P(K>=1) from exact inclusion-exclusion over n disjoint 4-card poems",
    secondWhole: "P(K>=2) from exact sieve identity over the same hypergeometric sample",
    lightArmor: "max(0, (4-n)*4)",
    initialEffectiveLife: "4n + max(0, (4-n)*4)",
  },
  limitations: [
    "未计入出牌、伤害、抽牌、寻句、归卷、颜色链、AI 留诗与随机卡组；故概率是“前 m 张中存在整诗”的上界。",
    "快/中手牌上限为7，慢为9；不出牌时抽牌会分别停在7/9张，实际要达到表中更高可见数必须主动清手。",
    "两首整诗需要8张；快/中7手牌上限不能同时持有两首，必须先打出第一首才有空间形成第二首。",
  ],
  candidates: candidateRows,
};

const output = path.join(here, "16_20_24构筑候选分析.json");
fs.writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ output, candidates: candidateRows }, null, 2));
