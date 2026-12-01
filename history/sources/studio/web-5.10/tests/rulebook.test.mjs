import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const testsDir = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(testsDir, "..");
const rootDir = path.resolve(webDir, "..");
const file = (...parts) => path.join(webDir, ...parts);
const required = ["index.html", "styles.css", "rulebook.css", "engine.js", "game-data.js", "rulebook.js"];
const missing = required.filter((name) => !fs.existsSync(file(name)));

if (missing.length) {
  console.error(`[WAIT] 5.10规则书尚未齐备：${missing.join(", ")}`);
  process.exit(2);
}

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.document = {
  readyState: "loading",
  addEventListener() {},
  removeEventListener() {},
  querySelector() { return null; },
  querySelectorAll() { return []; },
  getElementById() { return null; },
  createElement() {
    return {
      className: "",
      dataset: {},
      style: {},
      hidden: false,
      innerHTML: "",
      append() {},
      appendChild() {},
      addEventListener() {},
      removeEventListener() {},
      querySelector() { return null; },
      querySelectorAll() { return []; },
      setAttribute() {},
      focus() {},
    };
  },
  body: { append() {}, appendChild() {} },
};

require(path.join(rootDir, "web-5.9", "game-data.js"));
require(file("game-data.js"));
const Engine = require(file("engine.js"));
require(file("rulebook.js"));

const Data = globalThis.POEM510_DATA;
const Rulebook = globalThis.POEM510_RULEBOOK;
const html = fs.readFileSync(file("index.html"), "utf8");
const rulebookSource = fs.readFileSync(file("rulebook.js"), "utf8");
const rulebookCss = fs.readFileSync(file("rulebook.css"), "utf8");

let checks = 0;
function test(name, callback) {
  callback();
  checks += 1;
  console.log(`✓ ${name}`);
}

const plain = (value) => JSON.parse(JSON.stringify(value));
const corpus = (value) => JSON.stringify(value);
const includesEvery = (text, values, label) => {
  for (const value of values) assert.ok(text.includes(value), `${label}缺少：${value}`);
};
const normalizedForms = (forms) => (forms || []).map((form) => Array.isArray(form)
  ? { name: form[0], style: form[1] }
  : { name: form.name, style: form.style });

test("规则书导出完整的可编程接口", () => {
  assert.ok(Rulebook && typeof Rulebook === "object", "缺少 window.POEM510_RULEBOOK");
  for (const method of ["mount", "open", "close", "search", "showSection"]) {
    assert.equal(typeof Rulebook[method], "function", `规则书缺少 ${method}()`);
  }
  for (const key of ["data", "sections", "keywords", "rules", "profiles", "victoryOrder"]) {
    assert.ok(Rulebook[key] != null, `规则书缺少 ${key} 导出`);
  }
  assert.doesNotThrow(() => JSON.stringify(Rulebook.data), "规则书data必须可序列化");
});

test("规则书常量逐项镜像实际ENGINE.RULES", () => {
  assert.deepEqual(plain(Rulebook.data.constants), plain(Engine.RULES));
  assert.deepEqual(plain(Rulebook.data.constants), {
    maxHeart: 12,
    maxGuard: 3,
    initialElegance: 1,
    maxElegance: 2,
    initialHand: 5,
    drawPerTurn: 1,
    handCap: 7,
    chainCap: 3,
    completeCap: 4,
    autoChapterAt: 3,
    roundCap: 6,
    responsePerTurn: 1,
    talentPoints: 3,
    talentCap: 2,
  });
});

test("五行相克表与实际COUNTERS完全一致", () => {
  assert.deepEqual(plain(Rulebook.data.counters), plain(Engine.COUNTERS));
  assert.deepEqual(plain(Rulebook.data.counters), { 金: "木", 木: "土", 土: "水", 水: "火", 火: "金" });
});

test("承和驳章、换韵、资源和四类句效关键词完整", () => {
  const text = corpus({ sections: Rulebook.sections, keywords: Rulebook.keywords, rules: Rulebook.rules, data: Rulebook.data });
  includesEvery(text, [
    "承", "和", "驳", "章", "换韵", "三句引章", "第四句", "成章", "连携", "响应", "可接色", "自身色",
    "锋", "守", "采", "养", "文心", "风骨", "雅兴", "雅题", "手牌", "诗囊", "意境",
  ], "完整关键词");
  for (const family of ["edge", "guard", "inspire", "heal"]) {
    assert.ok(corpus(Rulebook.data.effectFamilies).includes(family), `缺少句效族 ${family}`);
  }
});

test("规则书解释卡牌、构筑与战局全部数据字段", () => {
  const fields = corpus({ visibleFields: Rulebook.data.visibleFields, dataFields: Rulebook.data.dataFields });
  includesEvery(fields, ["poet", "poem", "verse", "lineNo", "color", "accept", "type", "value"], "卡牌字段");
  includesEvery(fields, ["form", "talents", "edge", "guard", "harmony", "poems"], "构筑字段");
  includesEvery(fields, ["heart", "elegance", "hand", "deck", "round", "topic", "tableCard", "fullCount"], "战局字段");
  const labels = corpus(Rulebook.data.visibleFields);
  includesEvery(labels, ["诗人", "诗名", "诗句", "句序", "自身色", "可接色", "句效", "数值"], "玩家可见字段说明");
});

test("规则书完整收录8位诗人的原样被动", () => {
  assert.deepEqual(Object.keys(Rulebook.data.profiles), Object.keys(Data.profiles));
  for (const [poet, profile] of Object.entries(Data.profiles)) {
    const documented = Rulebook.data.profiles[poet];
    assert.ok(documented, `缺少诗人：${poet}`);
    assert.equal(documented.passive.name, profile.passive.name, `${poet}被动名被改写`);
    assert.equal(documented.passive.desc, profile.passive.desc, `${poet}被动说明被改写`);
  }
});

test("每位诗人的三形态、形态类型与效果说明完整", () => {
  for (const pool of Data.pools) {
    const documented = Rulebook.data.profiles[pool.poet];
    assert.equal(documented.forms.length, 3, `${pool.poet}规则书不是三形态`);
    assert.deepEqual(normalizedForms(documented.forms), normalizedForms(pool.forms), `${pool.poet}形态名或类型不一致`);
  }
  const text = corpus(Rulebook.data);
  for (const [style, meta] of Object.entries(Data.styleMeta)) {
    assert.ok(text.includes(style), `缺少形态类型 ${style}`);
    assert.ok(text.includes(meta.name), `缺少形态名称 ${meta.name}`);
    assert.ok(text.includes(meta.desc), `缺少形态效果 ${meta.desc}`);
  }
});

test("构筑规则固定为一诗人、一形态、3点研习、4诗16牌", () => {
  const text = corpus(Rulebook.data);
  includesEvery(text, ["3点", "单系最多2点", "4首", "16张", "锐意", "持正", "灵犀"], "构筑说明");
  assert.equal(Engine.validateTalents({ edge: 1, guard: 1, harmony: 1 }).ok, true);
  assert.equal(Engine.validateTalents({ edge: 3, guard: 0, harmony: 0 }).ok, false);
});

test("胜利判定层级为文心归零优先，六巡后文心→成章→雅兴→平局", () => {
  assert.deepEqual(plain(Rulebook.data.victoryOrder), ["heart", "fullCount", "elegance", "draw"]);
  assert.deepEqual(plain(Rulebook.victoryOrder), ["heart", "fullCount", "elegance", "draw"]);
  const text = corpus({ rules: Rulebook.rules, sections: Rulebook.sections, data: Rulebook.data });
  includesEvery(text, ["文心归零", "六巡", "文心", "成章", "雅兴", "平局"], "胜利说明");
  assert.equal(Engine.winnerByScore({ heart: 8, fullCount: 0, elegance: 0 }, { heart: 7, fullCount: 9, elegance: 2 }), "player");
  assert.equal(Engine.winnerByScore({ heart: 8, fullCount: 2, elegance: 0 }, { heart: 8, fullCount: 1, elegance: 2 }), "player");
  assert.equal(Engine.winnerByScore({ heart: 8, fullCount: 2, elegance: 2 }, { heart: 8, fullCount: 2, elegance: 1 }), "player");
  assert.equal(Engine.winnerByScore({ heart: 8, fullCount: 2, elegance: 2 }, { heart: 8, fullCount: 2, elegance: 2 }), "draw");
});

test("规则书章节可导航、可搜索且覆盖核心主题", () => {
  assert.ok(Array.isArray(Rulebook.sections) && Rulebook.sections.length >= 8, "规则书章节不足8个");
  const sectionIds = Rulebook.sections.map((section) => section.id);
  assert.equal(new Set(sectionIds).size, sectionIds.length, "规则书章节id重复");
  assert.ok(Rulebook.sections.every((section) => typeof section.id === "string" && section.id && typeof section.title === "string" && section.title));
  const text = corpus(Rulebook.sections);
  includesEvery(text, ["总览", "卡牌", "回合", "响应", "构筑", "诗人", "胜利", "字段"], "规则书章节");
  const results = Rulebook.search("驳");
  assert.ok(Array.isArray(results) && results.length > 0, "搜索“驳”没有结果");
});

test("index正确接入规则书入口、样式和脚本且保持零内联JS", () => {
  assert.match(html, /<link\b[^>]*href=["'](?:\.\/)?rulebook\.css["']/i);
  assert.match(html, /<script\b[^>]*src=["'](?:\.\/)?rulebook\.js["'][^>]*><\/script>/i);
  assert.match(html, /<(?:button|a)\b[^>]*(?:id|data-[\w-]+)=["'][^"']*rulebook[^"']*["'][^>]*>/i, "缺少规则书入口控件");
  const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .filter((match) => match[1].trim());
  assert.equal(inlineScripts.length, 0, "index.html含内联JavaScript");
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, "index.html含内联事件处理器");
  const dataPosition = html.indexOf("game-data.js");
  const enginePosition = html.indexOf("engine.js");
  const rulebookPosition = html.indexOf("rulebook.js");
  assert.ok(dataPosition >= 0 && enginePosition > dataPosition && rulebookPosition > enginePosition, "规则书脚本加载顺序错误");
  assert.match(rulebookSource, /POEM510_RULEBOOK/);
  assert.match(rulebookSource, /openRulebook|data-[\w-]*rulebook/i, "rulebook.js未接线入口按钮");
});

test("规则书样式为独立、非空且含PC布局和响应式处理", () => {
  assert.ok(rulebookCss.length > 4000, `rulebook.css异常过短：${rulebookCss.length}`);
  assert.match(rulebookCss, /\.rulebook[\w_-]*/i);
  assert.match(rulebookCss, /@media\s*\(/i);
  assert.doesNotMatch(html, /<style\b/i, "index.html仍含内联CSS块");
});

for (const source of ["engine.js", "game-data.js", "rulebook.js"]) {
  execFileSync(process.execPath, ["--check", file(source)], { stdio: "pipe" });
}
checks += 1;
console.log("✓ engine/game-data/rulebook JavaScript语法检查");

console.log(`\n诗牌5.10规则书回归：${checks}组测试全部通过。`);
