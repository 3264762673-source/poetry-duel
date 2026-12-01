# -*- coding: utf-8 -*-
"""特效与提示框专项验证"""
import os, sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
SHOT = os.path.join(HERE, "shots_C")
URL = "file:///" + r"C:\Users\Pa\Desktop\游概作业版本\2.0\诗战4.7·千秋诗宴.html".replace("\\", "/")

errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    pg = b.new_page(viewport={"width": 1500, "height": 940})
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(900)
    # 快速开局
    pg.click("#homeSolo"); pg.wait_for_timeout(600)
    pg.click(".poetCard[data-poet='李白']"); pg.wait_for_timeout(300)
    pg.click("#heroToDeck"); pg.wait_for_timeout(600)
    pg.click("#deckAuto"); pg.wait_for_timeout(400)
    pg.click("#deckBattle"); pg.wait_for_timeout(900)

    # 1) 悬停手牌效果词条 → 提示框
    card0 = pg.locator("#hand .card").first
    card0.hover(); pg.wait_for_timeout(350)
    kw = pg.locator("#hand .card:first-child .effectBar .kw")
    kw.hover(); pg.wait_for_timeout(400)
    tip = pg.locator("#kwTip.show")
    print("tooltip visible:", tip.count() == 1, "| text:", (tip.inner_text()[:60].replace(chr(10),' / ') if tip.count() else "无"))
    pg.screenshot(path=f"{SHOT}/fx1_tooltip.png")
    # 悬停五行玉佩
    pg.locator("#hand .medal.own").first.hover(); pg.wait_for_timeout(350)
    print("medal tooltip:", pg.locator("#kwTip.show").count() == 1)
    # 悬停血条
    pg.locator("#playerStats .hpNum").hover(); pg.wait_for_timeout(350)
    print("hp tooltip:", pg.locator("#kwTip.show").count() == 1)
    pg.screenshot(path=f"{SHOT}/fx2_tooltip_hp.png")

    # 2) 直接触发各特效函数，截图
    pg.evaluate("""()=>{
      slashFX(state.enemy,true); shieldFX(state.player); pierceFX(state.enemy);
    }""")
    pg.wait_for_timeout(220)
    pg.screenshot(path=f"{SHOT}/fx3_slash_shield.png")
    pg.evaluate("""()=>{
      drawFX(state.player,3); mendFX(state.player,3); chainFX(state.enemy,4); seekFX(state.player);
    }""")
    pg.wait_for_timeout(320)
    pg.screenshot(path=f"{SHOT}/fx4_draw_chain.png")

    # 3) 强制整诗爆发过场（表现层调用）
    pg.evaluate("""()=>{
      const pm=config['李白'].poems.find(p=>p.title==='静夜思');
      const cards=pm.lines.map((ln,i)=>({poem:'静夜思',poet:'李白',verse:ln.verse,lineNo:i+1}));
      poemCinematic(cards,'望月怀乡',state.player,'月');
    }""")
    pg.wait_for_timeout(1400)
    pg.screenshot(path=f"{SHOT}/fx5_cine.png")
    pg.wait_for_timeout(1600)

    # 4) 选中卡牌后的可接绿光/压暗状态
    pg.locator("#hand .card").first.click(); pg.wait_for_timeout(400)
    n_can = pg.locator("#hand .card.canlink").count()
    n_dim = pg.locator("#hand .card.dimmed").count()
    print("canlink:", n_can, "dimmed:", n_dim)
    pg.screenshot(path=f"{SHOT}/fx6_canlink.png")
    b.close()
print("errors:", errors[:6])
print("done")
