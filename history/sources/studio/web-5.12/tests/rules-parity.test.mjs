import assert from "node:assert/strict";
import { loadEngine, testReporter } from "./test-helpers.mjs";

const Engine = loadEngine();
const report = testReporter("5.12连句纯规则镜像与4.7同一性");

const CHAIN_CAP = 4;

function referenceCanConnect(left, right) {
  return Array.isArray(left.accept) && left.accept.includes(right.color);
}

function referenceIsCompletePoem(cards) {
  if (cards.length === 0) return false;
  const first = cards[0];
  const samePoem = cards.every((card) => card.poem === first.poem && card.poet === first.poet);
  const numbers = cards.map((card) => card.lineNo).sort((a, b) => a - b);
  return samePoem
    && cards.length === first.maxLine
    && numbers[0] === 1
    && numbers[numbers.length - 1] === first.maxLine;
}

function referenceSortedPoem(cards) {
  return [...cards].sort((left, right) => left.lineNo - right.lineNo);
}

function referenceFindColorChain(cards) {
  if (cards.length <= 1) return cards;
  if (referenceIsCompletePoem(cards)) {
    const ordered = referenceSortedPoem(cards);
    if (ordered.every((card, index) => index === ordered.length - 1 || referenceCanConnect(card, ordered[index + 1]))) {
      return ordered;
    }
  }
  let result = null;
  function dfs(path, rest) {
    if (result) return;
    if (rest.length === 0) {
      result = path;
      return;
    }
    const last = path[path.length - 1];
    for (let index = 0; index < rest.length; index += 1) {
      if (referenceCanConnect(last, rest[index])) {
        dfs([...path, rest[index]], [...rest.slice(0, index), ...rest.slice(index + 1)]);
      }
    }
  }
  for (let index = 0; index < cards.length; index += 1) {
    dfs([cards[index]], [...cards.slice(0, index), ...cards.slice(index + 1)]);
  }
  return result;
}

function referenceAnalyzeCards(cards) {
  if (cards.length === 0) return { ok: false, cards, message: "未选择" };
  if (cards.length > CHAIN_CAP) {
    return { ok: false, cards, message: `连携上限${CHAIN_CAP}张：一次最多打出${CHAIN_CAP}张牌。` };
  }
  const ordered = referenceFindColorChain(cards);
  if (!ordered) return { ok: false, cards, message: "连携失败：选中的牌无法按「可接色 → 自身色」连成一条链。" };
  const complete = referenceIsCompletePoem(ordered);
  const chain = ordered.map((card) => card.color).join(" → ");
  return {
    ok: true,
    cards: ordered,
    complete,
    message: complete
      ? `整诗！颜色链：${chain}`
      : cards.length > 1
        ? `连携成立：${chain}`
        : `单句出牌：${cards[0].color}`,
  };
}

function card(id, lineNo, color, accept, poem = "静夜思", poet = "李白", maxLine = 4) {
  return { id, lineNo, color, accept, poem, poet, maxLine };
}

function ids(cards) {
  return cards ? Array.from(cards, (item) => item.id) : null;
}

function normalizedAnalysis(result) {
  return {
    ok: result.ok,
    complete: result.complete,
    cards: ids(result.cards),
    message: result.message,
  };
}

function permutations(items) {
  if (items.length <= 1) return [items.slice()];
  const output = [];
  items.forEach((item, index) => {
    for (const rest of permutations([...items.slice(0, index), ...items.slice(index + 1)])) output.push([item, ...rest]);
  });
  return output;
}

const line1 = card("l1", 1, "金", ["水"]);
const line2 = card("l2", 2, "水", ["木"]);
const line3 = card("l3", 3, "木", ["火"]);
const line4 = card("l4", 4, "火", []);

report.test("引擎导出四个4.7纯规则函数", () => {
  for (const name of ["canConnect", "isCompletePoem", "findColorChain", "analyzeCards"]) {
    assert.equal(typeof Engine[name], "function", `engine.js 缺少 ${name}`);
  }
});

report.test("连携、护甲和手牌三项硬上限仍为4/15/7", () => {
  assert.equal(Engine.CHAIN_CAP, 4);
  assert.equal(Engine.ARMOR_CAP, 15);
  assert.equal(Engine.HAND_CAP_DEF, 7);
});

report.test("连接只看前牌accept是否包含后牌color", () => {
  assert.equal(Engine.canConnect(line1, line2), true);
  assert.equal(Engine.canConnect(line1, line3), false);
  assert.equal(Engine.canConnect({ accept: "水" }, line2), false);
  assert.equal(Engine.canConnect({ accept: ["水", "木"] }, line3), true);
});

report.test("单句永远可出，空选择与5张连携按4.7文案拒绝", () => {
  assert.deepEqual(normalizedAnalysis(Engine.analyzeCards([line3])), normalizedAnalysis(referenceAnalyzeCards([line3])));
  assert.deepEqual(normalizedAnalysis(Engine.analyzeCards([])), normalizedAnalysis(referenceAnalyzeCards([])));
  const fifth = card("l5", 1, "土", ["金"], "别诗");
  assert.deepEqual(
    normalizedAnalysis(Engine.analyzeCards([line1, line2, line3, line4, fifth])),
    normalizedAnalysis(referenceAnalyzeCards([line1, line2, line3, line4, fifth])),
  );
});

report.test("选择顺序不重要，4.7会自动搜索可接的排列", () => {
  for (const sequence of permutations([line1, line2, line3, line4])) {
    const expected = referenceAnalyzeCards(sequence);
    const actual = Engine.analyzeCards(sequence);
    assert.deepEqual(normalizedAnalysis(actual), normalizedAnalysis(expected));
  }
});

report.test("整诗仍要求同诗人同诗且张数等于maxLine", () => {
  assert.equal(Engine.isCompletePoem([line1, line2, line3, line4]), true);
  assert.equal(Engine.isCompletePoem([line1, line2, line3]), false);
  assert.equal(Engine.isCompletePoem([line1, line2, line3, { ...line4, poet: "杜甫" }]), false);
  assert.equal(Engine.isCompletePoem([line1, line2, line3, { ...line4, poem: "别诗" }]), false);
});

report.test("保留4.7整诗判定的边界语义，不擅自收紧重复中间句", () => {
  const duplicateMiddle = [line1, { ...line1, id: "dup2" }, { ...line1, id: "dup3" }, line4];
  assert.equal(referenceIsCompletePoem(duplicateMiddle), true);
  assert.equal(Engine.isCompletePoem(duplicateMiddle), true);
});

report.test("完整诗优先按句序排列，再验证颜色链", () => {
  const shuffled = [line3, line1, line4, line2];
  assert.deepEqual(ids(Engine.findColorChain(shuffled)), ["l1", "l2", "l3", "l4"]);
  assert.equal(Engine.analyzeCards(shuffled).complete, true);
});

report.test("跨诗连携及无解连携与4.7参考算法逐例一致", () => {
  const cards = [
    card("a", 1, "火", ["土"], "甲诗"),
    card("b", 3, "土", ["金", "水"], "乙诗", "杜甫"),
    card("c", 2, "水", ["木"], "甲诗"),
    card("d", 4, "金", ["火"], "丙诗", "王维"),
  ];
  for (let mask = 1; mask < (1 << cards.length); mask += 1) {
    const subset = cards.filter((_, index) => mask & (1 << index));
    for (const sequence of permutations(subset)) {
      assert.deepEqual(
        normalizedAnalysis(Engine.analyzeCards(sequence)),
        normalizedAnalysis(referenceAnalyzeCards(sequence)),
      );
    }
  }
});

report.test("伤害仍严格按护甲→牌库顶→手牌首结算", () => {
  const target = {
    armor: 2,
    deck: [{ id: "deck-1" }, { id: "deck-2" }],
    hand: [{ id: "hand-1" }, { id: "hand-2" }],
    grave: [],
  };
  assert.deepEqual(
    JSON.parse(JSON.stringify(Engine.damage(target, 5))),
    { blocked: 2, deckLost: 2, handLost: 1 },
  );
  assert.equal(target.armor, 0);
  assert.deepEqual(target.deck, []);
  assert.deepEqual(target.hand.map((item) => item.id), ["hand-2"]);
  assert.deepEqual(target.grave.map((item) => item.id), ["deck-1", "deck-2", "hand-1"]);
});

report.test("轻装锐气仍按少携一诗+4甲，牌库仍每诗4张", () => {
  const stats = { initHand: 5, drawPerTurn: 2, maxPoems: 4, handCap: 7 };
  const two = Engine.newPlayer("测试", "李白", ["静夜思", "望庐山瀑布"], stats, "翰林谪仙");
  const three = Engine.newPlayer("测试", "李白", ["静夜思", "望庐山瀑布", "早发白帝城"], stats, "翰林谪仙");
  const four = Engine.newPlayer("测试", "李白", ["静夜思", "望庐山瀑布", "早发白帝城", "赠汪伦"], stats, "翰林谪仙");
  assert.deepEqual([two.armor, three.armor, four.armor], [8, 4, 0]);
  assert.deepEqual([two.deck.length, three.deck.length, four.deck.length], [8, 12, 16]);
});

report.test("抽牌受形态手牌上限约束且从牌库顶shift", () => {
  const player = {
    stats: { handCap: 2 },
    hand: [{ id: "held" }],
    deck: [{ id: "top" }, { id: "bottom" }],
  };
  assert.equal(Engine.draw(player, 9), 1);
  assert.deepEqual(player.hand.map((item) => item.id), ["held", "top"]);
  assert.deepEqual(player.deck.map((item) => item.id), ["bottom"]);
});

report.done();
