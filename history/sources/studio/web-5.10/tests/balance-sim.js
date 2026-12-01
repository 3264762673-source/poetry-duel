"use strict";

/*
 * 诗牌5.10批量AI平衡模拟。
 * R1至R14使用固定有序对阵与独立场次种子，R13/R14轮换完整诗池构筑。
 * 运行：node web-5.10/tests/balance-sim.js
 */
global.window = global;
require("../../web-5.9/game-data.js");
require("../game-data.js");
const Engine = require("../engine.js");
const Data = global.POEM510_DATA;

const ITERATIONS = [
  {
    name: "R1 基线：原始摸牌节奏",
    firstTurnDraw: false,
    seekReturns: false,
    collectionReserve: 0,
    chainMomentum: 0,
    refuteRate: .62,
    harmonyRate: .28,
  },
  {
    name: "R2 构筑：寻句回手＋蓄诗AI",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 0,
    refuteRate: .62,
    harmonyRate: .30,
  },
  {
    name: "R3 互动：公平首摸＋两句文势",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 1,
    chainThreshold: 2,
    refuteRate: .60,
    harmonyRate: .32,
  },
  {
    name: "R4 定稿：诗人被动校准",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 1,
    chainThreshold: 2,
    refuteRate: .60,
    harmonyRate: .32,
    passiveTuning: 2,
  },
  {
    name: "R5 定稿：资源型被动二次校准",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 1,
    chainThreshold: 2,
    refuteRate: .60,
    harmonyRate: .32,
    passiveTuning: 3,
  },
  {
    name: "R6 定稿：新诗句效＋歌行风骨",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 1,
    chainThreshold: 2,
    refuteRate: .60,
    harmonyRate: .32,
    passiveTuning: 4,
  },
  {
    name: "R7 定稿：八诗人收敛校准",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 1,
    chainThreshold: 2,
    refuteRate: .60,
    harmonyRate: .32,
    passiveTuning: 5,
  },
  {
    name: "R8 定稿：唱和与歌行微调",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 1,
    chainThreshold: 2,
    refuteRate: .60,
    harmonyRate: .32,
    passiveTuning: 6,
  },
  {
    name: "R9 定稿：长吟与歌行终调",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 1,
    chainThreshold: 2,
    refuteRate: .60,
    harmonyRate: .32,
    passiveTuning: 7,
  },
  {
    name: "R10 定稿：防守与反击终调",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 1,
    chainThreshold: 2,
    refuteRate: .60,
    harmonyRate: .32,
    passiveTuning: 8,
  },
  {
    name: "R11 定稿：杜甫风骨阈值校准",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 1,
    chainThreshold: 2,
    refuteRate: .60,
    harmonyRate: .32,
    passiveTuning: 9,
  },
  {
    name: "R12 定稿：广厦开局补偿",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 1,
    chainThreshold: 2,
    refuteRate: .60,
    harmonyRate: .32,
    passiveTuning: 10,
  },
  {
    name: "R13 A/B-A：三句引章",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 1,
    chainThreshold: 2,
    refuteRate: .56,
    harmonyRate: .32,
    passiveTuning: 10,
    autoFourth: true,
    completionAwareDiscard: true,
    variedBuilds: true,
    abBalance: true,
    familyKeepWeight: 3.6,
  },
  {
    name: "R14 A/B-B：跨回合诗卷",
    firstTurnDraw: true,
    seekReturns: true,
    collectionReserve: 4,
    chainMomentum: 1,
    chainThreshold: 2,
    refuteRate: .56,
    harmonyRate: .32,
    passiveTuning: 10,
    poemScroll: true,
    completionAwareDiscard: true,
    variedBuilds: true,
    abBalance: true,
    familyKeepWeight: 3.6,
  },
];

const MATCHES_PER_ORDERED_PAIR = 20;
let seed = 5102026;
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const shuffle = (source) => {
  const values = source.slice();
  for (let index = values.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [values[index], values[other]] = [values[other], values[index]];
  }
  return values;
};

function deckFor(pool, owner, config, buildSeed) {
  let cardId = 0;
  const poems = config.variedBuilds && pool.poems.length > 4
    ? Array.from({ length: 4 }, (_, index) => pool.poems[(buildSeed * 7 + index * 5) % pool.poems.length])
    : pool.poems.slice(0, 4);
  return shuffle(poems.flatMap((poem) => poem.cards.map((line, index) => ({
    id: `${owner}-${++cardId}`,
    owner,
    poet: pool.poet,
    poem: poem.title,
    lineNo: index + 1,
    color: line.color,
    type: line.type,
    originalType: line.type,
    tags: poem.tags,
    full: poem.full,
    accept: [...new Set([
      ...(index < 3 ? [poem.cards[index + 1].color] : [poem.cards[0].color]),
      ...(line.extraAccept || []),
    ])],
  }))));
}

function sideFor(pool, key, formStyle, config, buildSeed = 0) {
  const deck = deckFor(pool, key, config, buildSeed);
  return {
    key,
    poet: pool.poet,
    formStyle,
    heart: 12,
    guard: Math.min(3, 1 + (formStyle === "guard" ? 1 : 0) + (config.passiveTuning >= 10 && pool.poet === "杜甫" ? 1 : 0)),
    elegance: 1,
    deck,
    hand: deck.splice(-5),
    discard: [],
    flags: {},
    edgeTalent: 1,
    harmonyTalent: 1,
    full: 0,
    harmony: 0,
    refute: 0,
    topics: 0,
    cardsPlayed: 0,
    exchanges: 0,
    scroll: null,
  };
}

function draw(side, count) {
  let drawn = 0;
  while (drawn < count && side.hand.length < 7 && side.deck.length) {
    side.hand.push(side.deck.pop());
    drawn += 1;
  }
  return drawn;
}

function damage(target, amount) {
  const result = Engine.applyDamage({ heart: target.heart, guard: target.guard }, amount);
  target.heart = result.heart;
  target.guard = result.guard;
  return result;
}

function applyEffect(actor, target, card, turn, response = false) {
  const effect = Engine.verseEffect(card);
  if (effect.edge) {
    let value = effect.edge;
    if (actor.formStyle === "attack" && actor.flags.attackRound !== turn.round) {
      actor.flags.attackRound = turn.round;
      value += 1;
    }
    if (actor.edgeTalent > 0) {
      actor.edgeTalent -= 1;
      value += 1;
    }
    damage(target, value);
  }
  if (effect.guard) {
    let value = effect.guard;
    if (actor.poet === "杜甫" && actor.flags.duTurn !== turn.id) {
      actor.flags.duTurn = turn.id;
      value += 1;
      const duHeal = turn.config.abBalance ? true : turn.config.passiveTuning >= 9 ? actor.guard >= 2 : (turn.config.passiveTuning >= 5 && turn.config.passiveTuning < 8) || (turn.config.passiveTuning >= 2 && actor.guard >= 3);
      if (duHeal) actor.heart = Math.min(12, actor.heart + 1);
    }
    actor.guard = Math.min(3, actor.guard + value);
  }
  if (effect.draw) {
    if (card.originalType === "seek") {
      let remaining = effect.draw;
      while (remaining-- > 0 && actor.hand.length < 7) {
        const index = actor.deck.findIndex((item) => item.poem === card.poem);
        if (index < 0) break;
        actor.hand.push(actor.deck.splice(index, 1)[0]);
      }
    } else draw(actor, effect.draw);
  }
  if (effect.heal) actor.heart = Math.min(12, actor.heart + effect.heal);
  if (response && actor.harmonyTalent > 0) {
    actor.harmonyTalent -= 1;
    draw(actor, 1);
  }
}

function scorePath(path, side, config) {
  const complete = Engine.isCompletePoem(path);
  const openingTriplet = Engine.isOpeningTriplet(path);
  const autoFourthReady = config.autoFourth && openingTriplet && Engine.locateAutoFourth(path, side.hand, side.deck);
  let score = path.reduce((total, card) => {
    const effect = Engine.verseEffect(card);
    const base = effect.edge * 2.2
      + effect.draw * 1.15
      + effect.guard * (side.heart < 7 ? 1.35 : .35)
      + effect.heal * (side.heart < 7 ? 1.55 : .2);
    const held = side.hand.filter((item) => item.poem === card.poem).length;
    const reserve = complete || autoFourthReady ? 0 : held >= 3 ? config.collectionReserve : held === 2 ? config.collectionReserve * .2 : 0;
    return total + base - reserve;
  }, 0);
  if (complete || autoFourthReady) score += 8;
  if (config.poemScroll) {
    let scroll = side.scroll ? { ...side.scroll } : null;
    for (const card of path) {
      if (scroll && card.poem === scroll.poem && card.lineNo === scroll.progress + 1) {
        scroll.progress += 1;
        score += scroll.progress === 4 ? 9 : 2.2;
      } else if (card.lineNo === 1) {
        const overwritten = scroll && scroll.poem !== card.poem ? scroll.progress : 0;
        scroll = { poem: card.poem, progress: 1 };
        score += .8 - overwritten * .35;
      }
    }
  }
  if (path.length >= (config.chainThreshold || 99)) score += config.chainMomentum * 1.2;
  return score - path.length * .1;
}

function discardValue(card, side, config) {
  let value = scorePath([card], side, config);
  if (!config.completionAwareDiscard) return value;
  const family = side.hand.filter((item) => item.poem === card.poem);
  if (family.length >= 2) value += family.length * (config.familyKeepWeight || 2.8);
  if (config.autoFourth && card.lineNo === 4 && [1, 2, 3].every((lineNo) => family.some((item) => item.lineNo === lineNo))) value += 8;
  if (config.poemScroll && side.scroll?.poem === card.poem) {
    if (card.lineNo === side.scroll.progress + 1) value += 9;
    else if (card.lineNo > side.scroll.progress) value += 2;
  }
  return value;
}

function retireTable(match, config) {
  if (!match.table) return;
  const owner = match.sides.find((side) => side.key === match.table.owner);
  if (config.seekReturns && match.table.originalType === "seek" && owner.hand.length < 7) owner.hand.push(match.table);
  else owner.discard.push(match.table);
  match.table = null;
}

function claimTopic(match, sideIndex, card) {
  const side = match.sides[sideIndex];
  if (match.claimed[sideIndex] || !card.tags.includes(match.topic)) return;
  match.claimed[sideIndex] = true;
  side.elegance = Math.min(2, side.elegance + 1);
  side.topics += 1;
}

function chooseResponse(responder, target, path, index, config) {
  const refute = responder.hand.find((candidate) => Engine.canRefute(candidate, target, responder.elegance));
  const harmony = responder.hand.find((candidate) => Engine.canHarmony(candidate, target));
  const threat = Engine.effectFamily(target) === "edge" || (path.length === 4 && index < 3) || index < path.length - 2;
  if (refute && threat && random() < config.refuteRate) return { kind: "refute", card: refute };
  if (harmony && random() < config.harmonyRate) return { kind: "harmony", card: harmony };
  return null;
}

function completeEffect(actor, target, card) {
  actor.full += 1;
  actor.elegance = Math.min(2, actor.elegance + 1);
  for (const operation of Engine.fullPoemEffects(card)) {
    if (operation.family === "edge") damage(target, operation.value);
    if (operation.family === "guard") actor.guard = Math.min(3, actor.guard + operation.value);
    if (operation.family === "inspire") draw(actor, operation.value);
    if (operation.family === "heal") actor.heart = Math.min(12, actor.heart + operation.value);
  }
}

function advancePoemScroll(actor, target, card) {
  if (actor.scroll && card.poem === actor.scroll.poem && card.lineNo === actor.scroll.progress + 1) {
    actor.scroll.progress += 1;
  } else if (card.lineNo === 1) {
    actor.scroll = { poem: card.poem, progress: 1 };
  }
  if (actor.scroll?.progress === 4) {
    completeEffect(actor, target, card);
    actor.scroll = null;
  }
}

function simulateGame(firstPool, secondPool, config, matchIndex) {
  // 每场独立种子，避免某轮规则多调用一次随机数后污染后续全部对局。
  seed = (5102026 + Math.imul(matchIndex + 1, 2654435761)) >>> 0;
  const styleOrder = ["attack", "guard", "response"];
  const buildSample = matchIndex % MATCHES_PER_ORDERED_PAIR;
  const match = {
    sides: [
      sideFor(firstPool, "first", styleOrder[matchIndex % 3], config, buildSample),
      sideFor(secondPool, "second", styleOrder[(matchIndex + 1) % 3], config, buildSample),
    ],
    table: null,
    topic: Data.allTags[Math.floor(random() * Data.allTags.length)],
    claimed: [false, false],
    turns: 0,
    cardsResolved: 0,
  };

  outer: for (let round = 1; round <= 6; round += 1) {
    match.claimed = [false, false];
    for (let actorIndex = 0; actorIndex < 2; actorIndex += 1) {
      match.turns += 1;
      const turn = { id: match.turns, round, config };
      const actor = match.sides[actorIndex];
      const responder = match.sides[1 - actorIndex];
      if (config.firstTurnDraw || !(round === 1 && actorIndex === 0)) draw(actor, 1);
      let freeStart = match.table == null;
      let paths = Engine.enumeratePaths(actor.hand, match.table, freeStart);
      if (!paths.length && actor.hand.length) {
        const wangLimit = config.abBalance ? 1 : config.passiveTuning >= 2 ? 2 : 1;
        if (actor.poet === "王维" && (actor.flags.wangUsed || 0) < wangLimit) {
          actor.flags.wangUsed = (actor.flags.wangUsed || 0) + 1;
          if (!config.abBalance && config.passiveTuning >= 2) draw(actor, 1);
          if (config.passiveTuning >= 5) actor.guard = Math.min(3, actor.guard + 1);
          if (!config.abBalance && config.passiveTuning >= 8) actor.elegance = Math.min(2, actor.elegance + 1);
        }
        else {
          const discard = [...actor.hand].sort((left, right) => discardValue(left, actor, config) - discardValue(right, actor, config))[0];
          actor.hand = actor.hand.filter((card) => card.id !== discard.id);
          actor.discard.push(discard);
          actor.exchanges += 1;
        }
        freeStart = true;
        paths = Engine.enumeratePaths(actor.hand, match.table, true);
      }
      if (!paths.length) continue;
      const path = paths.sort((left, right) => scorePath(right, actor, config) - scorePath(left, actor, config))[0];
      const activePath = path.slice();
      const ids = new Set(activePath.map((card) => card.id));
      actor.hand = actor.hand.filter((card) => !ids.has(card.id));
      actor.cardsPlayed += activePath.length;
      let responseUsed = false;
      let interrupted = false;
      const resolved = [];

      for (let index = 0; index < activePath.length; index += 1) {
        const card = activePath[index];
        if (!responseUsed) {
          const response = chooseResponse(responder, card, activePath, index, config);
          if (response?.kind === "refute") {
            responder.hand = responder.hand.filter((item) => item.id !== response.card.id);
            responder.elegance -= 1;
            responder.refute += 1;
            responder.cardsPlayed += 1;
            retireTable(match, config);
            match.table = response.card;
            const gaoReady = config.abBalance ? (responder.flags.gaoCount || 0) < 2 : config.passiveTuning >= 2 ? !responder.flags.gaoGame : responder.flags.gaoRound !== round;
            if (responder.poet === "高适" && gaoReady && (config.passiveTuning < 5 || config.passiveTuning >= 8 || Engine.effectFamily(response.card) === "edge")) {
              if (config.abBalance) responder.flags.gaoCount = (responder.flags.gaoCount || 0) + 1;
              else if (config.passiveTuning >= 2) responder.flags.gaoGame = true;
              else responder.flags.gaoRound = round;
              damage(actor, config.abBalance ? 2 : 1);
            }
            const liReady = config.passiveTuning >= 2 ? !actor.flags.liGame : actor.flags.liRound !== round;
            if (actor.poet === "李清照" && liReady && actor.hand.length < 7) {
              if (config.passiveTuning >= 2) actor.flags.liGame = true;
              else actor.flags.liRound = round;
              if (config.passiveTuning >= 3) {
                actor.discard.push(card);
                draw(actor, 1);
                if (config.passiveTuning >= 5) actor.guard = Math.min(3, actor.guard + 1);
                if (config.passiveTuning >= 8) actor.elegance = Math.min(2, actor.elegance + 1);
                if (config.abBalance) actor.heart = Math.min(12, actor.heart + 2);
              } else actor.hand.push(card);
            } else actor.discard.push(card);
            for (const queued of activePath.slice(index + 1)) {
              if (actor.hand.length < 7) actor.hand.push(queued);
              else actor.discard.push(queued);
            }
            responseUsed = true;
            interrupted = true;
            break;
          }
          if (response?.kind === "harmony") {
            responder.hand = responder.hand.filter((item) => item.id !== response.card.id);
            responder.harmony += 1;
            responder.cardsPlayed += 1;
            applyEffect(responder, actor, response.card, turn, true);
            claimTopic(match, 1 - actorIndex, response.card);
            responder.discard.push(response.card);
            if (responder.formStyle === "response" && !responder.flags.formHarmony) {
              responder.flags.formHarmony = true;
              draw(responder, 1);
            }
            const suReady = config.passiveTuning >= 2 ? !responder.flags.suGame : responder.flags.suRound !== round;
            if (responder.poet === "苏轼" && config.passiveTuning >= 6) {
              if (responder.flags.suRound !== round) {
                responder.flags.suRound = round;
                responder.guard = Math.min(3, responder.guard + 1);
              }
              if (!responder.flags.suGame) {
                responder.flags.suGame = true;
                draw(responder, 1);
                if (config.abBalance) responder.heart = Math.min(12, responder.heart + 1);
              }
            } else if (responder.poet === "苏轼" && suReady) {
              if (config.passiveTuning >= 2) responder.flags.suGame = true;
              else responder.flags.suRound = round;
              if (config.passiveTuning >= 5) draw(responder, 1);
              else if (config.passiveTuning >= 3) responder.guard = Math.min(3, responder.guard + 1);
              else draw(responder, 1);
            }
            responseUsed = true;
          }
        }

        const previous = resolved.at(-1);
        applyEffect(actor, responder, card, turn, false);
        if (actor.poet === "贾岛" && previous && Engine.linkedPair(previous, card) && actor.flags.jiaTurn !== turn.id) {
          actor.flags.jiaTurn = turn.id;
          damage(responder, config.passiveTuning >= 8 ? 2 : config.passiveTuning >= 5 ? 1 : config.passiveTuning >= 2 ? 2 : 1);
        }
        claimTopic(match, actorIndex, card);
        retireTable(match, config);
        match.table = card;
        resolved.push(card);
        match.cardsResolved += 1;
        if (config.poemScroll) advancePoemScroll(actor, responder, card);
        if (config.autoFourth && activePath.length === 3 && index === 2 && Engine.isOpeningTriplet(resolved)) {
          const extracted = Engine.extractAutoFourth(resolved, actor.hand, actor.deck);
          if (extracted) {
            actor.hand = extracted.hand;
            actor.deck = extracted.deck;
            activePath.push(extracted.card);
            actor.cardsPlayed += 1;
          }
        }
        if (actor.heart <= 0 || responder.heart <= 0) break;
      }

      if (!interrupted && resolved.length >= (config.chainThreshold || 99) && config.chainMomentum) damage(responder, config.chainMomentum);
      if (!interrupted && actor.poet === "李白" && resolved.length >= 3) {
        actor.elegance = Math.min(2, actor.elegance + 1);
        if (config.passiveTuning >= 7) damage(responder, 1);
      }
      const baiEligible = new Set(resolved.map((card) => card.poem)).size >= 2 || (config.passiveTuning >= 5 ? resolved.length >= 3 : config.passiveTuning >= 3 ? resolved.length >= 2 : config.passiveTuning >= 2 && resolved.length >= 3);
      if (!interrupted && actor.poet === "白居易" && baiEligible) {
        const mixed = new Set(resolved.map((card) => card.poem)).size >= 2;
        if (config.passiveTuning >= 7) {
          if (mixed) draw(actor, 1);
          if (config.abBalance && mixed && !actor.flags.baiGuardGame) {
            actor.flags.baiGuardGame = true;
            actor.guard = Math.min(3, actor.guard + 1);
          } else if (!config.abBalance && (config.passiveTuning >= 8 ? resolved.length >= 3 : mixed || resolved.length >= 3)) actor.guard = Math.min(3, actor.guard + 1);
        } else {
          draw(actor, 1);
          if (config.passiveTuning >= 6 ? mixed : config.passiveTuning >= 4) actor.guard = Math.min(3, actor.guard + 1);
        }
      }
      if (!interrupted && config.passiveTuning >= 3 && actor.poet === "贾岛" && resolved.length >= 3 && actor.flags.jiaTurn !== turn.id) damage(responder, config.abBalance ? 2 : 1);
      if (!config.poemScroll && Engine.isCompletePoem(resolved)) completeEffect(actor, responder, resolved[3]);
      if (match.sides.some((side) => side.heart <= 0)) break outer;
    }
    match.topic = Data.allTags[Math.floor(random() * Data.allTags.length)];
  }

  const winner = Engine.winnerByScore(
    { heart: match.sides[0].heart, fullCount: match.sides[0].full, elegance: match.sides[0].elegance },
    { heart: match.sides[1].heart, fullCount: match.sides[1].full, elegance: match.sides[1].elegance },
  );
  return { ...match, winner };
}

function emptyPoetReport() {
  return Object.fromEntries(Data.pools.map((pool) => [pool.poet, { games: 0, wins: 0, losses: 0, draws: 0 }]));
}

function runIteration(config, iterationIndex) {
  seed = 5102026;
  const totals = {
    games: 0, first: 0, second: 0, draws: 0,
    turns: 0, heart: 0, full: 0, fullGames: 0, harmony: 0, refute: 0, topics: 0, cards: 0,
    poets: emptyPoetReport(),
  };
  let matchIndex = 0;
  for (let first = 0; first < Data.pools.length; first += 1) {
    for (let second = 0; second < Data.pools.length; second += 1) {
      if (first === second) continue;
      for (let sample = 0; sample < MATCHES_PER_ORDERED_PAIR; sample += 1) {
        const result = simulateGame(Data.pools[first], Data.pools[second], config, matchIndex++);
        totals.games += 1;
        totals.turns += result.turns;
        totals.cards += result.cardsResolved;
        if (result.sides.some((side) => side.full > 0)) totals.fullGames += 1;
        const firstPoet = result.sides[0].poet;
        const secondPoet = result.sides[1].poet;
        totals.poets[firstPoet].games += 1;
        totals.poets[secondPoet].games += 1;
        if (result.winner === "player") {
          totals.first += 1;
          totals.poets[firstPoet].wins += 1;
          totals.poets[secondPoet].losses += 1;
        } else if (result.winner === "enemy") {
          totals.second += 1;
          totals.poets[secondPoet].wins += 1;
          totals.poets[firstPoet].losses += 1;
        } else {
          totals.draws += 1;
          totals.poets[firstPoet].draws += 1;
          totals.poets[secondPoet].draws += 1;
        }
        for (const side of result.sides) {
          totals.heart += side.heart;
          totals.full += side.full;
          totals.harmony += side.harmony;
          totals.refute += side.refute;
          totals.topics += side.topics;
        }
      }
    }
  }

  const decisive = totals.first + totals.second;
  const averageTurns = totals.turns / totals.games;
  const averageCards = totals.cards / totals.games;
  const report = {
    iteration: iterationIndex + 1,
    rule: config.name,
    games: totals.games,
    averageTurns: +averageTurns.toFixed(2),
    estimatedOnlineMinutes: +(averageTurns * 20 / 60 + averageCards * 3 / 60).toFixed(2),
    estimatedTabletopMinutes: +(averageTurns * 50 / 60 + averageCards * 8 / 60).toFixed(2),
    firstSeatDecisiveWinRate: `${(totals.first / decisive * 100).toFixed(1)}%`,
    drawRate: `${(totals.draws / totals.games * 100).toFixed(1)}%`,
    averageEndingHeart: +(totals.heart / totals.games / 2).toFixed(2),
    averageHarmonyPerPlayer: +(totals.harmony / totals.games / 2).toFixed(2),
    averageRefutePerPlayer: +(totals.refute / totals.games / 2).toFixed(2),
    averageFullPoemsPerPlayer: +(totals.full / totals.games / 2).toFixed(3),
    fullPoemGameRate: `${(totals.fullGames / totals.games * 100).toFixed(1)}%`,
    averageTopicClaimsPerPlayer: +(totals.topics / totals.games / 2).toFixed(2),
  };
  const poets = Object.fromEntries(Object.entries(totals.poets).map(([poet, item]) => {
    const poetDecisive = item.wins + item.losses;
    return [poet, {
      games: item.games,
      decisiveWinRate: poetDecisive ? `${(item.wins / poetDecisive * 100).toFixed(1)}%` : "—",
      drawRate: `${(item.draws / item.games * 100).toFixed(1)}%`,
    }];
  }));
  return { report, poets };
}

const results = ITERATIONS.map(runIteration);
console.log(`诗牌5.10：${ITERATIONS.length}轮 × ${results[0].report.games}局确定性AI模拟`);
console.table(results.map((result) => result.report));
const candidates = results.slice(-2);
for (const candidate of candidates) {
  console.log(`R${candidate.report.iteration} 八诗人胜率（排除平局后的胜率）：`);
  console.table(candidate.poets);
}

function candidateIsHealthy(candidate) {
  const firstRate = Number.parseFloat(candidate.report.firstSeatDecisiveWinRate);
  const fullRate = Number.parseFloat(candidate.report.fullPoemGameRate);
  const poetRates = Object.values(candidate.poets).map((item) => Number.parseFloat(item.decisiveWinRate));
  return candidate.report.games >= 1000
    && firstRate >= 45 && firstRate <= 55
    && fullRate >= 25 && fullRate <= 45
    && candidate.report.estimatedOnlineMinutes >= 4.5 && candidate.report.estimatedOnlineMinutes <= 5.5
    && candidate.report.estimatedTabletopMinutes >= 10 && candidate.report.estimatedTabletopMinutes <= 15
    && poetRates.every((rate) => rate >= 45 && rate <= 55);
}

if (ITERATIONS.length < 14) throw new Error("必须保留R13/R14两组A/B记录。");
const selectedCandidate = candidates.find(candidateIsHealthy);
if (!selectedCandidate) throw new Error("R13/R14均未同时满足成章率、时长与八诗人45–55%胜率目标。");
console.log(`A/B自动选择：R${selectedCandidate.report.iteration}「${selectedCandidate.report.rule}」。`);
