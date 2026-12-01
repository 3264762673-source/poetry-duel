"use strict";
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const variants = ["stance-duel", "banquet-roles", "twin-poets", "verse-court", "feihua-wager"];
const requiredChrome = ["rulesButton", "guideButton", "soundButton", "restartButton", "rulesModal", "guideModal", "resultModal", "resultRestart", "toast"];
let failures = 0;

function assert(condition, message) {
  if (!condition) { failures += 1; console.error(`FAIL  ${message}`); }
  else console.log(`PASS  ${message}`);
}

assert(fs.existsSync(path.join(root, "index.html")), "总入口存在");
assert(fs.existsSync(path.join(root, "hub.css")) && fs.existsSync(path.join(root, "hub.js")), "总入口HTML/CSS/JS分离");

for (const name of variants) {
  const dir = path.join(root, name);
  const htmlPath = path.join(dir, "index.html");
  const cssPath = path.join(dir, "styles.css");
  const jsPath = path.join(dir, "game.js");
  assert(fs.existsSync(htmlPath) && fs.existsSync(cssPath) && fs.existsSync(jsPath), `${name} 三文件齐全`);
  const html = fs.readFileSync(htmlPath, "utf8");
  const js = fs.readFileSync(jsPath, "utf8");
  for (const id of requiredChrome) assert(html.includes(`id="${id}"`), `${name} 包含按钮/界面 #${id}`);
  assert(html.includes("../shared/theme.css") && html.includes("../shared/core.js"), `${name} 引用共享只读视觉与规则层`);
  assert(html.includes("../../web-5.9/game-data.js"), `${name} 读取4.7完整诗池副本`);
  assert(/setTimeout\(|aiTurn|enemyTurn|nextRound/.test(js), `${name} 包含对手/轮次推进`);
  assert(/finish|finishCheck|end\(\)/.test(js), `${name} 包含胜负结算`);
  const referencedIds = Array.from(js.matchAll(/getElementById\(["']([^"']+)/g), (match) => match[1]);
  const missingIds = Array.from(new Set(referencedIds)).filter((id) => !html.includes(`id="${id}"`));
  assert(missingIds.length === 0, `${name} 脚本引用的界面节点全部存在${missingIds.length ? `：${missingIds.join("、")}` : ""}`);
  try { new Function(js); assert(true, `${name} JavaScript可解析`); } catch (error) { assert(false, `${name} JavaScript解析失败：${error.message}`); }
  try {
    delete require.cache[require.resolve(jsPath)];
    const model = require(jsPath);
    assert(model && typeof model.smoke === "function" && model.smoke() === true, `${name} 核心回合规则冒烟通过`);
  } catch (error) { assert(false, `${name} 核心回合规则异常：${error.message}`); }
}

if (failures) {
  console.error(`\n${failures} 项检查失败。`);
  process.exitCode = 1;
} else {
  console.log(`\n全部 ${variants.length} 个独立玩法通过冒烟检查。`);
}
