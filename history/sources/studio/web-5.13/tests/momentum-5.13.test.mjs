import assert from "node:assert/strict";
import { loadEngine, plain, testReporter } from "./test-helpers.mjs";

const Engine = loadEngine();
const report = testReporter("5.13 连句、句势对抗与六轮终局");

report.test("句压严格采用L*(L-1)，四句封顶", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 99].map(Engine.chainPressure), [0, 0, 2, 6, 12, 12]);
});

report.test("句势以净句压相抵：3对1吟破、3对2余2格、4对3吟破", () => {
  const initial = Engine.createMomentumState(1);

  const threeVsOne = Engine.resolveVerseClash(initial, 3, 1, 1);
  assert.equal(threeVsOne.last.basePressure, 6);
  assert.equal(threeVsOne.slots.enemy, 0);
  assert.equal(threeVsOne.last.burst, true);
  assert.equal(threeVsOne.advantage, "player");
  assert.equal(threeVsOne.breaks.player, 1);

  const threeVsTwo = Engine.resolveVerseClash(initial, 3, 2, 1);
  assert.equal(threeVsTwo.last.basePressure, 4);
  assert.equal(threeVsTwo.slots.enemy, 2);
  assert.equal(threeVsTwo.last.burst, false);

  const fourVsThree = Engine.resolveVerseClash(initial, 4, 3, 1);
  assert.equal(fourVsThree.last.basePressure, 6);
  assert.equal(fourVsThree.slots.enemy, 0);
  assert.equal(fourVsThree.last.burst, true);
});

report.test("等长连携进入对峙、累积焦灼并化解既有优势", () => {
  const advantaged = Engine.createMomentumState(3);
  advantaged.advantage = "player";
  const once = Engine.resolveVerseClash(advantaged, 3, 3, 3);
  const twice = Engine.resolveVerseClash(once, 2, 2, 4);
  assert.equal(once.phase, "standoff");
  assert.equal(once.advantage, null);
  assert.equal(once.tension, 1);
  assert.equal(twice.tension, 2);
  assert.equal(twice.standoffRounds, 2);

  const release = Engine.resolveVerseClash(twice, 2, 1, 5);
  assert.equal(release.last.basePressure, 2);
  assert.equal(release.last.pressure, 6, "两层焦灼应为下一次净句压追加4");
  assert.equal(release.slots.enemy, 0);
  assert.equal(release.last.burst, true);
});

report.test("吟破0槽保留到当轮展示，仅在下一轮准备阶段回满", () => {
  const broken = Engine.resolveVerseClash(Engine.createMomentumState(1), 3, 1, 1);
  assert.equal(Engine.normalizeMomentum(broken, 1).slots.enemy, 0);
  const refilled = Engine.refillMomentumSlots(broken, 2);
  assert.equal(refilled.slots.enemy, 6);
  assert.equal(refilled.stage, "opening");
});

report.test("连携倍率温和递增，优势与残局分别追加0.25", () => {
  assert.deepEqual([1, 2, 3, 4].map((length) => Engine.chainMultiplier(length)), [1, 1, 1.25, 1.5]);
  assert.equal(Engine.chainMultiplier(3, { advantage: true }), 1.5);
  assert.equal(Engine.chainMultiplier(3, { stage: "endgame" }), 1.5);
  assert.equal(Engine.chainMultiplier(4, { advantage: true, stage: "endgame" }), 2);
  assert.equal(Engine.scaleOffense(3, 3), 4);
});

report.test("开局/中盘/残局固定落在1-2/3-4/5-6轮", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 9].map(Engine.battleStage), [
    "opening", "opening", "midgame", "midgame", "endgame", "endgame", "endgame",
  ]);
});

report.test("文心独立于牌库与手牌，牌耗尽不败、文心归零才败", () => {
  const player = {
    heart: 18,
    armor: 3,
    deck: [],
    hand: [],
    grave: [],
    damageTaken: 0,
  };
  const result = Engine.damage(player, 5);
  assert.deepEqual(plain(result), { blocked: 3, heartLost: 2, deckLost: 0, handLost: 0 });
  assert.equal(player.heart, 16);
  assert.equal(Engine.isDefeated(player), false);
  player.heart = 0;
  assert.equal(Engine.isDefeated(player), true);
});

report.test("六轮前不终局，第六轮按成章→文心→吟破→伤害→诗稿→句势→护势判定", () => {
  const player = {
    heart: 10,
    armor: 0,
    damageTaken: 2,
    fullDone: [{ title: "甲" }],
    manuscripts: { 甲: { lines: [1, 2, 3, 4] } },
  };
  const enemy = {
    heart: 18,
    armor: 6,
    damageTaken: 9,
    fullDone: [],
    manuscripts: {},
  };
  const momentum = Engine.createMomentumState(6);
  momentum.breaks = { player: 0, enemy: 3 };
  const state = { player, enemy, momentum, round: 5, over: false };

  assert.equal(Engine.finishByRoundLimit(state), false);
  state.round = 6;
  assert.equal(Engine.finishByRoundLimit(state), true);
  assert.equal(state.over, true);
  assert.equal(state.outcome, "win", "成章数是六轮判定的第一顺位");
  assert.equal(state.timedResult.player.chapters, 1);
  assert.equal(state.timedResult.enemy.chapters, 0);
});

report.done();
