"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const dataCode = fs.readFileSync(path.resolve(root, "../web-5.9/game-data.js"), "utf8");
const coreCode = fs.readFileSync(path.join(root, "shared/core.js"), "utf8");
let failures = 0;

function assert(condition, message) {
  if (condition) console.log(`PASS  ${message}`);
  else { failures += 1; console.error(`FAIL  ${message}`); }
}

function attributes(source) {
  const result = {};
  for (const match of source.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) result[match[1]] = match[2] == null ? true : match[2];
  return result;
}

class FakeElement {
  constructor(document, attrs) {
    this.ownerDocument = document;
    this.id = attrs.id || "";
    this.dataset = {};
    this.disabled = Object.hasOwn(attrs, "disabled");
    this.hidden = Object.hasOwn(attrs, "hidden");
    this.textContent = "";
    this.onclick = null;
    this._listeners = {};
    this._html = "";
    this._classes = new Set(String(attrs.class || "").split(/\s+/).filter(Boolean));
    Object.entries(attrs).forEach(([key, value]) => {
      if (key.startsWith("data-")) this.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
    });
    this.classList = {
      toggle: (name, force) => {
        const active = force == null ? !this._classes.has(name) : Boolean(force);
        if (active) this._classes.add(name); else this._classes.delete(name);
        return active;
      },
      contains: (name) => this._classes.has(name)
    };
  }
  get className() { return Array.from(this._classes).join(" "); }
  set className(value) { this._classes = new Set(String(value).split(/\s+/).filter(Boolean)); }
  get innerHTML() { return this._html; }
  set innerHTML(value) {
    this._html = String(value);
    this.ownerDocument.replaceDynamic(this.id, this._html);
  }
  addEventListener(type, handler) { (this._listeners[type] ||= []).push(handler); }
  insertAdjacentHTML(position, value) { this._html = position === "afterbegin" ? String(value) + this._html : this._html + String(value); }
  click() {
    if (this.disabled) return false;
    const event = { currentTarget: this, target: this };
    if (typeof this.onclick === "function") this.onclick(event);
    (this._listeners.click || []).forEach((handler) => handler(event));
    return true;
  }
}

class FakeDocument {
  constructor(html) {
    this.elements = new Map();
    this.staticData = [];
    this.dynamic = new Map();
    for (const match of html.matchAll(/<[^>]+\sid="([^"]+)"[^>]*>/g)) {
      const attrs = attributes(match[0]);
      attrs.id = match[1];
      this.elements.set(attrs.id, new FakeElement(this, attrs));
    }
    for (const match of html.matchAll(/<button\b[^>]*\bdata-(?:role|bid)="[^"]+"[^>]*>/g)) this.staticData.push(new FakeElement(this, attributes(match[0])));
  }
  getElementById(id) { return this.elements.get(id) || null; }
  replaceDynamic(parentId, html) {
    const nodes = [];
    for (const match of html.matchAll(/<button\b[^>]*\bdata-card="[^"]+"[^>]*>/g)) nodes.push(new FakeElement(this, attributes(match[0])));
    this.dynamic.set(parentId, nodes);
  }
  querySelectorAll(selector) {
    const nodes = [...this.staticData, ...Array.from(this.dynamic.values()).flat()];
    if (selector === "[data-card],[data-bid]") return nodes.filter((node) => node.dataset.card != null || node.dataset.bid != null);
    const key = selector.match(/^\[data-([\w-]+)\]$/)?.[1];
    if (!key) return [];
    const property = key.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    return nodes.filter((node) => node.dataset[property] != null);
  }
}

function seededMath(seed) {
  const math = Object.create(Math);
  let state = seed >>> 0;
  math.random = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return math;
}

function load(name, seed) {
  const html = fs.readFileSync(path.join(root, name, "index.html"), "utf8");
  const gameCode = fs.readFileSync(path.join(root, name, "game.js"), "utf8");
  const document = new FakeDocument(html);
  let timerId = 0;
  const context = {
    document,
    Math: seededMath(seed),
    console,
    setTimeout(callback) { timerId += 1; callback(); return timerId; },
    clearTimeout() {},
    globalThis: null
  };
  context.window = context;
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(dataCode, context, { filename: "game-data.js" });
  vm.runInContext(coreCode, context, { filename: "core.js" });
  vm.runInContext(gameCode, context, { filename: `${name}/game.js` });
  return { document, context };
}

function clickChrome(name, document) {
  document.getElementById("rulesButton").click();
  assert(document.getElementById("rulesModal").hidden === false, `${name} 规则按钮打开弹窗`);
  document.getElementById("closeRules").click();
  assert(document.getElementById("rulesModal").hidden === true, `${name} 规则弹窗可关闭`);
  document.getElementById("guideButton").click();
  assert(document.getElementById("guideModal").hidden === false, `${name} 引导按钮打开弹窗`);
  document.getElementById("closeGuide").click();
  document.getElementById("soundButton").click();
  assert(document.getElementById("soundButton").textContent === "音效：关", `${name} 音效开关响应`);
}

function playToResult(name, seed, driver) {
  const { document, context } = load(name, seed);
  assert(context.POEM_CARD_DATA.sourceVersion === "4.7", `${name} 确认数据源版本为4.7`);
  assert(context.PoemVariantCore.ALL_CARDS.length === 288, `${name} 载入完整288张诗句`);
  clickChrome(name, document);
  driver(document);
  const result = document.getElementById("resultModal");
  assert(result.hidden === false, `${name} AI回合可推进至结算`);
  assert(Boolean(document.getElementById("resultTitle").textContent), `${name} 结算标题清晰存在`);
  assert(Boolean(document.getElementById("resultText").textContent), `${name} 结算数值文本存在`);
  document.getElementById("resultRestart").click();
  assert(result.hidden === true && document.querySelectorAll("[data-card]").length > 0, `${name} 结算后可重开`);
}

playToResult("stance-duel", 11, (document) => {
  for (let turn = 0; turn < 14 && document.getElementById("resultModal").hidden; turn += 1) {
    const card = document.querySelectorAll("[data-card]").find((node) => !node.disabled);
    assert(Boolean(card), `stance-duel 第${turn + 1}轮有可用牌`);
    if (!card) break;
    card.click(); document.getElementById("playButton").click();
  }
});

playToResult("banquet-roles", 22, (document) => {
  const guard = document.querySelectorAll("[data-role]").find((node) => node.dataset.role === "guard");
  guard.click();
  for (let turn = 0; turn < 13 && document.getElementById("resultModal").hidden; turn += 1) {
    const card = document.querySelectorAll("[data-card]").find((node) => !node.disabled);
    if (card) { card.click(); document.getElementById("playButton").click(); }
    else document.getElementById("passButton").click();
  }
});

playToResult("twin-poets", 33, (document) => {
  for (let turn = 0; turn < 10 && document.getElementById("resultModal").hidden; turn += 1) {
    let main = document.querySelectorAll("[data-card]").find((node) => !node.classList.contains("from-rear"));
    if (!main) { document.getElementById("swapButton").click(); main = document.querySelectorAll("[data-card]").find((node) => !node.classList.contains("from-rear")); }
    assert(Boolean(main), `twin-poets 第${turn + 1}轮可选择前阵牌`);
    if (!main) break;
    main.click();
    const assist = document.querySelectorAll("[data-card]").find((node) => node.classList.contains("can-assist"));
    if (assist) assist.click();
    document.getElementById("playButton").click();
  }
});

playToResult("verse-court", 44, (document) => {
  for (let turn = 0; turn < 11 && document.getElementById("resultModal").hidden; turn += 1) document.getElementById("endTurnButton").click();
});

playToResult("feihua-wager", 55, (document) => {
  for (let turn = 0; turn < 13 && document.getElementById("resultModal").hidden; turn += 1) {
    const card = document.querySelectorAll("[data-card]").find((node) => !node.disabled);
    assert(Boolean(card), `feihua-wager 第${turn + 1}令有可伏诗句`);
    if (!card) break;
    card.click();
    const one = document.querySelectorAll("[data-bid]").find((node) => node.dataset.bid === "1" && !node.disabled);
    if (one) one.click();
    document.getElementById("revealButton").click();
  }
});

const theme = fs.readFileSync(path.join(root, "shared/theme.css"), "utf8");
assert(theme.includes("width: min(1500px, calc(100% - 32px))"), "共享布局在1920宽屏保持1500px可读区");
assert(theme.includes("grid-template-columns: minmax(0, 1fr) 300px"), "1920宽屏主战场与信息侧栏分栏明确");
assert(theme.includes("@media (max-width: 980px)"), "共享布局包含窄屏回落断点");

if (failures) {
  console.error(`\n${failures} 项交互检查失败。`);
  process.exitCode = 1;
} else console.log("\n全部五个玩法通过按钮、AI、结算与重开交互检查。");
