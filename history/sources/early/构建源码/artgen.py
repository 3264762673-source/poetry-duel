# -*- coding: utf-8 -*-
"""卡图素材管线：9张油画 → 英雄立绘/卡面裁切/页面背景 (WebP)"""
import os, sys, json
from PIL import Image, ImageEnhance, ImageFilter, ImageOps

sys.stdout.reconfigure(encoding='utf-8')
SRC = r"C:\Users\Pa\Desktop\游概作业版本\2.0\图"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets")
os.makedirs(OUT, exist_ok=True)

CARD_W, CARD_H = 300, 420          # 卡面 5:7
HERO_W, HERO_H = 480, 640          # 立绘 3:4
BG_W, BG_H = 1600, 900             # 页面背景 16:9

# 每张画的裁切定义: name -> (x0,y0,x1,y1) 归一化
CROPS = {
    1: {"full": (0.02,0.02,0.98,0.98), "focus": (0.08,0.02,0.98,0.72), "top": (0.0,0.0,1.0,0.55), "bot": (0.0,0.45,1.0,1.0)},
    2: {"full": (0.02,0.02,0.98,0.98), "focus": (0.08,0.03,1.0,0.80), "top": (0.0,0.0,1.0,0.55), "bot": (0.0,0.45,1.0,1.0)},
    3: {"full": (0.02,0.02,0.98,0.98), "focus": (0.05,0.05,0.95,0.80), "top": (0.0,0.0,1.0,0.55), "bot": (0.0,0.45,1.0,1.0)},
    4: {"full": (0.02,0.02,0.98,0.98), "focus": (0.0,0.15,0.62,0.80), "right": (0.35,0.20,1.0,0.90), "top": (0.0,0.0,1.0,0.55), "bot": (0.0,0.45,1.0,1.0)},
    5: {"full": (0.02,0.02,0.98,0.98), "focus": (0.12,0.0,1.0,0.78), "top": (0.0,0.0,1.0,0.55), "bot": (0.0,0.45,1.0,1.0), "blossom": (0.0,0.0,0.55,0.45)},
    6: {"full": (0.02,0.02,0.98,0.98), "focus": (0.05,0.0,0.95,0.75), "top": (0.0,0.0,1.0,0.55), "bot": (0.0,0.45,1.0,1.0)},
    7: {"full": (0.02,0.02,0.98,0.98), "focus": (0.02,0.15,0.85,0.90), "mist": (0.05,0.0,0.95,0.50), "top": (0.0,0.0,1.0,0.55), "bot": (0.0,0.45,1.0,1.0)},
    8: {"full": (0.02,0.02,0.98,0.98), "gate": (0.0,0.35,1.0,1.0), "cloud": (0.0,0.0,1.0,0.55), "top": (0.0,0.0,1.0,0.55), "bot": (0.0,0.45,1.0,1.0)},
    9: {"full": (0.02,0.02,0.98,0.98), "focus": (0.02,0.02,0.98,0.75), "top": (0.0,0.0,1.0,0.55), "bot": (0.0,0.45,1.0,1.0)},
}

def crop_norm(im, box):
    w, h = im.size
    return im.crop((int(box[0]*w), int(box[1]*h), int(box[2]*w), int(box[3]*h)))

def fit_cover(im, tw, th):
    """裁切至目标比例后缩放（cover）"""
    w, h = im.size
    tr = tw / th
    r = w / h
    if r > tr:  # 太宽 → 裁左右
        nw = int(h * tr)
        x = (w - nw) // 2
        im = im.crop((x, 0, x + nw, h))
    else:       # 太高 → 裁上下（偏上，人物多在上方）
        nh = int(w / tr)
        y = int((h - nh) * 0.30)
        im = im.crop((0, y, w, y + nh))
    return im.resize((tw, th), Image.LANCZOS)

def grade(im, sat=1.06, con=1.06, bri=1.0):
    im = ImageEnhance.Color(im).enhance(sat)
    im = ImageEnhance.Contrast(im).enhance(con)
    im = ImageEnhance.Brightness(im).enhance(bri)
    return im

manifest = {}
for n in range(1, 10):
    src = Image.open(os.path.join(SRC, f"{n}.jpg")).convert("RGB")
    for cname, box in CROPS[n].items():
        c = crop_norm(src, box)
        # 卡面
        card = grade(fit_cover(c, CARD_W, CARD_H))
        f = f"card_{n}_{cname}.webp"
        card.save(os.path.join(OUT, f), "WEBP", quality=74)
        manifest[f"card:{n}:{cname}"] = f
    # 立绘（全图 cover 3:4）
    hero = grade(fit_cover(crop_norm(src, CROPS[n]["full"]), HERO_W, HERO_H), sat=1.08, con=1.08)
    f = f"hero_{n}.webp"
    hero.save(os.path.join(OUT, f), "WEBP", quality=80)
    manifest[f"hero:{n}"] = f

# 页面背景（压暗+微模糊，供文字浮层）
BGS = {
    "menu":   (8, (0.0, 0.18, 1.0, 0.92), 0.62, 1.5),
    "battle": (7, (0.0, 0.10, 1.0, 0.95), 0.50, 2.5),
    "deck":   (5, (0.0, 0.05, 1.0, 0.90), 0.52, 2.0),
    "online": (3, (0.0, 0.02, 1.0, 0.85), 0.48, 2.5),
    "editor": (2, (0.0, 0.05, 1.0, 0.90), 0.45, 3.0),
    "codex":  (4, (0.0, 0.05, 1.0, 0.90), 0.50, 2.0),
    "hero":   (9, (0.0, 0.02, 1.0, 0.90), 0.55, 1.5),
}
for name, (n, box, bright, blur) in BGS.items():
    src = Image.open(os.path.join(SRC, f"{n}.jpg")).convert("RGB")
    bg = fit_cover(crop_norm(src, box), BG_W, BG_H)
    bg = bg.filter(ImageFilter.GaussianBlur(blur))
    bg = grade(bg, sat=0.92, con=1.02, bri=bright)
    f = f"bg_{name}.webp"
    bg.save(os.path.join(OUT, f), "WEBP", quality=58)
    manifest[f"bg:{name}"] = f

# 宣纸纹理（程序生成）
import random
random.seed(7)
paper = Image.new("RGB", (512, 512), (244, 231, 201))
px = paper.load()
for y in range(512):
    for x in range(512):
        v = random.randint(-7, 7)
        r, g, b = px[x, y]
        px[x, y] = (max(0, min(255, r + v)), max(0, min(255, g + v)), max(0, min(255, b + v - 1)))
paper = paper.filter(ImageFilter.GaussianBlur(0.5))
# 纤维
from PIL import ImageDraw
d = ImageDraw.Draw(paper)
for _ in range(220):
    x, y = random.randint(0, 511), random.randint(0, 511)
    ln = random.randint(4, 26)
    ang = random.random()
    dx, dy = (ln, int(ln * (random.random() - 0.5) * 0.4)) if ang > 0.5 else (int(ln * (random.random() - 0.5) * 0.4), ln)
    shade = random.choice([(226, 210, 176), (250, 240, 214), (233, 219, 188)])
    d.line((x, y, x + dx, y + dy), fill=shade, width=1)
paper.save(os.path.join(OUT, "paper.webp"), "WEBP", quality=70)
manifest["tex:paper"] = "paper.webp"

sizes = {f: os.path.getsize(os.path.join(OUT, f)) for f in sorted(set(manifest.values()))}
total = sum(sizes.values())
print(f"生成 {len(sizes)} 个文件，共 {total/1024:.0f} KB")
for f, s in sizes.items():
    print(f"  {f}: {s/1024:.1f} KB")
with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as fp:
    json.dump(manifest, fp, ensure_ascii=False, indent=1)
