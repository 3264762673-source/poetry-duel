import assert from "node:assert/strict";
import { loadEngineContext, plain, testReporter } from "./test-helpers.mjs";

const { Engine, data } = loadEngineContext();
const report = testReporter("5.13 跨轮诗稿、引章与双章胜利");
const pool = data.pools[0];
const titles = pool.poems.slice(0, 4).map((poem) => poem.title);
const steadyHero = pool.heroes.find((hero) => hero.style === "steady") || pool.heroes[1];

function makeSides() {
  const actor = Engine.newPlayer("我方", pool.poet, titles, {}, steadyHero.id);
  const targetPool = data.pools[1];
  const targetTitles = targetPool.poems.slice(0, 4).map((poem) => poem.title);
  const target = Engine.newPlayer("对方", targetPool.poet, targetTitles, {}, targetPool.heroes[0].id);
  actor.deck = [];
  actor.hand = [];
  actor.grave = [];
  return { actor, target };
}

function poemCards(title) {
  return Engine.makeDeck(pool.poet, titles)
    .filter((card) => card.poem === title)
    .sort((left, right) => left.lineNo - right.lineNo);
}

report.test("诗稿记录跨轮保留唯一句号，重复打出不重复计数", () => {
  const { actor, target } = makeSides();
  const cards = poemCards(titles[0]);
  assert.equal(Engine.manuscriptLineCount(actor, titles[0]), 0);

  const first = Engine.recordManuscriptLine(actor, target, cards[0], { round: 1, chainLen: 1 });
  const second = Engine.recordManuscriptLine(actor, target, cards[1], { round: 2, chainLen: 1 });
  const duplicate = Engine.recordManuscriptLine(actor, target, cards[0], { round: 3, chainLen: 1 });

  assert.equal(first.added, true);
  assert.equal(second.added, true);
  assert.equal(duplicate.added, false);
  assert.equal(Engine.manuscriptLineCount(actor, titles[0]), 2);
  assert.equal(Engine.manuscriptTotal(actor), 2);
  assert.deepEqual(plain(actor.manuscripts[titles[0]].lines), [1, 2]);
  assert.equal(actor.armor, 2, "守章每轮首次写入新句各获得1护势");
});

report.test("同诗写到三句时自动把唯一缺句从诗囊检索到手牌", () => {
  const { actor, target } = makeSides();
  const cards = poemCards(titles[0]);
  Engine.recordManuscriptLine(actor, target, cards[0], { round: 1, chainLen: 1 });
  Engine.recordManuscriptLine(actor, target, cards[1], { round: 2, chainLen: 1 });
  actor.deck = [cards[3]];

  const third = Engine.recordManuscriptLine(actor, target, cards[2], { round: 3, chainLen: 1 });
  assert.equal(third.after, 3);
  assert.equal(third.record.third, true);
  assert.equal(actor.deck.length, 0);
  assert.equal(actor.hand.length, 1);
  assert.equal(actor.hand[0].lineNo, 4);
  assert.match(third.events.map((event) => event.text).join(" "), /三句引章/);
});

report.test("第四个唯一句完成诗稿，成章只结算一次", () => {
  const { actor, target } = makeSides();
  const cards = poemCards(titles[0]);
  let completion;
  cards.forEach((card, index) => {
    completion = Engine.recordManuscriptLine(actor, target, card, { round: index + 1, chainLen: 1 });
  });
  assert.equal(completion.completed, true);
  assert.equal(completion.record.complete, true);
  assert.equal(Engine.manuscriptLineCount(actor, titles[0]), 4);

  assert.equal(Engine.resolveChapter(actor, target, cards[0], { round: 4, chainLen: 1 }, cards), true);
  assert.equal(Engine.resolveChapter(actor, target, cards[0], { round: 5, chainLen: 1 }, cards), false);
  assert.deepEqual(plain(actor.fullDone.map((chapter) => chapter.title)), [titles[0]]);
});

report.test("完成两首不同诗即达成双章直接胜利", () => {
  const { actor, target } = makeSides();
  for (const [poemIndex, title] of titles.slice(0, 2).entries()) {
    const cards = poemCards(title);
    cards.forEach((card, lineIndex) => {
      Engine.recordManuscriptLine(actor, target, card, {
        round: poemIndex * 4 + lineIndex + 1,
        chainLen: 1,
      });
    });
    assert.equal(
      Engine.resolveChapter(actor, target, cards[0], { round: poemIndex + 1, chainLen: 1 }, cards),
      true,
    );
  }

  assert.equal(actor.fullDone.length, 2);
  assert.equal(Engine.manuscriptTotal(actor), 8);
  assert.deepEqual(plain(Engine.directOutcome(actor, target)), { outcome: "win", byChapter: true });
  assert.deepEqual(plain(Engine.directOutcome(target, actor)), { outcome: "lose", byChapter: true });
});

report.done();
