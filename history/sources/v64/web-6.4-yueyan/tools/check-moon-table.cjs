// Run with PLAYWRIGHT_MODULE, BROWSER_EXECUTABLE, and optionally TABLE_URL.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const dest = path.join(__dirname, "../verification");
fs.mkdirSync(dest, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE || undefined, headless: true,
    args: ["--enable-webgl", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(process.env.TABLE_URL || "http://127.0.0.1:8070/web-6.4-yueyan/");
    await page.waitForFunction(() => window.PoemTable && document.querySelector(".yy-chain"));
    await page.locator("#hallQuick").click();
    await page.waitForFunction(() => document.body.dataset.modelLoaded === "true");
    await page.selectOption("#tableQuality", "low");
    await page.locator(".fan-card").first().waitFor();
    await page.locator(".fan-card").first().click();
    await page.waitForFunction(() => document.querySelector(".yy-chain b").textContent.includes("1 / 4"));
    const snapshot = () => page.evaluate(() => {
      const s = PoemTableBridge.getPublicState();
      return { round: s.round, selected: s.selected, playerHand: s.player.hand.map(c => c.id),
               enemyHand: s.enemy.hand, playerLife: s.player.life, enemyLife: s.enemy.life };
    });
    const selected = await snapshot();
    assert(selected.enemyHand.every(c => c.hidden && Object.keys(c).length === 1));
    await page.screenshot({path:path.join(dest,"battle-desktop.png")});
    // Same hand and selection. Independently test whether a second selection outline helps.
    await page.addStyleTag({content:"#page-battle #tableHandFan .fan-card.selected{outline:3px solid #fff1bb;outline-offset:1px}"})
      .then(async style => {await page.screenshot({path:path.join(dest,"battle-selection-outline.png")});await style.evaluate(el=>el.remove())});
    assert.deepEqual(await snapshot(),selected);
    await page.locator("#tableInspectSelected").click();
    assert(await page.locator("#inspectVerse").innerText());
    await page.locator("#inspectClose").click();
    await page.setViewportSize({width:390,height:844});
    assert(await page.evaluate(() => ["tablePlay", "tablePass"].every(id => {
      const button = document.getElementById(id);
      const r = button.getBoundingClientRect();
      return !button.disabled && button.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
    })), "Both narrow-screen actions must be hit-testable after selecting a card");
    await page.screenshot({path:path.join(dest,"battle-mobile.png")});
    await page.locator(".yy-goal-toggle").click();
    assert(await page.locator("#poemGoals").isVisible());
    await page.keyboard.press("Escape");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert(overflow <= 1);
    await page.locator("#tableClear").click();
    assert.equal((await snapshot()).selected.length,0);
    await page.locator(".fan-card").first().click();
    await page.locator("#tablePlay").click();
    await page.waitForFunction(round => {
      const s=PoemTableBridge.getPublicState();
      return s.round > round || s.over;
    }, selected.round, {timeout:30000});
    await page.locator("#tableLogButton").click();
    assert(await page.locator("#tableJournal").isVisible());
    await page.locator("#journalClose").click();
    await page.locator("#table2D").click();
    assert(await page.locator("#legacyBattle").isVisible());
    await page.screenshot({path:path.join(dest,"battle-flat.png")});
    await page.locator("#table2D").click();
    assert(await page.locator("#tableCanvas").isVisible());
    assert.deepEqual(errors,[]);
    console.log("PASS: model, private hand, fixed-position A/B, inspect, narrow screen, goals, cancel, commit, journal, flat/3D");
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
