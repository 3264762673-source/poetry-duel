import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const enginePath = fileURLToPath(new URL("../web-5.9/engine.js", import.meta.url));
const require = createRequire(import.meta.url);
const Engine = require(enginePath);

let checks = 0;
function test(name, callback) {
  callback();
  checks += 1;
  console.log(`✓ ${name}`);
}

function makeCard({
  id,
  poet = "李白",
  poem = "望庐山瀑布",
  lineNo,
  color,
  accept = [],
  type = "draw",
  fullName = "银河落天",
}) {
  return { id, poet, poem, lineNo, maxLine: 4, color, accept, type, value: 99, fullName };
}

const line1 = makeCard({ id: "p1", lineNo: 1, color: "火", accept: ["水"], type: "draw" });
const line2 = makeCard({ id: "p2", lineNo: 2, color: "水", accept: ["木"], type: "defense" });
const line3 = makeCard({ id: "p3", lineNo: 3, color: "木", accept: ["金"], type: "attack" });
const line4 = makeCard({ id: "p4", lineNo: 4, color: "金", accept: [], type: "pierce" });
const table = makeCard({ id: "table", poem: "静夜思", lineNo: 1, color: "金", accept: ["火"], type: "draw" });

test("UMD同时导出Node接口", () => {
  assert.equal(typeof Engine.calculateTurn, "function");
  assert.equal(Engine.RULES.chainCap, 4);
});

test("UMD在浏览器环境挂载window.POEM59_ENGINE", () => {
  const source = fs.readFileSync(enginePath, "utf8");
  const context = vm.createContext({ window: {} });
  vm.runInContext(source, context, { filename: "engine.js" });
  assert.equal(typeof context.window.POEM59_ENGINE.findLegalPaths, "function");
});

test("八种旧效果正确归并为四类", () => {
  for (const type of ["attack", "pierce", "chainatk", "shred"]) assert.equal(Engine.effectFamily(type), "edge");
  assert.equal(Engine.effectFamily("defense"), "guard");
  for (const type of ["draw", "seek"]) assert.equal(Engine.effectFamily(type), "inspire");
  assert.equal(Engine.effectFamily("mend"), "heal");
  assert.equal(Engine.effectFamily("unknown"), null);
});

test("第四句效果为2，其余诗句为1且忽略旧value", () => {
  assert.equal(Engine.effectValue(line3), 1);
  assert.equal(Engine.effectValue(line4), 2);
});

test("连接只读取上一张可接诗印，freeStart仅豁免起句", () => {
  assert.equal(Engine.canConnect(table, line1), true);
  assert.equal(Engine.canConnect(table, line2), false);
  assert.equal(Engine.canConnect(table, line2, true), true);
  assert.equal(Engine.canConnect(null, line2), true);
});

test("analyzeChain按玩家顺序验证且拒绝超出4张", () => {
  assert.equal(Engine.analyzeChain([line1, line2, line3, line4], table).ok, true);
  const wrong = Engine.analyzeChain([line1, line3], table);
  assert.equal(wrong.ok, false);
  assert.equal(wrong.reason, "inner-link");
  const fifth = makeCard({ id: "p5", lineNo: 1, color: "火" });
  const tooLong = Engine.analyzeChain([line1, line2, line3, line4, fifth], table);
  assert.equal(tooLong.ok, false);
  assert.equal(tooLong.reason, "cap");
});

test("完整四句结算基础、锋、成诗、第四句和李白被动", () => {
  const turn = Engine.calculateTurn([line1, line2, line3, line4], "李白");
  assert.deepEqual(turn, {
    base: 4,
    edge: 3,
    chainBonus: 2,
    passiveBonus: 2,
    totalDamage: 11,
    guard: 1,
    draw: 1,
    heal: 0,
    linked: true,
    complete: true,
    fullName: "银河落天",
    mixedPoems: false,
  });
});

test("杜甫、王维、白居易、贾岛、高适被动均有确定结算", () => {
  const guardCard = makeCard({ id: "d1", poet: "杜甫", poem: "望岳", lineNo: 1, color: "土", type: "defense" });
  assert.equal(Engine.calculateTurn([guardCard], "杜甫").guard, 2);

  const otherPoem = makeCard({ id: "b2", poet: "白居易", poem: "钱塘湖春行", lineNo: 1, color: "木", type: "attack" });
  const baiLine = makeCard({ id: "b1", poet: "白居易", poem: "赋得古原草送别", lineNo: 1, color: "木", type: "attack" });
  const bai = Engine.calculateTurn([baiLine, otherPoem], "白居易");
  assert.equal(bai.mixedPoems, true);
  assert.equal(bai.draw, 1);

  const jia1 = makeCard({ id: "j1", poet: "贾岛", poem: "题李凝幽居", lineNo: 1, color: "木", type: "draw" });
  const jia2 = makeCard({ id: "j2", poet: "贾岛", poem: "题李凝幽居", lineNo: 2, color: "水", type: "draw" });
  const jia = Engine.calculateTurn([jia1, jia2], "贾岛");
  assert.equal(jia.chainBonus, 1);
  assert.equal(jia.passiveBonus, 1);

  assert.equal(Engine.calculateTurn([line2, line3], "高适").passiveBonus, 1);

  const blocked = makeCard({ id: "blocked", poem: "别诗", lineNo: 1, color: "土", type: "draw" });
  const wang = Engine.resolveNoConnect([blocked], table, "王维", true);
  assert.equal(wang.passiveUsed, true);
  assert.equal(wang.discardRequired, false);
  assert.equal(wang.hpLoss, 0);
});

test("普通断句扣1生命并弃牌，第四句封章免罚", () => {
  const blocked = makeCard({ id: "blocked2", poem: "别诗", lineNo: 1, color: "土", type: "draw" });
  const normal = Engine.resolveNoConnect([blocked], table, "李白");
  assert.equal(normal.noConnect, true);
  assert.equal(normal.freeStart, true);
  assert.equal(normal.discardRequired, true);
  assert.equal(normal.hpLoss, 1);

  const finisher = Engine.resolveNoConnect([blocked], line4, "李白");
  assert.equal(finisher.discardRequired, false);
  assert.equal(finisher.hpLoss, 0);
  assert.equal(finisher.reason, "fourth-line");
});

test("applyDamage先扣护盾再扣生命且不修改输入", () => {
  const target = { name: "对方", hp: 15, guard: 3 };
  const result = Engine.applyDamage(target, 5);
  assert.deepEqual(target, { name: "对方", hp: 15, guard: 3 });
  assert.equal(result.guard, 0);
  assert.equal(result.hp, 13);
  assert.equal(result.blocked, 3);
  assert.equal(result.hpLost, 2);
  assert.equal(result.defeated, false);

  const defeated = Engine.applyDamage(1, 0, 5);
  assert.equal(defeated.hp, 0);
  assert.equal(defeated.hpLost, 1);
  assert.equal(defeated.overkill, 4);
  assert.equal(defeated.defeated, true);
});

test("findLegalPaths枚举所有合法前缀且绝不超过4张", () => {
  const stray = makeCard({ id: "stray", poem: "别诗", lineNo: 1, color: "土", accept: ["土"], type: "mend" });
  const paths = Engine.findLegalPaths([line1, line2, line3, line4, stray], table, false, 99);
  assert.ok(paths.length > 0);
  assert.ok(paths.some((path) => path.length === 4 && path.map((card) => card.id).join() === "p1,p2,p3,p4"));
  assert.ok(paths.every((path) => path.length <= 4));
  assert.ok(paths.every((path) => Engine.analyzeChain(path, table, false, 4).ok));

  const capTwo = Engine.findLegalPaths([line1, line2, line3, line4], table, false, 2);
  assert.ok(capTwo.every((path) => path.length <= 2));
});

console.log(`\n诗牌5.9规则引擎：${checks}组测试全部通过。`);
