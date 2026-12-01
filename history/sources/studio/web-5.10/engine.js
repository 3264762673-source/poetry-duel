/* 诗牌5.10纯规则引擎：浏览器 window.POEM510_ENGINE / Node require。 */
(function poem510Umd(root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.POEM510_ENGINE = api;
}(typeof window !== "undefined" ? window : globalThis, function poem510Factory() {
  "use strict";

  const RULES = Object.freeze({
    maxHeart: 12,
    maxGuard: 3,
    initialElegance: 1,
    maxElegance: 2,
    initialHand: 5,
    drawPerTurn: 1,
    handCap: 7,
    chainCap: 3,
    completeCap: 4,
    autoChapterAt: 3,
    roundCap: 6,
    responsePerTurn: 1,
    talentPoints: 3,
    talentCap: 2,
  });

  const COUNTERS = Object.freeze({ 金: "木", 木: "土", 土: "水", 水: "火", 火: "金" });
  const EFFECT_TYPE_TO_FAMILY = Object.freeze({
    attack: "edge", pierce: "edge", chainatk: "edge", shred: "edge", edge: "edge",
    defense: "guard", shield: "guard", guard: "guard",
    draw: "inspire", seek: "inspire", inspire: "inspire",
    mend: "heal", healing: "heal", heal: "heal",
  });
  const FULL_VALUES = Object.freeze({ edge: 2, guard: 2, inspire: 1, heal: 2 });

  const number = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const colorOf = (card) => card && (card.color ?? card.attribute ?? card.suit);
  const lineOf = (card) => number(card && (card.lineNo ?? card.line ?? card.order), 0);
  const poemOf = (card) => card && (card.poem ?? card.poemTitle ?? card.title);
  const identityOf = (card) => card && poemOf(card) ? `${card.poet || ""}\u0000${poemOf(card)}` : null;
  const acceptedColors = (card) => {
    const value = card && (card.accept ?? card.accepts ?? card.nextColors);
    return Array.isArray(value) ? value : [];
  };

  function effectFamily(cardOrType) {
    const type = typeof cardOrType === "string" ? cardOrType : cardOrType && (cardOrType.type || cardOrType.effectType);
    return EFFECT_TYPE_TO_FAMILY[type] || null;
  }

  function effectValue(card) {
    return lineOf(card) === 4 ? 2 : 1;
  }

  function canConnect(tableCard, nextCard, freeStart = false) {
    if (!nextCard) return false;
    if (freeStart || !tableCard) return true;
    return acceptedColors(tableCard).includes(colorOf(nextCard));
  }

  function samePoem(left, right) {
    return identityOf(left) != null && identityOf(left) === identityOf(right);
  }

  function linkedPair(left, right) {
    return samePoem(left, right) && lineOf(right) === lineOf(left) + 1;
  }

  function isCompletePoem(cards) {
    return Array.isArray(cards) && cards.length === 4
      && cards.every((card, index) => samePoem(cards[0], card) && lineOf(card) === index + 1);
  }

  function isOpeningTriplet(cards) {
    return Array.isArray(cards) && cards.length === 3
      && cards.every((card, index) => samePoem(cards[0], card) && lineOf(card) === index + 1);
  }

  function locateAutoFourth(cards, hand = [], deck = []) {
    if (!isOpeningTriplet(cards)) return null;
    const opening = cards[0];
    for (const [zone, values] of [["hand", hand], ["deck", deck]]) {
      if (!Array.isArray(values)) continue;
      const index = values.findIndex((card) => samePoem(opening, card) && lineOf(card) === 4);
      if (index >= 0) return { zone, index, card: values[index] };
    }
    return null;
  }

  function extractAutoFourth(cards, hand = [], deck = []) {
    const located = locateAutoFourth(cards, hand, deck);
    if (!located) return null;
    const nextHand = Array.isArray(hand) ? hand.slice() : [];
    const nextDeck = Array.isArray(deck) ? deck.slice() : [];
    const source = located.zone === "hand" ? nextHand : nextDeck;
    const [card] = source.splice(located.index, 1);
    return { zone: located.zone, card, hand: nextHand, deck: nextDeck };
  }

  function analyzeChain(cards, tableCard = null, freeStart = false) {
    if (!Array.isArray(cards) || cards.length === 0) return { ok: false, reason: "empty", message: "至少选择一句。" };
    if (cards.length > RULES.completeCap) return { ok: false, reason: "cap", message: "最多连出四句。" };
    if (cards.length === 4 && !isCompletePoem(cards)) return { ok: false, reason: "fourth-not-complete", message: "第四格只为同诗一至四句开放。" };
    const ids = new Set();
    for (let index = 0; index < cards.length; index += 1) {
      const card = cards[index];
      if (!card) return { ok: false, reason: "invalid", index, message: "诗句无效。" };
      if (card.id != null && ids.has(card.id)) return { ok: false, reason: "duplicate", index, message: "同一张牌不能重复。" };
      if (card.id != null) ids.add(card.id);
      if (index === 0 && !canConnect(tableCard, card, freeStart)) return { ok: false, reason: "first-link", index, message: "第一句没有承上公共题句。" };
      if (index > 0 && !canConnect(cards[index - 1], card, false)) return { ok: false, reason: "inner-link", index, message: `第${index + 1}句没有承上前句。` };
    }
    return {
      ok: true,
      reason: "ok",
      cards: cards.slice(),
      length: cards.length,
      complete: isCompletePoem(cards),
      openingTriplet: isOpeningTriplet(cards),
      linked: cards.some((card, index) => index > 0 && linkedPair(cards[index - 1], card)),
      last: cards.at(-1),
    };
  }

  function canExtendChain(cards, nextCard, tableCard = null, freeStart = false) {
    const path = Array.isArray(cards) ? cards : [];
    if (path.length >= RULES.completeCap) return false;
    if (path.length >= RULES.chainCap) return analyzeChain([...path, nextCard], tableCard, freeStart).ok;
    const previous = path.at(-1) || tableCard;
    return canConnect(previous, nextCard, !path.length && freeStart);
  }

  // Pure presentation helper. It reports both legal insertion directions without
  // changing the chain-building rule: the UI still commits cards in click order.
  function connectionGuide(cards, candidate, tableCard = null, freeStart = false) {
    const path = Array.isArray(cards) ? cards : [];
    if (!candidate || path.some((card) => card === candidate || (card?.id != null && card.id === candidate.id))) {
      return { kind: "none", before: false, after: false };
    }
    const after = canExtendChain(path, candidate, tableCard, freeStart);
    const before = path.length > 0 && analyzeChain([candidate, ...path], tableCard, freeStart).ok;
    const head = path[0] || null;
    const tail = path.at(-1) || tableCard || null;
    return {
      kind: before && after ? "both" : after ? "after" : before ? "before" : "none",
      before,
      after,
      candidateColor: colorOf(candidate),
      headColor: colorOf(head),
      tailAccept: acceptedColors(tail).slice(),
      candidateAccept: acceptedColors(candidate).slice(),
      freeStart: Boolean(!path.length && (freeStart || !tableCard)),
    };
  }

  function isCounter(counterCard, targetCard) {
    return Boolean(counterCard && targetCard && COUNTERS[colorOf(counterCard)] === colorOf(targetCard));
  }

  function canHarmony(responseCard, targetCard, responseUsed = false) {
    return !responseUsed && Boolean(responseCard && targetCard && colorOf(responseCard) === colorOf(targetCard));
  }

  function canRefute(responseCard, targetCard, elegance, responseUsed = false) {
    return !responseUsed && number(elegance) >= 1 && lineOf(targetCard) !== 4 && isCounter(responseCard, targetCard);
  }

  function validateTalents(talents) {
    const keys = ["edge", "guard", "harmony"];
    const normalized = Object.fromEntries(keys.map((key) => [key, Math.max(0, Math.floor(number(talents && talents[key])))]));
    const total = keys.reduce((sum, key) => sum + normalized[key], 0);
    return {
      ok: total === RULES.talentPoints && keys.every((key) => normalized[key] <= RULES.talentCap),
      total,
      talents: normalized,
    };
  }

  function verseEffect(card) {
    const family = effectFamily(card);
    const value = effectValue(card);
    return {
      family,
      edge: family === "edge" ? value : 0,
      guard: family === "guard" ? value : 0,
      draw: family === "inspire" ? value : 0,
      heal: family === "heal" ? value : 0,
    };
  }

  function fullPoemEffects(card) {
    const ops = card && card.full && Array.isArray(card.full.ops) ? card.full.ops : [];
    const unique = [];
    for (const op of ops) {
      const family = effectFamily(op.type);
      if (family && !unique.includes(family)) unique.push(family);
      if (unique.length >= 2) break;
    }
    if (!unique.length) unique.push(effectFamily(card) || "edge");
    return unique.map((family) => ({ family, value: FULL_VALUES[family] }));
  }

  function applyDamage(target, amount) {
    const damage = Math.max(0, number(amount));
    const guardBefore = Math.max(0, number(target && target.guard));
    const heartBefore = Math.max(0, number(target && target.heart));
    const blocked = Math.min(guardBefore, damage);
    const lost = Math.min(heartBefore, damage - blocked);
    return {
      ...(target || {}),
      guard: guardBefore - blocked,
      heart: heartBefore - lost,
      blocked,
      lost,
      defeated: heartBefore - lost <= 0,
    };
  }

  function enumeratePaths(hand, tableCard = null, freeStart = false) {
    if (!Array.isArray(hand)) return [];
    const results = [];
    const used = new Set();
    const walk = (path) => {
      if (path.length) results.push(path.slice());
      for (let index = 0; index < hand.length; index += 1) {
        if (used.has(index) || !canExtendChain(path, hand[index], tableCard, freeStart)) continue;
        used.add(index);
        path.push(hand[index]);
        walk(path);
        path.pop();
        used.delete(index);
      }
    };
    walk([]);
    return results;
  }

  function winnerByScore(player, enemy) {
    const tuple = (side) => [number(side.heart), number(side.fullCount), number(side.elegance)];
    const left = tuple(player);
    const right = tuple(enemy);
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] > right[index]) return "player";
      if (left[index] < right[index]) return "enemy";
    }
    return "draw";
  }

  return Object.freeze({
    RULES, COUNTERS, EFFECT_TYPE_TO_FAMILY,
    colorOf, lineOf, acceptedColors, effectFamily, effectValue,
    canConnect, samePoem, linkedPair, isCompletePoem, isOpeningTriplet, locateAutoFourth, extractAutoFourth, analyzeChain, canExtendChain, connectionGuide,
    isCounter, canHarmony, canRefute, validateTalents, verseEffect, fullPoemEffects,
    applyDamage, enumeratePaths, winnerByScore,
  });
}));
