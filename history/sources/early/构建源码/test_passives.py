# -*- coding: utf-8 -*-
"""六诗人绝艺逐一触发验证 + 两条上限规则验证"""
import sys
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8')
URL = "file:///" + r"C:\Users\Pa\Desktop\游概作业版本\2.0\诗战4.7·千秋诗宴.html".replace("\\", "/")

JS = r"""
()=>{
  const out={};
  function freshState(pA, pB){
    state={player:newPlayer('我方',pA,null,{...DEF_STATS}), enemy:newPlayer('对方',pB,null,{...DEF_STATS}),
           round:1, turn:'player', selected:[], over:false, result:'', outcome:'', netlog:[]};
  }
  function fullPoemCards(poet, pred){
    const deck=makeDeck(poet,null);
    const titles=[...new Set(deck.map(c=>c.poem))];
    for(const t of titles){
      const cs=deck.filter(c=>c.poem===t).sort((a,b)=>a.lineNo-b.lineNo);
      if(cs.length===4 && (!pred||pred(cs))) return cs;
    }
    return null;
  }
  function logHas(s){ return (state.netlog||[]).some(l=>l.includes(s)); }

  // 李白：满4连携 → 酒剑豪情
  freshState('李白','杜甫');
  let cs=fullPoemCards('李白');
  state.player.hand=[...cs]; resolveCards(state.player,state.enemy,cs);
  out['李白·酒剑豪情']=logHas('酒剑豪情');

  // 王维：整诗绝技+1 → 辋川心印（比对绝技伤害）
  freshState('王维','杜甫');
  cs=fullPoemCards('王维');
  const eBefore=state.enemy.deck.length;
  state.player.hand=[...cs]; resolveCards(state.player,state.enemy,cs);
  out['王维·辋川心印']=logHas('辋川心印');

  // 杜甫：护甲+1
  freshState('杜甫','李白');
  const dc=makeDeck('杜甫',null).find(c=>c.type==='defense');
  state.player.hand=[dc]; resolveCards(state.player,state.enemy,[dc]);
  out['杜甫·沉郁顿挫']= state.player.armor===dc.value+1 && logHas('沉郁+1');

  // 贾岛：寻句+1
  freshState('贾岛','李白');
  const sk=makeDeck('贾岛',null).find(c=>c.type==='seek');
  state.player.hand=[sk];
  state.player.deck=makeDeck('贾岛',null).filter(c=>c.poem===sk.poem && c.id!==sk.id).concat(state.player.deck);
  const handBefore=state.player.hand.length;
  resolveCards(state.player,state.enemy,[sk]);
  out['贾岛·苦吟推敲']=logHas('苦吟+1');

  // 高适：含攻击连携 → 边塞铁马
  freshState('高适','杜甫');
  cs=fullPoemCards('高适', cs=>cs.some(c=>c.type==='attack'||c.type==='chainatk'));
  state.player.hand=[...cs]; resolveCards(state.player,state.enemy,cs);
  out['高适·边塞铁马']=logHas('边塞铁马');

  // 白居易：跨诗连携 → 歌行流转（暴力搜一对可连的跨诗牌）
  freshState('白居易','杜甫');
  const bd=makeDeck('白居易',null);
  let pair=null;
  for(const a of bd){ for(const b of bd){ if(a.poem!==b.poem && canConnect(a,b)){ pair=[a,b]; break; } } if(pair) break; }
  if(pair){ state.player.hand=[...pair]; resolveCards(state.player,state.enemy,pair); }
  out['白居易·歌行流转']=!!pair && logHas('歌行流转');

  // 连携上限4：5张必拒
  freshState('李白','杜甫');
  const five=makeDeck('李白',null).slice(0,5);
  out['连携上限4生效']=analyzeCards(five).ok===false && analyzeCards(five).message.includes('4');

  // 手牌上限7：抽满即止
  freshState('李白','杜甫');
  state.player.hand=[]; draw(state.player, 99);
  out['手牌上限7生效']=state.player.hand.length===7;

  // 裂甲：只碎甲不伤库
  freshState('高适','杜甫');
  state.enemy.armor=3; const eD=state.enemy.deck.length;
  applyOp(state.player,state.enemy,{type:'shred',value:2},{chainLen:1});
  out['裂甲只碎甲']= state.enemy.armor===1 && state.enemy.deck.length===eD;

  return out;
}
"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='msedge')
    pg = b.new_page(viewport={"width": 1200, "height": 800})
    errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(900)
    res = pg.evaluate(JS)
    allok=True
    for k, v in res.items():
        print(("✓" if v else "✗"), k)
        allok = allok and v
    print("errors:", errs[:4])
    print("ALL PASS" if allok else "FAILURES PRESENT")
    b.close()
