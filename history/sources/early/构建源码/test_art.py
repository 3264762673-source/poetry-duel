# -*- coding: utf-8 -*-
"""美术审查：大尺寸渲染代表性卡图 / 立绘 / 背景"""
import os, sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
SHOT = os.path.join(HERE, "shots_C")
os.makedirs(SHOT, exist_ok=True)
URL = "file:///" + r"C:\Users\Pa\Desktop\游概作业版本\2.0\诗战4.7·千秋诗宴.html".replace("\\", "/")

VERSES = [
    ("李白", "床前明月光，"), ("李白", "疑是银河落九天。"), ("李白", "孤帆远影碧空尽，"),
    ("李白", "会须一饮三百杯。"), ("杜甫", "窗含西岭千秋雪，"), ("杜甫", "无边落木萧萧下，"),
    ("王维", "大漠孤烟直，"), ("王维", "明月松间照，"), ("王维", "独坐幽篁里，"),
    ("白居易", "日出江花红胜火，"), ("白居易", "晚来天欲雪，"), ("白居易", "大珠小珠落玉盘。"),
    ("贾岛", "十年磨一剑，"), ("贾岛", "僧敲月下门。"), ("贾岛", "秋风吹渭水，"),
    ("高适", "千里黄云白日曛，"), ("高适", "北风吹雁雪纷纷。"), ("高适", "战士军前半死生，"),
]
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    pg = b.new_page(viewport={"width": 1560, "height": 1220})
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(URL)
    pg.wait_for_timeout(1000)
    # 卡图墙（每图 240x336）
    pairs = [[v[0], v[1]] for v in VERSES]
    found = pg.evaluate("""(pairs)=>{
      const box=document.createElement('div');
      box.id='artReview';
      box.style.cssText='position:fixed;inset:0;z-index:9999;background:#111;display:flex;flex-wrap:wrap;gap:8px;padding:8px;overflow:auto;align-content:flex-start';
      let found=[];
      for(const [poet,verse] of pairs){
        let hit=null;
        for(const pm of (config[poet]||{poems:[]}).poems){
          const ln=pm.lines.find(l=>l.verse===verse);
          if(ln){ hit={color:ln.color}; break; }
        }
        const d=document.createElement('div');
        d.style.cssText='width:240px;height:336px;background-size:cover;border-radius:8px;position:relative';
        d.style.backgroundImage=`url('${verseArt(poet, verse, hit?hit.color:'金')}')`;
        const t=document.createElement('div');
        t.textContent=poet+'·'+verse+(hit?'':' [句不存在!]');
        t.style.cssText='position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,.6);color:#fff;font-size:11px;padding:2px 4px';
        d.appendChild(t); box.appendChild(d);
        found.push(hit?1:0);
      }
      document.body.appendChild(box);
      return found;
    }""", pairs)
    print("句子命中:", sum(found), "/", len(found))
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{SHOT}/art_cards.png", full_page=False)
    # 立绘墙
    pg.evaluate("""()=>{
      const box=document.getElementById('artReview'); box.innerHTML='';
      for(const poet of Object.keys(config)){
        const d=document.createElement('div');
        d.style.cssText='width:360px;height:480px;background-size:cover;border-radius:8px;position:relative';
        d.style.backgroundImage=`url('${heroArtGen(poet)}')`;
        const t=document.createElement('div');
        t.textContent=poet;
        t.style.cssText='position:absolute;left:0;bottom:0;background:rgba(0,0,0,.6);color:#fff;font-size:14px;padding:2px 8px';
        d.appendChild(t); box.appendChild(d);
      }
    }""")
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{SHOT}/art_heroes.png")
    # 背景
    pg.evaluate("""()=>{
      const box=document.getElementById('artReview'); box.innerHTML='';
      for(const id of ['home','battle','deck','codex']){
        const d=document.createElement('div');
        d.style.cssText='width:760px;height:428px;background-size:cover;border-radius:8px;position:relative';
        d.style.backgroundImage=`url('${pageBg(id)}')`;
        const t=document.createElement('div');
        t.textContent=id;
        t.style.cssText='position:absolute;left:0;bottom:0;background:rgba(0,0,0,.6);color:#fff;font-size:14px;padding:2px 8px';
        d.appendChild(t); box.appendChild(d);
      }
    }""")
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{SHOT}/art_bgs.png")
    b.close()
print("errors:", errors[:5])
print("done")
