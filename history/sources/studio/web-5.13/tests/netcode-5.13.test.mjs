import assert from "node:assert/strict";
import vm from "node:vm";
import {
  browserLikeContext,
  extractNamedFunction,
  plain,
  readTarget,
  targetPath,
  testReporter,
} from "./test-helpers.mjs";

const source = readTarget("netcode.js");
const context = browserLikeContext();
vm.runInContext(readTarget("game-data.js"), context, { filename: targetPath("game-data.js") });
vm.runInContext(source, context, { filename: targetPath("netcode.js") });
const api = context.POEM513_NET;
const data = plain(context.POEM513_DATA);
const report = testReporter("5.13 房主权威联机协议");

function indicesInOrder(body, needles) {
  let previous = -1;
  for (const needle of needles) {
    const index = body.indexOf(needle, previous + 1);
    assert.ok(index >= 0, `缺少流程片段：${needle}`);
    assert.ok(index > previous, `流程顺序错误：${needle}`);
    previous = index;
  }
}

report.test("网络导出明确使用5.13协议、四诗十六张与固定竞技属性", () => {
  assert.equal(api.version, "5.13");
  assert.equal(api.protocol, "5.13-peerjs-host-authoritative-simultaneous-reveal");
  assert.deepEqual(plain(api.deck), { poems: 4, cards: 16 });
  assert.deepEqual(plain(api.fixedStats), { initHand: 6, drawPerTurn: 2, maxPoems: 4, handCap: 8 });
  assert.equal(context.POEM512_NET, api, "旧UI别名必须指向同一个5.13协议对象");
  assert.deepEqual(plain(api.messageTypes), [
    "hello", "hello-ack", "protocol-error", "action-error", "submit", "pass", "state", "fx",
  ]);
});

report.test("握手严格校验四个唯一四句诗组，并忽略客户端上传stats", () => {
  const pool = data.pools[0];
  const raw = {
    poet: pool.poet,
    titles: pool.poems.slice(0, 4).map((poem) => poem.title),
    heroId: pool.heroes[0].id,
    stats: { initHand: 99, drawPerTurn: 99, maxPoems: 99, handCap: 99 },
  };
  context.__rawBuild = raw;
  const canonical = plain(vm.runInContext("canonicalOnlineBuild(__rawBuild)", context));
  assert.equal(canonical.titles.length, 4);
  assert.deepEqual(canonical.stats, { initHand: 6, drawPerTurn: 2, maxPoems: 4, handCap: 8 });

  context.__rawBuild = { ...raw, titles: raw.titles.slice(0, 3) };
  assert.equal(vm.runInContext("canonicalOnlineBuild(__rawBuild)", context), null);
  context.__rawBuild = { ...raw, titles: [raw.titles[0], raw.titles[0], raw.titles[1], raw.titles[2]] };
  assert.equal(vm.runInContext("canonicalOnlineBuild(__rawBuild)", context), null);
  context.__rawBuild = { ...raw, titles: [...raw.titles.slice(0, 3), "不存在的诗"] };
  assert.equal(vm.runInContext("canonicalOnlineBuild(__rawBuild)", context), null);

  const canonicalBody = extractNamedFunction(source, "canonicalOnlineBuild");
  assert.doesNotMatch(canonicalBody, /raw\.stats/);
  assert.match(canonicalBody, /length\s*!==\s*NET_DECK_POEMS/);
  assert.match(canonicalBody, /poemLinesOf\(poem\)\.length\s*!==\s*4/);
  assert.match(canonicalBody, /!==NET_DECK_SIZE/);
});

report.test("每条消息携带5.13版本，收包端先做版本握手", () => {
  assert.match(source, /this\.conn\.send\(\{\.\.\.o,version:NET_RULE_VERSION\}\)/);
  const receiver = extractNamedFunction(source, "onNetData");
  assert.match(receiver, /m\.version\s*!==\s*NET_RULE_VERSION/);
  assert.match(receiver, /type:'protocol-error'/);
  assert.match(receiver, /type==='hello-ack'/);
});

report.test("开局初始化句势，房主结算严格复用统一5.13回合函数", () => {
  const start = extractNamedFunction(source, "startOnlineGame");
  assert.match(start, /momentum:createMomentumState\(1\)/);
  assert.match(start, /newPlayer\('我方',hb\.poet,hb\.titles,hb\.stats,hb\.heroId\)/);
  assert.match(start, /draw\(state\.player,ONLINE_STATS\.initHand\)/);
  assert.match(start, /render\(\);\s*broadcastState\(\)/, "房主必须把初始状态发给访客");

  const resolve = extractNamedFunction(source, "onlineResolve");
  indicesInOrder(resolve, [
    "resolveDuelRound(state)",
    "state.player.played=[]",
    "state.player.submitted=false",
    "checkEnd()",
    "finishByRoundLimit(state)",
    "state.round++",
    "refillMomentumSlots(state.momentum,state.round)",
    "syncMomentumAliases(state)",
    "draw(state.player,ONLINE_STATS.drawPerTurn)",
    "broadcastState()",
  ]);
});

report.test("房主在提交、亮牌与结算后都广播权威状态", () => {
  assert.match(extractNamedFunction(source, "submitSide"), /broadcastState\(\)/);
  assert.match(extractNamedFunction(source, "submitPass"), /broadcastState\(\)/);
  assert.match(extractNamedFunction(source, "maybeResolve"), /state\.revealing=true;\s*broadcastState\(\)/);
  assert.match(extractNamedFunction(source, "onlineResolve"), /broadcastState\(\);\s*render\(\)/);
});

report.test("访客提交必须是1-4个唯一ID且全部属于其当前手牌", () => {
  const submit = extractNamedFunction(source, "applyGuestSubmit");
  assert.match(submit, /Array\.isArray\(ids\)/);
  assert.match(submit, /requested\.length<1\|\|requested\.length>CHAIN_CAP/);
  assert.match(submit, /new Set\(requested\)\.size!==requested\.length/);
  assert.match(submit, /cards\.length!==requested\.length/);
  assert.match(submit, /type:'action-error'/);
});

report.test("手牌非空不能pass，访客非法pass由房主拒绝并回传错误", () => {
  context.state = null;
  context.__side = { hand: [{ id: "still-has-a-card" }], played: [], submitted: false };
  assert.equal(vm.runInContext("submitPass(__side)", context), false);
  assert.equal(context.__side.submitted, false);
  context.__side = { hand: [], played: [{ id: "old" }], submitted: false };
  assert.equal(vm.runInContext("submitPass(__side)", context), true);
  assert.equal(context.__side.submitted, true);
  assert.deepEqual(plain(context.__side.played), []);

  const guestPass = extractNamedFunction(source, "applyGuestPass");
  assert.match(guestPass, /if\(!submitPass\(state\.enemy\)\)/);
  assert.match(guestPass, /type:'action-error'/);
  assert.match(guestPass, /broadcastState\(\)/);
});

report.test("客方只翻转房主胜负与双方字段，不按空牌库重新判负", () => {
  const apply = extractNamedFunction(source, "applyNetState");
  assert.doesNotMatch(apply, /deck\.length|hand\.length|isDefeated|checkEnd/);
  assert.match(apply, /state\.outcome=invertHostOutcome\(hostOutcome\)/);
  assert.match(apply, /state\.result=onlineResultText\(state\.outcome,state\.timedResult\)/);

  const hostState = {
    player: { name: "房主", hand: [], deck: [], fullDone: [{}, {}] },
    enemy: { name: "访客", hand: [], deck: [], fullDone: [] },
    round: 4,
    over: true,
    outcome: "win",
    result: "房主侧文案",
    netlog: [],
    momentum: {
      version: "5.13",
      stage: "midgame",
      phase: "advantage",
      slots: { player: 6, enemy: 0 },
      breaks: { player: 2, enemy: 0 },
      advantage: "player",
      last: { playerChain: 3, enemyChain: 1, winner: "player", target: "enemy" },
    },
    timedResult: {
      outcome: "win",
      player: { chapters: 2 },
      enemy: { chapters: 0 },
    },
  };
  context.__netState = JSON.stringify(hostState);
  vm.runInContext("applyNetState(__netState)", context);
  const guestState = plain(vm.runInContext("state", context));
  assert.equal(guestState.player.name, "访客");
  assert.equal(guestState.enemy.name, "房主");
  assert.deepEqual(guestState.momentum.slots, { player: 0, enemy: 6 });
  assert.deepEqual(guestState.momentum.breaks, { player: 0, enemy: 2 });
  assert.equal(guestState.momentum.advantage, "enemy");
  assert.equal(guestState.momentum.last.winner, "enemy");
  assert.equal(guestState.outcome, "lose");
  assert.equal(guestState.timedResult.outcome, "lose");
  assert.match(guestState.result, /^5\.13六轮终局/);
});

report.done();
