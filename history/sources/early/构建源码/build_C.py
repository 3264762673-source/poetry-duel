# -*- coding: utf-8 -*-
"""构建 诗战4.0·千秋诗宴：拼接C_part1+C_part2，注入卡池与逐句画面表。
4.0 全部美术为程序化SVG（每张卡独一无二的卡图），不再嵌入任何栅格图片。"""
import os, sys, json

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = r"C:\Users\Pa\Desktop\游概作业版本\2.0\诗战4.7·千秋诗宴.html"

pools = json.load(open(os.path.join(HERE, "pools_4.json"), encoding="utf-8"))
scenes_path = os.path.join(HERE, "artscenes_4.json")
scenes = json.load(open(scenes_path, encoding="utf-8")) if os.path.exists(scenes_path) else {}

p1 = open(os.path.join(HERE, "C_part1.html"), encoding="utf-8").read()
p2 = open(os.path.join(HERE, "C_part2.html"), encoding="utf-8").read()
art = open(os.path.join(HERE, "C_art.js"), encoding="utf-8").read()
idx = p1.rfind("</body>")
assert idx > 0
html = p1[:idx] + p2

m1 = "/*__ARTENGINE__*/"
m2 = "/*__POOLSJSON__*/null"
m3 = "/*__SCENESJSON__*/{}"
assert m1 in html, "引擎占位符缺失"
html = html.replace(m1, art, 1)
assert m2 in html, "卡池占位符缺失"
assert m3 in html, "画面表占位符缺失"
html = html.replace(m2, json.dumps(pools, ensure_ascii=False), 1)
html = html.replace(m3, json.dumps(scenes, ensure_ascii=False), 1)
assert "/*__ARTJSON__*/" not in html, "4.0 不应再引用栅格素材 ART"

with open(OUT, "w", encoding="utf-8") as f:
    f.write(html)
nverse = sum(len(pm["cards"]) for p in pools for pm in p["poems"])
print(f"OK → {OUT}")
print(f"卡池{sum(len(p['poems']) for p in pools)}首/{nverse}句 · 画面表{len(scenes)}条 · 文件{os.path.getsize(OUT)/1024:.0f}KB")
