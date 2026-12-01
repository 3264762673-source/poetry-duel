#!/usr/bin/env node
/*
 * 诗战 5.15 牌流/成章审计模拟器
 *
 * 用法：
 *   node docs/balance-5.15/agent-audit/simulate_515_cardflow.mjs
 *   node docs/balance-5.15/agent-audit/simulate_515_cardflow.mjs 20000 515 results.json
 *
 * 读取 web-5.13/game-data.js 的实际运行时 POOLS，而不是 data/game_data.json
 * （后者仍是 4.7 基线）。结果为可复算的“卡流 + 诗稿优先”模型，不是胜率模拟：
 * 不模拟伤害、句势、对手打断、共鸣或玩家心理；因此不能把它当作 PvP 胜率。
 */

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const trials = Math.max(1, Number.parseInt(process.argv[2] ?? "20000", 10) || 20000);
const seed = Number.parseInt(process.argv[3] ?? "515", 10) || 515;
const outputPath = process.argv[4]
  ? path.resolve(process.cwd(), process.argv[4])
  : path.resolve(import.meta.dirname, "simulation-results.json");
const root = path.resolve(import.meta.dirname, "..", "..", "..");
const gameDataPath = path.join(root, "web-5.13", "game-data.js");

function loadRuntimeData() {
  const source = fs.readFileSync(gameDataPath, "utf8");
  const context = vm.createContext({ console, Math, JSON, Object, Array, Set, Map });
  context.globalThis = context;
  context.window = context;
  vm.runInContext(source, context, { filename: gameDataPath });
  if (!context.POEM513_DATA || !context.POEM513_RULES) {
    throw new Error("无法从 web-5.13/game-data.js 读取 POEM513_DATA / POEM513_RULES");
  }
  return {
    data: JSON.parse(JSON.stringify(context.POEM513_DATA)),
    rules: JSON.parse(JSON.stringify(context.POEM513_RULES)),
  };
}

function mulberry32(initialSeed) {
  let state = initialSeed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function choose(n, k) {
  if (k < 0 || k > n) return 0;
  const r = Math.min(k, n - k);
  let value = 1;
  for (let i = 1; i <= r; i += 1) value = (value * (n - r + i)) / i;
  return value;
}

function shuffle(items, rng) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function sample(items, count, rng) {
  return shuffle(items, rng).slice(0, count);
}

function currentCard(poem, line, lineIndex) {
  const next = poem.cards[lineIndex + 1];
  return {
    id: `${poem.title}|${lineIndex + 1}`,
    poem: poem.title,
    lineNo: lineIndex + 1,
    maxLine: poem.cards.length,
    color: line.color,
    accept: [...new Set([...(next ? [next.color] : []), ...(line.extraAccept ?? [])])],
    type: line.type,
    value: Number(line.value) || 0,
  };
}

function makeDeck(poems) {
  return poems.flatMap((poem) => poem.cards.map((line, index) => currentCard(poem, line, index)));
}

function canConnect(left, right) {
  return left.accept.includes(right.color);
}

function isFullPoem(cards) {
  if (cards.length !== 4) return false;
  const poem = cards[0]?.poem;
  return cards.every((card) => card.poem === poem)
    && new Set(cards.map((card) => card.lineNo)).size === 4;
}

function canonicalOrder(cards) {
  return isFullPoem(cards) ? cards.slice().sort((a, b) => a.lineNo - b.lineNo) : cards;
}

function manuscriptFor(state, title) {
  if (!state.manuscripts.has(title)) {
    state.manuscripts.set(title, { lines: new Set(), third: false, complete: false, jiaTriggered: false });
  }
  return state.manuscripts.get(title);
}

function draw(state, amount) {
  let drawn = 0;
  let capBlocked = 0;
  let emptyBlocked = 0;
  for (let n = 0; n < amount; n += 1) {
    if (state.hand.length >= state.handCap) {
      capBlocked += amount - n;
      break;
    }
    if (!state.deck.length) {
      emptyBlocked += amount - n;
      break;
    }
    state.hand.push(state.deck.shift());
    drawn += 1;
  }
  state.drawn += drawn;
  state.capBlocked += capBlocked;
  state.emptyBlocked += emptyBlocked;
  return drawn;
}

function fetchMissing(state, card, amount) {
  const rec = manuscriptFor(state, card.poem);
  let fetched = 0;
  for (let n = 0; n < amount && state.hand.length < state.handCap; n += 1) {
    const inHand = new Set(state.hand.filter((item) => item.poem === card.poem).map((item) => item.lineNo));
    const index = state.deck.findIndex((item) => item.poem === card.poem
      && !rec.lines.has(item.lineNo) && !inHand.has(item.lineNo));
    if (index < 0) break;
    state.hand.push(state.deck.splice(index, 1)[0]);
    fetched += 1;
  }
  state.fetched += fetched;
  return fetched;
}

function missingLineStatus(state, card) {
  const rec = manuscriptFor(state, card.poem);
  const missing = [1, 2, 3, 4].filter((lineNo) => !rec.lines.has(lineNo));
  if (!missing.length) return "none";
  if (state.currentPlayed.some((item) => item.poem === card.poem && missing.includes(item.lineNo))) return "current-chain";
  if (state.hand.some((item) => item.poem === card.poem && missing.includes(item.lineNo))) return "in-hand";
  if (state.hand.length >= state.handCap) return "hand-cap";
  if (state.deck.some((item) => item.poem === card.poem && missing.includes(item.lineNo))) return "in-deck";
  return "unavailable";
}

function scorePath(state, path) {
  const projected = new Map();
  let newLines = 0;
  let thirdCrosses = 0;
  let completions = 0;
  for (const card of canonicalOrder(path)) {
    if (!projected.has(card.poem)) {
      projected.set(card.poem, new Set(manuscriptFor(state, card.poem).lines));
    }
    const lines = projected.get(card.poem);
    const before = lines.size;
    lines.add(card.lineNo);
    if (lines.size > before) {
      newLines += 1;
      if (before < 3 && lines.size >= 3) thirdCrosses += 1;
      if (before < 4 && lines.size >= 4) completions += 1;
    }
  }
  const full = isFullPoem(path) ? 1 : 0;
  const seek = path.filter((card) => card.type === "seek").length;
  // 诗稿和成章优先；长度只是次级选择，避免该模型为句势而主动拆诗。
  return completions * 100000 + thirdCrosses * 2000 + newLines * 100 + full * 20 + seek * 3 + path.length;
}

function choosePath(state) {
  const hand = state.hand;
  let best = [];
  let bestScore = -Infinity;
  function consider(path) {
    const score = scorePath(state, path);
    if (score > bestScore) {
      bestScore = score;
      best = path.slice();
    }
  }
  function dfs(path, rest) {
    if (path.length) consider(path);
    if (path.length >= 4) return;
    for (let i = 0; i < rest.length; i += 1) {
      const candidate = rest[i];
      if (!path.length || canConnect(path[path.length - 1], candidate)) {
        dfs([...path, candidate], [...rest.slice(0, i), ...rest.slice(i + 1)]);
      }
    }
  }
  dfs([], hand);
  return canonicalOrder(best);
}

function hasLegalTwoChain(hand) {
  for (let i = 0; i < hand.length; i += 1) {
    for (let j = i + 1; j < hand.length; j += 1) {
      if (canConnect(hand[i], hand[j]) || canConnect(hand[j], hand[i])) return true;
    }
  }
  return false;
}

function resolvePath(state, path, round) {
  const ids = new Set(path.map((card) => card.id));
  state.hand = state.hand.filter((card) => !ids.has(card.id));
  state.grave.push(...path);
  state.currentPlayed = path;
  for (const card of path) {
    // 5.13 resolveCards: 先结句效，再将该句写入跨轮诗稿。
    if (card.type === "draw") draw(state, card.value);
    if (card.type === "seek") fetchMissing(state, card, card.value);
    if (card.type === "mend") {
      const amount = Math.max(0, Math.min(card.value, state.grave.length - state.currentPlayed.length));
      if (amount) state.deck.push(...state.grave.splice(0, amount));
    }

    const rec = manuscriptFor(state, card.poem);
    if (rec.lines.has(card.lineNo)) continue;
    const before = rec.lines.size;
    rec.lines.add(card.lineNo);
    const after = rec.lines.size;
    state.newLines += 1;
    if (state.formStyle === "scholar" && !state.scholarTriggered && after === 2) {
      state.scholarTriggered = true;
      draw(state, 1);
    }
    if (state.poet === "贾岛" && after === 2 && !rec.jiaTriggered) {
      rec.jiaTriggered = true;
      fetchMissing(state, card, 1);
    }
    if (after === 3 && !rec.third) {
      rec.third = true;
      const statusBefore = missingLineStatus(state, card);
      const got = fetchMissing(state, card, 1);
      state.introFetches += got;
      if (got) state.introFetchSuccesses += 1;
      else if (statusBefore === "in-hand") state.introAlreadyInHand += 1;
      else if (statusBefore === "current-chain") state.introAlreadyInCurrentChain += 1;
      else {
        state.introFetchFailures += 1;
        if (statusBefore === "hand-cap") state.introFetchHandCapFailures += 1;
      }
    }
    if (before < 4 && after >= 4 && !rec.complete) {
      rec.complete = true;
      state.chapterRounds.push(round);
    }
  }
  state.currentPlayed = [];
}

function percentile(sorted, percentileValue) {
  if (!sorted.length) return null;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * percentileValue) - 1));
  return sorted[index];
}

function emptyAggregate() {
  return {
    games: 0,
    openingNoTwo: 0,
    turnNoTwoWithAtLeastTwoCards: 0,
    turnNoTwoIncludingOneOrZero: 0,
    emptyHandTurns: 0,
    turns: 0,
    capBlocked: 0,
    emptyBlocked: 0,
    introFetches: 0,
    introFetchSuccesses: 0,
    introAlreadyInHand: 0,
    introAlreadyInCurrentChain: 0,
    introFetchFailures: 0,
    introFetchHandCapFailures: 0,
    firstByRound: Array(6).fill(0),
    secondByRound: Array(6).fill(0),
    firstRounds: [],
    secondRounds: [],
    noFirst: 0,
    noSecond: 0,
  };
}

function addGame(aggregate, state) {
  aggregate.games += 1;
  aggregate.openingNoTwo += state.openingNoTwo ? 1 : 0;
  aggregate.turnNoTwoWithAtLeastTwoCards += state.turnNoTwoWithAtLeastTwoCards;
  aggregate.turnNoTwoIncludingOneOrZero += state.turnNoTwoIncludingOneOrZero;
  aggregate.emptyHandTurns += state.emptyHandTurns;
  aggregate.turns += 6;
  aggregate.capBlocked += state.capBlocked;
  aggregate.emptyBlocked += state.emptyBlocked;
  aggregate.introFetches += state.introFetches;
  aggregate.introFetchSuccesses += state.introFetchSuccesses;
  aggregate.introAlreadyInHand += state.introAlreadyInHand;
  aggregate.introAlreadyInCurrentChain += state.introAlreadyInCurrentChain;
  aggregate.introFetchFailures += state.introFetchFailures;
  aggregate.introFetchHandCapFailures += state.introFetchHandCapFailures;
  const first = state.chapterRounds[0];
  const second = state.chapterRounds[1];
  if (first) {
    aggregate.firstRounds.push(first);
    for (let r = first - 1; r < 6; r += 1) aggregate.firstByRound[r] += 1;
  } else {
    aggregate.noFirst += 1;
  }
  if (second) {
    aggregate.secondRounds.push(second);
    for (let r = second - 1; r < 6; r += 1) aggregate.secondByRound[r] += 1;
  } else {
    aggregate.noSecond += 1;
  }
}

function simulateOne(data, scenario, rng) {
  const pool = data.pools[Math.floor(rng() * data.pools.length)];
  const hero = pool.heroes[Math.floor(rng() * pool.heroes.length)];
  const poems = sample(pool.poems, scenario.deckSize / 4, rng);
  const state = {
    poet: pool.poet,
    formStyle: hero.style ?? "steady",
    deck: shuffle(makeDeck(poems), rng),
    hand: [],
    grave: [],
    currentPlayed: [],
    manuscripts: new Map(poems.map((poem) => [poem.title, {
      lines: new Set(), third: false, complete: false, jiaTriggered: false,
    }])),
    handCap: scenario.handCap,
    scholarTriggered: false,
    chapterRounds: [],
    openingNoTwo: false,
    turnNoTwoWithAtLeastTwoCards: 0,
    turnNoTwoIncludingOneOrZero: 0,
    emptyHandTurns: 0,
    drawn: 0,
    capBlocked: 0,
    emptyBlocked: 0,
    fetched: 0,
    newLines: 0,
    introFetches: 0,
    introFetchSuccesses: 0,
    introAlreadyInHand: 0,
    introAlreadyInCurrentChain: 0,
    introFetchFailures: 0,
    introFetchHandCapFailures: 0,
  };
  draw(state, scenario.initialHand);
  state.openingNoTwo = !hasLegalTwoChain(state.hand);
  for (let round = 1; round <= 6; round += 1) {
    if (round > 1) draw(state, scenario.drawPerRound);
    if (!state.hand.length) state.emptyHandTurns += 1;
    if (!hasLegalTwoChain(state.hand)) {
      state.turnNoTwoIncludingOneOrZero += 1;
      if (state.hand.length >= 2) state.turnNoTwoWithAtLeastTwoCards += 1;
    }
    if (state.hand.length) resolvePath(state, choosePath(state), round);
  }
  return state;
}

function exactVisibility(deckSize, initialHand, drawPerRound) {
  const poems = deckSize / 4;
  const rows = [];
  for (let round = 1; round <= 6; round += 1) {
    const seen = Math.min(deckSize, initialHand + drawPerRound * (round - 1));
    const denominator = choose(deckSize, seen);
    let anyThree = 0;
    let anyFour = 0;
    let twoFour = 0;
    function recurse(index, used, threeCount, fourCount, weight) {
      if (index === poems) {
        if (used !== seen) return;
        if (threeCount >= 1) anyThree += weight;
        if (fourCount >= 1) anyFour += weight;
        if (fourCount >= 2) twoFour += weight;
        return;
      }
      for (let take = 0; take <= 4 && used + take <= seen; take += 1) {
        recurse(index + 1, used + take, threeCount + (take >= 3 ? 1 : 0), fourCount + (take === 4 ? 1 : 0), weight * choose(4, take));
      }
    }
    recurse(0, 0, 0, 0, 1);
    rows.push({
      round,
      seen,
      anyPoemAtLeast3: anyThree / denominator,
      anyPoemComplete: anyFour / denominator,
      atLeastTwoPoemsComplete: twoFour / denominator,
    });
  }
  return rows;
}

function summarise(aggregate) {
  aggregate.firstRounds.sort((a, b) => a - b);
  aggregate.secondRounds.sort((a, b) => a - b);
  const games = aggregate.games;
  return {
    games,
    openingNoLegalTwo: aggregate.openingNoTwo / games,
    turnNoLegalTwoWithAtLeastTwoCards: aggregate.turnNoTwoWithAtLeastTwoCards / aggregate.turns,
    turnNoLegalTwoIncludingOneOrZero: aggregate.turnNoTwoIncludingOneOrZero / aggregate.turns,
    emptyHandTurn: aggregate.emptyHandTurns / aggregate.turns,
    capBlockedCardsPerGame: aggregate.capBlocked / games,
    emptyDeckBlockedCardsPerGame: aggregate.emptyBlocked / games,
    introFetchAverage: aggregate.introFetches / games,
    introFetchSuccessesPerGame: aggregate.introFetchSuccesses / games,
    introAlreadyInHandPerGame: aggregate.introAlreadyInHand / games,
    introAlreadyInCurrentChainPerGame: aggregate.introAlreadyInCurrentChain / games,
    introFetchFailuresPerGame: aggregate.introFetchFailures / games,
    introFetchHandCapFailuresPerGame: aggregate.introFetchHandCapFailures / games,
    firstChapterByRound: aggregate.firstByRound.map((value) => value / games),
    secondChapterByRound: aggregate.secondByRound.map((value) => value / games),
    noFirstChapterByRound6: aggregate.noFirst / games,
    noSecondChapterByRound6: aggregate.noSecond / games,
    firstChapterMedianRound: percentile(aggregate.firstRounds, 0.5),
    firstChapterP90Round: percentile(aggregate.firstRounds, 0.9),
    secondChapterMedianRound: percentile(aggregate.secondRounds, 0.5),
    secondChapterP90Round: percentile(aggregate.secondRounds, 0.9),
  };
}

function initiativeRace(data, scenario, rng) {
  let decisive = 0;
  let firstWins = 0;
  let firstEarlier = 0;
  let secondEarlier = 0;
  let sameRound = 0;
  for (let i = 0; i < trials; i += 1) {
    const first = simulateOne(data, scenario, rng).chapterRounds[1] ?? Infinity;
    const second = simulateOne(data, scenario, rng).chapterRounds[1] ?? Infinity;
    if (!Number.isFinite(first) && !Number.isFinite(second)) continue;
    decisive += 1;
    if (first < second) {
      firstWins += 1;
      firstEarlier += 1;
    } else if (second < first) {
      secondEarlier += 1;
    } else {
      sameRound += 1;
      firstWins += 1; // 假设同轮双章要由先结算者抢先结束的最坏情形。
    }
  }
  return {
    model: "仅按第二章到达轮次比较；同轮按先结算者获胜的上界。5.13 实际为暗置同亮，故这是敏感性检查而非当前实测胜率。",
    resolvedRaceRate: decisive / trials,
    firstWinRateIfTieBreaksFirst: decisive ? firstWins / decisive : null,
    firstEarlierRate: decisive ? firstEarlier / decisive : null,
    secondEarlierRate: decisive ? secondEarlier / decisive : null,
    sameRoundRate: decisive ? sameRound / decisive : null,
  };
}

function pct(value) {
  return `${(value * 100).toFixed(1)}%`;
}

const { data, rules } = loadRuntimeData();
if (data.counts?.cards !== 288 || data.counts?.poems !== 72 || rules.deckSize !== 16) {
  throw new Error("5.13 基线数量或规则常量不符合预期；停止生成以免混用版本。");
}

const scenarios = [
  { id: "16_H6_D2", deckSize: 16, initialHand: 6, drawPerRound: 2, handCap: 8, group: "deck-size" },
  { id: "20_H6_D2", deckSize: 20, initialHand: 6, drawPerRound: 2, handCap: 8, group: "deck-size" },
  { id: "24_H6_D2", deckSize: 24, initialHand: 6, drawPerRound: 2, handCap: 8, group: "deck-size" },
  { id: "16_H5_D2", deckSize: 16, initialHand: 5, drawPerRound: 2, handCap: 8, group: "flow-sensitivity" },
  { id: "16_H6_D1", deckSize: 16, initialHand: 6, drawPerRound: 1, handCap: 8, group: "flow-sensitivity" },
  { id: "16_H6_D3", deckSize: 16, initialHand: 6, drawPerRound: 3, handCap: 8, group: "flow-sensitivity" },
  { id: "16_H7_D2", deckSize: 16, initialHand: 7, drawPerRound: 2, handCap: 8, group: "flow-sensitivity" },
];

const result = {
  generatedAt: new Date().toISOString(),
  seed,
  trialsPerScenario: trials,
  baseline: {
    webRuleVersion: rules.version,
    counts: data.counts,
    webParameters: {
      deckSize: rules.deckSize,
      deckPoems: rules.minPoems,
      initialHand: data.stats.defaults.initHand,
      drawPerRound: data.stats.defaults.drawPerTurn,
      handCap: data.stats.defaults.handCap,
      roundLimit: rules.roundLimit,
    },
  },
  model: {
    source: "web-5.13/game-data.js runtime POOLS after rebalancePools513",
    policy: "每轮在最多4句的所有合法颜色链中，优先：新成章 > 首次三句引章 > 新诗稿句位 > 完整诗 > 寻句 > 链长。",
    included: ["当前 1 点观句/寻句/回句的牌流", "三句引章", "贾岛两句提前寻句", "推敲一次观句", "手牌上限", "实际 extraAccept 接色"],
    excluded: ["伤害、护势、句势、优势、对手干扰、共鸣、AI 对攻、玩家保留/诈唬"],
    caveat: "结果衡量卡手与凑诗供给，不是完整对局胜率；card-flow 中的首后手没有资源差，initiativeRace 仅测同轮抢先结算的理论敏感性。",
  },
  scenarios: {},
};

for (let index = 0; index < scenarios.length; index += 1) {
  const scenario = scenarios[index];
  const rng = mulberry32(seed + index * 100003);
  const aggregate = emptyAggregate();
  for (let game = 0; game < trials; game += 1) addGame(aggregate, simulateOne(data, scenario, rng));
  const raceRng = mulberry32(seed + index * 100003 + 50000);
  result.scenarios[scenario.id] = {
    parameters: scenario,
    exactVisibilityNoEffects: exactVisibility(scenario.deckSize, scenario.initialHand, scenario.drawPerRound),
    cardFlowMonteCarlo: summarise(aggregate),
    initiativeRace: initiativeRace(data, scenario, raceRng),
  };
}

fs.writeFileSync(outputPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");

console.log(`5.15 card-flow simulation complete: ${outputPath}`);
console.log(`trials/scenario=${trials}, seed=${seed}; source=${path.relative(root, gameDataPath)}`);
for (const scenario of scenarios) {
  const metrics = result.scenarios[scenario.id].cardFlowMonteCarlo;
  const exact = result.scenarios[scenario.id].exactVisibilityNoEffects;
  const r3 = exact[2];
  console.log([
    scenario.id,
    `R3任一完整可见=${pct(r3.anyPoemComplete)}`,
    `首章R6=${pct(metrics.firstChapterByRound[5])}`,
    `双章R6=${pct(metrics.secondChapterByRound[5])}`,
    `开局无二连=${pct(metrics.openingNoLegalTwo)}`,
    `每回合卡手(≥2无二连)=${pct(metrics.turnNoLegalTwoWithAtLeastTwoCards)}`,
    `手满损失=${metrics.capBlockedCardsPerGame.toFixed(2)}/局`,
  ].join(" | "));
}
