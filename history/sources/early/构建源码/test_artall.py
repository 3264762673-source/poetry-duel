# -*- coding: utf-8 -*-
"""全量卡图审查：每位诗人48句渲染成一张大图"""
import os, sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
SHOT = os.path.join(HERE, "shots_C")
URL = "file:///" + r"C:\Users\Pa\Desktop\游概作业版本\2.0\诗战4.7·千秋诗宴.html".replace("\\", "/")

with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    pg = b.new_page(viewport={"width": 1560, "height": 1180})
    pg.goto(URL); pg.wait_for_timeout(900)
    pg.evaluate("""()=>{
      const box=document.createElement('div');
      box.id='artReview';
      box.style.cssText='position:fixed;inset:0;z-index:9999;background:#111;display:flex;flex-wrap:wrap;gap:5px;padding:5px;overflow:auto;align-content:flex-start';
      document.body.appendChild(box);
      window.__showPoet=(poet)=>{
        box.innerHTML='';
        for(const pm of config[poet].poems){
          for(const ln of pm.lines){
            const d=document.createElement('div');
            d.style.cssText='width:186px;height:260px;background-size:cover;border-radius:6px;position:relative';
            d.style.backgroundImage=`url('${verseArt(poet, ln.verse, ln.color)}')`;
            const t=document.createElement('div');
            t.textContent=ln.verse;
            t.style.cssText='position:absolute;left:0;right:0;bottom:0;background:rgba(0,0,0,.65);color:#fff;font-size:10.5px;padding:1px 3px;white-space:nowrap;overflow:hidden';
            d.appendChild(t); box.appendChild(d);
          }
        }
      };
    }""")
    for poet in ["李白","杜甫","王维","白居易","贾岛","高适"]:
        pg.evaluate("(p)=>window.__showPoet(p)", poet)
        pg.wait_for_timeout(500)
        pg.screenshot(path=f"{SHOT}/all_{poet}.png")
    b.close()
print("done")
