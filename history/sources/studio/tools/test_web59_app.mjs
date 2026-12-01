import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "web-5.9", "index.html"), "utf8");
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);

function fakeElement(id = "") {
  return {
    id, hidden: false, disabled: false, innerHTML: "", textContent: "", dataset: {},
    style: {}, children: [],
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, setAttribute() {}, removeAttribute() {}, closest() { return null; },
    appendChild(child) { this.children.push(child); }, remove() {},
    get offsetWidth() { return 100; },
  };
}

const elements = Object.fromEntries(ids.map((id) => [id, fakeElement(id)]));
const document = {
  querySelector(selector) {
    const match = selector.match(/^#([\w-]+)/);
    return match ? elements[match[1]] || null : null;
  },
  querySelectorAll() { return []; },
  addEventListener() {}, createElement() { return fakeElement(); },
  documentElement: { requestFullscreen: async () => {} },
  fullscreenElement: null, exitFullscreen: async () => {},
};
const storage = new Map();
const localStorage = { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)) };
let timerSequence = 0;
const pendingTimers = new Map();
const setTimeoutFake = (callback, delay = 0) => {
  const id = (timerSequence += 1);
  pendingTimers.set(id, { callback, delay });
  return id;
};
const clearTimeoutFake = (id) => pendingTimers.delete(id);
const runNextTimer = () => {
  const next = [...pendingTimers.entries()].sort((left, right) => left[1].delay - right[1].delay || left[0] - right[0])[0];
  if (!next) return false;
  pendingTimers.delete(next[0]);
  next[1].callback();
  return true;
};
const window = {
  document, localStorage, scrollTo() {}, confirm: () => true,
  setTimeout: setTimeoutFake, clearTimeout: clearTimeoutFake,
  AudioContext: null, webkitAudioContext: null,
};
window.window = window;

const context = vm.createContext({
  window, document, localStorage, console,
  setTimeout: setTimeoutFake, clearTimeout: clearTimeoutFake,
  Math, Date, JSON, Set, Map, Array, Object, String, Number, Boolean, RegExp, encodeURIComponent,
});
for (const file of ["game-data.js", "engine.js", "app.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, "web-5.9", file), "utf8"), context, { filename: file });
}

const api = window.POEM59_APP_DEBUG;
assert.ok(api, "应用应暴露只读调试接口");

const setup = api.getSetup();
assert.equal(setup.poems.length, 5, "首次进入使用完整推荐牌组");
const removedPoem = setup.poems.pop();
api.renderSetup();
assert.equal(setup.poems.length, 4, "取消诗篇后不会被推荐组自动补回");
setup.poems.push(removedPoem);
api.renderSetup();

api.startGame();
let game = api.getGame();
assert.equal(game.player.hp, 15, "玩家初始15生命");
assert.equal(game.enemy.hp, 15, "对手初始15生命");
assert.equal(game.player.hand.length, 6, "玩家初始6张手牌");
assert.equal(game.player.deck.length, 14, "20张卡组发6张后余14张");
assert.equal(game.phase, "select", "首回合可自由选择");
assert.equal(game.freeStart, true, "首回合自由起句");

const first = game.player.hand[0];
api.selectHandCard(first.id);
assert.deepEqual([...game.selected], [first.id], "点击牌后按顺序进入连牌槽");
api.commitChain("player", [first.id]);
assert.equal(game.table.id, first.id, "最后一张成为唯一公共诗脉");
assert.equal(game.player.hand.some((card) => card.id === first.id), false, "已打出的牌离开手牌");
assert.equal(game.player.discard.some((card) => card.id === first.id), false, "正在桌面的牌不会提前进入弃牌区");
assert.equal(game.player.resolving.length, 0, "同步效果结算后清空结算区");

api.startGame();
game = api.getGame();
game.table = { id: "block", owner: "enemy", poet: "测试", poem: "测试", lineNo: 1, maxLine: 4, color: "金", accept: ["不存在"], type: "guard", full: {} };
game.player.poet = "李白";
api.beginTurn("player", false);
assert.equal(game.phase, "exchange", "无合法牌时进入断句换韵");
const exchangeCard = game.player.hand[0];
api.selectHandCard(exchangeCard.id);
const hpBeforeExchange = game.player.hp;
api.performExchange("player", exchangeCard.id);
assert.equal(game.player.hp, hpBeforeExchange - 1, "普通换韵失去1生命");
assert.equal(game.phase, "select", "换韵后仍在本回合继续选牌");
assert.equal(game.freeStart, true, "换韵后获得自由起句");

api.startGame();
game = api.getGame();
game.table = { id: "fourth", owner: "enemy", poet: "测试", poem: "测试", lineNo: 4, maxLine: 4, color: "金", accept: ["不存在"], type: "guard", full: {} };
const hpBeforeSeal = game.player.hp;
api.beginTurn("player", false);
assert.equal(game.phase, "select", "第四句封章后直接进入选牌");
assert.equal(game.freeStart, true, "第四句封章提供安全自由起句");
assert.equal(game.player.hp, hpBeforeSeal, "封章不扣生命");

api.startGame();
game = api.getGame();
game.player.poet = "王维";
game.table = { id: "wang", owner: "enemy", poet: "测试", poem: "测试", lineNo: 2, maxLine: 4, color: "金", accept: ["不存在"], type: "guard", full: {} };
api.beginTurn("player", false);
assert.equal(game.player.wangUsed, true, "王维首次断句消耗被动");
assert.equal(game.phase, "select", "王维免罚后继续出牌");
assert.equal(game.player.hp, 15, "王维首次断句不失生命");

pendingTimers.clear();
storage.set("poem-card-5.9-tutorial-v2", "1");
api.startGame();
game = api.getGame();
const modalCard = game.player.hand[0];
api.selectHandCard(modalCard.id);
api.commitChain("player", [modalCard.id]);
api.openTutorial(0, "battle");
for (let index = 0; index < 12; index += 1) runNextTimer();
assert.equal(game.active, "player", "教学打开时不会在背后推进回合");
assert.equal(game.phase, "resolving", "教学打开时保留当前结算阶段");
api.closeTutorial(true);
for (let index = 0; index < 30 && game.active === "player"; index += 1) runNextTimer();
assert.equal(game.active, "enemy", "关闭教学后已暂停的换回合任务会恢复");

console.log("✓ 初始化、顺序选牌与提交区生命周期");
console.log("✓ 自由构筑可先取消再替换诗篇");
console.log("✓ 普通断句换韵后继续本回合");
console.log("✓ 第四句封章与王维免罚分支");
console.log("✓ 教学弹窗暂停并恢复AI/结算任务");
console.log("\n诗牌5.9应用状态机：5组集成测试全部通过。");
