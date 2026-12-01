import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const web = path.join(root, "web-5.9");
const html = fs.readFileSync(path.join(web, "index.html"), "utf8");
const app = fs.readFileSync(path.join(web, "app.js"), "utf8");
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(web, "game-data.js"), "utf8"), context);
const data = context.window.POEM_CARD_DATA;
const checks = [];
const check = (condition, message) => {
  if (!condition) throw new Error(`校验失败：${message}`);
  checks.push(message);
};

check(/<link rel="stylesheet" href="styles\.css">/.test(html), "HTML独立加载CSS");
check(/<script src="game-data\.js"><\/script>\s*<script src="engine\.js"><\/script>\s*<script src="app\.js"><\/script>/.test(html), "HTML按顺序独立加载数据、引擎和应用JS");
check(!/<style[\s>]/i.test(html) && !/<script(?!\s+src=)[\s>]/i.test(html), "HTML没有内联style或script块");
check(data.pools.length === 6, "保留6位诗人");
check(data.pools.reduce((sum, pool) => sum + pool.poems.length, 0) === 72, "保留72首诗");
check(data.pools.reduce((sum, pool) => sum + pool.poems.reduce((count, poem) => count + poem.cards.length, 0), 0) === 288, "保留288张诗句牌");
check(data.pools.every((pool) => pool.poems.every((poem) => poem.cards.length === 4)), "基础卡池每首诗固定4句");

const missing = [];
const safeName = (value) => String(value).replaceAll("·", "_").replaceAll("/", "_");
for (const pool of data.pools) {
  const portrait = path.join(root, "assets", "portraits", `${pool.poet}.png`);
  if (!fs.existsSync(portrait)) missing.push(path.relative(root, portrait));
  for (const poem of pool.poems) {
    const poemArt = path.join(root, "assets", "art", "poems", pool.poet, `${safeName(poem.title)}.svg`);
    if (!fs.existsSync(poemArt)) missing.push(path.relative(root, poemArt));
    poem.cards.forEach((_, index) => {
      const cardArt = path.join(root, "assets", "art", "verses", pool.poet, `${safeName(poem.title)}_${String(index + 1).padStart(2, "0")}.svg`);
      if (!fs.existsSync(cardArt)) missing.push(path.relative(root, cardArt));
    });
  }
}
check(missing.length === 0, "全部诗人头像、诗篇图和288张卡图均可定位");
check(!/(意境和鸣|跨回合诗卷)/.test(`${html}\n${app}`), "5.9文案不残留旧共鸣/跨回合规则");
check(/turnSeconds:\s*20/.test(app) && /roundLimit:\s*6/.test(app), "速战20秒思考并在6轮内结束");
check(/stopTurnClock\(\)/.test(app) && /timers:\s*new Set\(\)/.test(app), "对局含操作锁与可取消计时器");
check(/pauseAware\s*&&\s*app\.game\.modalPause[\s\S]{0,120}schedule\(callback,\s*150/.test(app), "教学弹窗会暂停并重排AI/结算任务");

for (const file of ["game-data.js", "engine.js", "app.js"]) {
  execFileSync(process.execPath, ["--check", path.join(web, file)], { stdio: "pipe" });
}
checks.push("三个JavaScript文件均通过语法检查");

console.log(checks.map((item) => `✓ ${item}`).join("\n"));
console.log(`\n诗牌5.9静态验收：${checks.length}项全部通过。`);
