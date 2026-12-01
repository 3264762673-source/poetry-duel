# -*- coding: utf-8 -*-
"""典藏版 UI 冒烟测试 + 截图"""
import os, sys, time
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
SHOT = os.path.join(HERE, "shots")
os.makedirs(SHOT, exist_ok=True)
URL = "file:///" + r"C:\Users\Pa\Desktop\游概作业版本\2.0\诗战0.9·典藏版.html".replace("\\", "/")

errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    pg = b.new_page(viewport={"width": 1500, "height": 940})
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(URL)
    pg.wait_for_timeout(900)
    # 关掉首次教学弹窗（如出现）截图教学
    if pg.locator("#tutOverlay.show").count():
        pg.screenshot(path=f"{SHOT}/A1_tutorial.png")
        # 翻两页看看
        pg.click("#tutNext"); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{SHOT}/A2_tutorial2.png")
        pg.click("#tutOverlay", position={"x": 10, "y": 10}); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{SHOT}/A3_welcome.png")
    # 开始对战 → 构筑
    pg.click("#wStart"); pg.wait_for_timeout(500)
    pg.screenshot(path=f"{SHOT}/A4_deckbuild.png")
    # 选2首诗
    picks = pg.locator("#deckPoemGrid .poemPick")
    print("诗数:", picks.count())
    picks.nth(0).click(); pg.wait_for_timeout(150)
    picks.nth(1).click(); pg.wait_for_timeout(150)
    picks.nth(2).click(); pg.wait_for_timeout(150)
    pg.screenshot(path=f"{SHOT}/A5_deckpicked.png")
    pg.click("#deckConfirm"); pg.wait_for_timeout(900)
    pg.screenshot(path=f"{SHOT}/A6_battle.png")
    # 选中手牌第一张
    hand = pg.locator("#hand .card")
    print("手牌数:", hand.count())
    if hand.count():
        hand.nth(0).click(); pg.wait_for_timeout(300)
        pg.screenshot(path=f"{SHOT}/A7_selected.png")
        # 打出
        if pg.locator("#playBtn:not([disabled])").count():
            pg.click("#playBtn")
            pg.wait_for_timeout(2600)
            pg.screenshot(path=f"{SHOT}/A8_after_play.png")
    # 连打几轮（每轮选第一张能出的）
    for r in range(8):
        if pg.locator("#endOverlay.show").count():
            pg.screenshot(path=f"{SHOT}/A9_end.png")
            break
        hand = pg.locator("#hand .card")
        if not hand.count():
            pg.click("#endBtn") if pg.locator("#endBtn:not([disabled])").count() else None
            pg.wait_for_timeout(2200)
            continue
        hand.nth(0).click(); pg.wait_for_timeout(200)
        if pg.locator("#playBtn:not([disabled])").count():
            pg.click("#playBtn")
        pg.wait_for_timeout(2600)
        # 关掉可能的过场
        if pg.locator("#cineOverlay.show").count():
            pg.screenshot(path=f"{SHOT}/A10_cine.png")
            pg.click("#cineOverlay"); pg.wait_for_timeout(200)
    pg.screenshot(path=f"{SHOT}/A11_final.png")
    # 编辑器
    if pg.locator("#endOverlay.show").count():
        pg.click("#endClose"); pg.wait_for_timeout(300)
    pg.click("#editBtn"); pg.wait_for_timeout(500)
    pg.screenshot(path=f"{SHOT}/A12_editor.png")
    b.close()

print("console errors:", len(errors))
for e in errors[:12]:
    print("  !", e[:220])
print("done")
