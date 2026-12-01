/* Full-screen collection rooms. Previews remain local until the player chooses an action. */
(() => {
  "use strict";
  const backs = window.PoemCardBacks;
  const poets = ["李白", "杜甫", "王维", "白居易", "贾岛", "高适"];
  const families = {a:"金石藏器", b:"丹青诗境", c:"唐锦华章"};
  const clothes = {original:"原装",spring:"春庭礼服"};
  const wardrobeKey = "poemfight:spring:outfits";
  function wardrobe() {
    const saved=equippedPoetStyles();
    return Object.fromEntries(poets.map(name=>[name,saved?.[name]==="spring"?"spring":"original"]));
  }
  function clothingArt(name,style) {
    return poetArtwork(name,style,"full");
  }
  function available(img,src) {
    return img.getAttribute("src")===src && img.complete && img.naturalWidth>0;
  }
  function wear(name,style,img) {
    if (!Object.hasOwn(clothes,style)||!available(img,clothingArt(name,style))) return false;
    try {
      const saved=wardrobe();saved[name]=style;
      localStorage.setItem(wardrobeKey,JSON.stringify(saved));
    } catch {return false}
    window.dispatchEvent(new Event("spring:hostchange"));
    return true;
  }
  const hostKey = "poemfight:spring:host";
  function host() {
    try {
      const stored = localStorage.getItem(hostKey);
      return poets.includes(stored) ? stored : poets[0];
    } catch { return poets[0]; }
  }
  const node = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  function button(cls, text) {
    const el = node("button", cls, text);
    el.type = "button";
    return el;
  }
  function image(url, alt, lazy = false) {
    const img = node("img");
    img.alt = alt;
    img.decoding = "async";
    if (lazy) img.loading = "lazy";
    img.src = url;
    return img;
  }
  function previewImage(el, url, alt) {
    if (el.getAttribute("src") !== url) el.src = url;
    el.alt = alt;
  }
  function room(id, title) {
    const page = node("section", "page spring-room");
    page.id = "page-" + id;
    page.setAttribute("aria-label", title);
    const header = node("header", "sr-head");
    const back = button("sr-return");back.append(gameIcon("prev"));
    back.setAttribute("aria-label", "返回大厅");
    header.append(back, node("h1", "", title));
    const main = node("div", "sr-main");
    page.append(header, main);
    document.getElementById("page-home").after(page);
    let previous = null;
    const goHome = () => {
      Pages.show("home");
      const home = document.getElementById("page-home");
      const observer = new MutationObserver(() => {
        if (!home.classList.contains("show")) return;
        observer.disconnect();
        const origin = previous && previous.isConnected && previous.getClientRects().length ? previous :
          home.querySelector('[data-page="'+id+'"]') || home.querySelector("button");
        origin?.focus({preventScroll:true});
      });
      observer.observe(home,{attributes:true,attributeFilter:["class"]});
    };
    back.onclick = goHome;
    return {page, main, back, enter: () => {
      if (!page.contains(document.activeElement)) previous = document.activeElement;
      back.focus({preventScroll:true});
    }, goHome};
  }
  function switchHost(poet) {
    try {
      localStorage.setItem(hostKey, poet);
    } catch { return false; }
    window.dispatchEvent(new Event("spring:hostchange"));
    return true;
  }
  function roomStatus(container) {
    const el = node("p", "sr-status");
    el.setAttribute("role","status");
    container.append(el);
    return el;
  }
  const residence = room("residence","诗人居所");
  const warehouse = room("warehouse","书房");
  const rooms = [residence,warehouse];
  let poet = host();
  let tab = "诗人";
  let family = backs.familyFor(poet);
  let style = wardrobe()[poet];
  const stage = node("div","sr-portrait-stage");
  const portrait = node("img","sr-full-portrait");
  const shadow = node("div","sr-floor-shadow");
  const plate = node("div","sr-nameplate");
  const title = node("h2"), identity = node("p"), action = button("sr-gold");
  plate.append(title,identity,action);
  const residenceStatus = roomStatus(plate);
  stage.append(shadow,portrait,plate);
  const roster = node("div","sr-collection");
  const modes = node("div","sr-tabs");
  modes.setAttribute("role","group");
  modes.setAttribute("aria-label","居所分类");
  for (const mode of ["诗人","服饰","卡背"]) {
    const b=button("sr-tab",mode);
    b.onclick=()=>{tab=mode;family=backs.familyFor(poet);style=wardrobe()[poet];residenceStatus.textContent="";paintResidence()};
    modes.append(b);
  }
  const cabinet = node("div","sr-cabinet");
  const grid = node("div","sr-roster-grid");
  const rails=node("div","sr-cycle");
  for(const direction of [-1,1]) {
    const step=button("sr-cycle-step");step.append(gameIcon(direction<0?"prev":"next"));
    step.setAttribute("aria-label",direction<0?"上一款":"下一款");
    step.onclick=()=>{
      const fashion=tab==="服饰",keys=Object.keys(fashion?clothes:families);
      const next=keys[(keys.indexOf(fashion?style:family)+keys.length+direction)%keys.length];
      if(fashion)style=next;else family=next;
      residenceStatus.textContent="";
      paintResidence();
    };
    rails.append(step);
  }
  const rosterFooter = node("footer","sr-roster-foot");
  cabinet.append(grid,rails,rosterFooter);
  roster.append(modes,cabinet);
  residence.main.append(stage,roster);
  function checkClothing() {
    if(tab!=="服饰")return;
    const src=clothingArt(poet,style);
    const ready=available(portrait,src);
    action.disabled=style===wardrobe()[poet]||!ready;
    if(!ready)action.textContent=portrait.complete?"资源未就绪":"正在载入";
    else action.textContent=action.disabled?"使用中":"确认穿戴";
  }
  portrait.addEventListener("load",checkClothing);
  portrait.addEventListener("error",checkClothing);
  function paintResidence(focusKey) {
    const fashion=tab==="服饰", outfits=tab!=="诗人", equippedStyle=wardrobe()[poet];
    residence.page.dataset.mode=outfits?"outfit":"poet";
    residence.page.dataset.collection=tab;
    const shownStyle=fashion?style:equippedStyle;
    previewImage(portrait,clothingArt(poet,shownStyle),poet+" · "+clothes[shownStyle]);
    portrait.dataset.poet=poet;
    portrait.dataset.cut="illustrated";
    if(plate.parentNode !== (outfits?cabinet:stage)) (outfits?cabinet:stage).append(plate);
    rails.hidden=!outfits;
    title.textContent=fashion?clothes[style]:outfits?families[family]:poet;
    identity.textContent=outfits?poet+(fashion?" · 诗人服饰":" · 诗囊卡背"):config[poet].identity.split(/[。；]/)[0]+"　·　"+POET_PASSIVE[poet].name;
    const equipped=fashion?style===equippedStyle:outfits?backs.familyFor(poet)===family:host()===poet;
    action.disabled=equipped;
    action.textContent=equipped?(outfits?"使用中":"当前大厅诗人"):(outfits?"确认装备":"设为大厅诗人");
    checkClothing();
    Array.from(rails.children).forEach((b,i)=>b.setAttribute("aria-label",(i?"下一款":"上一款")+tab));
    for(const b of modes.children)b.setAttribute("aria-pressed",String(b.textContent===tab));
    const options=fashion?Object.keys(clothes):outfits?Object.keys(families):poets;
    const selectedKey=fashion?style:outfits?family:poet;
    grid.replaceChildren();
    for(const key of options) {
      const b=button("sr-roster-item");
      b.dataset.key=key;
      const selected=key===selectedKey;
      if(outfits)b.dataset.offset=fashion?(selected?"0":"1"):String((options.indexOf(key)-options.indexOf(family)+4)%3-1);
      const label=fashion?clothes[key]:outfits?families[key]:key;
      const used=fashion?equippedStyle===key:outfits?backs.familyFor(poet)===key:host()===key;
      b.setAttribute("aria-pressed",String(selected));
      b.setAttribute("aria-label","预览"+label+(used?"，当前使用中":""));
      b.append(image(fashion?clothingArt(poet,key):outfits?backs.urlFor(poet,key):heroArt(key),""),node("span","sr-item-name",label));
      if(used)b.append(node("small","sr-mark",outfits?"已装备":"在席"));
      b.onclick=()=>{
        if(fashion)style=key;
        else if(outfits)family=key;
        else {poet=key;family=backs.familyFor(poet);style=wardrobe()[poet]}
        residenceStatus.textContent="";
        paintResidence(key);
      };
      grid.append(b);
    }
    rosterFooter.textContent=fashion?poet+"　·　两款服饰":outfits?poet+"　·　三款卡背":poets.length+" 位诗人";
    if(focusKey)Array.from(grid.children).find(b=>b.dataset.key===focusKey)?.focus({preventScroll:true});
  }
  action.onclick=()=>{
    if(tab==="服饰") {
      residenceStatus.textContent=wear(poet,style,portrait)?poet+"已穿戴"+clothes[style]:"服饰未能保存";
    } else if(tab==="卡背") {
      backs.select(poet,family);
      residenceStatus.textContent="已为"+poet+"装备"+families[family];
    } else {
      const saved=switchHost(poet);
      residenceStatus.textContent=saved?poet+"已入席大厅":"浏览器未允许保存大厅诗人";
    }
    paintResidence(tab==="服饰"?style:tab==="卡背"?family:poet);
  };

  const categories=["全部","卡背","服饰","诗卷","诗人","已装备"];
  let category="全部", author="全部诗人", detailItem=null, detailOrigin=null, lastItemKey=null;
  const categoryRail=node("div","sr-categories");
  categoryRail.setAttribute("role","group");categoryRail.setAttribute("aria-label","藏品分类");
  const itemsPanel=node("div","sr-cabinet sr-inventory");
  const inventoryBar=node("header","sr-inventory-bar");
  const total=node("span");
  const authorSelect=node("select");
  authorSelect.setAttribute("aria-label","按诗人筛选藏品");
  for(const key of ["全部诗人",...poets]) authorSelect.append(node("option","",key));
  authorSelect.onchange=()=>{author=authorSelect.value;paintWarehouse()};
  const filterLabel=node("label","sr-author-filter");
  filterLabel.append(gameIcon("filter"),authorSelect);inventoryBar.append(total,filterLabel);
  const itemsGrid=node("div","sr-items");
  itemsPanel.append(inventoryBar,itemsGrid);
  warehouse.main.append(categoryRail,itemsPanel);
  const studyLinks=node("div","tang-study-links");
  for(const [label,open] of [
    ["更换装扮",()=>{tab="服饰";Pages.show("residence")}],
    ["我的名笺",()=>window.dispatchEvent(new Event("tang:stationery"))],
    ["牌谱",()=>Pages.show("records")],
    ["诗篇图鉴",()=>Pages.show("codex")]
  ]){
    const entry=button("tang-study-link",label);entry.prepend(gameIcon({"更换装扮":"costume","我的名笺":"back","牌谱":"journal","诗篇图鉴":"codex"}[label]));entry.onclick=open;studyLinks.append(entry);
  }
  warehouse.main.before(studyLinks);
  for(const value of categories) {
    const b=button("sr-category",value);
    b.onclick=()=>{category=value;paintWarehouse()};
    categoryRail.append(b);
  }
  function catalog() {
    const portraits=poets.map(p=>({type:"诗人",poet:p,name:p,src:clothingArt(p,wardrobe()[p])}));
    const clothing=poets.flatMap(p=>Object.keys(clothes).map(key=>({
      type:"服饰",poet:p,name:clothes[key],style:key,src:clothingArt(p,key)
    })));
    const cardBacks=poets.flatMap(p=>Object.keys(families).map(f=>({
      type:"卡背",poet:p,name:families[f],family:f,src:backs.urlFor(p,f)
    })));
    const poems=poets.flatMap(p=>config[p].poems.map(poem=>({
      type:"诗卷",poet:p,name:poem.title,poem,
      src:window.POEM517_INKSCROLL?.resolveCard(p,poem.title,0)||artFor(p,poem.title)
    })));
    return [...cardBacks,...clothing,...portraits,...poems];
  }
  const itemKey=item=>JSON.stringify([item.type,item.poet,item.name]);
  const worn=item=>item.type==="诗人"?host()===item.poet:item.type==="服饰"?wardrobe()[item.poet]===item.style:item.type==="卡背"&&backs.familyFor(item.poet)===item.family;
  function paintWarehouse() {
    for(const b of categoryRail.children)b.setAttribute("aria-pressed",String(b.textContent===category));
    const visible=catalog().filter(i=>(author==="全部诗人"||i.poet===author)&&
      (category==="全部"||(category==="已装备"?worn(i):i.type===category)));
    total.textContent=category+"　"+visible.length+" 件";
    itemsGrid.replaceChildren();
    for(const [index,item] of visible.entries()) {
      const b=button("sr-inventory-item");
      b.dataset.key=itemKey(item);b.dataset.type=item.type;
      b.dataset.selected=String(b.dataset.key===lastItemKey);
      b.setAttribute("aria-label",item.poet+" "+item.name+"，"+item.type+"详情");
      const thumbnail=item.type==="诗人"?heroArt(item.poet):item.type==="服饰"?poetArtwork(item.poet,item.style,"face"):item.src;
      b.append(image(thumbnail,"",index>=24),node("span","sr-item-name",item.name));
      b.append(node("small","sr-item-owner",item.poet));
      if(worn(item))b.append(node("small","sr-mark","已用"));
      b.onclick=()=>openDetail(item,b);
      itemsGrid.append(b);
    }
    if(!visible.length)itemsGrid.append(node("p","sr-empty","此分类暂无藏品"));
  }
  const detail=node("dialog","sr-detail");
  detail.setAttribute("aria-labelledby","springDetailTitle");
  const dClose=button("sr-dialog-close","×");dClose.setAttribute("aria-label","关闭详情");
  const dImage=node("img"), dInfo=node("div","sr-detail-info");
  const dMeta=node("small"),dTitle=node("h2");dTitle.id="springDetailTitle";
  const dText=node("p"),dAction=button("sr-gold");
  dInfo.append(dMeta,dTitle,dText,dAction);
  const dStatus=roomStatus(dInfo);
  detail.append(dClose,dImage,dInfo);document.body.append(detail);
  dClose.onclick=()=>detail.close();
  function checkDetailClothing() {
    const i=detailItem;
    if(i?.type!=="服饰")return;
    const ready=available(dImage,i.src);
    dAction.disabled=worn(i)||!ready;
    dAction.textContent=ready?(dAction.disabled?"使用中":"确认穿戴"):dImage.complete?"资源未就绪":"正在载入";
  }
  dImage.addEventListener("load",checkDetailClothing);
  dImage.addEventListener("error",checkDetailClothing);
  function updateDetail() {
    const i=detailItem;
    detail.dataset.type=i.type;
    previewImage(dImage,i.type==="诗卷"?artFor(i.poet,i.name):i.src,i.name);
    dMeta.textContent=i.poet+"　/　"+i.type;
    dTitle.textContent=i.name;
    if(i.type==="诗卷") dText.textContent=i.poem.lines.map(l=>l.verse).join("\n")+"\n\n整诗绝技　"+(i.poem.full?.name||"成篇")+"\n"+opsText(i.poem.full?.ops||[]);
    else if(i.type==="诗人")dText.textContent=POET_PASSIVE[i.poet].name+"\n"+POET_PASSIVE[i.poet].desc;
    else if(i.type==="服饰")dText.textContent=i.style==="original"?i.poet+"的初始装束。":"春庭诗宴 · "+i.poet+"的礼服。";
    else dText.textContent=({a:"金玉与刻纹收束于器物主形。",b:"空山、水色与留白相映。",c:"取唐锦与花窗纹样，细金线围合画心。"})[i.family];
    dAction.hidden=i.type==="诗卷";
    dAction.disabled=worn(i);
    dAction.textContent=worn(i)?"当前使用中":i.type==="诗人"?"设为大厅诗人":"为"+i.poet+"装备";
    checkDetailClothing();
  }
  function openDetail(item,origin) {
    detailItem=item;detailOrigin=origin;dStatus.textContent="";
    for(const b of itemsGrid.querySelectorAll("[data-selected=true]"))b.dataset.selected="false";
    lastItemKey=itemKey(item);origin.dataset.selected="true";
    updateDetail();detail.showModal();dClose.focus();
  }
  dAction.onclick=()=>{
    const i=detailItem;
    const ok=i.type==="服饰"?wear(i.poet,i.style,dImage):i.type==="卡背"?backs.select(i.poet,i.family):switchHost(i.poet);
    dStatus.textContent=ok?"已应用":"浏览器未允许保存";
    updateDetail();
  };
  detail.addEventListener("close",()=>{
    const key=itemKey(detailItem);
    if(!detailOrigin?.isConnected) detailOrigin=Array.from(itemsGrid.children).find(b=>b.dataset.key===key);
    (detailOrigin||authorSelect).focus({preventScroll:true});
    detailItem=null;
  });
  detail.addEventListener("click",event=>{
    if(event.target!==detail)return;
    const r=detail.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)detail.close();
  });
  detail.addEventListener("keydown",event=>event.stopPropagation());
  function refreshActiveRoom() {
    if(residence.page.classList.contains("show"))paintResidence();
    if(warehouse.page.classList.contains("show"))paintWarehouse();
    if(detailItem&&detail.open)updateDetail();
  }
  window.addEventListener("poem:cardbacks-change",refreshActiveRoom);
  window.addEventListener("spring:hostchange",refreshActiveRoom);
  window.addEventListener("storage",e=>{if(e.key===hostKey||e.key===wardrobeKey)refreshActiveRoom()});
  for(const r of rooms)new MutationObserver(()=>{
    r.page.setAttribute("aria-hidden",String(!r.page.classList.contains("show")));
    if(!r.page.classList.contains("show"))return;
    if(r===residence){poet=host();family=backs.familyFor(poet);style=wardrobe()[poet];residenceStatus.textContent="";paintResidence()}
    else paintWarehouse();
    r.enter();
  }).observe(r.page,{attributes:true,attributeFilter:["class"]});
  document.addEventListener("keydown",e=>{
    if(e.key!=="Escape"||document.querySelector("dialog[open]"))return;
    rooms.find(r=>r.page.classList.contains("show"))?.goHome();
  });
})();
