/* Local archive of finished duels. Every stored line comes from the public battle journal. */
(() => {
  "use strict";
  if (document.getElementById("page-records")) return;
  const prefix = "poemfight:spring:record:v1:";
  const starPrefix = "poemfight:spring:favorite:v1:";
  const memory = new Map();
  const outcomes = {win:"胜利", lose:"落败", draw:"平局"};
  const modeName = {solo:"单人诗场", friend:"友人诗会"};
  const filters = {all:"全部", solo:"单机", friend:"友人", stars:"收藏"};
  let filter = "all", samples = false, storageOK = true, origin = null, active = null;
  const archived = new WeakSet();

  function store(key,value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key,value);
      memory.delete(key);
    } catch {
      storageOK = false;
      memory.set(key,value);
    }
  }
  function read(key) {
    if (memory.has(key)) return memory.get(key);
    try { return localStorage.getItem(key); }
    catch { storageOK = false; return null; }
  }
  function all() {
    const keys = new Set(memory.keys());
    try {
      for (let i=0;i<localStorage.length;i++) {
        const key = localStorage.key(i);
        if (key?.startsWith(prefix)) keys.add(key);
      }
    } catch { storageOK=false; }
    const records=[];
    for (const key of keys) {
      if (!key.startsWith(prefix)) continue;
      try {
        const record=JSON.parse(read(key));
        if (record && record.id === key.slice(prefix.length) && Array.isArray(record.log) &&
            record.player && record.enemy && Object.hasOwn(outcomes,record.outcome)) records.push(record);
      } catch {}
    }
    return records.sort((a,b)=>b.ended-a.ended);
  }
  function plain(raw) {
    const template = document.createElement("template");
    template.innerHTML = String(raw);
    return template.content.textContent.trim();
  }
  function trackLog(journal, rawNewestFirst) {
    const next = [...rawNewestFirst].reverse(), old = journal.recent;
    let overlap = Math.min(old.length,next.length);
    while (overlap && !next.slice(0,overlap).every((line,i)=>line===old[old.length-overlap+i])) overlap--;
    for (let i=overlap;i<next.length;i++) {
      const text=plain(next[i]);
      const match = /^第\s*(\d+)\s*轮/.exec(text);
      if (match) journal.round=Number(match[1]);
      if (text) journal.lines.push({round:journal.round,text});
    }
    journal.recent=next;
  }
  function fingerprint(source) {
    // Real card instance IDs survive serialisation. Hash only our own visible IDs.
    const ids=[...new Set([...source.player.hand,...source.player.grave,...source.player.played]
      .map(c=>c.id).filter(Boolean))].sort();
    const data=JSON.stringify([source.network,source.round,source.player.poet,source.enemy.poet,
      source.player.life,source.enemy.life,ids]);
    let a=2166136261, b=5381;
    for (let i=0;i<data.length;i++) {
      a=Math.imul(a^data.charCodeAt(i),16777619);
      b=(Math.imul(b,33)^data.charCodeAt(i))>>>0;
    }
    return (a>>>0).toString(36)+"-"+b.toString(36);
  }
  function capture() {
    if (!state || state.lesson || archived.has(state)) return;
    const pub=window.PoemTableBridge?.getPublicState();
    if (!pub) return;
    // A guest replaces its state object on each packet, within the same connection.
    const guest=pub.network&&!NET.host;
    const token=guest ? NET.conn : state;
    if (!active || active.token!==token || (guest&&!pub.over &&
        (active.finished || active.lastRound>pub.round))) {
      active={token,recent:[],round:1,lines:[],finished:false,lastRound:pub.round};
    }
    trackLog(active,pub.log||[]);
    active.lastRound=pub.round;
    if (!pub.over || !Object.hasOwn(outcomes,state.outcome)) return;
    const id=fingerprint(pub);
    if (!read(prefix+id)) {
      const seat=s=>({poet:s.poet,hero:s.hero||s.poet,life:s.life,armor:s.armor});
      const record={id,ended:Date.now(),mode:pub.network?"friend":"solo",boons:!!state.boon,guest,round:pub.round,
        player:seat(pub.player),enemy:seat(pub.enemy),outcome:state.outcome,log:active.lines};
      store(prefix+id,JSON.stringify(record));
    }
    active.finished=true; archived.add(state);
    if (page.classList.contains("show")) paint();
  }
  function demo(id,mode,player,enemy,outcome,round,life,foe,lines) {
    return {id,mode,round,outcome,sample:true,player:{poet:player,hero:player,life,armor:0},
      enemy:{poet:enemy,hero:enemy,life:foe,armor:0},log:lines.map(([n,text])=>({round:n,text}))};
  }
  const examples=[
    demo("sample-a","solo","李白","王维","win",7,4,0,[
      [1,"双方抽起始手牌。"],[6,"李白打出诗句，组成五行连携。"],[7,"王维文心归零，李白胜利。"]]),
    demo("sample-b","friend","杜甫","高适","lose",6,0,3,[
      [1,"双方抽起始手牌。"],[5,"双方亮牌，结算当轮诗句。"],[6,"杜甫文心归零，高适胜利。"]]),
    demo("sample-c","solo","白居易","贾岛","draw",8,0,0,[
      [1,"双方抽起始手牌。"],[8,"双方同时无牌，平局。"]])
  ];
  function el(tag,className,text) {
    const node=document.createElement(tag);
    if (className) node.className=className;
    if (text!=null) node.textContent=String(text);
    return node;
  }
  function button(cls,text,onClick) {
    const b=el("button",cls+" secondary",text);b.type="button";b.addEventListener("click",onClick);return b;
  }
  const page=el("section","page spring-room");
  page.id="page-records";page.setAttribute("aria-label","诗谱");
  const top=el("header","pr-head"),title=el("div","sr-head");
  const back=button("sr-return","",goHome);back.append(gameIcon("prev"));back.setAttribute("aria-label","返回大厅");
  title.append(back,el("h1","","诗谱"));
  const meter=el("span","pr-meter");
  const sampleToggle=button("pr-action pr-demo","示例诗谱",()=>{
    samples=!samples;if(samples)filter="all";paint();
  });
  top.append(title,meter,sampleToggle);
  const main=el("div","pr-main"),nav=el("div","pr-filters");
  nav.setAttribute("role","group");
  nav.setAttribute("aria-label","诗谱分类");
  for (const [key,label] of Object.entries(filters)) {
    const b=button("pr-filter",label,()=>{samples=false;filter=key;paint();});
    b.dataset.filter=key;nav.append(b);
  }
  const list=el("div","pr-list");
  list.setAttribute("aria-label","对局记录");
  main.append(nav,list);page.append(top,main);
  document.getElementById("page-home").after(page);
  const dialog=el("dialog","pr-dialog"),dh=el("header","pr-dialog-head");
  const dt=el("h2","","对局详录");dt.id="pr-detail-title";
  const close=button("pr-close","关闭",()=>dialog.close());
  dh.append(dt,close);
  const body=el("div","pr-detail-body");dialog.append(dh,body);
  dialog.setAttribute("aria-labelledby",dt.id);
  page.append(dialog);
  const date=new Intl.DateTimeFormat("zh-CN",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false});
  function goHome() {
    const home=document.getElementById("page-home");
    const observer=new MutationObserver(()=>{
      if(!home.classList.contains("show"))return;
      observer.disconnect();
      (origin?.isConnected && origin.getClientRects().length ? origin :
        home.querySelector('[data-page="records"]')||home.querySelector("button"))?.focus({preventScroll:true});
    });
    observer.observe(home,{attributes:true,attributeFilter:["class"]});
    Pages.show("home");
  }
  function seat(side,caption) {
    const s=el("div","pr-seat");
    s.append(el("span","pr-caption",caption),el("strong","pr-name",side.poet),
      el("span","pr-life","文心 "+side.life));
    return s;
  }
  function detail(record) {
    dt.textContent=(record.sample?"示例诗谱":"对局详录")+" · "+outcomes[record.outcome];
    body.replaceChildren();
    const seats=el("div","pr-seats");
    seats.append(seat(record.player,"我方"),seat(record.enemy,"对方"));body.append(seats);
    const caption=record.sample?"教学示例 · 回合节选":record.guest?"公开记录 · 我方与对方按房主视角记述":"公开回合记录";
    body.append(el("h3","pr-subhead",caption));
    let group=null,previous=-1;
    for (const item of record.log) {
      if (!group || item.round!==previous) {
        const section=el("section","pr-round");
        section.append(el("h4","","第 "+item.round+" 轮"));
        group=el("ul");section.append(group);body.append(section);previous=item.round;
      }
      group.append(el("li","",item.text));
    }
    dialog.showModal();body.scrollTop=0;close.focus();
  }
  function row(record) {
    const box=el("article","pr-entry"),head=el("header","pr-entry-head");
    head.append(el("h2","",(record.boons?"诗签对弈 · ":"")+modeName[record.mode]),el("span","pr-date",record.sample?"示例诗谱":date.format(record.ended)));
    if (!record.sample) {
      const key=starPrefix+record.id,starred=!!read(key);
      const star=button("pr-star","",()=>{
        store(key,read(key)?null:"1");paint();
        const focus=[...list.querySelectorAll(".pr-star")].find(s=>s.dataset.id===record.id);
        (focus||nav.querySelector('[aria-pressed="true"]'))?.focus({preventScroll:true});
      });
      star.append(gameIcon("favorite"));star.dataset.id=record.id;star.setAttribute("aria-pressed",String(starred));
      star.setAttribute("aria-label",starred?"取消收藏":"收藏诗谱");head.append(star);
    }
    const view=button("pr-action pr-view","查看",()=>detail(record));head.append(view);
    const data=el("div","pr-entry-body"),seats=el("div","pr-seats");
    seats.append(seat(record.player,"我方"),seat(record.enemy,"对方"));
    const result=el("strong","pr-result",outcomes[record.outcome]);result.dataset.result=record.outcome;
    data.append(seats,el("span","pr-rounds",record.round+" 轮"),result);
    box.append(head,data);return box;
  }
  function paint() {
    const records=all(),count=records.filter(r=>read(starPrefix+r.id)).length;
    meter.textContent="收藏 "+count+"  /  共 "+records.length+" 局"+(storageOK?"":" · 当前仅保存在本页");
    sampleToggle.textContent=samples?"返回我的诗谱":"示例诗谱";
    sampleToggle.setAttribute("aria-pressed",String(samples));
    for (const b of nav.children) b.setAttribute("aria-pressed",String(!samples&&filter===b.dataset.filter));
    const shown=samples?examples:records.filter(r=>filter==="all"||r.mode===filter||(filter==="stars"&&read(starPrefix+r.id)));
    list.replaceChildren();
    if(shown.length)list.append(...shown.map(row));
    else {
      const empty=el("div","pr-empty");
      empty.append(el("span","yy-icon"));empty.firstChild.dataset.glyph="journal";empty.firstChild.setAttribute("aria-hidden","true");
      empty.append(el("h2","",filter==="stars"?"尚无收藏":filter==="all"?"尚无对局诗谱":"尚无"+filters[filter]+"诗谱"),
        el("p","",filter==="stars"?"点击对局条目上的星标，即可在这里重读。":"完成一场诗战后，这里会收录结果与回合记录。"));
      list.append(empty);
    }
  }
  new MutationObserver(()=>{
    if(!page.classList.contains("show")) { if(dialog.open)dialog.close();return; }
    if(!page.contains(document.activeElement))origin=document.activeElement;
    paint();back.focus({preventScroll:true});
  }).observe(page,{attributes:true,attributeFilter:["class"]});
  window.addEventListener("storage",e=>{
    if(page.classList.contains("show")&&(!e.key||e.key.startsWith(prefix)||e.key.startsWith(starPrefix)))paint();
  });
  document.addEventListener("keydown",e=>{
    if (e.key==="Escape"&&!document.querySelector("dialog[open]")&&page.classList.contains("show"))goHome();
  });
  window.PoemTableBridge?.subscribe(capture);
  capture();
})();
