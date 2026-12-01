"use strict";

const assert = require("node:assert/strict");
const Engine = require("../engine.js");

const card = (id, color, accept, lineNo = 1, poem = "测试诗", poet = "测试") => ({
  id, color, accept, lineNo, poem, poet, type: lineNo === 4 ? "attack" : "defense",
});

const table = card("t", "火", ["金", "水"]);
assert.equal(Engine.canConnect(table, card("a", "金", [])), true, "可接色允许承句");
assert.equal(Engine.canConnect(table, card("b", "木", [])), false, "非可接色拒绝承句");

const guideAnchor = card("guide-anchor", "金", ["木", "水"]);
const guideAfter = card("guide-after", "木", ["土"]);
const guideBefore = card("guide-before", "金", ["金"]);
const guideBoth = card("guide-both", "水", ["金"]);
assert.deepEqual(
  Engine.connectionGuide([guideAnchor], guideAfter, null, true),
  { kind: "after", before: false, after: true, candidateColor: "木", headColor: "金", tailAccept: ["木", "水"], candidateAccept: ["土"], freeStart: false },
  "连接引导应标出可接在链尾的诗牌",
);
assert.equal(Engine.connectionGuide([guideAnchor], guideBefore, table, false).kind, "before", "连接引导应标出可接在链首前的诗牌");
assert.equal(Engine.connectionGuide([guideAnchor], guideBoth, null, true).kind, "both", "两向均合法时应标出双向连接");
assert.equal(Engine.connectionGuide([], card("free", "土", []), table, true).kind, "after", "自由起句仍应显示当前可选");
assert.equal(Engine.connectionGuide([guideAnchor], guideAnchor, null, true).kind, "none", "已选诗牌不应重复进入引导");

assert.equal(Engine.isCounter(card("c", "水", []), table), true, "水克火");
assert.equal(Engine.canRefute(card("c", "水", []), table, 1), true, "花1雅兴可驳");
assert.equal(Engine.canRefute(card("c", "水", []), table, 0), false, "无雅兴不可驳");
assert.equal(Engine.canHarmony(card("h", "火", []), table), true, "同色可以和");

const full = [
  card("1", "金", ["木"], 1),
  card("2", "木", ["水"], 2),
  card("3", "水", ["火"], 3),
  card("4", "火", ["金"], 4),
];
assert.equal(Engine.analyzeChain(full, null, true).ok, true, "同诗一至四句允许进入第四格");
assert.equal(Engine.analyzeChain([...full.slice(0, 3), { ...full[3], poem: "另一首" }], null, true).ok, false, "普通混诗链不能出第四张");
assert.equal(Engine.canRefute(card("x", "水", []), full[3], 2), false, "第四句落笔成章不可驳");
for (const target of full.slice(0, 3)) {
  const counterColor = Object.entries(Engine.COUNTERS).find(([, beaten]) => beaten === target.color)[0];
  assert.equal(Engine.canRefute(card(`counter-${target.lineNo}`, counterColor, []), target, 1), true, `第${target.lineNo}句应保留驳句窗口`);
}
assert.equal(Engine.isOpeningTriplet(full.slice(0, 3)), true, "同诗一至三句构成引章前提");
assert.equal(Engine.analyzeChain(full.slice(0, 3), null, true).openingTriplet, true, "连携分析应标记引章意图");
assert.equal(Engine.isOpeningTriplet([full[0], full[1], { ...full[2], poem: "另一首" }]), false, "混诗三句不能引章");
assert.deepEqual(
  Engine.locateAutoFourth(full.slice(0, 3), [{ ...full[3], id: "hand-fourth" }], [{ ...full[3], id: "deck-fourth" }]),
  { zone: "hand", index: 0, card: { ...full[3], id: "hand-fourth" } },
  "引章应优先使用手牌中的第四句",
);
assert.equal(Engine.locateAutoFourth(full.slice(0, 3), [], [{ ...full[3], id: "deck-fourth" }]).zone, "deck", "手中没有时可从诗囊引出第四句");
assert.equal(Engine.locateAutoFourth(full.slice(0, 3), [], []), null, "第四句在弃牌等区域时不能引章");
assert.equal(Engine.locateAutoFourth(full.slice(0, 3), [], [{ ...full[3], poet: "另一诗人" }]), null, "同名诗但诗人不同不能被错误引章");
const sourceHand = [{ ...full[3], id: "extract-fourth" }, card("spare", "木", [])];
const extractedFourth = Engine.extractAutoFourth(full.slice(0, 3), sourceHand, []);
assert.equal(extractedFourth.card.id, "extract-fourth", "应提取正确的第四句");
assert.deepEqual(extractedFourth.hand.map((item) => item.id), ["spare"], "提取后新手牌应移除第四句");
assert.equal(sourceHand.length, 2, "纯规则提取不得原地修改调用方手牌");

assert.deepEqual(Engine.validateTalents({ edge: 1, guard: 1, harmony: 1 }).ok, true, "三点加点合法");
assert.deepEqual(Engine.validateTalents({ edge: 3, guard: 0, harmony: 0 }).ok, false, "单项不能超过两点");

assert.deepEqual(
  Engine.applyDamage({ heart: 12, guard: 2 }, 4),
  { heart: 10, guard: 0, blocked: 2, lost: 2, defeated: false },
  "风骨先承伤",
);

assert.equal(Engine.enumeratePaths(full, null, true).some((path) => path.length === 4), true, "路径搜索能找到完整诗");
assert.deepEqual(
  Engine.fullPoemEffects({ type: "attack", full: { ops: [{ type: "attack" }, { type: "pierce" }, { type: "draw" }] } }),
  [{ family: "edge", value: 2 }, { family: "inspire", value: 1 }],
  "整诗绝技保留旧类型但归一化为至多两类奖励",
);
assert.equal(Engine.winnerByScore({ heart: 7, fullCount: 1, elegance: 0 }, { heart: 7, fullCount: 0, elegance: 2 }), "player", "同文心先比成诗");

console.log("诗牌5.10规则测试：全部通过");
