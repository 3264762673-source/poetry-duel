# -*- coding: utf-8 -*-
"""联机对战双页签实测：建房/加入/双方出牌/同步校验"""
import os, sys, random
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
SHOT = os.path.join(HERE, "shots_C")
URL = "file:///" + r"C:\Users\Pa\Desktop\游概作业版本\2.0\诗战4.7·千秋诗宴.html".replace("\\", "/")
ROOM = "sztest" + str(random.randint(1000, 9999))

errs1, errs2 = [], []
def prep(pg, poet):
    pg.goto(URL); pg.wait_for_timeout(1000)
    pg.click("#homeSolo"); pg.wait_for_timeout(500)
    pg.click(f".poetCard[data-poet='{poet}']"); pg.wait_for_timeout(300)
    pg.click("#heroToDeck"); pg.wait_for_timeout(500)
    pg.click("#deckAuto"); pg.wait_for_timeout(400)
    pg.click(".navBtn[data-page='online']"); pg.wait_for_timeout(500)

with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    ctx = b.new_context(viewport={"width": 1400, "height": 900})
    pg1 = ctx.new_page(); pg2 = ctx.new_page()
    pg1.on("pageerror", lambda e: errs1.append(str(e)))
    pg2.on("pageerror", lambda e: errs2.append(str(e)))
    prep(pg1, "李白")
    prep(pg2, "高适")
    pg1.fill("#roomCode", ROOM); pg1.click("#hostBtn")
    pg1.wait_for_timeout(4000)
    print("host status:", pg1.locator("#netStatus").inner_text()[:60])
    pg2.fill("#roomCode", ROOM); pg2.click("#joinBtn")
    pg2.wait_for_timeout(5000)
    print("guest status:", pg2.locator("#netStatus").inner_text()[:60])
    # 应该都进了对战页
    onb1 = pg1.locator("#page-battle.show").count()
    onb2 = pg2.locator("#page-battle.show").count()
    print("host battle page:", onb1, "guest battle page:", onb2)
    if onb1 and onb2:
        pg1.screenshot(path=f"{SHOT}/CN1_host.png")
        pg2.screenshot(path=f"{SHOT}/CN2_guest.png")
        for rnd in range(3):
            # 房主选1张打出
            h1 = pg1.locator("#hand .card")
            if h1.count():
                h1.nth(0).click(); pg1.wait_for_timeout(250)
                if pg1.locator("#playBtn:not([disabled])").count(): pg1.click("#playBtn")
            pg1.wait_for_timeout(500)
            # 访客选1张打出
            h2 = pg2.locator("#hand .card")
            if h2.count():
                h2.nth(0).click(); pg2.wait_for_timeout(250)
                if pg2.locator("#playBtn:not([disabled])").count(): pg2.click("#playBtn")
            pg1.wait_for_timeout(2800); pg2.wait_for_timeout(300)
            for pg in (pg1, pg2):
                if pg.locator("#cineOverlay.show").count(): pg.click("#cineOverlay")
            m1 = pg1.locator("#message").inner_text()
            m2 = pg2.locator("#message").inner_text()
            r1 = pg1.locator("#playerSub").inner_text()
            r2 = pg2.locator("#playerSub").inner_text()
            print(f"回合{rnd+1}: host[{m1[:18]}|{r1}] guest[{m2[:18]}|{r2}]")
        pg1.screenshot(path=f"{SHOT}/CN3_host_mid.png")
        pg2.screenshot(path=f"{SHOT}/CN4_guest_mid.png")
        # 校验双方牌库数是否镜像一致
        d1 = pg1.evaluate("state.player.deck.length + ',' + state.enemy.deck.length")
        d2 = pg2.evaluate("state.enemy.deck.length + ',' + state.player.deck.length")
        print("同步校验(host我/敌 vs guest敌/我):", d1, "vs", d2, "一致" if d1 == d2 else "不一致!")
    b.close()

print("pageerrors host:", len(errs1), "guest:", len(errs2))
for e in (errs1 + errs2)[:8]: print("  !", e[:200])
print("done")
