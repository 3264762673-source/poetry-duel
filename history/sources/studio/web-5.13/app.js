/* ================================================================
   表现层：卡面 / 渲染 / 页面 / 特效 / 音效
   ================================================================ */
/* —— 卡图：一首诗共用一张横卷母版，四句只改变裁切 —— */
function artFor(poet, title){ return poemScrollArt(poet, title); }
function heroArt(poet){ return heroArtGen(poet); }

const CN_NUM=['一','二','三','四','五','六','七','八'];
const LINE_ROLE_513=['起','承','转','合'];
const WUXING_GLYPH_514=Object.freeze({金:'◇',木:'♧',水:'≋',火:'△',土:'▰'});
const STANDARD_POEMS_513=4;
const CHAPTER_TARGET_513=2;
function manuscriptInfo513(actor,title){
  const rec=actor&&actor.manuscripts&&actor.manuscripts[title];
  const lines=rec&&Array.isArray(rec.lines)?rec.lines.map(Number):[];
  return {lines,count:lines.length,max:Number(rec&&rec.max)||4,complete:Boolean(rec&&rec.complete)||lines.length>=4};
}
function cardHTML(c, mini=false, owner=null){
  if(c.hidden) return '';
  const own = colorHex[c.color] || '#d9a314';
  const m=FX_META[c.type]||{ico:'',name:c.type,color:'#ffe9b5'};
  const art=poemScrollArt(c.poet, c.poem);
  const manuscript=manuscriptInfo513(owner,c.poem);
  const role=c.lineRole||LINE_ROLE_513[(Number(c.lineNo)||1)-1]||`第${c.lineNo||1}句`;
  const filed=manuscript.lines.includes(Number(c.lineNo));
  const lineIndex=Math.max(0,Math.min(3,(Number(c.lineNo)||1)-1));
  const ownGlyph=WUXING_GLYPH_514[c.color]||'◆';
  let acceptBar;
  if(!c.accept || !c.accept.length)
    acceptBar=`<div class="acceptBar none" data-kw="accept"><em>止</em></div>`;
  else
    acceptBar=`<div class="acceptBar" data-kw="accept"><em>可接</em>${c.accept.map(a=>`<i style="--c:${colorHex[a]}" data-element="${a}" title="可接：${a}"><span>${WUXING_GLYPH_514[a]||'◆'}</span><b>${a}</b></i>`).join('')}</div>`;
  const tagsHtml=(c.tags&&c.tags.length&&!mini)?`<div class="tagChip" data-kw="reso">${c.tags.map(t=>`<i>${t}</i>`).join('')}</div>`:'';
  const aria=`${c.poet}《${c.poem}》第${c.lineNo||1}句，${c.verse}，${c.color}，${m.name}${c.value}`;
  return `<div class="card scrollCard514 scrollLine${lineIndex+1} ${mini?'miniCard':''} ${state?.selected?.includes(c.id)?'selected':''}" data-id="${c.id}" data-line="${lineIndex+1}" role="${mini?'img':'button'}" tabindex="${mini?'-1':'0'}" aria-label="${escAttr(aria)}" style="--own:${own};--slice:${lineIndex};">
    <div class="cardArt" style="background-image:url('${art}')"></div>
    <div class="cardShade"></div>
    <div class="cardFrame"></div>
    <div class="cornerTL"></div><div class="cornerTR"></div><div class="cornerBL"></div><div class="cornerBR"></div>
    <div class="cardTitle"><span>${c.poem}</span></div>
    <div class="verseWrap"><div class="verse ${c.verse.length>=10?'v10':c.verse.length>=8?'v8':''}">${c.verse}</div></div>
    <div class="medal own" data-kw="wuxing" data-element="${c.color}"><i>${ownGlyph}</i><span>${c.color}</span></div>
    <div class="seal">${(c.poet||'诗')[0]}</div>
    <div class="lineNo">${CN_NUM[c.lineNo-1]||c.lineNo}／${CN_NUM[c.maxLine-1]||c.maxLine}</div>
    <div class="cardManuscript513 ${filed?'filed':''}" data-kw="manuscript"><b>${role}</b><span>当前诗稿 ${manuscript.count}/${manuscript.max}</span></div>
    ${tagsHtml}
    ${acceptBar}
    <div class="effectBar" style="--fxc:${m.color}"><i>${m.ico}</i><span class="kw" data-kw="${c.type}">${m.name}</span><b>${c.value}</b></div>
    <div class="cardGloss"></div>
  </div>`;
}
function statHTML(p, enemy=false){
  const k=enemy?'e':'p';
  const hasHeart=Number.isFinite(Number(p.heart));
  const hp=hasHeart?Number(p.heart):p.deck.length+p.hand.length;
  const configuredMax=Number(p.maxHeart??p.heartMax);
  if(p._hpMax==null) p._hpMax = Number.isFinite(configuredMax)?configuredMax:hp;
  const mx=Math.max(1,Number.isFinite(configuredMax)?configuredMax:p._hpMax);
  const pct=Math.max(0,Math.min(100,hp/mx*100));
  const hue= pct>55?'ok':pct>28?'mid':'low';
  const prev=_prevStats[k+'pct']!==undefined?_prevStats[k+'pct']:pct;
  const side=enemy?'enemy':'player';
  const breaks=Number(state&&state.momentum&&state.momentum.breaks&&state.momentum.breaks[side])||0;
  return `
  <div class="hpBlock">
    <div class="hpNum ${hue}" data-k="${k}hp" data-kw="life">${hp}</div>
    <div class="hpBody">
      <div class="hpTop"><span class="hpTitle" data-kw="life">文心 <i>归零即败</i></span><span class="hpMax">${hp} / ${mx}</span></div>
      <div class="hpBarWrap">
        <div class="hpGhost" data-k="${k}gh" style="width:${prev}%"></div>
        <div class="hpBar ${hue}" data-k="${k}bar" style="width:${prev}%"></div>
        <div class="hpTicks">${Array.from({length:Math.min(mx,24)-1},(_,i)=>`<i style="left:${(i+1)*100/Math.min(mx,24)}%"></i>`).join('')}</div>
      </div>
      <div class="subStats">
        <span class="chip gold" data-k="${k}d" data-kw="life">库<b>${p.deck.length}</b></span>
        <span class="chip red ${p.hand.length>=handCapOf(p)?'full':''}" data-k="${k}h" data-kw="handcap">手<b>${p.hand.length}</b><i class="capT">/${handCapOf(p)}</i></span>
        <span class="chip" data-k="${k}g" data-kw="grave">墓<b>${p.grave.length}</b></span>
        <span class="chip break" data-k="${k}b" data-kw="momentum">吟破<b>${breaks}</b></span>
      </div>
    </div>
    <span class="armorWrap"><div class="armorChip ${p.armor?'':'zero'}" data-k="${k}a" data-kw="armor"><s>⛨</s><b>${p.armor}</b></div></span>
  </div>`;
}
const _prevStats={};
let manuscriptTrackedState513=null;
let manuscriptSnapshot513={player:{},enemy:{}};
function actorPoemTitles513(actor){
  const titles=[...(actor&&Array.isArray(actor.selectedPoems)?actor.selectedPoems:[])];
  Object.keys((actor&&actor.manuscripts)||{}).forEach(title=>{ if(!titles.includes(title)) titles.push(title); });
  for(const c of [...((actor&&actor.hand)||[]),...((actor&&actor.deck)||[]),...((actor&&actor.grave)||[])]){
    if(c&&c.poem&&!titles.includes(c.poem)) titles.push(c.poem);
  }
  return titles.slice(0,STANDARD_POEMS_513);
}
function manuscriptBoardHTML513(actor){
  const titles=actorPoemTitles513(actor);
  while(titles.length<STANDARD_POEMS_513) titles.push('待定诗稿');
  return titles.map(title=>{
    const info=title==='待定诗稿'?{lines:[],count:0,max:4,complete:false}:manuscriptInfo513(actor,title);
    const stateName=info.complete?'成章':info.count===3?'引章':info.count===2?'续章':info.count===1?'起句':'待起';
    const scroll=title==='待定诗稿'?'none':poemScrollArt(actor&&actor.poet,title);
    const slots=LINE_ROLE_513.map((role,index)=>`<i class="${info.lines.includes(index+1)?'written':''} ${index===2&&info.count>=3?'intro':''} ${info.complete?'complete':''}" title="${role}句 · ${info.lines.includes(index+1)?'已写入':'待写入'}" style="--slice:${index};--scroll:${scroll==='none'?'none':`url('${scroll}')`}"><span>${role}</span></i>`).join('');
    return `<article class="manuscriptTile513 ${info.complete?'is-complete':info.count===3?'is-intro':''}">
      <div class="manuscriptTitle513"><b>《${title}》</b><span>${stateName} · ${info.count}/4</span></div>
      <div class="manuscriptSlots513">${slots}</div>
    </article>`;
  }).join('');
}
function showChapterResolve513(side,title,count,chapters){
  const overlay=$('#chapterResolve513'); if(!overlay) return;
  const complete=count>=4;
  const actor=state&&(side==='player'?state.player:state.enemy);
  const chapterArt=actor&&actor.poet?poemScrollArt(actor.poet,title):'';
  overlay.style.setProperty('--chapter-art',chapterArt?`url('${chapterArt}')`:'none');
  overlay.dataset.side=side;
  overlay.classList.toggle('is-complete',complete);
  $('#chapterKicker513').textContent=complete?'CHAPTER COMPLETE':'MANUSCRIPT MILESTONE';
  $('#chapterTitle513').textContent=`${side==='player'?'我方':'对方'}${complete?'四句成章':'三句引章'}`;
  $('#chapterPoem513').textContent=`《${title}》 ${Math.min(count,4)} / 4`;
  $('#chapterDetail513').textContent=complete?`已成章 ${chapters}/${CHAPTER_TARGET_513}${chapters>=CHAPTER_TARGET_513?' · 双章决胜！':' · 再成一章即胜'}`:'引章已尝试从诗囊寻回缺句，请查看手牌与战报。';
  overlay.classList.remove('show'); void overlay.offsetWidth; overlay.classList.add('show');
  clearTimeout(showChapterResolve513.timer);
  showChapterResolve513.timer=setTimeout(()=>overlay.classList.remove('show'),complete?2600:2100);
}
function renderManuscripts513(){
  if(!state||!state.player||!state.enemy) return;
  $('#playerManuscriptGrid513').innerHTML=manuscriptBoardHTML513(state.player);
  $('#enemyManuscriptGrid513').innerHTML=manuscriptBoardHTML513(state.enemy);
  const pc=(state.player.fullDone||[]).length, ec=(state.enemy.fullDone||[]).length;
  $('#playerChapterCount513').textContent=`成章 ${pc} / ${CHAPTER_TARGET_513}`;
  $('#enemyChapterCount513').textContent=`成章 ${ec} / ${CHAPTER_TARGET_513}`;
  $('#chapterRace513').textContent=`我方 ${pc} / ${CHAPTER_TARGET_513} · 对方 ${ec} / ${CHAPTER_TARGET_513}`;
  if(state!==manuscriptTrackedState513){
    manuscriptTrackedState513=state; manuscriptSnapshot513={player:{},enemy:{}};
    for(const side of ['player','enemy']) for(const title of actorPoemTitles513(state[side])) manuscriptSnapshot513[side][title]=manuscriptInfo513(state[side],title).count;
    return;
  }
  for(const side of ['player','enemy']){
    const actor=state[side];
    for(const title of actorPoemTitles513(actor)){
      const now=manuscriptInfo513(actor,title).count;
      const before=Number(manuscriptSnapshot513[side][title])||0;
      if(now>before&&(now===3||now>=4)) showChapterResolve513(side,title,now,(actor.fullDone||[]).length);
      manuscriptSnapshot513[side][title]=now;
    }
  }
}
function selectedMilestone513(actor,cards){
  const projected={};
  for(const c of cards||[]){
    if(!c||!c.poem) continue;
    const info=manuscriptInfo513(actor,c.poem);
    if(!projected[c.poem]) projected[c.poem]=new Set(info.lines);
    projected[c.poem].add(Number(c.lineNo));
  }
  let best=null;
  for(const [title,lines] of Object.entries(projected)){
    const count=lines.size;
    if(count>=4) return {title,count,label:'成章预备'};
    if(count===3) best={title,count,label:'引章预备'};
  }
  return best;
}
function animateHpBars(){
  [['p',state.player],['e',state.enemy]].forEach(([k,p])=>{
    const hasHeart=Number.isFinite(Number(p.heart));
    const hp=hasHeart?Number(p.heart):p.deck.length+p.hand.length;
    const mx=Math.max(1,Number(p.maxHeart??p.heartMax??p._hpMax)||hp), pct=Math.max(0,Math.min(100,hp/mx*100));
    const bar=document.querySelector(`[data-k="${k}bar"]`), gh=document.querySelector(`[data-k="${k}gh"]`);
    if(bar&&gh){ requestAnimationFrame(()=>{ bar.style.width=pct+'%'; gh.style.width=pct+'%'; }); }
    _prevStats[k+'pct']=pct;
  });
}
function bumpStats(){
  $$('[data-k]').forEach(el=>{
    const k=el.dataset.k;
    if(k.endsWith('bar')||k.endsWith('gh')) return;
    const b=el.querySelector('b');
    const v=Number((b||el).textContent.replace(/[^0-9]/g,''));
    if(isNaN(v)) return;
    if(_prevStats[k]!==undefined && _prevStats[k]!==v){
      el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
      if(k.endsWith('hp') && v<_prevStats[k]){ el.classList.remove('hurt'); void el.offsetWidth; el.classList.add('hurt'); }
      if(k.endsWith('hp') && v>_prevStats[k]){ el.classList.remove('heal'); void el.offsetWidth; el.classList.add('heal'); }
    }
    _prevStats[k]=v;
  });
}
function render(){
  if(!state){ return; }
  $('#enemyStats').innerHTML = statHTML(state.enemy,true);
  $('#playerStats').innerHTML = statHTML(state.player,false);
  $('#enemyPortrait').style.backgroundImage=`url('${heroArt(state.enemy.poet)}')`;
  $('#playerPortrait').style.backgroundImage=`url('${heroArt(state.player.poet)}')`;
  $('#enemyName').textContent=(state.enemy.hero||state.enemy.poet);
  $('#playerName').textContent=(state.player.hero||state.player.poet);
  const pasTag=p=>{ const s=POET_PASSIVE[p]; return s?` · <u class="kw pasB" data-kw="pas_${p}">✦${s.name}</u>`:''; };
  $('#enemySub').innerHTML=`${state.enemy.poet} · 回抽${state.enemy.stats.drawPerTurn}${pasTag(state.enemy.poet)}`;
  $('#playerSub').innerHTML=`${state.player.poet} · 回抽${state.player.stats.drawPerTurn}${pasTag(state.player.poet)}`;
  const handView = window.__handSortOn
    ? [...state.player.hand].sort((a,b)=>(a.poet+a.poem).localeCompare(b.poet+b.poem)||a.lineNo-b.lineNo)
    : state.player.hand;   // 理牌只作用于显示层，不触碰引擎手牌顺序
  $('#hand').innerHTML = handView.map(c=>cardHTML(c,false,state.player)).join('');
  $('#playerPlayed').innerHTML = state.player.played.map(c=>cardHTML(c,true,state.player)).join('') || '<div class="hint">每句都会写入公开诗稿：同诗3句引章、4句成章，先完成两章获胜。</div>';
  const bothIn = state.player.submitted && state.enemy.submitted;
  const hideEnemyPlay = NET.on && !bothIn;
  $('#enemyPlayed').innerHTML = hideEnemyPlay
    ? (state.enemy.submitted ? '<div class="hint">对方已提交，暗置中……（双方都提交后同时亮牌）</div>' : '<div class="hint">对方本轮还没有出牌。</div>')
    : (state.enemy.played.map(c=>cardHTML(c,true,state.enemy)).join('') || '<div class="hint">对方本轮还没有出牌。</div>');
  $('#graveList').innerHTML = state.player.grave.slice(-14).reverse().map(c=>`<div class="mini"><b>${c.poet}《${c.poem}》</b><br>${c.verse}</div>`).join('') || '<div class="hint">暂无弃牌。</div>';
  $('#resList').innerHTML =
    (state.player.fullDone||[]).map(p=>`<span class="resDone">《${p.title}》${(p.tags||[]).join('·')}</span>`).join('') +
    ((state.enemy.fullDone||[]).length?`<span class="hint" style="width:100%">对方：${(state.enemy.fullDone||[]).map(p=>`《${p.title}》`).join(' ')}</span>`:'') ||
    '<span class="hint">诗稿累计四个不同句位即成章；先完成两章立即获胜。</span>';
  renderManuscripts513();
  const canAct = NET.on ? (!state.player.submitted && !state.over && !NET.pending && !state.revealing) : (state.turn==='player' && !state.over);
  $('#playBtn').disabled = !canAct;
  $('#endBtn').disabled = !canAct || state.player.hand.length>0;
  $('#endBtn').title = state.player.hand.length?'手中有句时每轮必须至少吟出1句':'空手可让句，但对方会无阻推进攻势与诗稿';
  const combo = analyzeSelection();
  const comboLength=combo.cards.length||0;
  const comboPressure=comboLength*(comboLength-1);
  const milestone=combo.ok?selectedMilestone513(state.player,combo.cards):null;
  $('#comboInfo').textContent = comboLength ? (combo.ok?`连携 ×${comboLength} · 基础句压 ${comboPressure}${milestone?` · 《${milestone.title}》${milestone.label}`:comboLength>=3?' · 三句成势':''}`:combo.message) : '';
  $('#message').textContent = state.over ? state.result
    : (NET.on ? (state.revealing ? '双方亮牌，结算中……'
        : ((state.player.submitted||NET.pending) ? '已提交，等待对方出牌……'
          : (state.player.hand.length?'联机出牌：手中有句时每轮必须至少吟1句；双方暗置提交后同时结算。':'空手可让句，但对手会无阻推进句压、优势与诗稿。'))) 
      : (state.turn==='player' ? '我方出牌：让每次合法连携同时推进诗稿；同诗三句引章、四句成章、双章即胜。' : '对方正在接句；观察其公开诗稿，准备截断成章节奏。'));
  $$('#hand .card').forEach(el=>{
    el.onclick=()=>toggleSelect(el.dataset.id);
    el.onkeydown=event=>{
      if(event.key==='Enter'||event.key===' '){ event.preventDefault(); toggleSelect(el.dataset.id); }
      if(event.key==='Escape'&&state.selected.length){ event.preventDefault(); state.selected=[]; render(); }
    };
  });
  if(combo.ok && combo.cards.length){
    const orderMap={}; combo.cards.forEach((c,i)=> orderMap[c.id]=i+1);
    const last=combo.cards[combo.cards.length-1];
    $$('#hand .card').forEach(el=>{
      const id=el.dataset.id;
      if(orderMap[id]){
        const b=document.createElement('div'); b.className='chainBadge'; b.textContent=orderMap[id];
        el.appendChild(b);
      }else if(!state.selected.includes(id)){
        const c=state.player.hand.find(x=>x.id===id);
        /* 用引擎自身判定：加入这张牌后是否仍能连成合法链（含前插/中插） */
        const fits = c && analyzeCards([...selectedCards(), c]).ok;
        if(fits){
          el.classList.add('canlink');
          const tip=document.createElement('div'); tip.className='linkTip'; tip.innerHTML='可接<i>▸</i>';
          el.appendChild(tip);
        }
        else el.classList.add('dimmed');
      }
    });
  }
  const rb=$('#roundBadge'); if(rb) rb.innerHTML=`<b>${state.round}</b><span>轮</span>`;
  bumpStats();
  animateHpBars();
  if(window.__kwTipHide) window.__kwTipHide();
  if(NET.on && NET.host) broadcastState();
}

/* ===== 页面路由 ===== */
const Pages={
  cur:'home',
  show(id){
    if(!document.getElementById('page-'+id)) return;
    const wipe=$('#inkWipe'); wipe.classList.remove('go'); void wipe.offsetWidth; wipe.classList.add('go');
    setTimeout(()=>{
      this.cur=id;
      $$('.page').forEach(p=>p.classList.toggle('show', p.id==='page-'+id));
      $$('#nav .navBtn').forEach(b=>b.classList.toggle('active', b.dataset.page===id));
      const bg=pageBg(id); if(bg) $('#bgArt').style.backgroundImage=`url('${bg}')`;
      const hooks={hero:renderHeroPage, deck:renderDeckPage, codex:renderCodex, forge:renderForge, online:renderOnlinePage, home:renderHome};
      if(hooks[id]) hooks[id]();
      window.scrollTo({top:0});
    }, 250);
  }
};
$$('#nav .navBtn, #nav .brand, [data-page]').forEach(el=>{
  if(el.dataset.page) el.addEventListener('click', ()=>Pages.show(el.dataset.page));
});

/* ===== 首页 ===== */
function renderHome(){
  $('#homePoets').innerHTML = Object.keys(config).map(p=>{
    const id=(config[p].identity||'').split('。')[0].split('·')[1]||'';
    return `<div class="homePoet" data-poet="${p}" style="background-image:url('${heroArt(p)}')"><i>${id.slice(0,6)}</i><span>${p}</span></div>`;
  }).join('');
  $$('#homePoets .homePoet').forEach(el=>el.onclick=()=>{ selectPoet(el.dataset.poet); Pages.show('hero'); });
}
$('#homeSolo').onclick=()=>Pages.show('hero');
$('#homeOnline').onclick=()=>Pages.show(validCurrentBuild()?'online':'hero');
$('#homeGuide').onclick=()=>Pages.show('guide');
$('#homeCodex').onclick=()=>Pages.show('codex');
$('#guideStart').onclick=()=>Pages.show('hero');

/* ===== 选将页 ===== */
function selectPoet(p){
  if(build.poet!==p){ build.poet=p; build.heroId=(heroesFor(p)[0]||{}).id||null; build.alloc={initHand:0,drawPerTurn:0,maxPoems:0,handCap:0}; saveBuild(); }
}
function renderHeroPage(){
  if(!build.poet) selectPoet(Object.keys(config)[0]);
  $('#poetGrid').innerHTML = Object.keys(config).map(p=>{
    const idt=(config[p].identity||'').split('。')[0];
    return `<div class="poetCard ${p===build.poet?'sel':''}" data-poet="${p}" style="background-image:url('${heroArt(p)}')">
      <div class="pcSel">${p===build.poet?'✓':''}</div>
      <div class="pcName">${p}</div><div class="pcId">${escAttr(idt.slice(0,26))}</div>
    </div>`;
  }).join('');
  $$('#poetGrid .poetCard').forEach(el=>el.onclick=()=>{ selectPoet(el.dataset.poet); Sfx.pluck('金'); renderHeroPage(); });
  const list=heroesFor(build.poet);
  if(!list.find(h=>h.id===build.heroId)) build.heroId=(list[0]||{}).id||null;
  const PAS=POET_PASSIVE[build.poet];
  $('#heroForms').innerHTML = (PAS?`<div class="pasCard" data-kw="pas_${build.poet}"><b>✦ ${PAS.name}</b><span>${PAS.desc}</span></div>`:'') + list.map(h=>`
    <div class="heroCard ${h.id===build.heroId?'sel':''}" data-hero="${escAttr(h.id)}">
      <div class="hcName">${h.name}<em class="formStyleName513">${h.styleName||'守章'}</em></div>
      <div class="hcFlavor">${h.flavor}</div>
      <div class="formStyleDesc513">${h.styleDesc||'每轮首次写入新诗稿，获得1护势。'}</div>
      <div class="hcBase"><span>起手<b>6</b></span><span>回抽<b>2</b></span><span>携诗<b>4</b></span><span data-kw="handcap">手上限<b>8</b></span></div>
    </div>`).join('');
  $$('#heroForms .heroCard').forEach(el=>el.onclick=()=>{ build.heroId=el.dataset.hero; build.alloc={initHand:0,drawPerTurn:0,maxPoems:0,handCap:0}; saveBuild(); Sfx.pluck('木'); renderHeroPage(); });
  $('#heroAlloc').innerHTML=`<div class="fixedFormat513">
    <div><span>STANDARD FORMAT</span><b>固定竞技数值</b></div>
    <strong>起手 6 · 每轮回抽 2 · 携诗 4 · 手牌上限 8</strong>
    <small>形态只改变一条围绕诗稿的低频能力，不再自由加点。</small>
  </div>`;
}
$('#heroToDeck').onclick=()=>Pages.show('deck');

/* ===== 藏诗阁 ===== */
function renderDeckPage(){
  if(!build.poet) selectPoet(Object.keys(config)[0]);
  const poet=build.poet;
  $('#deckPoetName').textContent=poet;
  const pc=config[poet];
  const maxP=STANDARD_POEMS_513;
  let picked=pickedTitles().filter(t=>pc.poems.some(pm=>pm.title===t&&Array.isArray(pm.lines)&&pm.lines.length===4));
  if(picked.length>maxP) picked=picked.slice(0,maxP);
  setPicked(picked);
  /* 意境统计条 */
  const tagCnt={};
  picked.forEach(t=>{ const pm=pc.poems.find(p=>p.title===t); if(pm) pm.tags.forEach(tg=>tagCnt[tg]=(tagCnt[tg]||0)+1); });
  $('#synergyBar').innerHTML = Object.keys(tagCnt).length
    ? Object.entries(tagCnt).map(([t,n])=>`<span class="synTag ${n>=2?'hot':''}" data-kw="reso">${t} <b>×${n}</b>${n>=2?' 可共鸣':''}</span>`).join('')
    : '<span class="hint">选诗后这里显示意境分布：同意境≥2首即可互相点亮<u class="kw" data-kw="reso">共鸣</u>。</span>';
  $('#deckPoemGrid').innerHTML = pc.poems.map(pm=>{
    const idx=picked.indexOf(pm.title);
    const isPicked=idx>=0;
    const eligible=Array.isArray(pm.lines)&&pm.lines.length===4;
    const locked=!eligible||(!isPicked && picked.length>=maxP);
    const art=artFor(poet, pm.title);
    const lines=pm.lines.map(ln=>{
      const m=FX_META[ln.type]||{name:ln.type};
      const extra=(ln.extraAccept&&ln.extraAccept.length)?`+${ln.extraAccept.join('')}`:'';
      return `<div class="pLine"><span><i class="dot" style="background:${colorHex[ln.color]};color:${colorHex[ln.color]}"></i>${ln.verse}</span><span class="pEff"><b class="kw" data-kw="${ln.type}">${m.name}</b>${ln.value}${extra}</span></div>`;
    }).join('');
    const reso=pm.full.resonanceTag?`<div class="pRes"><b class="kw" data-kw="reso">✦ 共鸣·${pm.full.resonanceTag}</b>：${opsTextKw(pm.full.resonanceOps)}</div>`:'';
    return `<div class="poemPick ${isPicked?'picked':''} ${locked?'locked':''} ${eligible?'':'invalidModule513'}" data-title="${escAttr(pm.title)}">
      <div class="pickMark">${isPicked?idx+1:eligible?'+':'×'}</div>
      <div class="pArt" style="background-image:url('${art}')"></div>
      <div class="pTags">${pm.tags.map(t=>`<i>${t}</i>`).join('')}</div>
      <div class="pTitle">《${pm.title}》</div>
      <div class="pInner">
        ${lines}
        <div class="pFull"><b class="kw" data-kw="full">❖ ${escAttr(pm.full.name||'')}</b><span>${opsTextKw(pm.full.ops)}</span></div>
        ${reso}
      </div>
    </div>`;
  }).join('');
  $$('#deckPoemGrid .poemPick').forEach(el=>el.onclick=()=>{
    const t=el.dataset.title;
    const poem=pc.poems.find(pm=>pm.title===t);
    if(!poem||!Array.isArray(poem.lines)||poem.lines.length!==4){ toast('标准制只允许恰好4句的诗'); return; }
    let arr=pickedTitles();
    const i=arr.indexOf(t);
    if(i>=0){ arr.splice(i,1); Sfx.unpick(); }
    else{ if(arr.length>=STANDARD_POEMS_513){ toast('标准构筑固定4首诗'); return; } arr.push(t); Sfx.pluck('金'); }
    setPicked(arr); renderDeckPage();
  });
  const n=picked.length, ok=n===STANDARD_POEMS_513;
  const tip=ok?` <span class="ready513">（标准诗匣已锁定）</span>`:` <span class="warn">（还差${STANDARD_POEMS_513-n}首）</span>`;
  const meta=`形态 <b>${build.heroId||poet}</b> · 已选 <b>${n}</b>/4 首 · <b>${n*4}</b>/16 张${tip}`;
  $('#deckCount').innerHTML=meta; $('#deckCount2').innerHTML=meta;
  $('#deckBattle').disabled=!ok; $('#deckBattle2').disabled=!ok;
}
$('#deckAuto').onclick=()=>{ setPicked(autoPick(build.poet, STANDARD_POEMS_513, heroStats()).filter(t=>{ const pm=config[build.poet].poems.find(p=>p.title===t); return pm&&pm.lines.length===4; }).slice(0,4)); Sfx.play(3); renderDeckPage(); };
$('#deckBattle').onclick=startSoloGame;
$('#deckBattle2').onclick=startSoloGame;
$('#quitBtn').onclick=()=>{
  if(state&&!state.over&&!confirm('对局尚未结束，确定离开？')) return;
  if(NET.on) { cleanupNet(); netStatus('已断开。'); }
  state=null; hideEndOverlay(); Pages.show('home');
};

/* ===== 联机页 ===== */
function renderOnlinePage(){
  const b=currentBuild();
  $('#myBuildSum').innerHTML = validBuild(b)
    ? `<div class="portrait" style="background-image:url('${heroArt(b.poet)}')"></div>
       <div>我的标准诗匣：<b style="color:#ffe27a">${b.heroId||b.poet}</b> · 4首 / 16张 · 起手6 / 回抽2<br>
       <span class="hint">${b.titles.map(t=>`《${t}》`).join('')}</span></div>`
    : `<span class="warn" style="color:#f0a24a">尚未完成构筑 —— 请先选择恰好4首四句诗（16张）。</span>`;
}
$('#hostBtn').onclick=hostRoom;
$('#joinBtn').onclick=joinRoom;
$('#netDiscBtn').onclick=()=>{ cleanupNet(); netStatus('已断开。'); };

/* ===== 图鉴 ===== */
let codexPoet=null;
function renderCodex(){
  if(!codexPoet) codexPoet=Object.keys(config)[0];
  $('#codexTabs').innerHTML=Object.keys(config).map(p=>`<div class="ct ${p===codexPoet?'sel':''}" data-poet="${p}">${p}</div>`).join('');
  $$('#codexTabs .ct').forEach(el=>el.onclick=()=>{ codexPoet=el.dataset.poet; renderCodex(); });
  const pc=config[codexPoet];
  const heroLis=(pc.heroes||[]).map(h=>`<div class="chForm"><b>${h.name} · ${h.styleName||'守章'}</b>｜${h.flavor}<br>${h.styleDesc||''}<br>固定：起手6 · 回抽2 · 携诗4 · 上限8</div>`).join('');
  const cPAS=POET_PASSIVE[codexPoet];
  $('#codexHero').innerHTML=`
    <div class="chArt" style="background-image:url('${heroArt(codexPoet)}')"></div>
    <div class="chInfo"><h3>${codexPoet}</h3>
      ${cPAS?`<div class="chPas" data-kw="pas_${codexPoet}"><b>✦ ${cPAS.name}</b>｜${cPAS.desc}</div>`:''}
      <div class="ident">${escAttr(pc.identity||'')}</div><div class="chForms">${heroLis}</div></div>`;
  $('#codexGrid').innerHTML=pc.poems.map((pm,pi)=>{
    const c={poet:codexPoet, poem:pm.title, lineNo:1, maxLine:pm.lines.length, verse:pm.lines[0].verse,
      color:pm.lines[0].color, accept:pm.lines.length>1?[pm.lines[1].color]:[], type:pm.lines[0].type,
      value:pm.lines[0].value, tags:pm.tags, id:'cx'+pi};
    return `<div style="position:relative" class="cxWrap" data-title="${escAttr(pm.title)}">${cardHTML(c)}</div>`;
  }).join('');
  $$('#codexGrid .cxWrap').forEach(el=>el.onclick=()=>openZoom(codexPoet, el.dataset.title));
}
function openZoom(poet, title){
  const pm=config[poet].poems.find(p=>p.title===title); if(!pm) return;
  const cards=pm.lines.map((ln,i)=>({poet, poem:title, lineNo:i+1, maxLine:pm.lines.length, verse:ln.verse,
    color:ln.color, accept:i<pm.lines.length-1?[pm.lines[i+1].color,...(ln.extraAccept||[])]:(ln.extraAccept||[]), type:ln.type, value:ln.value, tags:pm.tags, id:'z'+i}));
  const reso=pm.full.resonanceTag?`<p>✦ <b class="kw" data-kw="reso">共鸣·${pm.full.resonanceTag}</b>：本局已完整打出过其他【${pm.full.resonanceTag}】诗时追加 —— ${opsTextKw(pm.full.resonanceOps)}</p>`:'';
  $('#zoomBox').innerHTML=`
    <div class="poemScrollPreview514" aria-label="《${escAttr(title)}》四句长卷">${cards.map(c=>cardHTML(c)).join('')}</div>
    <div class="cardZoomInfo">
      <h3>《${title}》· ${poet}</h3>
      <p>${pm.tags.map(t=>`【${t}】`).join('')}</p>
      <p><b class="kw" data-kw="full">❖ ${escAttr(pm.full.name||'')}</b>（对应诗稿累计四个不同句位、成章时触发）：${opsTextKw(pm.full.ops)}</p>
      ${reso}
      <p class="hint">点击任意处关闭</p>
    </div>`;
  $('#zoomOverlay').classList.add('show');
}
$('#zoomOverlay').onclick=()=>$('#zoomOverlay').classList.remove('show');

/* ===== 工坊（字段化编辑器） ===== */
let forgePoet=null, forgeCfg=null;
function enforceFourLines513(cfg){
  for(const pc of Object.values(cfg||{})) for(const pm of (pc&&pc.poems)||[]){
    pm.lines=Array.isArray(pm.lines)?pm.lines.slice(0,4):[];
    while(pm.lines.length<4) pm.lines.push({verse:`第${pm.lines.length+1}句`,color:WUXING[pm.lines.length%WUXING.length],type:'attack',value:1,extraAccept:[]});
  }
  return cfg;
}
function renderForge(){
  if(!forgeCfg) forgeCfg=enforceFourLines513(clone(config));
  if(!forgePoet) forgePoet=Object.keys(forgeCfg)[0];
  $('#forgeNav').innerHTML=Object.keys(forgeCfg).map(p=>`
    <div class="fp ${p===forgePoet?'sel':''}" data-poet="${p}"><div class="ava" style="background-image:url('${heroArt(p)}')"></div><b>${p}</b><span class="hint">${forgeCfg[p].poems.length}首</span></div>`).join('');
  $$('#forgeNav .fp').forEach(el=>el.onclick=()=>{ forgePoet=el.dataset.poet; renderForge(); });
  renderForgeBody();
}
function colorSel(sel){ return `<select data-f="color">${WUXING.map(c=>`<option ${c===sel?'selected':''}>${c}</option>`).join('')}</select>`; }
function typeSel(sel){ return `<select data-f="type">${Object.keys(FX_META).map(t=>`<option value="${t}" ${t===sel?'selected':''}>${FX_META[t].name}</option>`).join('')}</select>`; }
function opRow(op, kind, pi, oi){
  return `<div class="fOp" data-kind="${kind}" data-pi="${pi}" data-oi="${oi}">
    ${typeSel(op.type).replace('data-f="type"','data-f="opType"')}
    <input type="number" data-f="opValue" value="${op.value}" min="0" max="20">
    <button class="secondary fDel" data-act="delOp" data-kind="${kind}" data-pi="${pi}" data-oi="${oi}">✕</button>
  </div>`;
}
function renderForgeBody(){
  const pc=forgeCfg[forgePoet];
  const heroRows=(pc.heroes||[]).map((h,hi)=>`
    <div class="fHeroRow" data-hi="${hi}">
      <input type="text" data-f="hName" value="${escAttr(h.name)}" placeholder="形态名">
      <input type="text" class="fFlavor" data-f="hFlavor" value="${escAttr(h.flavor)}" placeholder="描述">
      <label>起手<input type="number" data-f="hInit" value="6" readonly></label>
      <label>回抽<input type="number" data-f="hDraw" value="2" readonly></label>
      <label>携诗<input type="number" data-f="hMax" value="4" readonly></label>
      <label>手上限<input type="number" data-f="hCap" value="8" readonly></label>
    </div>`).join('');
  const poemsHtml=pc.poems.map((pm,pi)=>{
    const tags=ALL_TAGS.map(t=>`<span class="fTag ${pm.tags.includes(t)?'on':''}" data-act="tag" data-pi="${pi}" data-tag="${t}">${t}</span>`).join('');
    const lines=pm.lines.map((ln,li)=>{
      const acc=WUXING.map(c=>`<i class="${(ln.extraAccept||[]).includes(c)?'on':''}" style="background:${colorHex[c]};color:${colorHex[c]}" data-act="acc" data-pi="${pi}" data-li="${li}" data-c="${c}">${c}</i>`).join('');
      return `<div class="fLine" data-pi="${pi}" data-li="${li}">
        <span class="no">${li+1}</span>
        <input class="fVerse" data-f="verse" value="${escAttr(ln.verse)}" placeholder="诗句">
        ${colorSel(ln.color)}
        ${typeSel(ln.type)}
        <input class="fVal" type="number" data-f="value" value="${ln.value}" min="0" max="9">
        <span class="fAccept" title="额外可接色">${acc}</span>
        <span class="lineRoleLock513">${LINE_ROLE_513[li]}</span>
      </div>`;
    }).join('');
    const fullOps=(pm.full.ops||[]).map((op,oi)=>opRow(op,'full',pi,oi)).join('');
    const resoOps=(pm.full.resonanceOps||[]).map((op,oi)=>opRow(op,'reso',pi,oi)).join('');
    const resoTagSel=`<select data-f="resoTag" data-pi="${pi}"><option value="">无共鸣</option>${ALL_TAGS.map(t=>`<option ${pm.full.resonanceTag===t?'selected':''}>${t}</option>`).join('')}</select>`;
    return `<div class="fPoem" data-pi="${pi}">
      <div class="fPoemHead">
        <input class="fTitle" data-f="title" value="${escAttr(pm.title)}" placeholder="诗名">
        <div class="fTags">${tags}</div>
        <span class="fourLineLock513">固定4句 · 起承转合</span>
        <button class="secondary fDel" data-act="delPoem" data-pi="${pi}">删诗</button>
      </div>
      ${lines}
      <div class="fFull">
        <label>❖ 整诗绝技</label>
        <input type="text" data-f="fullName" data-pi="${pi}" value="${escAttr(pm.full.name||'')}" style="width:110px" placeholder="技能名">
        <div class="fOps">${fullOps}<button class="secondary" data-act="addOp" data-kind="full" data-pi="${pi}">＋效果</button></div>
      </div>
      <div class="fFull">
        <label>✦ 共鸣</label>
        ${resoTagSel}
        <div class="fOps">${resoOps}<button class="secondary" data-act="addOp" data-kind="reso" data-pi="${pi}">＋效果</button></div>
      </div>
    </div>`;
  }).join('');
  $('#forgeBody').innerHTML=`<div class="forgeStandardNotice513"><b>5.13 标准制锁定</b><span>每首诗固定4句；可编辑句文、五行、接色、句效、成章与共鸣，但不可增删句位。形态数值固定6 / 2 / 4 / 8。</span></div><div class="fHeroes"><b style="font-family:var(--kai);color:#ffe9b8">英雄三形态</b>${heroRows}</div>${poemsHtml}`;
  bindForge();
}
function bindForge(){
  const pc=forgeCfg[forgePoet];
  /* 输入类 */
  $$('#forgeBody .fHeroRow').forEach(row=>{
    const hi=+row.dataset.hi, h=pc.heroes[hi];
    row.querySelector('[data-f=hName]').oninput=e=>{h.name=e.target.value; h.id=e.target.value;};
    row.querySelector('[data-f=hFlavor]').oninput=e=>h.flavor=e.target.value;
    h.base={initHand:6,drawPerTurn:2,maxPoems:4,handCap:8};
  });
  $$('#forgeBody .fPoem').forEach(pe=>{
    const pi=+pe.dataset.pi, pm=pc.poems[pi];
    pe.querySelector('[data-f=title]').oninput=e=>pm.title=e.target.value;
    const fn=pe.querySelector('[data-f=fullName]'); if(fn) fn.oninput=e=>pm.full.name=e.target.value;
    const rt=pe.querySelector('[data-f=resoTag]'); if(rt) rt.onchange=e=>{
      pm.full.resonanceTag=e.target.value||undefined;
      if(pm.full.resonanceTag && !(pm.full.resonanceOps||[]).length) pm.full.resonanceOps=[{type:'draw',value:1}];
      if(!pm.full.resonanceTag) delete pm.full.resonanceOps;
      renderForgeBody();
    };
    pe.querySelectorAll('.fLine').forEach(le=>{
      const li=+le.dataset.li, ln=pm.lines[li];
      le.querySelector('[data-f=verse]').oninput=e=>ln.verse=e.target.value;
      le.querySelector('[data-f=color]').onchange=e=>{ln.color=e.target.value;};
      le.querySelector('[data-f=type]').onchange=e=>{ln.type=e.target.value;};
      le.querySelector('[data-f=value]').oninput=e=>ln.value=+e.target.value||0;
    });
    pe.querySelectorAll('.fOp').forEach(oe=>{
      const kind=oe.dataset.kind, oi=+oe.dataset.oi;
      const arr=kind==='full'?pm.full.ops:(pm.full.resonanceOps||[]);
      const op=arr[oi]; if(!op) return;
      oe.querySelector('[data-f=opType]').onchange=e=>op.type=e.target.value;
      oe.querySelector('[data-f=opValue]').oninput=e=>op.value=+e.target.value||0;
    });
  });
  /* 动作类 */
  $$('#forgeBody [data-act]').forEach(b=>{
    b.onclick=()=>{
      const a=b.dataset.act, pi=+b.dataset.pi;
      const pm=pc.poems[pi];
      if(a==='tag'){ const t=b.dataset.tag;
        const i=pm.tags.indexOf(t);
        if(i>=0) pm.tags.splice(i,1); else{ if(pm.tags.length>=2) pm.tags.shift(); pm.tags.push(t); }
        renderForgeBody(); return; }
      if(a==='acc'){ const li=+b.dataset.li, c=b.dataset.c, ln=pm.lines[li];
        ln.extraAccept=ln.extraAccept||[];
        const i=ln.extraAccept.indexOf(c);
        if(i>=0) ln.extraAccept.splice(i,1); else ln.extraAccept.push(c);
        renderForgeBody(); return; }
      if(a==='addLine'||a==='delLine'){ toast('5.13标准制固定起承转合4句，不可增删句位'); return; }
      if(a==='delPoem'){ if(pc.poems.length<=4){ toast('标准构筑要求每位诗人至少保留4首四句诗'); return; } pc.poems.splice(pi,1); renderForgeBody(); return; }
      if(a==='addOp'){ const kind=b.dataset.kind;
        if(kind==='full') pm.full.ops.push({type:'attack',value:1});
        else{ pm.full.resonanceOps=pm.full.resonanceOps||[]; pm.full.resonanceOps.push({type:'draw',value:1}); }
        renderForgeBody(); return; }
      if(a==='delOp'){ const kind=b.dataset.kind, oi=+b.dataset.oi;
        if(kind==='full') pm.full.ops.splice(oi,1); else (pm.full.resonanceOps||[]).splice(oi,1);
        renderForgeBody(); return; }
    };
  });
}
$('#forgeAddPoem').onclick=()=>{
  if(!forgeCfg) return;
  forgeCfg[forgePoet].poems.push({title:'新诗', tags:['思'],
    full:{name:'新绝技', ops:[{type:'attack',value:3}]},
    lines:[{verse:'第一句，',color:'金',type:'attack',value:1,extraAccept:[]},
           {verse:'第二句。',color:'木',type:'draw',value:1,extraAccept:[]},
           {verse:'第三句，',color:'水',type:'defense',value:2,extraAccept:[]},
           {verse:'第四句。',color:'火',type:'attack',value:2,extraAccept:[]}]});
  renderForgeBody(); toast('已添加新诗（记得应用保存）');
};
$('#forgeApply').onclick=()=>{
  for(const poet of Object.keys(forgeCfg)){
    for(const pm of forgeCfg[poet].poems){
      if(!pm.title.trim()){ toast(poet+'有未命名的诗'); return; }
      if(pm.lines.length!==4){ toast('《'+pm.title+'》必须恰好4句'); return; }
    }
  }
  config=normalizeConfig(clone(forgeCfg)); saveConfig();
  toast('已应用保存 · 下一局生效');
};
$('#forgeExport').onclick=()=>{
  const data=JSON.stringify(forgeCfg||config,null,1);
  const blob=new Blob([data],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download='诗战5.13卡池.json'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  toast('已导出 JSON');
};
$('#forgeImport').onclick=()=>{
  const inp=document.createElement('input'); inp.type='file'; inp.accept='.json,application/json';
  inp.onchange=()=>{ const f=inp.files&&inp.files[0]; if(!f) return; const rd=new FileReader();
    rd.onload=()=>{ try{ const cfg=JSON.parse(rd.result); if(!cfg||typeof cfg!=='object') throw 0;
      forgeCfg=enforceFourLines513(normalizeConfig(cfg)); renderForge(); toast('已载入并规范为每诗4句，点「应用保存」生效'); }catch(e){ toast('导入失败：JSON格式不正确'); } };
    rd.readAsText(f); };
  inp.click();
};
$('#forgeReset').onclick=()=>{ if(confirm('恢复默认卡池？你的全部修改将丢失。')){ forgeCfg=clone(DEFAULT_CONFIG); renderForge(); toast('已载入默认，点「应用保存」生效'); } };

/* ===== 音效 ===== */
const Sfx={
  on: localStorage.getItem('szySfx')!=='0',
  ctx:null,
  ens(){ if(!this.ctx){ try{ this.ctx=new (window.AudioContext||window.webkitAudioContext)(); }catch(e){} }
    if(this.ctx && this.ctx.state==='suspended') this.ctx.resume(); return this.ctx; },
  tone(freq, o={}){
    const {dur=.4,type='triangle',gain=.16,delay=0,slide=0}=o;
    const c=this.ens(); if(!c||!this.on) return;
    const t=c.currentTime+delay;
    const osc=c.createOscillator(), g=c.createGain();
    osc.type=type; osc.frequency.setValueAtTime(freq,t);
    if(slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide), t+dur);
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(gain,t+.012); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    osc.connect(g).connect(c.destination); osc.start(t); osc.stop(t+dur+.05);
  },
  noise(o={}){
    const {dur=.2,gain=.1,delay=0,freq=800}=o;
    const c=this.ens(); if(!c||!this.on) return;
    const t=c.currentTime+delay, len=Math.floor(c.sampleRate*dur);
    const buf=c.createBuffer(1,len,c.sampleRate), d=buf.getChannelData(0);
    for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*(1-i/len);
    const s=c.createBufferSource(); s.buffer=buf;
    const f=c.createBiquadFilter(); f.type='bandpass'; f.frequency.value=freq;
    const g=c.createGain(); g.gain.setValueAtTime(gain,t); g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    s.connect(f); f.connect(g); g.connect(c.destination); s.start(t);
  },
  WU:{金:293.66, 木:329.63, 水:440.0, 火:392.0, 土:261.63},
  pluck(color){ const f=this.WU[color]||330; this.tone(f,{dur:.5,gain:.18}); this.tone(f*2,{dur:.26,type:'sine',gain:.05}); },
  unpick(){ this.tone(210,{dur:.13,gain:.07}); },
  play(n){ for(let i=0;i<Math.min(n,5);i++) this.tone(262*Math.pow(1.1225,i*2),{dur:.4,gain:.13,delay:i*.08}); this.noise({dur:.2,gain:.06,freq:1400}); },
  hit(){ this.tone(88,{dur:.32,type:'sine',gain:.3,slide:-42}); this.noise({dur:.22,gain:.18,freq:280}); },
  armor(){ this.tone(660,{dur:.5,type:'sine',gain:.1}); this.tone(990,{dur:.4,type:'sine',gain:.05,delay:.04}); },
  draw(){ this.noise({dur:.13,gain:.08,freq:2100}); },
  mend(){ this.tone(392,{dur:.5,type:'sine',gain:.1}); this.tone(523,{dur:.5,type:'sine',gain:.08,delay:.1}); },
  seek(){ this.tone(587,{dur:.3,type:'triangle',gain:.1}); this.tone(880,{dur:.3,type:'sine',gain:.06,delay:.08}); },
  burst(){ [262,330,392,523,660].forEach((f,i)=>this.tone(f,{dur:.62,gain:.15,delay:i*.07})); this.tone(65,{dur:1.2,type:'sine',gain:.3,delay:.12}); this.noise({dur:.7,gain:.13,freq:620,delay:.06}); },
  reso(){ [440,554,659,880].forEach((f,i)=>this.tone(f,{dur:.8,type:'sine',gain:.11,delay:i*.1})); },
  win(){ [523,659,784,1047].forEach((f,i)=>this.tone(f,{dur:.95,gain:.14,delay:i*.14})); },
  lose(){ this.tone(150,{dur:1.4,type:'sine',gain:.24,slide:-72}); this.tone(101,{dur:1.6,type:'sine',gain:.16,delay:.16,slide:-40}); },
};

/* ===== 特效 ===== */
function sideOf(obj){ return (state && obj===state.enemy) ? 'enemy' : 'player'; }
function fxAnchor(obj){ return sideOf(obj)==='enemy' ? $('#enemyStats') : $('#playerStats'); }
function floatFX(obj,text,cls){
  const el=fxAnchor(obj); if(!el) return;
  const r=el.getBoundingClientRect();
  if(!r.width) return;
  const n=document.createElement('div');
  n.className='floatFX '+(cls||'');
  n.textContent=text;
  n.style.left=(r.left + r.width/2 + (Math.random()*80-40))+'px';
  n.style.top=(r.top + r.height/2 - 6)+'px';
  document.body.appendChild(n);
  setTimeout(()=>n.remove(),1200);
  if((cls||'').includes('def')) Sfx.armor();
  if((cls||'').includes('draw')) Sfx.draw();
  if((cls||'').includes('mend')) Sfx.mend();
  if((cls||'').includes('seek')) Sfx.seek();
}
function flashHit(obj){
  const el=fxAnchor(obj);
  if(el){ el.classList.remove('hitFlash'); void el.offsetWidth; el.classList.add('hitFlash'); }
  const b=$('#arena'); if(b){ b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
  const sf=$('#screenFlash'); if(sf){ sf.classList.remove('on'); void sf.offsetWidth; sf.classList.add('on'); }
  Sfx.hit();
}
function burstFX(obj){
  const el=fxAnchor(obj); if(!el) return;
  const r=el.getBoundingClientRect();
  if(!r.width) return;
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  const b=document.createElement('div'); b.className='burstFX';
  b.style.left=cx+'px'; b.style.top=cy+'px';
  document.body.appendChild(b); setTimeout(()=>b.remove(),720);
  for(let i=0;i<14;i++){
    const s=document.createElement('div'); s.className='sparkFX';
    s.style.left=cx+'px'; s.style.top=cy+'px';
    document.body.appendChild(s);
    const ang=Math.random()*Math.PI*2, dist=70+Math.random()*130;
    s.animate([
      {transform:'translate(0,0) scale(1)', opacity:1},
      {transform:`translate(${Math.cos(ang)*dist}px,${Math.sin(ang)*dist}px) scale(.2)`, opacity:0}
    ],{duration:600+Math.random()*350, easing:'cubic-bezier(.1,.7,.3,1)'});
    setTimeout(()=>s.remove(),980);
  }
  Sfx.burst();
}
function resoFX(obj, text){
  const el=fxAnchor(obj); if(!el) return;
  const r=el.getBoundingClientRect();
  const n=document.createElement('div');
  n.className='resoFX'; n.textContent=text;
  n.style.left=(innerWidth/2)+'px'; n.style.top=(r.top + r.height/2)+'px';
  document.body.appendChild(n);
  setTimeout(()=>n.remove(),1550);
  Sfx.reso();
}
/* —— 4.0 逐效果特效 —— */
function anchorRect(obj){ const el=fxAnchor(obj); if(!el) return null; const r=el.getBoundingClientRect(); return r.width?r:null; }
function pasFX(obj, name){
  const r=anchorRect(obj); if(!r) return;
  const s=document.createElement('div'); s.className='pasFXBanner';
  s.innerHTML=`✦ ${name}`;
  s.style.left=(r.left+r.width/2)+'px'; s.style.top=(r.top+2)+'px';
  document.body.appendChild(s);
  setTimeout(()=>s.remove(),1050);
}
function shredFX(obj){
  const r=anchorRect(obj); if(!r) return;
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  const s=document.createElement('div'); s.className='shredFX'; s.textContent='⛨';
  s.style.left=cx+'px'; s.style.top=cy+'px';
  document.body.appendChild(s);
  setTimeout(()=>s.remove(),620);
  for(let i=0;i<7;i++){
    const p=document.createElement('div'); p.className='sparkFX'; p.style.background='#9fc8e8';
    p.style.left=cx+'px'; p.style.top=cy+'px';
    document.body.appendChild(p);
    const ang=Math.random()*Math.PI*2, d2=26+Math.random()*46;
    p.animate([{transform:'translate(0,0) rotate(0)',opacity:1},{transform:`translate(${Math.cos(ang)*d2}px,${Math.sin(ang)*d2+18}px) rotate(120deg)`,opacity:0}],{duration:520,easing:'ease-out'});
    setTimeout(()=>p.remove(),540);
  }
}
function slashFX(obj,big){
  const r=anchorRect(obj); if(!r) return;
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  for(let i=0;i<(big?2:1);i++){
    const s=document.createElement('div'); s.className='slashFX'+(big?' big':'');
    s.style.left=cx+'px'; s.style.top=cy+'px';
    s.style.setProperty('--ang',(-52+Math.random()*30+(i?66:0))+'deg');
    document.body.appendChild(s);
    setTimeout(()=>s.remove(),480);
  }
}
function shieldFX(obj){
  const r=anchorRect(obj); if(!r) return;
  const s=document.createElement('div'); s.className='shieldFX';
  s.innerHTML='<u></u><b>⛨</b>';
  s.style.left=(r.left+r.width/2)+'px'; s.style.top=(r.top+r.height/2)+'px';
  document.body.appendChild(s);
  setTimeout(()=>s.remove(),820);
}
function drawFX(obj,n){
  const r=anchorRect(obj); if(!r||!n) return;
  const toHand = sideOf(obj)==='player' ? $('#hand') : null;
  const tr = toHand ? toHand.getBoundingClientRect() : null;
  for(let i=0;i<Math.min(n,4);i++){
    const g=document.createElement('div'); g.className='ghostCard';
    const x0=r.left+r.width*0.2, y0=r.top+r.height/2;
    g.style.left=x0+'px'; g.style.top=y0+'px';
    document.body.appendChild(g);
    const x1=tr&&tr.width? tr.left+tr.width*(0.3+Math.random()*0.4) : x0+60+Math.random()*40;
    const y1=tr&&tr.width? tr.top+30 : y0+40;
    g.animate([
      {transform:'translate(-50%,-50%) rotate(-8deg) scale(.5)', opacity:0},
      {transform:'translate(-50%,-50%) rotate(0deg) scale(1)', opacity:1, offset:.3},
      {transform:`translate(${x1-x0-20}px,${y1-y0}px) rotate(10deg) scale(.7)`, opacity:0}
    ],{duration:620+i*90, delay:i*70, easing:'cubic-bezier(.3,.7,.3,1)'});
    setTimeout(()=>g.remove(), 900+i*160);
  }
}
function pierceFX(obj){
  const r=anchorRect(obj); if(!r) return;
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  const s=document.createElement('div'); s.className='pierceFX';
  s.innerHTML='<svg viewBox="0 0 60 120" width="60" height="120"><path d="M34,2 L20,52 L32,50 L14,118 L44,44 L30,48 L48,2 Z" fill="#ffd873" stroke="#ff9d3c" stroke-width="2"/></svg>';
  s.style.left=cx+'px'; s.style.top=(cy-30)+'px';
  document.body.appendChild(s);
  setTimeout(()=>s.remove(),560);
  for(let i=0;i<6;i++){
    const p=document.createElement('div'); p.className='sparkFX'; p.style.background='#ffb066';
    p.style.left=cx+'px'; p.style.top=(cy+16)+'px';
    document.body.appendChild(p);
    const ang=Math.PI*(1.15+Math.random()*0.7), d2=30+Math.random()*50;
    p.animate([{transform:'translate(0,0)',opacity:1},{transform:`translate(${Math.cos(ang)*d2}px,${-Math.abs(Math.sin(ang))*d2}px)`,opacity:0}],{duration:480,easing:'ease-out'});
    setTimeout(()=>p.remove(),500);
  }
}
function mendFX(obj,n){
  const r=anchorRect(obj); if(!r) return;
  for(let i=0;i<Math.min(Math.max(n,1),4);i++){
    const g=document.createElement('div'); g.className='mendGlyph'; g.textContent='卷';
    g.style.left=(r.left+r.width*(0.25+Math.random()*0.5))+'px';
    g.style.top=(r.top+r.height)+'px';
    document.body.appendChild(g);
    g.animate([
      {transform:'translate(-50%,0) rotate(-6deg)', opacity:0},
      {transform:'translate(-50%,-30px) rotate(0deg)', opacity:1, offset:.35},
      {transform:'translate(-50%,-72px) rotate(6deg)', opacity:0}
    ],{duration:900, delay:i*140, easing:'ease-out'});
    setTimeout(()=>g.remove(),1100+i*140);
  }
}
function seekFX(obj){
  if(sideOf(obj)!=='player') { const r=anchorRect(obj); if(!r) return;
    const s=document.createElement('div'); s.className='seekBeam'; s.style.left=r.left+'px'; s.style.top=r.top+'px';
    s.style.width=r.width+'px'; s.style.height=r.height+'px';
    document.body.appendChild(s); setTimeout(()=>s.remove(),700); return; }
  const hand=$('#hand'); if(!hand) return;
  const hr=hand.getBoundingClientRect(); if(!hr.width) return;
  const s=document.createElement('div'); s.className='seekBeam';
  s.style.left=hr.left+'px'; s.style.top=hr.top+'px';
  s.style.width=hr.width+'px'; s.style.height=hr.height+'px';
  document.body.appendChild(s);
  setTimeout(()=>s.remove(),700);
}
function chainFX(obj,len){
  const r=anchorRect(obj); if(!r) return;
  const s=document.createElement('div'); s.className='chainFXBanner';
  s.innerHTML=`连携<b>×${len}</b>`;
  s.style.left=(r.left+r.width/2)+'px'; s.style.top=(r.top-8)+'px';
  document.body.appendChild(s);
  setTimeout(()=>s.remove(),950);
  for(let i=0;i<Math.min(len,6);i++){
    const l2=document.createElement('div'); l2.className='speedLine';
    l2.style.left=(r.left-40)+'px'; l2.style.top=(r.top+r.height*(0.2+0.6*Math.random()))+'px';
    document.body.appendChild(l2);
    l2.animate([{transform:'translateX(0) scaleX(.3)',opacity:0},{transform:`translateX(${r.width*0.5}px) scaleX(1)`,opacity:1,offset:.4},{transform:`translateX(${r.width+70}px) scaleX(.4)`,opacity:0}],{duration:420+i*60,delay:i*50,easing:'ease-in'});
    setTimeout(()=>l2.remove(),600+i*110);
  }
}

/* —— 4.0 字段悬停说明 —— */
const KW_DB={
  attack:  {ico:'⚔', c:'#ffb3a4', t:'锋 N', d:'按本次连携的进攻倍率放大并向上取整，再由对方护势抵挡，剩余伤害扣文心。', x:'长链同时提高句压与锋的伤害。'},
  defense: {ico:'⛨', c:'#a8cdff', t:'守 N', d:'获得⌈N÷2⌉点护势，护势总量上限6。普通锋与连势先消耗护势。', x:'破无视护势，削势直接击碎护势。'},
  draw:    {ico:'✎', c:'#ffd873', t:'观句 N', d:'从诗囊顶抽 N 张入手；手牌上限固定8，手满时不再入手。', x:'扩大连接选择，但不能无限囤牌。'},
  pierce:  {ico:'⚡', c:'#ffb066', t:'破 N', d:'不乘连携倍率，无视护势，稳定削减N点文心。', x:'用于穿过守章与成章带来的防护；长链收益集中在句势、锋与成章。'},
  mend:    {ico:'♻', c:'#8fe3b0', t:'回句 N', d:'把墓地中 N 句放回诗囊底；同一次连携合计至多恢复1点文心。', x:'补回句材，不能成为无限养心循环。'},
  seek:    {ico:'☌', c:'#c9a6ff', t:'寻句 N', d:'优先检索本诗尚未写入诗稿的 N 句加入手牌。', x:'三句引章也会自动优先寻回一条缺句。'},
  chainatk:{ico:'❋', c:'#ff8fb3', t:'连势 N', d:'伤害＝本次连携句数×N，随后直接结算；不会再乘一次进攻倍率。', x:'连势不二乘，避免长链出现平方爆发。'},
  shred:   {ico:'⛏', c:'#9fc8e8', t:'削势 N', d:'直接击碎对方 N 点护势，不受连携倍率二次放大。', x:'先拆护势，再用后续锋进入文心。'},
  chaincap:{ico:'✋', c:'#ffd873', t:'连携上限', d:'一次最多同时打出4张牌；基础句压为句数×（句数−1）。', x:'三句为6，四句为12；实际净压还要减去短链句压。'},
  momentum:{ico:'◫', c:'#79d7ff', t:'句势槽', d:'双方各有6格句势。长链以「长链句压−短链句压＋焦灼」削减对方句势，清空时完成一次吟破。', x:'句势在下一次对抗结算前回满。'},
  standoff:{ico:'◇', c:'#c9a6ff', t:'对峙', d:'双方连携同长，本轮互不压势并累积1层紧张，最多2层。', x:'下一次胜方每层紧张额外增加2点压力。'},
  advantage:{ico:'◆', c:'#ffb066', t:'优势吟诗', d:'清空对方6格句势并完成吟破，才取得下一轮优势：句效优先结算，锋的倍率额外+0.25。', x:'守方打出等长或更长连携即可终止优势。'},
  standard:{ico:'▦', c:'#c9f0dd', t:'标准诗匣', d:'严格选择4首完整四句诗，共16张。', x:'非四句诗不能进入5.13标准构筑。'},
  yield:   {ico:'◇', c:'#f0a46f', t:'让句（高风险）', d:'仅在手牌为空时按0句提交；手里有牌时每轮必须至少吟1句。', x:'对手可无阻建立句压、优势和诗稿，不能主动无限空过。'},
  manuscript:{ico:'▤', c:'#82ddc1', t:'公开诗稿', d:'打出的不同句位跨轮永久记录；同诗3句引章、4句成章。', x:'双方都能看到四份诗稿与每个句位。'},
  chapter:{ico:'❖', c:'#ffd873', t:'双章胜利', d:'任意诗稿累计四个不同句位即成章；先完成两章立即获胜。', x:'这是5.13的第一核心胜利条件。'},
  handcap: {ico:'✋', c:'#ffd873', t:'手牌上限', d:'标准制固定8张；达到上限后，观句与寻句无法继续入手。', x:'别囤牌，把句材转化为连携与诗稿。'},
  pas_李白:  {ico:'✦', c:'#ffb3a4', t:'诗人绝艺 · 酒剑豪情', d:'每局首次打出四句连携时，追加锋1。', x:'保留长链终结感，但不会替代双章胜利主线。'},
  pas_杜甫:  {ico:'✦', c:'#a8cdff', t:'诗人绝艺 · 沉郁顿挫', d:'每次成章后获得2护势并恢复1文心。', x:'诗稿完成就是他的防守转折点。'},
  pas_王维:  {ico:'✦', c:'#9fc0a8', t:'诗人绝艺 · 辋川心印', d:'每次成章的第一项绝技数值+1。', x:'围绕稳定成章放大绝技。'},
  pas_白居易:{ico:'✦', c:'#ffd873', t:'诗人绝艺 · 歌行流转', d:'白居易打出含≥2首不同诗的连携时，抽1张。', x:'跨诗编链，越叙越长。'},
  pas_贾岛:  {ico:'✦', c:'#c9a6ff', t:'诗人绝艺 · 苦吟推敲', d:'每首诗首次写到两句时，提前寻来其中一条缺句。', x:'更快把分散诗稿推入引章。'},
  pas_高适:  {ico:'✦', c:'#ffb066', t:'诗人绝艺 · 边塞铁马', d:'以至少两句赢下句势对抗时，追加破1。', x:'主动赢对抗才能兑现直伤。'},
  full:    {ico:'❖', c:'#ffd873', t:'成章绝技', d:'同一诗稿跨轮累计四个不同句位时触发一次该诗绝技。', x:'不要求四句同轮打出；一次同轮完成称一气呵成。'},
  reso:    {ico:'✦', c:'#9fe0b0', t:'意境共鸣', d:'成章时，若此前已成章的其他诗带相同意境标签，则追加共鸣效果。', x:'构筑时同标签至少2首才可能触发。'},
  wuxing:  {ico:'◉', c:'#f4d089', t:'五行 · 自身色', d:'此牌的五行属性。上一张牌的「可接」包含此色，即可连在其后一起打出。', x:'金白 木青 水蓝 火赤 土黄。'},
  accept:  {ico:'◎', c:'#9fe0b0', t:'可接色', d:'此牌后面能连接的五行颜色。链可以跨诗，单次最多4句。', x:'「止」表示后面接不了牌。'},
  life:    {ico:'♥', c:'#ff8b7d', t:'文心', d:'双方初始与上限均为18。普通伤害先扣护势再扣文心；文心归零立即败北。', x:'牌库和手牌是句材，不再充当生命。'},
  armor:   {ico:'⛨', c:'#a8cdff', t:'护势', d:'锋和连势伤害优先消耗的防护，上限6点。', x:'破无视护势，削势直接击碎。'},
  grave:   {ico:'⌂', c:'#d7c79b', t:'墓地', d:'打出的牌与被削的牌都进墓地。', x:'「归卷」可从墓地捞回牌库底。'},
};
(function initKwTip(){
  if(typeof document==='undefined'||!document.body||!document.addEventListener) return;
  let tip=null, cur=null;
  function ensure(){ if(!tip){ tip=document.createElement('div'); tip.id='kwTip'; document.body.appendChild(tip); } return tip; }
  function show(el){
    const id=el.dataset.kw, db=KW_DB[id]; if(!db) return;
    cur=el;
    const t2=ensure();
    t2.innerHTML=`<div class="kwHead" style="color:${db.c}"><i>${db.ico}</i>${db.t}</div><div class="kwBody">${db.d}</div><div class="kwX">${db.x}</div>`;
    t2.classList.add('show');
    const r=el.getBoundingClientRect(), tw=t2.offsetWidth, th=t2.offsetHeight;
    let x=r.left+r.width/2-tw/2, y=r.top-th-10;
    if(y<8) y=r.bottom+10;
    x=Math.max(8,Math.min(innerWidth-tw-8,x));
    t2.style.left=x+'px'; t2.style.top=y+'px';
  }
  function hide(){ cur=null; if(tip) tip.classList.remove('show'); }
  window.__kwTipHide=hide;   // render 重绘后清除残留提示
  document.addEventListener('mouseover',e=>{
    const el=e.target.closest ? e.target.closest('[data-kw]') : null;
    if(el){ if(el!==cur) show(el); }
    else if(cur) hide();
  });
  document.addEventListener('scroll',hide,true);
})();
function flyFX(els, targetEl, cb){
  if(!els.length || !targetEl){ cb(); return; }
  const tr=targetEl.getBoundingClientRect();
  els.forEach((el,i)=>{
    const r=el.getBoundingClientRect();
    const ghost=el.cloneNode(true);
    ghost.classList.add('flyCard');
    ghost.style.left=r.left+'px'; ghost.style.top=r.top+'px';
    ghost.style.width=r.width+'px'; ghost.style.height=r.height+'px'; ghost.style.margin='0';
    document.body.appendChild(ghost);
    el.style.opacity='0.15';
    requestAnimationFrame(()=>{
      ghost.style.left=(tr.left + 30 + i*40)+'px';
      ghost.style.top=(tr.top + tr.height/2 - r.height*0.35)+'px';
      ghost.style.transform='scale(.72) rotate('+(Math.random()*8-4)+'deg)';
      ghost.style.opacity='.9';
    });
    setTimeout(()=>ghost.remove(), 470);
  });
  setTimeout(cb, 340);
}
const _cineQueue=[]; let _cineBusy=false;
function poemCinematic(cards, skillName, actor, resoTag){
  _cineQueue.push({cards:[...cards], skillName, actorName:(actor&&actor.name)||'', resoTag});
  runCine();
  /* 联机：房主把整诗过场同步给访客（表现层消息，不涉及规则） */
  if(NET.on && NET.host){
    NET.send({type:'fx', cine:{
      cards: cards.map(c=>({poem:c.poem, poet:c.poet, verse:c.verse, lineNo:c.lineNo})),
      skillName, resoTag,
      actorSide: (state && actor===state.player) ? 'host' : 'guest'
    }});
  }
}
function runCine(){
  if(_cineBusy || !_cineQueue.length) return;
  _cineBusy=true;
  const {cards, skillName, actorName, resoTag}=_cineQueue.shift();
  const o=$('#cineOverlay');
  const c0=cards[0]||{};
  $('#cineArt').style.backgroundImage=`url('${artFor(c0.poet,c0.poem)}')`;
  $('#cineTitle').textContent=`《${c0.poem||''}》· ${c0.poet||''}`;
  $('#cineVerses').innerHTML=sortedPoem(cards).map((c,i)=>`<span style="animation-delay:${.12+i*.14}s">${c.verse}</span>`).join('');
  $('#cineSkill').textContent=skillName||'四句成章';
  $('#cineSkill').style.animationDelay='.75s';
  const rs=$('#cineReso');
  if(resoTag){ rs.style.display='block'; rs.textContent='✦ 共鸣 · '+resoTag+' ✦'; rs.style.animationDelay='1.05s'; }
  else rs.style.display='none';
  $('#cineActor').textContent=`${actorName} · 四句成章`;
  o.classList.add('show');
  const close=()=>{ o.classList.remove('show'); o.onclick=null; _cineBusy=false; setTimeout(runCine,150); };
  o.onclick=close;
  setTimeout(close, 2400);
}
function showEndOverlay(){
  const o=$('#endOverlay'); if(!o) return;
  o.classList.remove('win','lose','draw');
  o.classList.add(state.outcome||'draw');
  $('#endSeal').textContent = state.outcome==='win'?'勝':state.outcome==='lose'?'負':'和';
  $('#endTitle').textContent = state.outcome==='win'?'胜 利':state.outcome==='lose'?'败 北':'平 局';
  $('#endSub').textContent = state.result||'';
  o.classList.add('show');
  if(state.outcome==='win') Sfx.win(); else if(state.outcome==='lose') Sfx.lose();
}
function hideEndOverlay(){ const o=$('#endOverlay'); if(o) o.classList.remove('show'); }
$('#endRestart').onclick=()=>{ hideEndOverlay(); if(NET.on&&NET.host&&NET.foeBuild){ startOnlineGame(); } else if(!NET.on){ Pages.show('deck'); } };
$('#endClose').onclick=hideEndOverlay;
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toast._t); toast._t=setTimeout(()=>t.classList.remove('show'),1900); }

/* ===== 氛围粒子 ===== */
(function ambient(){
  const cv=$('#fxCanvas'); if(!cv) return;
  const ctx=cv.getContext('2d');
  let W,H; const P=[];
  function sz(){ W=cv.width=innerWidth; H=cv.height=innerHeight; }
  sz(); addEventListener('resize',sz);
  for(let i=0;i<26;i++){
    P.push({x:Math.random()*innerWidth, y:Math.random()*innerHeight,
      r:1+Math.random()*2.6, vx:.12+Math.random()*.3, vy:.18+Math.random()*.45,
      a:.06+Math.random()*.2, ph:Math.random()*Math.PI*2, gold:Math.random()<.55});
  }
  (function tick(){
    requestAnimationFrame(tick);
    if(document.hidden) return;
    ctx.clearRect(0,0,W,H);
    for(const p of P){
      p.ph+=.008; p.x+=p.vx+Math.sin(p.ph)*.25; p.y+=p.vy;
      if(p.y>H+10||p.x>W+10){ p.x=Math.random()*W*.6-30; p.y=-8; }
      ctx.globalAlpha=p.a*(0.75+0.25*Math.sin(p.ph*3));
      ctx.beginPath();
      if(p.gold){ ctx.fillStyle='#f4d089'; ctx.arc(p.x,p.y,p.r*.8,0,7); }
      else{ ctx.fillStyle='#d8a0a8'; ctx.ellipse(p.x,p.y,p.r*1.4,p.r*.7,p.ph,0,7); }
      ctx.fill();
    }
    ctx.globalAlpha=1;
  })();
})();

/* ===== 手牌滚动 / 对战按钮 ===== */
function scrollHand(dir){ const hand=$('#hand'); if(hand) hand.scrollBy({left:dir*320, behavior:'smooth'}); }
$('#handLeft').onclick=()=>scrollHand(-1);
$('#handRight').onclick=()=>scrollHand(1);
window.__handSortOn = localStorage.getItem('szy4理牌')==='1';
(function(){ const b=$('#handSort'); if(b) b.classList.toggle('secondary', !window.__handSortOn); })();
$('#handSort').onclick=()=>{
  window.__handSortOn=!window.__handSortOn;
  try{ localStorage.setItem('szy4理牌', window.__handSortOn?'1':'0'); }catch(e){}
  const b=$('#handSort'); if(b) b.classList.toggle('secondary', !window.__handSortOn);
  Sfx.draw(); if(state) render();
};
$('#hand').addEventListener('wheel',(e)=>{ if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){ e.preventDefault(); $('#hand').scrollLeft+=e.deltaY; } },{passive:false});
$('#playBtn').onclick=playerPlay;
$('#endBtn').onclick=passTurn;

/* ===== 音效开关（导航区） ===== */
(function(){
  const b=document.createElement('button');
  b.className='navBtn'; b.id='sfxBtn'; b.textContent=Sfx.on?'♪':'♪̸';
  b.title='音效开关';
  b.onclick=()=>{ Sfx.on=!Sfx.on; localStorage.setItem('szySfx',Sfx.on?'1':'0'); b.textContent=Sfx.on?'♪':'♪̸'; if(Sfx.on)Sfx.pluck('金'); };
  $('#nav').insertBefore(b, $('#netBadge'));
})();

/* ===== 初始化 ===== */
renderHome();
Pages.show('home');



/* ================================================================
   5.13 凑句攻杀表现接线
   观察规则状态并播放表现；伤害、句势、胜负仍全部由引擎结算。
   ================================================================ */
(function initPoem513Remaster(){
  const body=document.body;
  const center=$('#centerPrompt');
  const centerText=$('#centerPromptText');
  const aura=$('#cursorAura');
  const fullscreenToggle=$('#fullscreenToggle');
  const pageNames={home:'千秋诗宴',hero:'择定诗人',deck:'藏诗构筑',battle:'诗宴对决',online:'远程联机',codex:'诗人图鉴',forge:'卡牌工坊',guide:'规则教学'};

  function invokeVfx(method,payload){
    const api=window.POEM512_VFX;
    if(!api) return;
    try{
      if(method==='boot'&&typeof api.init==='function'){
        api.init({accent:'#e9c46a',quality:'auto',shader:true,audio:true});
        return;
      }
      if(method==='transition'&&typeof api.route==='function'){
        const name=pageNames[payload.to]||payload.to||'诗战';
        api.route(name,{mark:String(payload.to||'').slice(0,2).toUpperCase()});
        return;
      }
      if(method==='prompt'&&typeof api.callout==='function'){
        const kinds={warn:'danger',success:'heal',win:'victory',lose:'defeat',play:'poem',route:'turn'};
        api.callout(payload.message,{kind:kinds[payload.tone]||payload.tone||'normal',kicker:'5.13 SENTENCE DUEL',duration:payload.duration});
        return;
      }
      if(method==='button'&&typeof api.tone==='function'){
        api.unlockAudio&&api.unlockAudio();
        api.tone('ui');
        return;
      }
      if(method==='card'){
        api.unlockAudio&&api.unlockAudio();
        api.tone&&api.tone('select');
        api.flash&&api.flash({color:'#72d3bf',opacity:.055,duration:110});
        return;
      }
      if(method==='play'){
        const target=$('#playerPlayed');
        (payload.elements||[]).forEach((element,index)=>{
          if(typeof api.cardPlay==='function') api.cardPlay(element,{to:target,kind:payload.complete?'full':'play',impact:index===payload.elements.length-1,flip:true});
        });
        if(payload.complete&&typeof api.fullPoem==='function'){
          api.fullPoem({name:payload.poem||'四句成章',poet:payload.poet||'',kind:'full'});
        }
        return;
      }
      if(method==='result'&&typeof api.result==='function'){
        api.result({outcome:payload.outcome||'draw',title:payload.result||''});
        return;
      }
      if(method==='network'&&payload.online&&typeof api.tone==='function') api.tone('confirm');
    }catch(_){}
  }

  function showCenter(message,tone='info',duration=1450){
    if(!center||!centerText||!message) return;
    centerText.textContent=String(message).replace(/<[^>]*>/g,'');
    center.dataset.tone=tone;
    if(window.POEM512_VFX&&window.POEM512_VFX.ready){
      center.classList.remove('show');
    }else{
      center.classList.remove('show');
      void center.offsetWidth;
      center.classList.add('show');
      clearTimeout(showCenter.timer);
      showCenter.timer=setTimeout(()=>center.classList.remove('show'),duration);
    }
    invokeVfx('prompt',{message:centerText.textContent,tone,duration});
  }

  const legacyToast=toast;
  toast=function remasterToast(message){
    legacyToast(message);
    const text=String(message||'');
    showCenter(text,/失败|不足|上限|无法|错误/.test(text)?'warn':/成功|已|整诗/.test(text)?'success':'info');
  };

  const legacyShow=Pages.show;
  Pages.show=function remasterShow(id){
    if(!document.getElementById('page-'+id)) return;
    body.classList.add('routeLeaving');
    invokeVfx('transition',{from:this.cur,to:id});
    const result=legacyShow.call(this,id);
    setTimeout(()=>{
      body.dataset.page=id;
      body.classList.remove('routeLeaving');
      body.classList.add('routeEntered');
      setTimeout(()=>body.classList.remove('routeEntered'),560);
      showCenter(pageNames[id]||id,'route',920);
    },270);
    return result;
  };

  function decorate(){
    body.dataset.page=Pages.cur||'home';
    $$('.panel').forEach((panel,index)=>{
      panel.style.setProperty('--panel-index',index);
      if(!panel.querySelector(':scope > .panelIndex')){
        const mark=document.createElement('span');
        mark.className='panelIndex';
        mark.setAttribute('aria-hidden','true');
        mark.textContent=String(index+1).padStart(2,'0');
        panel.appendChild(mark);
      }
    });
    $$('button').forEach(button=>{
      if(!button.getAttribute('type')) button.type='button';
      button.classList.add('uiFrame');
    });
    $$('.page').forEach(page=>page.setAttribute('aria-hidden',page.classList.contains('show')?'false':'true'));
  }

  const pageObserver=new MutationObserver((records)=>{
    let changed=false;
    records.forEach(record=>{
      if(record.type==='attributes'&&record.target.classList.contains('page')) changed=true;
    });
    if(changed){
      $$('.page').forEach(page=>page.setAttribute('aria-hidden',page.classList.contains('show')?'false':'true'));
      decorate();
    }
  });
  $$('.page').forEach(page=>pageObserver.observe(page,{attributes:true,attributeFilter:['class']}));

  document.addEventListener('click',event=>{
    const button=event.target.closest&&event.target.closest('button');
    if(button&&!button.disabled){
      invokeVfx('button',{element:button,id:button.id||'',label:(button.textContent||'').trim()});
      if(Sfx&&Sfx.on&&!['playBtn','endBtn','sfxBtn'].includes(button.id)){
        Sfx.tone(520,{dur:.055,type:'square',gain:.025});
        Sfx.tone(780,{dur:.09,type:'sine',gain:.018,delay:.025});
      }
    }
    const card=event.target.closest&&event.target.closest('.card');
    if(card) invokeVfx('card',{element:card,selected:card.classList.contains('selected')});
  },true);

  $('#playBtn').addEventListener('click',()=>{
    const analysis=analyzeSelection();
    if(analysis.ok){
      const chainLength=analysis.cards.length;
      const pressure=chainLength*(chainLength-1);
      const milestone=selectedMilestone513(state&&state.player,analysis.cards);
      const label=milestone?`${milestone.label} · 《${milestone.title}》${milestone.count}/4`:analysis.complete?'一气呵成 · '+(analysis.cards[0]&&analysis.cards[0].poem||''):(chainLength>=3?`三句成势 · 基础句压 ${pressure}`:chainLength>1?`连携 ×${chainLength} · 基础句压 ${pressure}`:'吟诵起句');
      showCenter(label,milestone||analysis.complete||chainLength>=3?'success':'play',1200);
      const elements=analysis.cards.map(card=>$('#hand .card[data-id="'+card.id+'"]')).filter(Boolean);
      invokeVfx('play',{
        count:analysis.cards.length,complete:analysis.complete,cards:analysis.cards,elements,
        poem:analysis.cards[0]&&analysis.cards[0].poem,poet:analysis.cards[0]&&analysis.cards[0].poet
      });
    }
  },true);
  $('#endBtn').addEventListener('click',()=>showCenter('让句 · 0句提交 · 高风险','warn',1100),true);

  if(fullscreenToggle){
    const syncFullscreen=()=>{
      const active=Boolean(document.fullscreenElement);
      fullscreenToggle.setAttribute('aria-pressed',active?'true':'false');
      fullscreenToggle.textContent=active?'⛶':'⛶';
      fullscreenToggle.title=active?'退出全屏':'全屏显示（1920×1080布局）';
    };
    fullscreenToggle.addEventListener('click',async()=>{
      try{
        if(document.fullscreenElement) await document.exitFullscreen?.();
        else await document.documentElement.requestFullscreen?.();
      }catch(_){ showCenter('浏览器未允许全屏','warn',1100); }
      syncFullscreen();
    });
    document.addEventListener('fullscreenchange',syncFullscreen);
    syncFullscreen();
  }

  let announcedRound=0, announcedState=null;
  const roundBadge=$('#roundBadge');
  if(roundBadge){
    const announceRound=()=>{
      if(state!==announcedState){ announcedState=state; announcedRound=0; }
      if(!state||Pages.cur!=='battle'||state.over||state.round===announcedRound) return;
      announcedRound=state.round;
      const stage=state&&state.momentum&&state.momentum.stage;
      const stageName=stage==='endgame'?'残局':stage==='midgame'?'中盘':'开局';
      showCenter(`第 ${state.round} 轮 · ${stageName}接句`,'turn',1150);
    };
    new MutationObserver(announceRound).observe(roundBadge,{childList:true,subtree:true});
  }

  const endObserver=new MutationObserver(()=>{
    if($('#endOverlay').classList.contains('show')){
      const outcome=(state&&state.outcome)||'draw';
      invokeVfx('result',{outcome,result:state&&state.result||''});
      showCenter(outcome==='win'?'诗宴告捷':outcome==='lose'?'此局惜败':'诗宴平局',outcome,1800);
    }
  });
  endObserver.observe($('#endOverlay'),{attributes:true,attributeFilter:['class']});

  if(aura&&matchMedia('(pointer:fine)').matches){
    let frame=0,x=-100,y=-100;
    addEventListener('pointermove',event=>{
      x=event.clientX;y=event.clientY;
      if(frame)return;
      frame=requestAnimationFrame(()=>{aura.style.transform=`translate3d(${x}px,${y}px,0)`;frame=0;});
    },{passive:true});
  }else if(aura){aura.remove();}

  if(window.POEM512_NET){
    window.POEM512_NET.subscribe(net=>invokeVfx('network',net));
  }
  document.addEventListener('poem512:vfx-ready',()=>body.classList.add('vfxReady'),{once:true});
  addEventListener('load',()=>setTimeout(()=>invokeVfx('boot',{page:Pages.cur}),0),{once:true});

  decorate();
  const uiApi=Object.freeze({showCenter,decorate,invokeVfx,pageNames:Object.freeze(pageNames)});
  window.POEM513_UI=uiApi;
  window.POEM512_UI=uiApi; // 兼容现有特效桥，不代表规则版本。
})();

/* ================================================================
   5.13 对局节奏 HUD
   优先读取引擎的 state.momentum；旧状态或联机延迟状态会自动降级推导。
   ================================================================ */
(function initPoem513PhaseHud(global){
  'use strict';

  const MOMENTUM_MAX=6;
  const STAGE_META={
    opening:{title:'开局 · 试探',detail:'先接成句，争夺第一波吟破'},
    midgame:{title:'中盘 · 立回',detail:'观察链长，在对峙中寻找破绽'},
    endgame:{title:'残局 · 决胜',detail:'倍率提升，三句攻势足以定音'}
  };
  const PHASE_META={
    neutral:{name:'准备',kicker:'等待起句',detail:'选择诗句，预演本轮连携'},
    probe:{name:'试探',kicker:'开局交锋',detail:'以两句连携逼出对方回应'},
    standoff:{name:'对峙',kicker:'立回僵持',detail:'同长不压势，紧张会强化下一次破局'},
    pressure:{name:'压势',kicker:'攻势推进',detail:'更长连携正在削减对方句势'},
    advantage:{name:'优势吟诗',kicker:'结算优先',detail:'优势方句效优先且倍率+0.25；守方可用等长连携打断'}
  };
  const $id=id=>document.getElementById(id);
  const finite=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

  function object(value){ return value&&typeof value==='object'?value:{}; }
  function sideValue(source,side,fallback){
    if(Number.isFinite(Number(source))) return Number(source);
    const data=object(source);
    return finite(data[side],fallback);
  }
  function inferStage(s){
    const round=finite(s&&s.round,1);
    if(round<=2) return 'opening';
    if(round<=4) return 'midgame';
    return 'endgame';
  }
  function normalizeStage(value,s){
    const map={open:'opening',opening:'opening',early:'opening',mid:'midgame',middle:'midgame',midgame:'midgame',late:'endgame',end:'endgame',endgame:'endgame'};
    return map[String(value||'').toLowerCase()]||inferStage(s);
  }
  function normalizePhase(value){
    const map={neutral:'neutral',ready:'neutral',probe:'probe',opening:'probe',standoff:'standoff',duel:'standoff',clash:'standoff',pressure:'pressure',attack:'pressure',advantage:'advantage',momentum:'advantage'};
    return map[String(value||'').toLowerCase()]||'neutral';
  }
  function read513(s){
    const momentum=object(s&&s.momentum);
    const phaseCompat=object(s&&s.phase513);
    const max=Math.max(1,finite(momentum.max||momentum.slotMax||phaseCompat.max,MOMENTUM_MAX));
    const slots=momentum.slots!=null?momentum.slots:(phaseCompat.slots!=null?phaseCompat.slots:null);
    const playerFallback=finite(s&&s.player&&(s.player.momentumSlot??s.player.momentum),max);
    const enemyFallback=finite(s&&s.enemy&&(s.enemy.momentumSlot??s.enemy.momentum),max);
    const player=clamp(sideValue(slots,'player',playerFallback),0,max);
    const enemy=clamp(sideValue(slots,'enemy',enemyFallback),0,max);
    const phaseRaw=momentum.phase||(typeof s?.phase513==='string'?s.phase513:phaseCompat.phase);
    const stage=normalizeStage(momentum.stage||phaseCompat.stage,s);
    const phase=normalizePhase(phaseRaw);
    const last=object(momentum.last||s?.lastClash||s?.lastResolve513||phaseCompat.last);
    return {
      raw:momentum,max,player,enemy,stage,phase,last,
      advantage:momentum.advantage||phaseCompat.advantage||null,
      tension:clamp(finite(momentum.tension??phaseCompat.tension,0),0,2),
      breaks:{
        player:finite(object(momentum.breaks||phaseCompat.breaks).player,0),
        enemy:finite(object(momentum.breaks||phaseCompat.breaks).enemy,0)
      }
    };
  }

  function selectedAnalysis(){
    try{
      const analysis=typeof analyzeSelection==='function'?analyzeSelection():null;
      if(analysis&&analysis.ok) return analysis;
    }catch(_){ }
    return {ok:false,cards:[]};
  }
  function currentMultiplier(view,side='player',length=0){
    const raw=view.raw;
    const candidates=[
      object(raw.currentMultipliers)[side],object(raw.multipliers)[side],
      object(raw.attackMultipliers)[side],state&&state[side]&&state[side].momentumMultiplier
    ];
    for(const value of candidates){ if(Number.isFinite(Number(value))) return Number(value); }
    const base=[1,1,1,1.25,1.5][clamp(Math.round(length),0,4)]||1;
    return base+(view.advantage===side ? 0.25 : 0)+(view.stage==='endgame' ? 0.25 : 0);
  }
  function formulaFor(view,length,pressure){
    const raw=view.raw;
    const external=raw.chainFormula||raw.formula||state?.chainFormula513||state?.combo513?.formula;
    if(typeof external==='string'&&external.trim()) return external;
    return length?`${length} × (${length}−1) = ${pressure} 基础压力`:'连携压力＝句数 ×（句数−1）';
  }

  function renderTrack(element,value,max){
    if(!element) return;
    const count=Math.max(1,Math.round(max));
    if(element.children.length!==count){
      element.replaceChildren(...Array.from({length:count},()=>document.createElement('i')));
    }
    Array.from(element.children).forEach((slot,index)=>slot.classList.toggle('active',index<Math.round(value)));
    element.style.setProperty('--slot-ratio',String(value/max));
    element.classList.toggle('is-empty',value<=0);
  }

  let trackedState=null,lastResolveSignature='',lastStage='';
  function showResolve(view){
    const last=view.last;
    if(!last||!Object.keys(last).length) return;
    const heartDamage=object(last.heartDamage);
    const breaksAfter=object(last.breaksAfter);
    const signature=[last.round,last.playerChain,last.enemyChain,last.winner,last.pressure,last.slotAfter,last.burst,heartDamage.player,heartDamage.enemy,breaksAfter.player,breaksAfter.enemy,last.message].join('|');
    if(!signature||signature===lastResolveSignature) return;
    lastResolveSignature=signature;
    const overlay=$id('clashResolve513');
    if(!overlay) return;
    const playerChain=finite(last.playerChain,0),enemyChain=finite(last.enemyChain,0);
    const winner=last.winner==='player'?'player':last.winner==='enemy'?'enemy':null;
    const target=last.target==='player'?'我方':'对方';
    const before=finite(last.slotBefore,winner?view.max:0),after=finite(last.slotAfter,winner?(last.target==='player'?view.player:view.enemy):before);
    const pressure=finite(last.pressure,last.basePressure||0);
    const broke=Boolean(after<=0&&before>0);
    const burst=Boolean(last.burst||pressure>=6);
    const playerDamage=finite(heartDamage.player,0),enemyDamage=finite(heartDamage.enemy,0);
    const playerBreaks=finite(breaksAfter.player,view.breaks.player),enemyBreaks=finite(breaksAfter.enemy,view.breaks.enemy);
    overlay.dataset.outcome=winner||'draw';
    overlay.classList.toggle('is-burst',burst||broke);
    $id('resolveKicker513').textContent=broke?'MOMENTUM BROKEN':burst?'THREE-LINE PRESSURE':'CLASH RESOLUTION';
    $id('resolveTitle513').textContent=broke?(winner==='player'?'我方吟破句势':'对方吟破句势'):burst?(winner==='player'?'我方三句成势':'对方三句成势'):winner==='player'?'我方夺得优势':winner==='enemy'?'对方夺得优势':'双方对峙';
    $id('resolveCompare513').innerHTML=`<i class="player">我方 ${playerChain}句</i><em>${winner?'压势':'同长'}</em><i class="enemy">对方 ${enemyChain}句</i>`;
    $id('resolvePressure513').textContent=winner?`${pressure}点压力 · ${target}句势 ${before} → ${after} · 文心伤害 我${playerDamage}/敌${enemyDamage}`:`同长不压势 · 紧张 ${view.tension}/2 · 文心伤害 我${playerDamage}/敌${enemyDamage}`;
    const tacticalDetail=winner?'守方以等长或更长连携即可打断优势。':'下一次胜方每层紧张额外增加2点压力。';
    $id('resolveDetail513').textContent=`${last.message?last.message+' · ':''}吟破：我方 ${playerBreaks} / 对方 ${enemyBreaks}。${tacticalDetail}`;
    overlay.classList.remove('show');
    void overlay.offsetWidth;
    overlay.classList.add('show');
    clearTimeout(showResolve.timer);
    showResolve.timer=setTimeout(()=>overlay.classList.remove('show'),burst?2850:2250);
  }

  function renderPhaseHud(){
    if(!state||!state.player||!state.enemy) return;
    if(state!==trackedState){
      trackedState=state;lastResolveSignature='';lastStage='';
    }
    const view=read513(state);
    const stageMeta=STAGE_META[view.stage]||STAGE_META.opening;
    const phaseMeta=PHASE_META[view.phase]||PHASE_META.neutral;
    const hud=$id('phase513Hud');
    if(!hud) return;
    hud.className=`phase513Hud phase-${view.stage} stance-${view.phase}`;
    document.body.dataset.stage513=view.stage;
    document.body.dataset.phase513=view.phase;
    $id('macroPhase513').textContent=stageMeta.title;
    $id('macroDetail513').textContent=stageMeta.detail;
    $id('stanceKicker513').textContent=phaseMeta.kicker;
    $id('stanceName513').textContent=phaseMeta.name;
    $id('stanceDetail513').textContent=view.phase==='standoff'?`${phaseMeta.detail} · 紧张 ${view.tension}/2`:phaseMeta.detail;
    $id('playerMomentum513').textContent=`${view.player} / ${view.max}`;
    $id('enemyMomentum513').textContent=`${view.enemy} / ${view.max}`;
    $id('playerBreaks513').textContent=`吟破 ${view.breaks.player}`;
    $id('enemyBreaks513').textContent=`吟破 ${view.breaks.enemy}`;
    renderTrack($id('playerMomentumTrack513'),view.player,view.max);
    renderTrack($id('enemyMomentumTrack513'),view.enemy,view.max);

    const analysis=selectedAnalysis();
    const length=analysis.cards.length||0;
    const pressure=length*(length-1);
    const multiplier=currentMultiplier(view,'player',length);
    const burst=length>=3;
    const manuscriptMilestone=selectedMilestone513(state.player,analysis.cards);
    $id('chainCount513').textContent=`×${length}`;
    $id('chainPower513').textContent=!length?'尚未起句':manuscriptMilestone?`《${manuscriptMilestone.title}》${manuscriptMilestone.label}`:length===1?'起句试探 · 句压 0':burst?`三句成势 · 基础句压 ${pressure}`:`连携成立 · 基础句压 ${pressure}`;
    $id('chainFormula513').textContent=`${formulaFor(view,length,pressure)}${multiplier>1?` · 攻杀 ×${multiplier}`:''}`;
    const burstHint=$id('burstHint513');
    if(burstHint){
      const reveal=burst||Boolean(manuscriptMilestone);
      burstHint.classList.toggle('show',reveal);
      burstHint.setAttribute('aria-hidden',reveal?'false':'true');
      burstHint.querySelector('b').textContent=manuscriptMilestone?(manuscriptMilestone.count>=4?'四句成章':'三句引章'):'三句成势';
      burstHint.querySelector('span').textContent=manuscriptMilestone?`《${manuscriptMilestone.title}》当前诗稿 ${manuscriptMilestone.count}/4${manuscriptMilestone.count>=4?' · 成章后再成一章即胜':' · 自动优先寻缺句'}`:length>=4?'基础句压 12 · 终结攻势':`基础句压 ${pressure} · 对手一／零句时可吟破`;
    }
    hud.classList.toggle('player-advantage',view.advantage==='player');
    hud.classList.toggle('enemy-advantage',view.advantage==='enemy');
    hud.classList.toggle('burst-ready',burst);

    if(lastStage&&lastStage!==view.stage){
      const ui=global.POEM513_UI||global.POEM512_UI;
      ui&&ui.showCenter&&ui.showCenter(`${stageMeta.title} · ${stageMeta.detail}`,view.stage==='endgame'?'warn':'turn',1450);
    }
    lastStage=view.stage;
    showResolve(view);
  }

  const priorRender=render;
  render=function renderWith513PhaseHud(){
    const result=priorRender.apply(this,arguments);
    renderPhaseHud();
    return result;
  };
  global.POEM513_PHASE_UI=Object.freeze({render:renderPhaseHud,read:read513});
  renderPhaseHud();
})(globalThis);
