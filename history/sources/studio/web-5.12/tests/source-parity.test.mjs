import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {
  extractInitializer,
  extractOriginalCoreScript,
  readRoot,
  readTarget,
  requireTargetFiles,
  rootPath,
  sha256,
  targetPath,
  testReporter,
} from "./test-helpers.mjs";

const EXPECTED_HTML_SHA256 = "8FD81058FE36FE130537F18798F7695D700E9F6E95096D01D12D094268233615";
const report = testReporter("5.12运行时与4.7源规则锁");

requireTargetFiles(["index.html", "styles.css", "vfx.css", "game-data.js", "engine.js", "netcode.js", "app.js", "vfx.js"]);

const originalHtmlBuffer = fs.readFileSync(rootPath("诗战4.7·千秋诗宴.html"));
const originalHtml = originalHtmlBuffer.toString("utf8");
const originalCore = extractOriginalCoreScript(originalHtml).replace(/\r\n?/g, "\n");
const html = readTarget("index.html");
const gameData = readTarget("game-data.js").replace(/\r\n?/g, "\n");
const engine = readTarget("engine.js").replace(/\r\n?/g, "\n");
const app = readTarget("app.js").replace(/\r\n?/g, "\n");
const styles = readTarget("styles.css");
const netcode = readTarget("netcode.js").replace(/\r\n?/g, "\n");

const engineMarker = "/* ===== 牌组构造（引擎级；accept 数据层含 extraAccept） ===== */";
const networkMarker = "/* ================================================================\n   联机（PeerJS 房主权威 · 双方暗置同时亮牌 —— 协议与2.0一致）";
const presentationMarker = "/* ================================================================\n   表现层：卡面 / 渲染 / 页面 / 特效 / 音效";
const engineStart = originalCore.indexOf(engineMarker);
const networkStart = originalCore.indexOf(networkMarker);
const presentationStart = originalCore.indexOf(presentationMarker);
assert.ok(engineStart > 0 && networkStart > engineStart && presentationStart > networkStart, "4.7分段标记异常");

const originalSegments = {
  gameData: originalCore.slice(0, engineStart).trim(),
  engine: originalCore.slice(engineStart, networkStart).trim(),
  netcode: originalCore.slice(networkStart, presentationStart).trim(),
  app: originalCore.slice(presentationStart).trim(),
};
const implementations = { gameData, engine, netcode, app };
const extensions = Object.entries(implementations)
  .map(([name, source]) => {
    const segment = originalSegments[name];
    const index = source.indexOf(segment);
    return index < 0 ? source : `${source.slice(0, index)}\n${source.slice(index + segment.length)}`;
  })
  .join("\n");

report.test("4.7原始HTML基线未被修改", () => {
  assert.equal(sha256(originalHtmlBuffer), EXPECTED_HTML_SHA256);
});

report.test("4.7默认POOLS与data/game_data.json仍互相吻合", () => {
  const sourcePools = vm.runInNewContext(`(${extractInitializer(originalHtml, "POOLS")})`);
  const baselinePools = JSON.parse(readRoot("data/game_data.json")).pools;
  assert.deepEqual(JSON.parse(JSON.stringify(sourcePools)), baselinePools);
});

report.test("5.12四个模块逐段、逐字包含4.7完整运行时核心", () => {
  for (const [name, source] of Object.entries(implementations)) {
    assert.ok(source.includes(originalSegments[name]), `${name}.js没有逐字保留对应4.7核心段`);
  }
  assert.ok(originalCore.includes("const CHAIN_CAP = 4"));
  assert.ok(originalCore.includes("const ARMOR_CAP = 15"));
  assert.ok(originalCore.includes("const HAND_CAP_DEF = 7"));
  assert.ok(originalCore.includes("const HERO_POINTS = 3"));
  assert.ok(originalCore.includes("const MIN_POEMS = 2"));
});

report.test("追加表现桥不得覆写关键规则函数或数据", () => {
  const criticalNames = [
    "canConnect", "isCompletePoem", "findColorChain", "analyzeCards", "makeDeck", "newPlayer",
    "draw", "damage", "applyOp", "resolveCards", "checkEnd", "playerPlay", "passTurn",
    "roundResolve", "nextRound", "startSoloGame", "onlineResolve", "applyGuestSubmit", "applyGuestPass",
  ];
  for (const name of criticalNames) {
    assert.doesNotMatch(extensions, new RegExp(`\\b${name}\\s*=`), `追加代码重赋值 ${name}`);
    assert.doesNotMatch(extensions, new RegExp(`\\bfunction\\s+${name}\\s*\\(`), `追加代码重声明 ${name}`);
  }
  assert.doesNotMatch(
    extensions,
    /\b(?:POOLS|DEFAULT_CONFIG|config|POET_PASSIVE|FX_META|STAT_META)\b\s*(?:\[[^\]]+\]|\.[\w$]+)*\s*(?:=|\+\+|--|\.(?:push|pop|shift|unshift|splice|sort|reverse)\s*\()/,
    "表现桥修改了4.7默认卡池或规则元数据",
  );
});

report.test("HTML、CSS与JavaScript已拆分为独立文件", () => {
  assert.match(html, /<link\b[^>]*href=["'](?:\.\/)?styles\.css["']/i);
  assert.doesNotMatch(html, /<style\b/i);
  const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
    .filter((match) => match[1].trim().length > 0);
  assert.deepEqual(inlineScripts, [], "index.html仍含内联脚本块");
  for (const file of ["game-data.js", "engine.js", "netcode.js", "app.js", "vfx.js"]) {
    assert.match(html, new RegExp(`<script\\b[^>]*src=["'](?:\\./)?${file.replace(".", "\\.")}["']`, "i"));
  }
  for (const file of ["styles.css", "vfx.css"]) {
    assert.match(html, new RegExp(`<link\\b[^>]*href=["'](?:\\./)?${file.replace(".", "\\.")}["']`, "i"));
  }
});

report.test("数据/纯规则镜像先加载，4.7运行时与观察桥随后加载", () => {
  const dataPosition = html.indexOf("game-data.js");
  const enginePosition = html.indexOf("engine.js");
  const appPosition = html.indexOf("app.js");
  const netPosition = html.indexOf("netcode.js");
  assert.ok([dataPosition, enginePosition, appPosition, netPosition].every((position) => position >= 0));
  assert.ok(dataPosition < enginePosition && enginePosition < netPosition && netPosition < appPosition);
});

report.test("CSS体量来自外置4.7样式且未空壳化", () => {
  assert.ok(styles.length > 20000, `styles.css异常过短：${styles.length}`);
  for (const selector of [".card", ".battle", ".poemPick", ".heroCard", ".endOverlay"]) {
    assert.ok(styles.includes(selector), `styles.css缺少4.7核心选择器 ${selector}`);
  }
});

report.test("轻装锐气、伤害顺序、胜负、绝技/共鸣仍是4.7原实现", () => {
  const invariants = [
    /const lightArmor=Math\.max\(0,\(4-nP\)\)\*4/,
    /const blocked=Math\.min\(target\.armor,left\); target\.armor-=blocked; left-=blocked;/,
    /while\(left>0 && target\.deck\.length\)\{ target\.grave\.push\(target\.deck\.shift\(\)\); left--; deckLost\+\+; \}/,
    /while\(left>0 && target\.hand\.length\)\{ target\.grave\.push\(target\.hand\.shift\(\)\); left--; handLost\+\+; \}/,
    /state\.player\.deck\.length===0 && state\.player\.hand\.length===0/,
    /state\.enemy\.deck\.length===0 && state\.enemy\.hand\.length===0/,
    /const encored = \(actor\.fullDone\|\|\[\]\)\.some\(p=>p\.title===card0\.poem\)/,
    /\(actor\.fullDone\|\|\[\]\)\.some\(p=>p\.title!==card0\.poem && \(p\.tags\|\|\[\]\)\.includes\(card0\.resonanceTag\)\)/,
    /resolveCards\(state\.player,state\.enemy,state\.player\.played\);\s*resolveCards\(state\.enemy,state\.player,state\.enemy\.played\);/,
  ];
  for (const pattern of invariants) assert.match(originalCore, pattern);
});

report.test("PeerJS房主权威暗置同亮协议与4.7消息类型保持一致", () => {
  assert.match(html, /peerjs@1\.5\.4\/dist\/peerjs\.min\.js/i);
  assert.match(originalCore, /new Peer\('szy-'\+code\)/);
  assert.match(originalCore, /connect\('szy-'\+code,\{reliable:true\}\)/);
  for (const messageType of ["hello", "submit", "pass", "state", "fx"]) {
    assert.match(originalCore, new RegExp(`type:'${messageType}'`));
  }
  assert.match(originalCore, /state\.player\.submitted&&state\.enemy\.submitted&&!state\.revealing/);
  assert.match(originalCore, /o\.player\.hand=o\.player\.hand\.map\(\(\)=>\(\{hidden:true\}\)\)/);
  assert.match(originalCore, /if\(!\(state\.player\.submitted&&state\.enemy\.submitted\)\) o\.player\.played=\[\]/);
});

report.test("netcode.js只做观察与表现，不另立5.10中继协议", () => {
  assert.doesNotMatch(netcode, /new\s+WebSocket|protocol\s*:\s*2|relay_server|stateSeq|commandSeq/);
  assert.doesNotMatch(netcode, /\b(?:resolveCards|onlineResolve|applyGuestSubmit|applyGuestPass)\s*=/);
});

report.done();
