from __future__ import annotations

import hashlib
import html
import json
import math
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "data" / "game_data.json").read_text(encoding="utf-8"))
ART = json.loads((ROOT / "data" / "art_scenes.json").read_text(encoding="utf-8"))

COLOR = {
    "金": ("#f1d180", "#6b4a1e"),
    "木": ("#7ed39d", "#173e2a"),
    "水": ("#73bdf0", "#132e4c"),
    "火": ("#ef7566", "#561f26"),
    "土": ("#c69a62", "#49311e"),
}

TIME = {
    "night": ("#08101f", "#151c3c", "#7fb6ef"),
    "dusk": ("#271429", "#743849", "#f0a45a"),
    "dawn": ("#17283e", "#9a5661", "#ffd48a"),
    "day": ("#24445d", "#7e9da0", "#f2d49b"),
}

POET_STYLE = {
    "李白": ("#2f68aa", "青莲 · 酒剑", "长剑与酒樽"),
    "杜甫": ("#9c6538", "秋声 · 广厦", "残卷与雁影"),
    "王维": ("#4c8d73", "辋川 · 禅月", "古琴与松月"),
    "白居易": ("#9c4d67", "浔阳 · 琵琶", "琵琶与江灯"),
    "贾岛": ("#665c89", "苦吟 · 推敲", "月门与霜剑"),
    "高适": ("#9a4937", "边塞 · 铁马", "长弓与旌旗"),
}


def safe_name(text: str) -> str:
    out = text
    for ch in '/\\:*?"<>|· 。，':
        out = out.replace(ch, "_")
    return out


def seed_int(text: str) -> int:
    return int(hashlib.sha256(text.encode("utf-8")).hexdigest()[:12], 16)


def motif_symbol(name: str, x: float, y: float, size: float, color: str) -> str:
    if name in {"moon", "crescent"}:
        return f'<circle cx="{x}" cy="{y}" r="{size}" fill="{color}" opacity=".82"/><circle cx="{x+size*.35}" cy="{y-size*.15}" r="{size*.82}" fill="#11182c"/>'
    if name in {"sun", "setsun", "dawnglow"}:
        return f'<circle cx="{x}" cy="{y}" r="{size}" fill="{color}" opacity=".88"/><circle cx="{x}" cy="{y}" r="{size*1.55}" fill="none" stroke="{color}" opacity=".25"/>'
    if name in {"river", "stream", "lake", "lotuspond", "waves"}:
        return f'<path d="M{x-size*1.7},{y} Q{x-size*.8},{y-size*.55} {x},{y} T{x+size*1.7},{y}" fill="none" stroke="{color}" stroke-width="{max(2,size*.16)}" opacity=".8"/>'
    if name == "waterfall":
        return f'<path d="M{x-size*.65},{y-size*1.7} Q{x-size*.2},{y-size*.7} {x-size*.5},{y+size*1.5} M{x},{y-size*1.6} Q{x+size*.3},{y} {x},{y+size*1.7} M{x+size*.55},{y-size*1.5} Q{x+size*.1},{y} {x+size*.6},{y+size*1.45}" fill="none" stroke="{color}" stroke-width="{max(2,size*.12)}" opacity=".72"/>'
    if name in {"mountains", "peaks", "cliff", "dunes"}:
        return f'<path d="M{x-size*1.8},{y+size} L{x-size*.7},{y-size*.7} L{x},{y+size*.15} L{x+size*.7},{y-size} L{x+size*1.8},{y+size} Z" fill="{color}" opacity=".38"/>'
    if name in {"blossom", "wildflower", "redmaple", "petals"}:
        petals = []
        for i in range(5):
            a = math.radians(i * 72 - 90)
            petals.append(f'<circle cx="{x+math.cos(a)*size*.6:.1f}" cy="{y+math.sin(a)*size*.6:.1f}" r="{size*.38:.1f}" fill="{color}" opacity=".72"/>')
        return "".join(petals) + f'<circle cx="{x}" cy="{y}" r="{size*.22}" fill="#f8e4a8"/>'
    if name in {"birds", "bird", "geese", "gull", "crow"}:
        return f'<path d="M{x-size},{y} Q{x-size*.5},{y-size*.6} {x},{y} Q{x+size*.5},{y-size*.6} {x+size},{y}" fill="none" stroke="{color}" stroke-width="{max(2,size*.15)}"/>'
    if name in {"sword", "banner", "beacon", "watchtower", "gatetower"}:
        return f'<path d="M{x},{y-size*1.4} L{x+size*.18},{y+size} L{x-size*.18},{y+size} Z" fill="{color}" opacity=".85"/><path d="M{x-size*.55},{y+size*.45} L{x+size*.55},{y+size*.45}" stroke="{color}" stroke-width="{max(2,size*.14)}"/>'
    if name in {"boat", "sailboat", "figureboat"}:
        return f'<path d="M{x-size*1.4},{y+size*.35} Q{x},{y+size} {x+size*1.4},{y+size*.35} L{x+size},{y+size} L{x-size},{y+size}Z" fill="{color}" opacity=".72"/><path d="M{x},{y+size*.35} V{y-size*1.25} L{x+size*.9},{y+size*.08}Z" fill="{color}" opacity=".34"/>'
    if name in {"figurepair", "figure", "figuresit", "figuredrink", "figurestaff", "figureride", "monk", "soldier"}:
        return f'<circle cx="{x}" cy="{y-size*.65}" r="{size*.28}" fill="{color}"/><path d="M{x},{y-size*.35} L{x-size*.48},{y+size*.9} L{x+size*.48},{y+size*.9} Z" fill="{color}" opacity=".72"/>'
    if name == "horse":
        return f'<path d="M{x-size*1.2},{y+size*.5} Q{x-size*.7},{y-size*.5} {x+size*.3},{y-size*.1} L{x+size*1.1},{y-size*.8} L{x+size*.8},{y+size*.15} Q{x+size*.3},{y+size*.8} {x-size*.9},{y+size*.8}Z" fill="{color}" opacity=".76"/><path d="M{x-size*.7},{y+size*.6} L{x-size*.9},{y+size*1.5} M{x+size*.35},{y+size*.55} L{x+size*.55},{y+size*1.5}" stroke="{color}" stroke-width="{max(2,size*.13)}"/>'
    if name in {"pine", "willow", "baretree", "bamboo", "grass"}:
        if name == "bamboo":
            return f'<path d="M{x-size*.5},{y+size*1.7} L{x-size*.2},{y-size*1.5} M{x+size*.35},{y+size*1.7} L{x+size*.5},{y-size*1.4}" stroke="{color}" stroke-width="{max(2,size*.13)}"/><path d="M{x-size*.3},{y-size*.5} l{-size*.8},{-size*.35} M{x-size*.15},{y} l{size*.8},{-size*.45} M{x+size*.45},{y-size*.55} l{size*.75},{-size*.42}" stroke="{color}" stroke-width="{max(2,size*.1)}"/>'
        crown = "" if name == "baretree" else f'<path d="M{x},{y-size*1.5} L{x-size*1.05},{y+size*.3} H{x+size*1.05}Z M{x},{y-size*.8} L{x-size*1.35},{y+size*.9} H{x+size*1.35}Z" fill="{color}" opacity=".42"/>'
        return f'{crown}<path d="M{x},{y-size*.5} Q{x-size*.15},{y+size*.4} {x},{y+size*1.7}" stroke="{color}" stroke-width="{max(3,size*.18)}" fill="none"/>'
    if name in {"pavilion", "temple", "pagoda", "belltower", "watchtower", "gatetower", "hut"}:
        levels = 3 if name in {"pagoda", "belltower"} else 1
        parts = []
        for level in range(levels):
            yy = y - level * size * .55
            width = size * (1.25 - level * .18)
            parts.append(f'<path d="M{x-width},{yy} Q{x},{yy-size*.45} {x+width},{yy} L{x+width*.72},{yy+size*.22} H{x-width*.72}Z" fill="{color}" opacity="{.55+level*.08}"/>')
        return "".join(parts) + f'<rect x="{x-size*.6}" y="{y+size*.2}" width="{size*1.2}" height="{size*1.15}" fill="{color}" opacity=".38"/>'
    if name in {"village", "wallcity"}:
        houses = []
        for i in range(3):
            xx = x + (i-1)*size*.9
            houses.append(f'<path d="M{xx-size*.42},{y} L{xx},{y-size*.5} L{xx+size*.42},{y} V{y+size*.65} H{xx-size*.42}Z" fill="{color}" opacity="{.32+i*.1}"/>')
        return "".join(houses)
    if name == "bridge":
        return f'<path d="M{x-size*1.5},{y+size*.5} Q{x},{y-size*1.15} {x+size*1.5},{y+size*.5}" fill="none" stroke="{color}" stroke-width="{max(3,size*.18)}"/><path d="M{x-size*1.5},{y+size*.5} H{x+size*1.5}" stroke="{color}" stroke-width="{max(2,size*.08)}"/>'
    if name in {"cloudband", "milkyway"}:
        return f'<path d="M{x-size*1.8},{y} Q{x-size},{y-size*.75} {x-size*.25},{y} T{x+size*1.4},{y-size*.12}" fill="none" stroke="{color}" stroke-width="{max(2,size*.16)}" opacity=".4"/>'
    if name == "stars":
        return "".join(f'<circle cx="{x+(i-2)*size*.55}" cy="{y+((i*i)%3-1)*size*.35}" r="{max(1,size*.08)}" fill="{color}" opacity=".75"/>' for i in range(5))
    if name in {"window", "lantern", "candle"}:
        return f'<rect x="{x-size*.45}" y="{y-size*.7}" width="{size*.9}" height="{size*1.35}" rx="{size*.08}" fill="{color}" opacity=".34" stroke="{color}" stroke-width="{max(2,size*.08)}"/><circle cx="{x}" cy="{y}" r="{size*.18}" fill="#ffe3a3" opacity=".9"/>'
    if name in {"wineset", "zither"}:
        if name == "zither":
            return f'<path d="M{x-size*1.45},{y+size*.35} Q{x},{y-size*.15} {x+size*1.45},{y+size*.35} L{x+size*1.2},{y+size*.7} H{x-size*1.2}Z" fill="{color}" opacity=".55"/>' + "".join(f'<path d="M{x-size*1.1},{y+size*(.25+i*.08)} H{x+size*1.1}" stroke="#f3ddb0" stroke-width="1" opacity=".55"/>' for i in range(4))
        return f'<path d="M{x-size*.5},{y-size*.3} Q{x},{y-size*.6} {x+size*.5},{y-size*.3} L{x+size*.25},{y+size*.7} H{x-size*.25}Z" fill="{color}" opacity=".58"/><circle cx="{x+size*.8}" cy="{y+size*.45}" r="{size*.3}" fill="none" stroke="{color}" stroke-width="{max(2,size*.1)}"/>'
    if name == "road":
        return f'<path d="M{x-size*.25},{y-size*1.7} Q{x-size},{y} {x-size*1.5},{y+size*1.7} M{x+size*.25},{y-size*1.7} Q{x+size*.7},{y} {x+size*1.3},{y+size*1.7}" fill="none" stroke="{color}" stroke-width="{max(2,size*.09)}" opacity=".46"/>'
    return f'<circle cx="{x}" cy="{y}" r="{size*.55}" fill="none" stroke="{color}" stroke-width="{max(2,size*.12)}" opacity=".65"/>'


def verse_svg(poet: str, poem: str, card: dict, line_no: int) -> str:
    verse = card["verse"]
    own, dark = COLOR.get(card.get("color", "金"), COLOR["金"])
    scene = ART["scenes"].get(verse, {})
    time = scene.get("t", "night")
    c0, c1, light = TIME.get(time, TIME["night"])
    motifs = scene.get("m", [])[:5]
    seed = seed_int(poet + poem + verse)
    ridges = []
    for layer in range(4):
        points = [f"0,{500 + layer*42}"]
        for index in range(9):
            x = index * 75
            y = 390 + layer * 55 + ((seed >> (index * 3 + layer)) & 63)
            points.append(f"{x},{y}")
        points += [f"600,{760}", "0,760"]
        ridges.append(
            f'<polygon points="{" ".join(points)}" fill="{dark}" opacity="{.18 + layer*.12:.2f}"/>'
        )
    symbols = []
    for i, motif in enumerate(motifs):
        x = 90 + ((seed >> (i * 7)) & 400)
        y = 120 + ((seed >> (i * 5 + 2)) & 260)
        symbols.append(motif_symbol(motif, x, y, 26 + i * 3, "#17211f" if i % 2 == 0 else own))
    weather = scene.get("w")
    particles = []
    if weather:
        for i in range(24):
            x = (seed + i * 83) % 600
            y = ((seed >> 5) + i * 47) % 760
            particles.append(f'<circle cx="{x}" cy="{y}" r="{1+i%3}" fill="{light}" opacity=".28"/>')
    esc_poem = html.escape(poem)
    esc_verse = html.escape(verse)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f0ead8"/><stop offset=".62" stop-color="#d8d2bf"/><stop offset="1" stop-color="#b8c0b5"/></linearGradient>
  <radialGradient id="glow"><stop stop-color="{light}" stop-opacity=".38"/><stop offset="1" stop-color="{c1}" stop-opacity="0"/></radialGradient>
  <filter id="bloom"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="grain"><feTurbulence baseFrequency=".65" numOctaves="3" seed="{seed%83}" type="fractalNoise"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 .08 0"/></filter>
</defs>
<rect width="600" height="800" fill="url(#sky)"/>
<rect width="600" height="800" fill="{c1}" opacity=".12"/>
<circle cx="{80 + seed % 440}" cy="{80 + (seed >> 8) % 250}" r="170" fill="url(#glow)" filter="url(#bloom)"/>
<path d="M-20 165 Q105 92 218 172 T620 148" fill="none" stroke="#17211f" stroke-width="18" opacity=".055" filter="url(#bloom)"/>
{"".join(ridges)}
{"".join(symbols)}
{"".join(particles)}
<path d="M34 46 H566 V754 H34 Z" fill="none" stroke="{own}" stroke-width="3" opacity=".72"/>
<path d="M48 60 H552 V740 H48 Z" fill="none" stroke="#f6dfaa" stroke-width="1" opacity=".45"/>
<rect x="56" y="640" width="488" height="86" rx="8" fill="#08101f" opacity=".7"/>
<text x="76" y="676" fill="#f7e8c3" font-size="23" font-family="serif">{esc_poem}</text>
<text x="76" y="710" fill="{own}" font-size="17" font-family="serif">{esc_verse[:24]}</text>
<text x="522" y="90" fill="#f7e8c3" font-size="26" font-family="serif" writing-mode="tb">{html.escape(poet)}</text>
<text x="78" y="94" fill="{own}" font-size="20" font-family="serif">{line_no:02d}</text>
<rect width="600" height="800" filter="url(#grain)" opacity=".42"/>
</svg>"""


def poem_svg(poet: str, poem: dict) -> str:
    seed = seed_int(poet + poem["title"])
    colors = [COLOR.get(line.get("color", "金"), COLOR["金"])[0] for line in poem["lines"]]
    tags = poem.get("tags", [])
    accent = POET_STYLE.get(poet, ("#8d6840", "", ""))[0]
    while len(colors) < 4:
        colors.append(colors[-1] if colors else "#d8ab5a")
    scenes = [ART["scenes"].get(line.get("verse", ""), {}) for line in poem["lines"]]
    times = [scene.get("t", "night") for scene in scenes]
    time = max(set(times), key=times.count) if times else "night"
    c0, c1, light = TIME.get(time, TIME["night"])
    motifs = []
    for scene in scenes:
        for motif in scene.get("m", []):
            if motif not in motifs:
                motifs.append(motif)
    mountains = []
    for layer in range(5):
        y = 410 + layer * 76
        points = [f"-20,{y+180}"]
        for index in range(8):
            x = index * 110
            peak = 80 + ((seed >> (index * 4 + layer * 3)) & 100)
            points.append(f"{x},{y-peak}")
        points += ["740,960", "-20,960"]
        mountains.append(
            f'<polygon points="{" ".join(points)}" fill="{accent if layer < 2 else "#17201e"}" opacity="{.08+layer*.065:.3f}" filter="url(#ink)"/>'
        )
    symbols = []
    for index, motif in enumerate(motifs[:9]):
        x = 105 + ((seed >> (index * 5)) & 500)
        y = 150 + ((seed >> (index * 6 + 3)) & 420)
        size = 26 + (index % 4) * 8
        symbols.append(motif_symbol(motif, x, y, size, "#17211f" if index % 3 else colors[index % 4]))
    weather = []
    if any(scene.get("w") for scene in scenes):
        for index in range(44):
            x = (seed + index * 97) % 720
            y = ((seed >> 7) + index * 59) % 700
            weather.append(f'<circle cx="{x}" cy="{y}" r="{1+index%3}" fill="#f6f0df" opacity=".34"/>')
    title = html.escape(poem["title"])
    skill = html.escape(poem.get("full", {}).get("name", "整诗爆发"))
    tag_text = " · ".join(html.escape(t) for t in tags)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960" viewBox="0 0 720 960">
<defs>
  <linearGradient id="paper" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f1ebda"/><stop offset=".55" stop-color="#dcd5c2"/><stop offset="1" stop-color="#bcc3b7"/></linearGradient>
  <radialGradient id="wash"><stop stop-color="{light}" stop-opacity=".46"/><stop offset="1" stop-color="{c0}" stop-opacity="0"/></radialGradient>
  <filter id="paperGrain"><feTurbulence baseFrequency=".7" numOctaves="3" seed="{seed%97}" type="fractalNoise"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 .11 0"/></filter>
  <filter id="ink"><feGaussianBlur stdDeviation="1.8"/></filter>
</defs>
<rect width="720" height="960" fill="url(#paper)"/>
<rect width="720" height="960" fill="{c1}" opacity=".13"/>
<circle cx="{120 + seed%480}" cy="{120 + (seed>>9)%260}" r="185" fill="url(#wash)"/>
<circle cx="{120 + seed%480}" cy="{120 + (seed>>9)%260}" r="66" fill="{light}" opacity=".65"/>
{"".join(mountains)}
{"".join(symbols)}
{"".join(weather)}
<path d="M26 42 Q350 18 694 44 M42 28 Q18 480 44 925 M26 928 Q360 952 692 926 M692 36 Q710 480 690 932" fill="none" stroke="#17140f" stroke-width="7" opacity=".72"/>
<path d="M48 62 H672 V900 H48 Z" fill="none" stroke="{accent}" stroke-width="2.5" opacity=".72"/>
<rect x="64" y="678" width="592" height="190" rx="4" fill="#0a1113" opacity=".79"/>
<path d="M84 698 H636" stroke="{colors[0]}" stroke-width="2" opacity=".75"/>
<text x="102" y="750" fill="#f5ead1" font-size="45" font-family="serif">{title}</text>
<text x="104" y="794" fill="{colors[0]}" font-size="23" font-family="serif">{html.escape(poet)} · {tag_text}</text>
<text x="104" y="835" fill="#d6c49d" font-size="21" font-family="serif">❖ {skill}</text>
<text x="610" y="118" fill="#1c1710" font-size="31" font-family="serif" writing-mode="tb" opacity=".86">{html.escape(poet)}</text>
<circle cx="621" cy="332" r="22" fill="{accent}" opacity=".72"/><text x="610" y="341" fill="#f2e6cc" font-size="18" font-family="serif">{html.escape(poet[:1])}</text>
<rect width="720" height="960" filter="url(#paperGrain)" opacity=".35"/>
</svg>"""


def portrait_svg(poet: str) -> str:
    accent, subtitle, prop = POET_STYLE[poet]
    seed = seed_int(poet)
    halo_x = 360 + seed % 80
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="768" height="1152" viewBox="0 0 768 1152">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#070d19"/><stop offset=".5" stop-color="{accent}"/><stop offset="1" stop-color="#1a1022"/></linearGradient>
  <radialGradient id="halo"><stop stop-color="#f4d089" stop-opacity=".45"/><stop offset="1" stop-color="#f4d089" stop-opacity="0"/></radialGradient>
</defs>
<rect width="768" height="1152" fill="url(#bg)"/>
<circle cx="{halo_x}" cy="330" r="300" fill="url(#halo)"/>
<circle cx="{halo_x}" cy="330" r="188" fill="none" stroke="#f4d089" stroke-width="6" opacity=".56"/>
<circle cx="384" cy="275" r="112" fill="#e8c3b0"/>
<path d="M250 300 Q250 85 384 98 Q530 100 528 316 Q475 208 384 215 Q302 216 250 300Z" fill="#151525"/>
<path d="M170 1040 Q178 510 384 410 Q594 520 608 1040Z" fill="#101725" stroke="#d8ab5a" stroke-width="5"/>
<path d="M194 1018 Q260 570 384 480 Q515 578 578 1018Z" fill="{accent}" opacity=".72"/>
<path d="M292 380 Q384 430 476 380 L528 560 Q384 650 240 560Z" fill="#f2e4ce" opacity=".88"/>
<path d="M210 760 Q384 650 558 760" fill="none" stroke="#f4d089" stroke-width="12" opacity=".75"/>
<text x="82" y="950" fill="#f8e9c8" font-size="66" font-family="serif">{html.escape(poet)}</text>
<text x="86" y="1002" fill="#f4d089" font-size="30" font-family="serif">{html.escape(subtitle)}</text>
<text x="86" y="1048" fill="#d8cdb7" font-size="23" font-family="serif">{html.escape(prop)} · 女体化概念立绘占位</text>
</svg>"""


def background_svg(name: str, desc: dict) -> str:
    seed = seed_int("page-" + name)
    c0, c1, light = TIME.get(desc.get("t", "night"), TIME["night"])
    symbols = []
    for i, motif in enumerate(desc.get("m", [])):
        symbols.append(motif_symbol(motif, 160 + i * 230, 240 + (i % 3) * 160, 65, light))
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop stop-color="{c0}"/><stop offset=".6" stop-color="{c1}"/><stop offset="1" stop-color="#05070c"/></linearGradient></defs>
<rect width="1600" height="900" fill="url(#bg)"/>
<circle cx="{300+seed%1000}" cy="220" r="210" fill="{light}" opacity=".12"/>
{"".join(symbols)}
<path d="M0 610 Q250 430 500 610 T1000 600 T1600 570 V900 H0Z" fill="#050912" opacity=".72"/>
</svg>"""


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


poem_count = 0
verse_count = 0
for pool in DATA["pools"]:
    poet = pool["poet"]
    for poem in pool["poems"]:
        title = poem["title"]
        write(
            ROOT / "assets" / "art" / "poems" / safe_name(poet) / f"{safe_name(title)}.svg",
            poem_svg(poet, {
                "title": title,
                "tags": poem.get("tags", []),
                "lines": poem["cards"],
                "full": poem.get("full", {}),
            }),
        )
        poem_count += 1
        for index, card in enumerate(poem["cards"], 1):
            write(
                ROOT / "assets" / "art" / "verses" / safe_name(poet) / f"{safe_name(title)}_{index:02d}.svg",
                verse_svg(poet, title, card, index),
            )
            verse_count += 1

for poet in POET_STYLE:
    write(ROOT / "assets" / "art" / "portraits" / f"{safe_name(poet)}.svg", portrait_svg(poet))

for name, desc in ART["pageScenes"].items():
    write(ROOT / "assets" / "art" / "backgrounds" / f"{safe_name(name)}.svg", background_svg(name, desc))

print(json.dumps({"poem_art": poem_count, "verse_art": verse_count, "portraits": 6, "backgrounds": 8}, ensure_ascii=False))
