"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

global.window = global;
require("../../web-5.9/game-data.js");
require("../game-data.js");

const Data = global.POEM510_DATA;
const poemCount = Data.pools.reduce((total, pool) => total + pool.poems.length, 0);
const cardCount = Data.pools.reduce((total, pool) => total + pool.poems.reduce((sum, poem) => sum + poem.cards.length, 0), 0);
const root = path.resolve(__dirname, "..", "..");
const safeName = (value) => String(value).replaceAll("·", "_").replaceAll("/", "_");

assert.equal(Data.pools.length, 8, "5.10应有8位差异诗人");
assert.equal(poemCount, 80, "应完整保留72首旧诗并增加8首新诗");
assert.equal(cardCount, 320, "每首四句，共320张牌");
assert.deepEqual(Data.pools.slice(-2).map((pool) => pool.poet), ["苏轼", "李清照"], "新增诗人固定为苏轼、李清照");
for (const pool of Data.pools) {
  assert.equal(pool.forms.length, 3, `${pool.poet}应有3种形态`);
  assert.ok(Data.profiles[pool.poet], `${pool.poet}应有诗人被动资料`);
  assert.ok(fs.existsSync(path.join(root, "assets", "portraits", `${pool.poet}.png`)), `${pool.poet}应有可用立绘`);
  for (const poem of pool.poems) {
    assert.equal(poem.cards.length, 4, `${pool.poet}《${poem.title}》应有4句`);
    assert.ok(fs.existsSync(path.join(root, "assets", "art", "poems", pool.poet, `${safeName(poem.title)}.svg`)), `${pool.poet}《${poem.title}》应有整诗水墨面板`);
    poem.cards.forEach((_, index) => {
      const versePath = path.join(root, "assets", "art", "verses", pool.poet, `${safeName(poem.title)}_${String(index + 1).padStart(2, "0")}.svg`);
      assert.ok(fs.existsSync(versePath), `${pool.poet}《${poem.title}》第${index + 1}句应有独立卡图`);
    });
  }
}

for (const featured of [
  ["苏轼", "水调歌头_明月几时有.png"],
  ["苏轼", "念奴娇_赤壁怀古.png"],
  ["李清照", "如梦令_常记溪亭日暮.png"],
  ["李清照", "声声慢_寻寻觅觅.png"],
]) assert.ok(fs.existsSync(path.join(root, "assets", "card_art", ...featured)), `重点卡图缺失：${featured.join("/")}`);

console.log("诗牌5.10数据测试：8诗人 / 80诗 / 320卡 / 全量水墨卡图全部通过");
