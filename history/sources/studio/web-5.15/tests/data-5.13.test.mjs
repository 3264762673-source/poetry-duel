import assert from "node:assert/strict";
import { loadBrowserData, loadEngine, plain, testReporter } from "./test-helpers.mjs";

const Engine = loadEngine();
const { data, rules } = loadBrowserData();
const report = testReporter("5.15 数据常量、字段与四诗十六张构筑");

report.test("规则常量完整标记为5.15标准竞技制", () => {
  assert.equal(data.version, "5.15");
  assert.equal(rules.version, "5.15");
  assert.equal(Engine.version, "5.15");
  assert.equal(rules.schemaVersion, "5.15-card-schema-1");
  assert.deepEqual(
    {
      chainCap: rules.chainCap,
      armorCap: rules.armorCap,
      heartMax: rules.heartMax,
      handCap: rules.defaultHandCap,
      verseSlotMax: rules.verseSlotMax,
      roundLimit: rules.roundLimit,
      deckPoems: rules.minPoems,
      deckSize: rules.deckSize,
      chapterWinCount: rules.chapterWinCount,
    },
    {
      chainCap: 4,
      armorCap: 6,
      heartMax: 18,
      handCap: 8,
      verseSlotMax: 6,
      roundLimit: 6,
      deckPoems: 4,
      deckSize: 16,
      chapterWinCount: 2,
    },
  );
  assert.equal(rules.minPoems, rules.maxPoems);
  assert.equal(Engine.DECK_POEMS, 4);
  assert.equal(Engine.DECK_SIZE, 16);
  assert.equal(Engine.CHAPTER_WIN_COUNT, 2);
  assert.equal(rules.libraryPoems, 6);
  assert.equal(rules.librarySize, 24);
  assert.deepEqual(plain(rules.introFetch), { atUniqueLines: 3, amount: 1, destination: "hand", autoPlay: false });
  assert.deepEqual(plain(rules.chapterResolution), { atUniqueLines: 4, resolveOnce: true, simultaneousTerminalCheck: true });
});

report.test("竞技属性固定为起手6、每轮2抽、四诗、手牌上限8", () => {
  assert.deepEqual(data.stats.defaults, {
    initHand: 6,
    drawPerTurn: 2,
    maxPoems: 4,
    handCap: 8,
  });
  assert.equal(rules.heroPoints, 0);
  for (const pool of data.pools) {
    for (const hero of pool.heroes) {
      assert.deepEqual(hero.base, data.stats.defaults, `${pool.poet}/${hero.id} 不应改写竞技属性`);
    }
  }
});

report.test("卡池保留六位诗人、十八形态、七十二首诗与二百八十八句", () => {
  assert.deepEqual(data.counts, { poets: 6, heroForms: 18, poems: 72, cards: 288 });
  assert.equal(new Set(data.pools.map((pool) => pool.poet)).size, 6);
  for (const pool of data.pools) {
    assert.equal(pool.heroes.length, 3, `${pool.poet} 应有三个形态`);
    assert.equal(pool.poems.length, 12, `${pool.poet} 应有十二首诗`);
    for (const poem of pool.poems) {
      assert.equal(poem.cards.length, 4, `${pool.poet}《${poem.title}》必须是完整四句诗组`);
      assert.equal(new Set(poem.cards.map((card) => card.verse)).size, 4);
      assert.equal(poem.moduleId, `${pool.poet}|${poem.title}`);
      assert.equal(poem.moduleSize, 4);
      assert.ok(["starter", "core", "advanced"].includes(poem.learningTier));
      assert.ok([1, 2, 3].includes(poem.complexity));
      assert.equal(poem.full.resolveOnce, true);
      poem.cards.forEach((card, index) => {
        assert.equal(card.cardRole, ["起势", "承接", "转机", "合章"][index]);
        assert.equal(card.timing, "出句时");
        assert.equal(card.complexity, poem.complexity);
      });
    }
  }
});

report.test("任选四首诗只生成16张，且每首恰好四张", () => {
  for (const pool of data.pools) {
    const titles = pool.poems.slice(0, 4).map((poem) => poem.title);
    const deck = Engine.makeDeck(pool.poet, titles);
    assert.equal(deck.length, 16, `${pool.poet} 的标准卡组必须是16张`);
    assert.equal(new Set(deck.map((card) => card.id)).size, 16);
    assert.deepEqual([...new Set(deck.map((card) => card.poem))].sort(), [...titles].sort());
    for (const title of titles) {
      assert.equal(deck.filter((card) => card.poem === title).length, 4, `《${title}》必须完整入组`);
    }
  }
});

report.test("newPlayer拒绝用调用方stats篡改固定竞技数值", () => {
  const pool = data.pools[0];
  const titles = pool.poems.slice(0, 4).map((poem) => poem.title);
  const player = Engine.newPlayer(
    "测试方",
    pool.poet,
    titles,
    { initHand: 99, drawPerTurn: 99, maxPoems: 1, handCap: 99 },
    pool.heroes[0].id,
  );
  assert.deepEqual(plain(player.stats), data.stats.defaults);
  assert.deepEqual(plain(player.selectedPoems), titles);
  assert.equal(player.deck.length, 16);
  assert.equal(player.heart, 18);
  assert.equal(Object.keys(player.manuscripts).length, 4);
});

report.done();
