"""Stage the offline 5.20last game and card collection, then ZIP and verify it."""
from pathlib import Path
import argparse
import hashlib
import html
import json
import os
import shutil
import zipfile
from datetime import datetime, timezone
from urllib.parse import quote, unquote, urlsplit
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parents[2]
TOOL = Path(__file__).resolve().parent
STAGE = ROOT / 'deliverables' / '5.20last'
ZIP = ROOT.parent / '5.20last.zip'
POETS = ['李白','杜甫','王维','白居易','贾岛','高适']
EXCLUDE = {'tests','node_modules','__pycache__'}

def read_json(p):
    return json.loads(p.read_text(encoding='utf-8-sig'))

def digest(p):
    h = hashlib.sha256()
    with p.open('rb') as stream:
        for block in iter(lambda: stream.read(4 * 1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()

def copy(src, rel):
    dest = STAGE / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists():
        if digest(dest) == digest(src):
            return
        raise ValueError(f'Staged source changed: {rel}')
    # Independent copies: staged delivery stays fixed if source files are edited later.
    shutil.copy2(src, dest)

def tree(rel):
    for src in sorted((ROOT / rel).rglob('*')):
        if src.is_file() and not EXCLUDE.intersection(src.relative_to(ROOT/rel).parts) and not src.name.startswith('.'):
            copy(src, src.relative_to(ROOT))

def write(rel, value):
    p = STAGE / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(value, encoding='utf-8-sig' if p.suffix == '.txt' else 'utf-8')

def make_gallery(card_manifest, poet_manifest):
    cards = []
    base = 'cards-5.20last/'
    for c in card_manifest['cards']:
        out = c['render']['outputs']
        cards.append(dict(kind='verse',poet=c['poet'],title=c['poem'],verse=c['verse'],subtitle=f"{c['poet']} · 第 {c['lineNo']} 句 · {c['verse']}",png=base+out['trim']['path'],web=base+out['web']['path'],bleed=base+out['bleed']['path']))
    for c in poet_manifest['cards']:
        out = c['outputs']
        cards.append(dict(kind='poet',poet=c['poet'],title=c['poet']+' · '+c['heroName'],subtitle='古风诗人形态卡 · 平衡数值',png=base+'poet-cards/'+out['print']['path'],web=base+'poet-cards/'+out['web']['path']))
    for c in card_manifest['referenceCards']:
        out = c['outputs']
        cards.append(dict(kind='reference',poet=next((p for p in POETS if p in c['title']),''),title=c['title'],subtitle='参考卡',png=base+out['trim']['path'],web=base+out['web']['path'],bleed=base+out['bleed']['path']))
    out = card_manifest['cardBack']['outputs']
    cards.append(dict(kind='reference',poet='',title='诗战 · 卡背',subtitle='通用卡背 · PNG含出血',png=base+out['bleed']['path'],web=base+out['web']['path']))
    assert len(cards) == 317
    for c in cards:
        for key in ('png','web','bleed'):
            if key in c:
                assert (STAGE/c[key]).is_file(), c[key]
                c[key] = quote(c[key], safe='/.-')
    data = json.dumps(cards, ensure_ascii=False).replace('</','<\\/')
    write('卡图总览.html', (TOOL/'gallery.html').read_text(encoding='utf-8').replace('__CARDS__', data))

class Links(HTMLParser):
    def __init__(self):
        super().__init__(); self.urls=[]
    def handle_starttag(self, tag, attrs):
        self.urls.extend(v for k,v in attrs if k in ('src','href') and v)

def check_links():
    checked=0
    for page in [STAGE/'index.html',STAGE/'开始游戏.html',STAGE/'卡图总览.html',STAGE/'web-5.20last/index.html']:
        parser=Links();parser.feed(page.read_text(encoding='utf-8'))
        for raw in parser.urls:
            url=urlsplit(raw)
            if url.scheme or raw.startswith('#'): continue
            path=(page.parent/unquote(url.path)).resolve()
            assert path.is_relative_to(STAGE.resolve()), str(path)
            assert path.is_file(), str(path)
            checked+=1
    return checked

def stage():
    card = read_json(ROOT/'cards-5.20last/manifest.json')
    poet = read_json(ROOT/'cards-5.20last/poet-cards/manifest.json')
    assert card['profile']['versionCode']=='5.20last'
    assert len(card['cards'])==288 and card['qa']['passed']
    assert len(poet['cards'])==18 and poet['qa']['passed']
    assert card['profile']['approvedLock']['payloadSha256']==poet['source']['approvedPayloadSha256']
    STAGE.mkdir(parents=True,exist_ok=True)
    tree('web-5.20last');tree('cards-5.20last')
    for rel in ['web-5.17-shared/inkscroll-runtime-5.17.js','web-5.18-shared/inkscroll-512-verse-adapter.js','assets/art_v4/manifest.js','assets/art_v4/manifest.json']:
        copy(ROOT/rel,rel)
    art = read_json(ROOT/'assets/art_v4/manifest.json')
    for poem in art['poems']:
        for desc in [poem['runtime'],*poem['cards']['web']]:
            rel=Path('assets/art_v4')/desc['path']; copy(ROOT/rel,rel)
    for p in POETS:
        rel=Path('assets/art_v3/portraits/gufeng')/(p+'.webp');copy(ROOT/rel,rel)
    poet_html=''.join(f'<a class="poet" href="卡图总览.html?poet={quote(p)}"><img src="assets/art_v3/portraits/gufeng/{quote(p)}.webp" alt="{html.escape(p)}古风立绘"><span class="name">{html.escape(p)}</span></a>' for p in POETS)
    write('index.html',(TOOL/'index.html').read_text(encoding='utf-8').replace('__POETS__',poet_html))
    write('开始游戏.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>启动诗战 5.20last</title><meta http-equiv="refresh" content="0;url=web-5.20last/index.html"><body><a href="web-5.20last/index.html">点击进入诗战 5.20last</a></body></html>')
    make_gallery(card,poet)
    write('使用说明.txt','''诗战 5.20last · 墨卷古风完整包

1. 先把 ZIP 完整解压到一个文件夹。
2. 双击 index.html 可进入首页；双击“开始游戏.html”可直接进入游戏。
3. 在浏览器中选择单机对战 → 选诗人及形态 → 分配1点 → 选4首诗 → 开始对战。
4. 单机无需联网和安装。联机需联网，并且双方使用同一5.20last版本。
5. 双击“卡图总览.html”可筛选、预览和保存全部卡面。

文件位置：
web-5.20last/                         可直接运行的游戏与源码
cards-5.20last/poet-cards/print-32px-mm/ 18张诗人形态卡PNG，2080×2880
cards-5.20last/poet-cards/web/           18张诗人卡WebP，650×900
cards-5.20last/portraits/               6张原古风立绘
cards-5.20last/card-fronts/print-32px-mm/288张诗句卡PNG，2080×2880
cards-5.20last/card-fronts/bleed-3mm/    288张诗句卡3mm出血稿，2272×3072
cards-5.20last/card-fronts/web/         288张诗句卡WebP，650×900
cards-5.20last/reference-cards/         10张参考卡出血PNG
cards-5.20last/reference-previews/      参考卡裁切PNG与WebP
cards-5.20last/card-back.png            通用卡背出血PNG
cards-5.20last/card-back-previews/      卡背裁切PNG与WebP
cards-5.20last/clean-art/               72幅无UI长卷及288张无字切片

PNG卡面按65×90毫米设计。原画沿用此前古风素材；诗句母卷由约2K草稿源放大，保留“DRAFT / 样张”标识。未重新绘制高分辨率原画。
请保留各目录的相对位置。单机对战、图鉴和卡图总览可通过file://本地直接打开。
''')
    write('版本与数值说明.txt','''版本：5.20last
规则：web-5.12（5.12所用机制与结算顺序）
数值：此前已批准的5.18-balanced纯数值方案，共181项；系统8、英雄36、卡池137。
美术：此前墨卷古风6位诗人立绘 + art_v4的72首连续长卷。

正式构筑固定4首，共16张卡；护甲上限12；自由加点1。
形态基础属性：起手/每回合抽牌/携带诗/手牌上限
第一形态：5 / 2 / 4 / 7
第二形态：4 / 2 / 4 / 8
第三形态：4 / 2 / 4 / 9
以上为加点前基础属性。高适绝艺追加破军1。

5.20last只整合古风美术、独立版本与离线启动，修正过期说明文字；未引入5.15的新增玩法。
平衡payload SHA-256：bb39bb575f8fdc9e0ee0a5422eaa90633be539fc1f2da5dc8a48181dba6faa52
明细见 version-data/平衡数值明细.json 以及卡图manifest.json。
''')
    copy(ROOT/'docs/design-5.18/02_analysis/supporting/5.18-balanced-profile.json','version-data/平衡数值明细.json')
    for name in ['report.json','report.md']:
        copy(ROOT/'web-5.20last/tests'/name,Path('version-data')/('game-'+name))
    copy(ROOT/'outputs/5.20last-browser-qa.json','version-data/browser-qa.json')
    checks=check_links()
    print(json.dumps({'staged':str(STAGE),'htmlLinksChecked':checks,'verseCards':288,'poetCards':18,'referenceCards':10,'backs':1},ensure_ascii=False),flush=True)

def pack():
    assert STAGE.is_dir()
    assert not ZIP.exists(), f'Will not overwrite: {ZIP}'
    files=sorted(p for p in STAGE.rglob('*') if p.is_file() and p.name not in ('DELIVERY_MANIFEST.json','SHA256SUMS'))
    entries=[dict(path=p.relative_to(STAGE).as_posix(),bytes=p.stat().st_size,sha256=digest(p)) for p in files]
    manifest=dict(version='5.20last',generatedAt=datetime.now(timezone.utc).isoformat(),fileCount=len(entries),bytes=sum(x['bytes'] for x in entries),files=entries)
    write('DELIVERY_MANIFEST.json',json.dumps(manifest,ensure_ascii=False,indent=2))
    write('SHA256SUMS','\n'.join(x['sha256']+'  '+x['path'] for x in entries)+'\n')
    partial=ZIP.with_suffix('.zip.partial')
    assert not partial.exists(), str(partial)
    with zipfile.ZipFile(partial,'x',allowZip64=True) as z:
        for p in sorted(p for p in STAGE.rglob('*') if p.is_file()):
            compressed=zipfile.ZIP_STORED if p.suffix.lower() in ('.png','.webp','.jpg','.jpeg') else zipfile.ZIP_DEFLATED
            z.write(p,'5.20last/'+p.relative_to(STAGE).as_posix(),compress_type=compressed)
    print('ZIP written. Extracting and checking every file SHA-256...',flush=True)
    smoke=ROOT/'outputs'/'5.20last-unzip-smoke'
    assert not smoke.exists(), str(smoke)
    smoke.mkdir(parents=True)
    with zipfile.ZipFile(partial) as z:
        for info in z.infolist():
            dest=(smoke/info.filename).resolve()
            assert dest.is_relative_to(smoke.resolve())
        z.extractall(smoke)
    for row in entries:
        file=smoke/'5.20last'/row['path']
        assert file.stat().st_size==row['bytes'] and digest(file)==row['sha256'],row['path']
    partial.rename(ZIP)
    checksum=digest(ZIP)
    ZIP.with_suffix('.zip.sha256.txt').write_text(checksum+'  '+ZIP.name+'\n',encoding='utf-8')
    report=dict(passed=True,zip=str(ZIP),zipBytes=ZIP.stat().st_size,zipSha256=checksum,verifiedFiles=len(entries),extractedRoot=str(smoke/'5.20last'))
    (ROOT/'outputs'/'5.20last-package-qa.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False,indent=2),flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--stage-only',action='store_true');ap.add_argument('--pack-only',action='store_true');args=ap.parse_args()
    if not args.pack_only:stage()
    if not args.stage_only:pack()
