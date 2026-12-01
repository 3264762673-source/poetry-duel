# -*- coding: utf-8 -*-
"""构建 诗战3.0·千秋诗宴·联机版：拼接part1+part2，注入卡池与素材"""
import os, sys, json, base64

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")
OUT = r"C:\Users\Pa\Desktop\游概作业版本\2.0\诗战3.0·千秋诗宴·联机版.html"

# 素材键（B版）
USE = {
    # 卡图裁切
    "c1f":"card_1_focus.webp","c1t":"card_1_top.webp","c1full":"card_1_full.webp",
    "c2f":"card_2_focus.webp","c2b":"card_2_bot.webp","c2t":"card_2_top.webp","c2full":"card_2_full.webp",
    "c3f":"card_3_focus.webp","c3full":"card_3_full.webp","c3b":"card_3_bot.webp",
    "c4b":"card_4_bot.webp","c4t":"card_4_top.webp","c4r":"card_4_right.webp",
    "c5f":"card_5_focus.webp","c5bl":"card_5_blossom.webp","c5b":"card_5_bot.webp",
    "c6f":"card_6_focus.webp",
    "c7full":"card_7_full.webp","c7m":"card_7_mist.webp","c7b":"card_7_bot.webp","c7t":"card_7_top.webp",
    "c8c":"card_8_cloud.webp","c8t":"card_8_top.webp","c8g":"card_8_gate.webp","c8full":"card_8_full.webp",
    "c9f":"card_9_focus.webp","c9t":"card_9_top.webp",
    # 诗人立绘
    "hero李白":"hero_5.webp","hero杜甫":"hero_4.webp","hero王维":"hero_7.webp",
    "hero白居易":"hero_2.webp","hero贾岛":"hero_1.webp","hero高适":"hero_9.webp",
    # 页面背景
    "bgMenu":"bg_menu.webp","bgHero":"bg_hero.webp","bgDeck":"bg_deck.webp",
    "bgBattle":"bg_battle.webp","bgOnline":"bg_online.webp","bgCodex":"bg_codex.webp","bgEditor":"bg_editor.webp",
}

art = {}
total = 0
for key, fname in USE.items():
    with open(os.path.join(ASSETS, fname), "rb") as f:
        data = f.read()
    total += len(data)
    art[key] = "data:image/webp;base64," + base64.b64encode(data).decode()

pools = json.load(open(os.path.join(HERE, "pools_final.json"), encoding="utf-8"))

p1 = open(os.path.join(HERE, "B_part1.html"), encoding="utf-8").read()
p2 = open(os.path.join(HERE, "B_part2.html"), encoding="utf-8").read()
idx = p1.rfind("</body>")
assert idx > 0
html = p1[:idx] + p2

m1 = "/*__ARTJSON__*/{}"
m2 = "/*__POOLSJSON__*/null"
assert m1 in html and m2 in html, "占位符缺失"
html = html.replace(m1, json.dumps(art, ensure_ascii=False), 1)
html = html.replace(m2, json.dumps(pools, ensure_ascii=False), 1)

with open(OUT, "w", encoding="utf-8") as f:
    f.write(html)
print(f"OK → {OUT}")
print(f"素材{len(USE)}项 原始{total/1024:.0f}KB · 卡池{sum(len(p['poems']) for p in pools)}首 · 文件{os.path.getsize(OUT)/1024:.0f}KB")
