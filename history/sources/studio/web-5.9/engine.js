/*
 * 诗牌 5.9「诗脉压句」纯规则引擎。
 *
 * 浏览器：window.POEM59_ENGINE
 * Node：   const Engine = require('./engine.js')
 *
 * 本文件不读取 DOM、不使用随机数，也不修改传入的牌或角色对象。
 */
(function poem59Umd(root, factory) {
  "use strict";

  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.POEM59_ENGINE = api;
}(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function poem59Factory() {
  "use strict";

  const RULES = Object.freeze({
    maxHp: 15,
    maxGuard: 3,
    initialHand: 6,
    drawPerTurn: 2,
    handCap: 7,
    chainCap: 4,
    roundCap: 6,
  });

  const EFFECT_FAMILIES = Object.freeze({
    edge: Object.freeze({ id: "edge", name: "锋", description: "本回合伤害增加" }),
    guard: Object.freeze({ id: "guard", name: "守", description: "获得护盾" }),
    inspire: Object.freeze({ id: "inspire", name: "灵", description: "立即抽牌" }),
    heal: Object.freeze({ id: "heal", name: "愈", description: "恢复生命" }),
  });

  const EFFECT_TYPE_TO_FAMILY = Object.freeze({
    attack: "edge",
    pierce: "edge",
    chainatk: "edge",
    shred: "edge",
    edge: "edge",

    defense: "guard",
    shield: "guard",
    guard: "guard",

    draw: "inspire",
    seek: "inspire",
    inspire: "inspire",

    mend: "heal",
    healing: "heal",
    heal: "heal",
  });

  const POET_PASSIVES = Object.freeze({
    李白: Object.freeze({ name: "酒剑豪情", description: "连出4张时，额外伤害+2。" }),
    杜甫: Object.freeze({ name: "广厦沉吟", description: "每回合第一次触发守，额外获得1护盾。" }),
    王维: Object.freeze({ name: "行到水穷", description: "每局第一次无牌可接时，免弃牌与失去生命。" }),
    白居易: Object.freeze({ name: "歌行流转", description: "一次连牌包含至少两首诗时，额外抽1张。" }),
    贾岛: Object.freeze({ name: "一字推敲", description: "联句或成诗奖励额外+1。" }),
    高适: Object.freeze({ name: "边塞铁马", description: "连出至少2张且含锋时，额外伤害+1。" }),
  });

  function numeric(value, fallback = 0) {
    const result = Number(value);
    return Number.isFinite(result) ? result : fallback;
  }

  function nonNegative(value, fallback = 0) {
    return Math.max(0, numeric(value, fallback));
  }

  function normalizedCap(value) {
    return Math.max(1, Math.min(RULES.chainCap, Math.floor(numeric(value, RULES.chainCap))));
  }

  function cardType(cardOrType) {
    if (typeof cardOrType === "string") return cardOrType;
    return cardOrType && (cardOrType.type || cardOrType.effect || cardOrType.effectType);
  }

  /** 将5.8效果归并为5.9的 edge | guard | inspire | heal 四类。 */
  function effectFamily(cardOrType) {
    return EFFECT_TYPE_TO_FAMILY[cardType(cardOrType)] || null;
  }

  function lineNumber(card) {
    return numeric(card && (card.lineNo ?? card.line ?? card.order), 0);
  }

  function isFourth(card) {
    return Boolean(card && (card.isFourth === true || lineNumber(card) === 4));
  }

  /** 基础效果均为1；第四句点睛后为2。旧卡面value不会影响5.9数值。 */
  function effectValue(card) {
    return isFourth(card) ? 2 : 1;
  }

  function cardColor(card) {
    return card && (card.color ?? card.attribute ?? card.suit);
  }

  function acceptedColors(card) {
    if (!card) return [];
    const accepts = card.accept ?? card.accepts ?? card.nextColors;
    return Array.isArray(accepts) ? accepts : [];
  }

  /** freeStart只豁免第一张；连牌中的后续牌始终需要正常连接。 */
  function canConnect(tableCard, nextCard, freeStart = false) {
    if (!nextCard || typeof nextCard !== "object") return false;
    if (freeStart || !tableCard) return true;
    const color = cardColor(nextCard);
    return color != null && acceptedColors(tableCard).includes(color);
  }

  function poemName(card) {
    return card && (card.poem ?? card.poemTitle ?? card.title);
  }

  function poemIdentity(card) {
    const name = poemName(card);
    if (!name) return null;
    return `${card.poet || ""}\u0000${name}`;
  }

  function samePoem(left, right) {
    const leftKey = poemIdentity(left);
    return leftKey != null && leftKey === poemIdentity(right);
  }

  function isLinkedPair(left, right) {
    return samePoem(left, right) && lineNumber(right) === lineNumber(left) + 1;
  }

  function isCompletePoem(cards) {
    if (!Array.isArray(cards) || cards.length !== 4) return false;
    return cards.every((card, index) => samePoem(cards[0], card) && lineNumber(card) === index + 1);
  }

  function fullSkillName(card) {
    if (!card) return "";
    return card.fullName || (card.full && card.full.name) || "整诗";
  }

  function chainFailure(reason, message, index, cards, cap) {
    return {
      ok: false,
      reason,
      message,
      index,
      length: Array.isArray(cards) ? cards.length : 0,
      cap,
      cards: Array.isArray(cards) ? cards.slice() : [],
      first: Array.isArray(cards) && cards.length ? cards[0] : null,
      last: Array.isArray(cards) && cards.length ? cards[cards.length - 1] : null,
    };
  }

  /**
   * 按传入顺序验证一条连牌。不会自动重排。
   * analyzeChain(cards, tableCard, freeStart, cap)
   */
  function analyzeChain(cards, tableCard = null, freeStart = false, cap = RULES.chainCap) {
    const limit = normalizedCap(cap);
    if (!Array.isArray(cards) || cards.length === 0) {
      return chainFailure("empty", "至少打出一张诗牌。", -1, cards, limit);
    }
    if (cards.length > limit) {
      return chainFailure("cap", `一次最多连出${limit}张。`, limit, cards, limit);
    }

    const seenObjects = new Set();
    const seenIds = new Set();
    for (let index = 0; index < cards.length; index += 1) {
      const card = cards[index];
      if (!card || typeof card !== "object") {
        return chainFailure("invalid-card", "连牌中含有无效卡牌。", index, cards, limit);
      }
      if (seenObjects.has(card) || (card.id != null && seenIds.has(card.id))) {
        return chainFailure("duplicate", "同一张牌不能在一次连牌中重复使用。", index, cards, limit);
      }
      seenObjects.add(card);
      if (card.id != null) seenIds.add(card.id);

      if (index === 0) {
        if (!canConnect(tableCard, card, freeStart)) {
          return chainFailure("first-link", "第一张没有接上公共诗脉。", index, cards, limit);
        }
      } else if (!canConnect(cards[index - 1], card, false)) {
        return chainFailure("inner-link", `第${index + 1}张没有接上前一句。`, index, cards, limit);
      }
    }

    return {
      ok: true,
      reason: "ok",
      message: cards.length > 1 ? `连出${cards.length}张。` : "接句成立。",
      index: -1,
      length: cards.length,
      cap: limit,
      cards: cards.slice(),
      first: cards[0],
      last: cards[cards.length - 1],
    };
  }

  function passiveDamage(poet, cards, context) {
    switch (poet) {
      case "李白": return cards.length === 4 ? 2 : 0;
      case "贾岛": return context.chainBonus > 0 ? 1 : 0;
      case "高适": return cards.length >= 2 && context.edge > 0 ? 1 : 0;
      default: return 0;
    }
  }

  /**
   * 计算一次合法连牌的纯数值，不修改玩家状态。
   * 返回字段是app.js的稳定对接契约。
   */
  function calculateTurn(cards, poet) {
    if (!Array.isArray(cards)) throw new TypeError("calculateTurn(cards, poet) 的cards必须是数组。");
    if (cards.length > RULES.chainCap) throw new RangeError(`一次最多连出${RULES.chainCap}张。`);

    let edge = 0;
    let guard = 0;
    let draw = 0;
    let heal = 0;
    for (const card of cards) {
      const value = effectValue(card);
      switch (effectFamily(card)) {
        case "edge": edge += value; break;
        case "guard": guard += value; break;
        case "inspire": draw += value; break;
        case "heal": heal += value; break;
        default: break;
      }
    }

    const linked = cards.some((card, index) => index > 0 && isLinkedPair(cards[index - 1], card));
    const complete = isCompletePoem(cards);
    const chainBonus = complete ? 2 : (linked ? 1 : 0);
    const poem = poet || (cards[0] && cards[0].poet) || "";
    const mixedPoems = new Set(cards.map(poemIdentity).filter(Boolean)).size >= 2;
    const passiveBonus = passiveDamage(poem, cards, { edge, chainBonus, linked, complete, mixedPoems });

    if (poem === "杜甫" && guard > 0) guard += 1;
    if (poem === "白居易" && mixedPoems) draw += 1;

    const base = cards.length;
    return {
      base,
      edge,
      chainBonus,
      passiveBonus,
      totalDamage: base + edge + chainBonus + passiveBonus,
      guard,
      draw,
      heal,
      linked,
      complete,
      fullName: complete ? fullSkillName(cards[0]) : "",
      mixedPoems,
    };
  }

  /** 对外提供六位诗人一致的伤害查询接口；非伤害型诗人返回0。 */
  function poetPassiveDamage(poet, cards) {
    return calculateTurn(cards, poet).passiveBonus;
  }

  /**
   * 护盾先承伤，再扣生命。函数不修改target。
   * applyDamage({ hp, guard }, damage)
   * applyDamage(hp, guard, damage) 也可用于线下数值测试。
   */
  function applyDamage(targetOrHp, damageOrGuard, optionalDamage) {
    const objectInput = targetOrHp != null && typeof targetOrHp === "object";
    const source = objectInput
      ? targetOrHp
      : { hp: nonNegative(targetOrHp), guard: nonNegative(damageOrGuard) };
    const damage = nonNegative(objectInput ? damageOrGuard : optionalDamage);
    const hpBefore = nonNegative(source.hp);
    const guardBefore = nonNegative(source.guard ?? source.shield ?? source.armor);
    const blocked = Math.min(guardBefore, damage);
    const guard = guardBefore - blocked;
    const afterGuard = damage - blocked;
    const hpLost = Math.min(hpBefore, afterGuard);
    const hp = hpBefore - hpLost;
    const result = {
      ...source,
      hp,
      guard,
      damage,
      blocked,
      hpLost,
      overkill: Math.max(0, afterGuard - hpLost),
      defeated: hp <= 0,
    };
    if (Object.prototype.hasOwnProperty.call(source, "shield")) result.shield = guard;
    if (Object.prototype.hasOwnProperty.call(source, "armor")) result.armor = guard;
    return result;
  }

  /**
   * 枚举手牌中所有合法的有序路径，包含每条路径的合法前缀。
   * 路径硬上限始终为4；freeStart只作用于路径第一张。
   */
  function findLegalPaths(hand, tableCard = null, freeStart = false, cap = RULES.chainCap) {
    if (!Array.isArray(hand) || hand.length === 0) return [];
    const limit = normalizedCap(cap);
    const paths = [];
    const used = new Array(hand.length).fill(false);

    function visit(path) {
      if (path.length) paths.push(path.slice());
      if (path.length >= limit) return;
      for (let index = 0; index < hand.length; index += 1) {
        if (used[index]) continue;
        const card = hand[index];
        if (!card || typeof card !== "object") continue;
        const previous = path.length ? path[path.length - 1] : tableCard;
        const allowed = path.length
          ? canConnect(previous, card, false)
          : canConnect(previous, card, freeStart);
        if (!allowed) continue;

        // id相同表示同一实体牌，即使手牌数组误放了两个引用也不能重复使用。
        if (card.id != null && path.some((selected) => selected.id === card.id)) continue;
        used[index] = true;
        path.push(card);
        visit(path);
        path.pop();
        used[index] = false;
      }
    }

    visit([]);
    return paths;
  }

  /** 计算无牌可接分支，并涵盖第四句封章及王维的一次免罚被动。 */
  function resolveNoConnect(hand, tableCard, poet = "", wangPassiveAvailable = true) {
    const cards = Array.isArray(hand) ? hand : [];
    const hasLegalCard = cards.some((card) => canConnect(tableCard, card, false));
    if (hasLegalCard || !tableCard) {
      return {
        noConnect: false,
        freeStart: !tableCard,
        discardRequired: false,
        hpLoss: 0,
        passiveUsed: false,
        reason: hasLegalCard ? "legal-card" : "empty-table",
      };
    }
    if (isFourth(tableCard)) {
      return {
        noConnect: true,
        freeStart: true,
        discardRequired: false,
        hpLoss: 0,
        passiveUsed: false,
        reason: "fourth-line",
      };
    }
    if (poet === "王维" && wangPassiveAvailable) {
      return {
        noConnect: true,
        freeStart: true,
        discardRequired: false,
        hpLoss: 0,
        passiveUsed: true,
        reason: "wang-wei-passive",
      };
    }
    return {
      noConnect: true,
      freeStart: true,
      discardRequired: true,
      hpLoss: 1,
      passiveUsed: false,
      reason: "broken-chain",
    };
  }

  return Object.freeze({
    RULES,
    EFFECT_FAMILIES,
    POET_PASSIVES,
    effectFamily,
    effectValue,
    isFourth,
    canConnect,
    analyzeChain,
    calculateTurn,
    poetPassiveDamage,
    applyDamage,
    findLegalPaths,
    resolveNoConnect,
  });
}));
