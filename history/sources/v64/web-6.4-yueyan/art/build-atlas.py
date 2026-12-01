"""Bake the original Yueyan UI glyphs, atlas map, CSS and reference sheet."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent
CELL, SCALE, PAD = 128, 3, 6
INK, GOLD, PALE, JADE, DEEP = "#162e31", "#c7a364", "#f6e5bb", "#6caa9c", "#204e51"
GLYPHS = [
    ("moon", "月印"), ("duel", "对弈"), ("hero", "诗人"), ("deck", "藏诗"),
    ("online", "联机"), ("codex", "图鉴"), ("forge", "工坊"), ("guide", "教学"),
    ("metal", "金"), ("wood", "木"), ("water", "水"), ("fire", "火"),
    ("earth", "土"), ("back", "卡背"), ("journal", "战报"), ("hall", "大厅"),
]


def paint(name):
    im = Image.new("RGBA", (CELL * SCALE, CELL * SCALE))
    d = ImageDraw.Draw(im)

    def pts(points):
        return [(round(x * SCALE), round(y * SCALE)) for x, y in points]

    def line(points, fill=GOLD, w=3):
        d.line(pts(points), fill, width=round(w * SCALE), joint="curve")

    def poly(points, fill=DEEP, edge=GOLD, w=3):
        d.polygon(pts(points), fill)
        if edge:
            line([*points, points[0]], edge, w)

    def ellipse(x, y, rx, ry, fill=None, edge=None, w=3):
        d.ellipse(pts([(x-rx, y-ry), (x+rx, y+ry)]), fill, edge, round(w*SCALE))

    def curve(a, b, c, e, detail=18):
        return [
            tuple((1-t)**3*p+3*(1-t)**2*t*q+3*(1-t)*t*t*r+t**3*s
                  for p, q, r, s in zip(a,b,c,e))
            for t in [n/detail for n in range(detail+1)]
        ]

    def path(a, *parts):
        seq = [a]
        for part in parts:
            if len(part)==2:
                seq.append(part)
            else:
                seq.extend(curve(seq[-1],part[:2],part[2:4],part[4:])[1:])
        return seq

    def petal(a,b,c,e,f,g,fill=JADE):
        poly(path(a,(*b,*c,*e),(*f,*g,*a)),fill,PALE,2.2)

    def ridge(points):
        line(points,INK,6)
        line(points,PALE,3.4)

    def accent(x,y,r=4):
        poly([(x,y-r*1.5),(x+r,y),(x,y+r*1.5),(x-r,y)],PALE,None)

    def scroll(x,y):
        ellipse(x,y,6,11,"#bcac88",GOLD,2)
        line([(x-2,y-7),(x-2,y+5)],PALE,2)

    if name in {"metal","wood","water","fire","earth"}:
        # The enamel field keeps the five inherited gameplay hues readable on varied card art.
        enamels={"metal":("#8a611e","#dfad46"), "wood":("#225c43","#67ac7a"),
                 "water":("#255772","#6ba4c0"),"fire":("#86382e","#d88c74"),
                 "earth":("#69492d","#b68b61")}
        low,hi=enamels[name]
        outline=path((64,10),(75,17,96,19,105,30),(110,49,116,69,108,86),
                     (101,102,82,111,64,118),(45,112,27,102,20,86),
                     (12,68,18,48,23,30),(34,20,53,17,64,10))
        poly(outline,INK,GOLD,3)
        inset=[(64+(x-64)*.87,64+(y-64)*.87) for x,y in outline]
        poly(inset,low,hi,2)
        for x,y in [(64,20),(29,36),(99,36),(31,88),(97,88),(64,107)]:
            accent(x,y,2.2)
        if name=="metal":
            poly([(64,35),(84,52),(64,89),(44,52)],hi,PALE,3)
            line([(44,52),(84,52),(64,89),(57,52),(64,35),(72,52),(64,89)],low,2.4)
        elif name=="wood":
            petal((43,85),(27,62),(58,38),(88,34),(86,66),(71,88),hi)
            line(path((39,91),(52,68,65,61,79,46)),PALE,3.7)
            line([(52,70),(50,60)],PALE,2.2)
            line([(60,63),(72,63)],PALE,2.2)
        elif name=="water":
            poly(path((65,33),(63,48,43,55,43,70),(43,96,83,97,85,70),
                      (86,57,74,49,65,33)), hi,PALE,3)
            line(path((52,68),(50,78,58,85,68,82)),PALE,3)
        elif name=="fire":
            poly(path((67,32),(68,50,54,49,54,62),(49,61,47,57,46,54),
                      (29,78,51,94,66,92),(96,88,90,70,80,55),(78,62,71,62,70,59),
                      (76,45,73,40,67,32)), hi,PALE,3)
            poly(path((65,65),(67,73,77,77,71,84),(62,96,52,80,59,75),(63,72,64,69,65,65)),low,None)
        else:
            poly([(32,84),(52,55),(60,64),(72,39),(97,84)],hi,PALE,3)
            poly([(52,55),(59,66),(54,64),(51,68),(48,65)],PALE,None)
            poly([(72,39),(82,59),(74,55),(69,61),(66,55)],PALE,None)
            line([(39,88),(89,88)],PALE,2)
    elif name=="moon":
        ellipse(64,63,46,46,DEEP,GOLD,3)
        ellipse(64,63,39,39,None,"#60968b",1.3)
        poly(path((85,38),(61,25,37,44,38,64),(40,88,69,98,89,75),
                  (67,85,53,68,57,54),(60,41,72,36,85,38)),"#e8cc88",PALE,2)
        accent(83,52,5)
        accent(70,63,2)
        for x,y in [(64,13),(64,113),(14,63),(114,63)]:accent(x,y,3.2)
    elif name=="duel":
        # A sword crossing an unfurled calligraphy brush.
        poly([(27,21),(38,27),(83,76),(77,82),(31,34)],"#6a9b99",PALE,3)
        line([(31,26),(77,75)],PALE,2)
        ridge([(68,84),(85,68)])
        ridge([(80,79),(98,99)])
        ellipse(99,101,4,4,GOLD,PALE,1.8)
        poly([(42,88),(91,33),(97,37),(49,93)],GOLD,PALE,2)
        petal((31,101),(39,93),(26,87),(46,79),(57,93),(43,101), "#6c9d93")
        line([(43,85),(47,89)],PALE,3)
        ridge([(92,34),(98,25)])
    elif name=="hero":
        # Profile of a poet in a high official's cap.
        poly(path((24,98),(25,84,43,81,49,74),(53,68),(42,59,45,46,49,43),
                  (77,41),(78,52),(85,60),(78,62),(77,72,72,74,66,75),
                  (66,82),(79,84,99,90,102,101),(24,101)),DEEP,PALE,3)
        poly([(40,42),(39,36),(45,32),(50,21),(68,23),(72,30),(83,31),(79,41)],"#56807b",PALE,2.8)
        line([(44,42),(76,38)],GOLD,3)
        line([(42,39),(28,33),(21,34)],GOLD,3)
        line([(72,36),(98,27),(107,28)],GOLD,3)
        line([(48,77),(62,89),(67,79)],GOLD,3.5)
        line([(62,89),(56,98)],GOLD,2.8)
    elif name=="deck":
        for sh in (0,7):
            poly([(23+sh,29+sh),(71+sh,21+sh),(83+sh,88+sh),(35+sh,96+sh)],INK,GOLD,2)
        poly([(42,37),(91,29),(103,97),(54,105)],DEEP,PALE,3)
        line([(51,44),(85,38),(94,91),(60,96),(51,44)],JADE,2)
        poly([(70,48),(85,63),(75,84),(61,68)],"#578b80",GOLD,2.5)
        accent(73,65,4)
    elif name=="online":
        for x,y in [(39,76),(88,49)]:
            ellipse(x,y,21,21,DEEP,PALE,3.2)
            ellipse(x,y,12,12,INK,JADE,2)
            accent(x,y,4.5)
        ridge([(49,62),(67,45)])
        ridge([(61,82),(80,65)])
        line(path((21,52),(25,37,37,29,53,26)),GOLD,2)
        line(path((107,74),(101,90,90,98,74,102)),GOLD,2)
    elif name=="codex":
        poly(path((19,35),(33,30,52,32,63,40),(73,32,95,30,109,35),
                  (105,91),(89,86,76,87,63,96),(50,87,35,85,23,91)),DEEP,PALE,3)
        line(path((63,40),(61,52,63,77,63,96)),GOLD,3)
        for y in (48,59,70):
            line(path((28,y),(38,y-2,47,y,55,y+4)),JADE,2)
            line(path((71,y+4),(81,y,91,y-2,100,y)),GOLD,2)
        line(path((22,96),(39,90,50,94,63,101),(79,93,91,91,105,96)),GOLD,2)
    elif name=="forge":
        poly(path((23,85),(41,70),(54,72,83,71,94,75),(106,80),(100,95,70,99,43,98),
                  (26,95,19,92,23,85)),DEEP,PALE,3)
        ellipse(63,85,29,5,"#0d292d",JADE,2)
        poly([(54,68),(88,26),(95,31),(60,73)],GOLD,PALE,2)
        petal((42,80),(47,74),(42,67),(55,63),(65,68),(57,79), JADE)
        line([(51,67),(58,72)],PALE,2.3)
        accent(95,23,3)
    elif name=="guide":
        for i in range(6):
            x=24+i*12
            y=30+abs(i-2)*2
            poly([(x,y),(x+9,y-2),(x+9,88+abs(i-2)*2),(x,92+abs(i-2)*2)],"#60837a",PALE,2.3)
            line([(x+4,y+9),(x+4,y+22)],GOLD,1.7)
        for y in (53,79):
            line(path((19,y),(31,y+5,75,y-5,98,y+2),(101,y+3,104,y+7,107,y+4)),GOLD,3)
    elif name=="back":
        poly([(37,18),(90,18),(94,23),(94,103),(90,108),(37,108),(32,103),(32,23)],DEEP,PALE,3)
        line([(39,28),(47,28),(47,24),(79,24),(79,28),(87,28),(87,97),(79,97),(79,102),
              (47,102),(47,97),(39,97),(39,28)],GOLD,1.8)
        poly([(63,35),(80,63),(63,91),(46,63)],INK,GOLD,2)
        accent(63,63,8)
    elif name=="journal":
        poly(path((26,37),(40,32,77,41,91,34),(100,40,86,58,87,69),
                  (85,84,91,90,95,92),(77,100,47,88,28,94),(16,81,32,53,26,37)),
             "#4c7771",PALE,3)
        scroll(27,38);scroll(93,88)
        for x,y,n in [(42,46,25),(55,48,32),(68,48,20),(78,47,13)]:
            line([(x,y),(x-4,y+n)],GOLD,2.4)
    elif name=="hall":
        poly(path((18,61),(39,56,52,40,63,26),(75,45,90,56,110,61),
                  (104,64,98,65,93,65),(35,65),(25,65,21,63,18,61)),DEEP,PALE,3.3)
        line(path((36,58),(46,55,59,42,63,38),(70,47,81,55,93,58)),JADE,2)
        ridge([(37,68),(37,88)]);ridge([(91,68),(91,88)])
        line([(47,69),(47,84),(79,84),(79,69)],GOLD,2.2)
        ridge([(28,91),(101,91)])
        line([(26,97),(102,97)],GOLD,2.6)
        accent(63,22,3.5)
    return im.resize((CELL,CELL), Image.Resampling.LANCZOS)


def build():
    atlas = Image.new("RGBA",(CELL*4,CELL*4))
    info = {"texture":"yueyan-atlas.png","width":512,"height":512,"cell":128,
            "padding":PAD,"alpha":"straight","sampler":"CLAMP_TO_EDGE / LINEAR, no mipmaps",
            "pixels":"Rect in PNG pixels from upper left. Width and height exclude padding.",
            "uvTopLeft":"[uLeft,vTop,uRight,vBottom], v increases down; bounds hit first and last texel centers.",
            "uvBottomLeft":"[uLeft,vBottom,uRight,vTop], v increases up; use with UNPACK_FLIP_Y_WEBGL true.",
            "glyphs":{}}
    css = ["""/* Tang enamel atlas. Set --glyph-size on the icon or its container. */
.yy-icon[data-glyph] {
  display:inline-block; inline-size:var(--glyph-size,28px); block-size:var(--glyph-size,28px);
  flex:none; vertical-align:middle; pointer-events:none; background-image:url("yueyan-atlas.png");
  background-repeat:no-repeat; background-size:400% 400%;
}"""]
    preview = Image.new("RGB",(820,560),"#132c32")
    pd=ImageDraw.Draw(preview)
    font=ImageFont.truetype("C:/Windows/Fonts/simkai.ttf",24)
    for i,(name,label) in enumerate(GLYPHS):
        sprite=paint(name)
        col,row=i%4,i//4
        x,y=col*CELL,row*CELL
        atlas.alpha_composite(sprite,(x,y))
        l,t,r,b=x+PAD,y+PAD,x+CELL-PAD,y+CELL-PAD
        u0,v0,u1,v1=(l+.5)/512,(t+.5)/512,(r-.5)/512,(b-.5)/512
        info["glyphs"][name]={"label":label,"rect":[l,t,r-l,b-t],"uvTopLeft":[u0,v0,u1,v1],
                             "uvBottomLeft":[u0,1-v1,u1,1-v0]}
        css.append(f'.yy-icon[data-glyph="{name}"] {{ background-position:{col*100/3:.7f}% {row*100/3:.7f}%; }}')
        left,top=18+200*col,8+136*row
        preview.paste(sprite,(left,top),sprite)
        pd.text((left+119,top+55),label,font=font,fill="#ead7af")
        pd.line([(left+8,top+125),(left+176,top+125)],fill="#335155")
    atlas.save(OUT/"yueyan-atlas.png",optimize=True)
    preview.save(OUT/"yueyan-atlas-preview.png",optimize=True)
    (OUT/"yueyan-uv.json").write_text(json.dumps(info,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    (OUT/"atlas.css").write_text("\n".join(css)+"\n",encoding="utf-8")


if __name__=="__main__":
    build()
