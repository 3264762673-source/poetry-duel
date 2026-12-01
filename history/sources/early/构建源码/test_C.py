# -*- coding: utf-8 -*-
"""联机版 UI 全页面走查 + 对局流程测试"""
import os, sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
SHOT = os.path.join(HERE, "shots_C")
os.makedirs(SHOT, exist_ok=True)
URL = "file:///" + r"C:\Users\Pa\Desktop\游概作业版本\2.0\诗战4.7·千秋诗宴.html".replace("\\", "/")

errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    pg = b.new_page(viewport={"width": 1500, "height": 940})
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(URL)
    pg.wait_for_timeout(1200)
    pg.screenshot(path=f"{SHOT}/C1_home.png")
    # 选将
    pg.click("#homeSolo"); pg.wait_for_timeout(700)
    pg.screenshot(path=f"{SHOT}/C2_hero.png")
    # 选王维 + 第二形态 + 加点
    pg.click(".poetCard[data-poet='王维']"); pg.wait_for_timeout(400)
    forms = pg.locator("#heroForms .heroCard")
    print("英雄形态数:", forms.count())
    if forms.count() >= 2: forms.nth(1).click(); pg.wait_for_timeout(300)
    btns = pg.locator("#heroAlloc .statBtn[data-d='1']:not(.off)")
    for _ in range(3):
        if btns.count(): btns.nth(0).click(); pg.wait_for_timeout(150)
    pg.screenshot(path=f"{SHOT}/C3_hero_alloc.png")
    # 藏诗阁
    pg.click("#heroToDeck"); pg.wait_for_timeout(700)
    pg.click("#deckAuto"); pg.wait_for_timeout(500)
    pg.screenshot(path=f"{SHOT}/C4_deck.png")
    # 开战
    pg.click("#deckBattle"); pg.wait_for_timeout(900)
    pg.screenshot(path=f"{SHOT}/C5_battle.png")
    hand = pg.locator("#hand .card")
    print("手牌数:", hand.count())
    # 打8轮
    for r in range(8):
        if pg.locator("#endOverlay.show").count():
            pg.screenshot(path=f"{SHOT}/C8_end.png"); break
        if pg.locator("#cineOverlay.show").count():
            pg.screenshot(path=f"{SHOT}/C7_cine.png")
            pg.click("#cineOverlay", force=True); pg.wait_for_timeout(250)
        hand = pg.locator("#hand .card")
        if not hand.count():
            if pg.locator("#endBtn:not([disabled])").count(): pg.click("#endBtn")
            pg.wait_for_timeout(2400); continue
        hand.nth(0).click(); pg.wait_for_timeout(250)
        if r == 0: pg.screenshot(path=f"{SHOT}/C6_selected.png")
        if pg.locator("#playBtn:not([disabled])").count(): pg.click("#playBtn")
        pg.wait_for_timeout(2600)
        if pg.locator("#cineOverlay.show").count():
            pg.screenshot(path=f"{SHOT}/C7_cine.png")
            pg.click("#cineOverlay", force=True); pg.wait_for_timeout(250)
    pg.screenshot(path=f"{SHOT}/C9_battle_late.png")
    # 离开对局 → 图鉴 / 工坊 / 教学 / 联机
    pg.on("dialog", lambda d: d.accept())
    if pg.locator("#endOverlay.show").count():
        pg.screenshot(path=f"{SHOT}/C8_end.png"); pg.click("#endClose"); pg.wait_for_timeout(400)
    pg.click("#quitBtn"); pg.wait_for_timeout(700)
    pg.click("#homeCodex"); pg.wait_for_timeout(800)
    pg.screenshot(path=f"{SHOT}/C10_codex.png")
    # 点开一首诗
    if pg.locator("#codexGrid .cxWrap").count():
        pg.locator("#codexGrid .cxWrap").nth(0).click(); pg.wait_for_timeout(500)
        pg.screenshot(path=f"{SHOT}/C11_zoom.png")
        pg.click("#zoomOverlay", position={"x": 20, "y": 20}); pg.wait_for_timeout(300)
    pg.click(".navBtn[data-page='forge']"); pg.wait_for_timeout(800)
    pg.screenshot(path=f"{SHOT}/C12_forge.png")
    pg.click(".navBtn[data-page='guide']"); pg.wait_for_timeout(600)
    pg.screenshot(path=f"{SHOT}/C13_guide.png")
    pg.click(".navBtn[data-page='online']"); pg.wait_for_timeout(600)
    pg.screenshot(path=f"{SHOT}/C14_online.png")
    b.close()

print("console errors:", len(errors))
for e in errors[:12]: print("  !", e[:250])
print("done")
