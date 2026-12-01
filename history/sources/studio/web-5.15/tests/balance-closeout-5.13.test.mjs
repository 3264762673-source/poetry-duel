import assert from "node:assert/strict";
import { loadEngineContext, plain, testReporter } from "./test-helpers.mjs";

const { Engine, data, rules } = loadEngineContext();
const report = testReporter("5.15 最终伤害收口与双胜法");

function titlesIncluding(pool, title) {
  return [title, ...pool.poems.filter((poem) => poem.title !== title).slice(0, 3).map((poem) => poem.title)];
}

function rushHeroOf(pool) {
  return pool.heroes.find((hero) => hero.style === "rush") || pool.heroes[0];
}

function peakFirstChapterDamage(pool, poem) {
  const titles = titlesIncluding(pool, poem.title);
  const actor = Engine.newPlayer("我方", pool.poet, titles, {}, rushHeroOf(pool).id);
  const targetPool = data.pools.find((candidate) => candidate.poet !== pool.poet);
  const target = Engine.newPlayer(
    "对方",
    targetPool.poet,
    targetPool.poems.slice(0, 4).map((candidate) => candidate.title),
    {},
    targetPool.heroes[0].id,
  );
  actor.fullDone = [];
  target.heart = 100;
  target.maxHeart = 100;
  target.armor = 0;
  target.damageTaken = 0;
  const cards = Engine.makeDeck(pool.poet, titles)
    .filter((card) => card.poem === poem.title)
    .sort((left, right) => left.lineNo - right.lineNo);
  Engine.resolveCards(actor, target, cards, {
    side: "player",
    round: 5,
    clashWinner: "player",
    advantage: true,
    stage: "endgame",
  });
  return {
    poet: pool.poet,
    title: poem.title,
    damage: 100 - target.heart,
    chapters: actor.fullDone.length,
    actor,
    target,
  };
}

report.test("成章与共鸣的锋/破运行值已按最终方案降档", () => {
  const fullAttack = [];
  const fullPierce = [];
  const resonanceAttack = [];
  for (const pool of data.pools) {
    for (const poem of pool.poems) {
      for (const op of poem.full.ops || []) {
        if (op.type === "attack") fullAttack.push(op.value);
        if (op.type === "pierce") fullPierce.push(op.value);
      }
      for (const op of poem.full.resonanceOps || []) {
        if (op.type === "attack") resonanceAttack.push(op.value);
      }
    }
  }
  assert.ok(fullAttack.length > 0 && fullPierce.length > 0 && resonanceAttack.length > 0);
  assert.deepEqual([...new Set(fullAttack)], [2]);
  assert.deepEqual([...new Set(fullPierce)], [1]);
  assert.deepEqual([...new Set(resonanceAttack)], [1]);
});

report.test("疾吟只在2或3句连携写入新诗稿时触发，四连不再叠伤", () => {
  const pool = data.pools[0];
  const titles = pool.poems.slice(0, 4).map((poem) => poem.title);
  const actor = Engine.newPlayer("疾吟方", pool.poet, titles, {}, rushHeroOf(pool).id);
  const targetPool = data.pools[1];
  const target = Engine.newPlayer(
    "受击方",
    targetPool.poet,
    targetPool.poems.slice(0, 4).map((poem) => poem.title),
    {},
    targetPool.heroes[0].id,
  );
  const cards = Engine.makeDeck(pool.poet, titles);

  const heartBeforeFour = target.heart;
  const four = Engine.recordManuscriptLine(actor, target, cards[0], { round: 1, chainLen: 4 });
  assert.equal(target.heart, heartBeforeFour);
  assert.equal((four.events || []).some((event) => event.text.includes("疾吟")), false);
  assert.equal(actor.formFlags.rushRound, undefined);

  const heartBeforeThree = target.heart;
  const three = Engine.recordManuscriptLine(actor, target, cards[1], { round: 2, chainLen: 3 });
  assert.equal(target.heart, heartBeforeThree - 1);
  assert.equal((three.events || []).some((event) => event.text.includes("疾吟")), true);

  const heartBeforeTwo = target.heart;
  const two = Engine.recordManuscriptLine(actor, target, cards[2], { round: 3, chainLen: 2 });
  assert.equal(target.heart, heartBeforeTwo - 1);
  assert.equal((two.events || []).some((event) => event.text.includes("疾吟")), true);
});

report.test("普通句的破固定按牌面值结算，不吃四连、优势或残局倍率", () => {
  assert.ok(rules.noChainScaleContexts.includes("pierce"), "规则导出必须向UI/报告声明破不吃连携倍率");
  const pool = data.pools[1];
  const titles = pool.poems.slice(0, 4).map((poem) => poem.title);
  const actor = Engine.newPlayer("测试方", pool.poet, titles, {}, pool.heroes[1].id);
  const target = Engine.newPlayer("受击方", pool.poet, titles, {}, pool.heroes[1].id);
  target.heart = 18;
  target.damageTaken = 0;
  const cards = [
    { id: "p1", poet: pool.poet, poem: "测试诗", lineNo: 1, maxLine: 5, verse: "一", color: "金", accept: ["木"], type: "draw", value: 1, tags: [] },
    { id: "p2", poet: pool.poet, poem: "测试诗", lineNo: 2, maxLine: 5, verse: "二", color: "木", accept: ["水"], type: "draw", value: 1, tags: [] },
    { id: "p3", poet: pool.poet, poem: "测试诗", lineNo: 3, maxLine: 5, verse: "三", color: "水", accept: ["火"], type: "draw", value: 1, tags: [] },
    { id: "p4", poet: pool.poet, poem: "测试诗", lineNo: 4, maxLine: 5, verse: "四", color: "火", accept: [], type: "pierce", value: 1, tags: [] },
  ];
  Engine.resolveCards(actor, target, cards, {
    side: "player",
    round: 5,
    clashWinner: "player",
    advantage: true,
    stage: "endgame",
  });
  assert.equal(target.heart, 17);
  assert.equal(target.damageTaken, 1);
});

report.test("李白首次四连只追加锋1，且四连不额外触发疾吟", () => {
  const pool = data.pools.find((candidate) => candidate.poet === "李白");
  const poem = pool.poems.find((candidate) => candidate.title === "侠客行·节选");
  const result = peakFirstChapterDamage(pool, poem);
  assert.equal(result.actor.formFlags.liFourGame, true);
  assert.equal(result.actor.formFlags.rushRound, undefined);
  assert.equal(result.damage, 11);
});

report.test("遍历72首诗的优势残局首章实算峰值不超过12", () => {
  const results = data.pools.flatMap((pool) => pool.poems.map((poem) => peakFirstChapterDamage(pool, poem)));
  assert.equal(results.length, 72);
  assert.ok(results.every((result) => result.chapters === 1));
  const maximum = Math.max(...results.map((result) => result.damage));
  const leaders = results.filter((result) => result.damage === maximum).map(({ poet, title }) => `${poet}《${title}》`);
  assert.ok(maximum <= 12, `首章峰值${maximum}越过12：${leaders.join("、")}`);
  assert.equal(maximum, 12);
  assert.ok(leaders.includes("高适《塞下曲·节选》"));
});

report.test("双章与文心归零仍是互不替代的两条直接胜利路径", () => {
  const player = { heart: 18, fullDone: [{ title: "甲" }, { title: "乙" }] };
  const healthyEnemy = { heart: 18, fullDone: [] };
  assert.deepEqual(plain(Engine.directOutcome(player, healthyEnemy)), { outcome: "win", byChapter: true });

  const noChapterPlayer = { heart: 18, fullDone: [] };
  const defeatedEnemy = { heart: 0, fullDone: [] };
  assert.deepEqual(plain(Engine.directOutcome(noChapterPlayer, defeatedEnemy)), { outcome: "win", byChapter: false });
});

report.done();
