import assert from "node:assert/strict";
import fs from "node:fs";
import {
  extractInitializer,
  loadBrowserData,
  plain,
  readRoot,
  readTarget,
  rootPath,
  sha256,
  testReporter,
} from "./test-helpers.mjs";

const EXPECTED_DATA_SHA256 = "A7B44416871D5AA90D1E5DB8D6E1683674A26F01888642E36C4A996E8B116AD6";
const report = testReporter("5.12默认卡池与4.7同一性");
const baselineText = readRoot("data/game_data.json");
const baseline = JSON.parse(baselineText);
const { data: exported, rules } = loadBrowserData();
const gameDataSource = readTarget("game-data.js");

function literal(name) {
  return plain(Function(`"use strict"; return (${extractInitializer(gameDataSource, name)});`)());
}

const runtime = {
  wuxing: literal("WUXING"),
  colorHex: literal("colorHex"),
  allTags: literal("ALL_TAGS"),
  fxMeta: literal("FX_META"),
  poetPassives: literal("POET_PASSIVE"),
  statMeta: literal("STAT_META"),
  pools: literal("POOLS"),
};

report.test("4.7基线数据文件本身未被修改", () => {
  assert.equal(sha256(Buffer.from(baselineText, "utf8")), EXPECTED_DATA_SHA256);
  assert.equal(baseline.version, "4.7");
  assert.equal(baseline.source, "诗战4.7·千秋诗宴.html");
});

report.test("5.12明确声明规则源版本为4.7", () => {
  assert.equal(exported.version, "4.7");
  assert.equal(rules.version, "4.7");
});

for (const key of ["wuxing", "colorHex", "allTags", "fxMeta", "poetPassives", "statMeta", "pools"]) {
  report.test(`${key}与4.7逐字段完全一致`, () => {
    assert.deepEqual(runtime[key], plain(baseline[key]));
  });
}

report.test("默认卡池固定为6诗人、18形态、72诗、288句牌", () => {
  const pools = runtime.pools;
  assert.equal(pools.length, 6);
  assert.deepEqual(pools.map((pool) => pool.poet), ["李白", "杜甫", "王维", "白居易", "贾岛", "高适"]);
  assert.equal(pools.reduce((sum, pool) => sum + pool.heroes.length, 0), 18);
  assert.equal(pools.reduce((sum, pool) => sum + pool.poems.length, 0), 72);
  assert.equal(pools.reduce((sum, pool) => sum + pool.poems.reduce((n, poem) => n + poem.cards.length, 0), 0), 288);
  assert.ok(pools.every((pool) => pool.heroes.length === 3 && pool.poems.length === 12));
  assert.ok(pools.every((pool) => pool.poems.every((poem) => poem.cards.length === 4)));
});

report.test("八类句牌效果及数量未改变", () => {
  const counts = {};
  for (const pool of runtime.pools) {
    for (const poem of pool.poems) {
      for (const card of poem.cards) counts[card.type] = (counts[card.type] || 0) + 1;
    }
  }
  assert.deepEqual(counts, {
    draw: 66,
    defense: 53,
    seek: 46,
    mend: 43,
    attack: 45,
    pierce: 21,
    chainatk: 10,
    shred: 4,
  });
});

report.test("五色分布、额外接色与共鸣诗数量未改变", () => {
  const colors = {};
  let extraAcceptCards = 0;
  let resonancePoems = 0;
  for (const pool of runtime.pools) {
    for (const poem of pool.poems) {
      if (poem.full.resonanceTag) resonancePoems += 1;
      for (const card of poem.cards) {
        colors[card.color] = (colors[card.color] || 0) + 1;
        if (card.extraAccept?.length) extraAcceptCards += 1;
      }
    }
  }
  assert.deepEqual(colors, { 金: 52, 水: 59, 土: 64, 火: 53, 木: 60 });
  assert.equal(extraAcceptCards, 31);
  assert.equal(resonancePoems, 39);
});

report.test("三套通用形态数值与3点加点边界未改变", () => {
  const bases = runtime.pools.map((pool) => pool.heroes.map((hero) => plain(hero.base)));
  const expectedBases = [
    { initHand: 6, drawPerTurn: 3, maxPoems: 3, handCap: 7 },
    { initHand: 5, drawPerTurn: 2, maxPoems: 4, handCap: 7 },
    { initHand: 4, drawPerTurn: 1, maxPoems: 4, handCap: 9 },
  ];
  assert.ok(bases.every((poetBases) => JSON.stringify(poetBases) === JSON.stringify(expectedBases)));
  assert.deepEqual(rules, {
    version: "4.7",
    chainCap: 4,
    armorCap: 15,
    defaultHandCap: 7,
    heroPoints: 3,
    minPoems: 2,
    maxPoems: 4,
    lightArmorPerMissingPoem: 4,
  });
  assert.deepEqual(runtime.statMeta.map(({ key, min, max }) => ({ key, min, max })), [
    { key: "initHand", min: 3, max: 7 },
    { key: "drawPerTurn", min: 1, max: 4 },
    { key: "maxPoems", min: 2, max: 4 },
    { key: "handCap", min: 5, max: 9 },
  ]);
});

report.test("规则锁清单数量与实际运行时卡池相符", () => {
  assert.deepEqual(exported.counts, { poets: 6, heroForms: 18, poems: 72, cards: 288 });
  assert.deepEqual(exported.pools.map((pool) => pool.poet), runtime.pools.map((pool) => pool.poet));
});

report.test("没有通过符号链接把5.12数据替换成另一份文件", () => {
  const stat = fs.lstatSync(rootPath("web-5.12", "game-data.js"));
  assert.equal(stat.isSymbolicLink(), false);
});

report.done();
