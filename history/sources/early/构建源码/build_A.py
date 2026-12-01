# -*- coding: utf-8 -*-
"""构建 诗战0.9·典藏版：把 A_template.html 中的 __ARTJSON__ 替换为 base64 资产"""
import os, sys, json, base64

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")
PART1 = os.path.join(HERE, "A_part1.html")
PART2 = os.path.join(HERE, "A_part2.html")
OUT = r"C:\Users\Pa\Desktop\游概作业版本\2.0\诗战0.9·典藏版.html"

# 典藏版用到的素材（键名 → 文件）
USE = {
    # 页面背景
    "bgBattle": "bg_battle.webp",
    "bgDeck": "bg_deck.webp",
    "paper": "paper.webp",
    # 诗人立绘
    "hero李白": "hero_5.webp",
    "hero杜甫": "hero_4.webp",
    "hero贾岛": "hero_1.webp",
    # 诗牌卡图（诗人|诗名 → 裁切）
    "李白|望庐山瀑布": "card_7_focus.webp",
    "李白|送孟浩然之广陵": "card_4_focus.webp",
    "李白|赠郭将军": "card_9_focus.webp",
    "李白|早发白帝城": "card_8_cloud.webp",
    "杜甫|登高": "card_7_mist.webp",
    "杜甫|绝句·两个黄鹂鸣翠柳": "card_5_blossom.webp",
    "杜甫|咏怀古迹五首其五": "card_8_gate.webp",
    "杜甫|春望": "card_5_bot.webp",
    "贾岛|寻隐者不遇": "card_7_full.webp",
    "贾岛|剑客": "card_1_focus.webp",
    "贾岛|题李凝幽居": "card_3_focus.webp",
    "贾岛|渡桑乾": "card_2_focus.webp",
    # 诗人缺省卡图（编辑器新增诗时兜底）
    "poet李白": "card_5_focus.webp",
    "poet杜甫": "card_4_right.webp",
    "poet贾岛": "card_1_full.webp",
}

art = {}
total = 0
for key, fname in USE.items():
    p = os.path.join(ASSETS, fname)
    with open(p, "rb") as f:
        data = f.read()
    total += len(data)
    art[key] = "data:image/webp;base64," + base64.b64encode(data).decode()

with open(PART1, "r", encoding="utf-8") as f:
    p1 = f.read()
with open(PART2, "r", encoding="utf-8") as f:
    p2 = f.read()

# part1 去掉收尾标签，与 part2（含收尾）拼接
idx = p1.rfind("</body>")
assert idx > 0, "part1 缺少 </body>"
html = p1[:idx] + p2

marker = "/*__ARTJSON__*/{}"
assert marker in html, "模板中找不到 ARTJSON 占位符"
html = html.replace(marker, json.dumps(art, ensure_ascii=False), 1)

with open(OUT, "w", encoding="utf-8") as f:
    f.write(html)
print(f"OK → {OUT}  素材{len(USE)}项 原始{total/1024:.0f}KB  文件总大小{os.path.getsize(OUT)/1024:.0f}KB")
