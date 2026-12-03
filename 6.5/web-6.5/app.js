/* ================================================================
   表现层：卡面 / 渲染 / 页面 / 特效 / 音效
   ================================================================ */
/* —— 卡图：诗画引擎，每句诗一幅独立SVG —— */
function artFor(poet, title){
  const scroll=globalThis.POEM517_INKSCROLL;
  return scroll?.entryFor(poet,title)
    ? scroll.resolveScroll(poet,title)
    : poemArt(poet,title);
}
const poetArtNames = Object.freeze({'李白':'li-bai','杜甫':'du-fu','王维':'wang-wei','白居易':'bai-ju-yi','贾岛':'jia-dao','高适':'gao-shi'});
const elementGlyphs = Object.freeze({'金':'metal','木':'wood','水':'water','火':'fire','土':'earth'});
function equippedPoetStyles(){
  try {return JSON.parse(localStorage.getItem('poemfight:spring:outfits')) || {}} catch {return {}}
}
const hallFormsKey='poemfight:spring:hall-forms';
function hallForm(poet){
  try {return JSON.parse(localStorage.getItem(hallFormsKey))?.[poet]} catch {return null}
}
function poetArtwork(poet,style,view,formId=hallForm(poet)){
  if(!Object.hasOwn(poetArtNames,poet))return heroArtGen(poet);
  const forms=POOLS.find(pool=>pool.poet===poet).heroes;
  const variant=style==='spring'?'spring':1+Math.max(0,forms.findIndex(h=>h.id===formId));
  return 'art/poet-forms/'+poetArtNames[poet]+'-'+variant+(view==='face'?'-face':'')+'.webp';
}
function heroArt(poet,formId){return formId?poetArtwork(poet,'original','face',formId):poetArtwork(poet,equippedPoetStyles()[poet],'face')}
function gameIcon(glyph){
  const icon=document.createElement('i');
  icon.className='yy-icon';icon.dataset.glyph=glyph;icon.setAttribute('aria-hidden','true');
  return icon;
}

const CN_NUM=['一','二','三','四','五','六','七','八'];
function cardHTML(c, mini=false){
  if(c.hidden) return '';
  const own = colorHex[c.color] || '#d9a314';
  const m=FX_META[c.type]||{ico:'',name:c.type,color:'#ffe9b5'};
  const art=verseArt(c.poet, c.verse, c.color);
  let acceptBar;
  if(!c.accept || !c.accept.length)
    acceptBar=`<div class="acceptBar none" data-kw="accept"><em>止</em></div>`;
  else
    acceptBar=`<div class="acceptBar" data-kw="accept"><em>接</em>${c.accept.map(a=>`<i style="--c:${colorHex[a]}" title="${a}">${a}</i>`).join('')}</div>`;
  const tagsHtml=(c.tags&&c.tags.length&&!mini)?`<div class="tagChip" data-kw="reso">${c.tags.map(t=>`<i>${t}</i>`).join('')}</div>`:'';
  return `<div class="card ${mini?'miniCard':''} ${state?.selected?.includes(c.id)?'selected':''}" data-id="${c.id}" style="--own:${own};">
    <div class="cardArt" style="background-image:url('${art}')"></div>
    <div class="cardShade"></div>
    <div class="cardFrame"></div>
    <div class="cornerTL"></div><div class="cornerTR"></div><div class="cornerBL"></div><div class="cornerBR"></div>
    <div class="cardTitle"><span>${c.poem}</span></div>
    <div class="verseWrap"><div class="verse ${c.verse.length>=10?'v10':c.verse.length>=8?'v8':''}">${c.verse}</div></div>
    <div class="medal own" data-kw="wuxing"><span>${c.color}</span></div>
    <div class="seal">${(c.poet||'诗')[0]}</div>
    <div class="lineNo">${CN_NUM[c.lineNo-1]||c.lineNo}／${CN_NUM[c.maxLine-1]||c.maxLine}</div>
    ${tagsHtml}
    ${acceptBar}
    <div class="effectBar" style="--fxc:${m.color}"><i>${m.ico}</i><span class="kw" data-kw="${c.type}">${m.name}</span><b>${c.value}</b></div>
    <div class="cardGloss"></div>
  </div>`;
}
function statHTML(p, enemy=false){
  const k=enemy?'e':'p';
  if(p._hpMax==null) p._hpMax = p.initialLife || p.deck.length + p.hand.length;
  const hp=p.deck.length+p.hand.length, mx=Math.max(1,p._hpMax);
  const pct=Math.max(0,Math.min(100,hp/mx*100));
  const hue= pct>55?'ok':pct>28?'mid':'low';
  const prev=_prevStats[k+'pct']!==undefined?_prevStats[k+'pct']:pct;
  return `
  <div class="hpBlock">
    <div class="hpNum ${hue}" data-k="${k}hp" data-kw="life">${hp}</div>
    <div class="hpBody">
      <div class="hpTop"><span class="hpTitle" data-kw="life">命 <i>牌库+手牌</i></span><span class="hpMax">${hp} / ${mx}</span></div>
      <div class="hpBarWrap">
        <div class="hpGhost" data-k="${k}gh" style="width:${prev}%"></div>
        <div class="hpBar ${hue}" data-k="${k}bar" style="width:${prev}%"></div>
        <div class="hpTicks">${Array.from({length:Math.min(mx,24)-1},(_,i)=>`<i style="left:${(i+1)*100/Math.min(mx,24)}%"></i>`).join('')}</div>
      </div>
      <div class="subStats">
        <span class="chip gold" data-k="${k}d" data-kw="life">库<b>${p.deck.length}</b></span>
        <span class="chip red ${p.hand.length>=handCapOf(p)?'full':''}" data-k="${k}h" data-kw="handcap">手<b>${p.hand.length}</b><i class="capT">/${handCapOf(p)}</i></span>
        <span class="chip" data-k="${k}g" data-kw="grave">墓<b>${p.grave.length}</b></span>
      </div>
    </div>
    <span class="armorWrap"><div class="armorChip ${p.armor?'':'zero'}" data-k="${k}a" data-kw="armor"><s>⛨</s><b>${p.armor}</b></div></span>
  </div>`;
}
const _prevStats={};
function animateHpBars(){
  [['p',state.player],['e',state.enemy]].forEach(([k,p])=>{
    const hp=p.deck.length+p.hand.length, mx=Math.max(1,p._hpMax||hp), pct=Math.max(0,Math.min(100,hp/mx*100));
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
  $('#enemyPortrait').style.backgroundImage=`url('${heroArt(state.enemy.poet,state.enemy.hero)}')`;
  $('#playerPortrait').style.backgroundImage=`url('${heroArt(state.player.poet,state.player.hero)}')`;
  $('#enemyName').textContent=(state.enemy.hero||state.enemy.poet);
  $('#playerName').textContent=(state.player.hero||state.player.poet);
  const pasTag=p=>{ const s=Poetry65.skills[p]; return s?` · <u class="kw pasB" data-kw="pas_${p}">✦${s.name}</u>`:''; };
  $('#enemySub').innerHTML=`${state.enemy.poet} · 回抽${state.enemy.stats.drawPerTurn}${pasTag(state.enemy.hero)}`;
  $('#playerSub').innerHTML=`${state.player.poet} · 回抽${state.player.stats.drawPerTurn}${pasTag(state.player.hero)}`;
  const handView = window.__handSortOn
    ? [...state.player.hand].sort((a,b)=>(a.poet+a.poem).localeCompare(b.poet+b.poem)||a.lineNo-b.lineNo)
    : state.player.hand;   // 理牌只作用于显示层，不触碰引擎手牌顺序
  $('#hand').innerHTML = handView.map(c=>cardHTML(c,false)).join('');
  $('#playerPlayed').innerHTML = state.player.played.map(c=>cardHTML(c,true)).join('') || '<div class="hint">点选手牌后「打出选中诗句」；系统自动找可行的颜色链。</div>';
  const bothIn = state.player.submitted && state.enemy.submitted;
  const hideEnemyPlay = NET.on && !bothIn;
  $('#enemyPlayed').innerHTML = hideEnemyPlay
    ? (state.enemy.submitted ? '<div class="hint">对方已提交，暗置中……（双方都提交后同时亮牌）</div>' : '<div class="hint">对方本轮还没有出牌。</div>')
    : (state.enemy.played.map(c=>cardHTML(c,true)).join('') || '<div class="hint">对方本轮还没有出牌。</div>');
  $('#graveList').innerHTML = state.player.grave.slice(-14).reverse().map(c=>`<div class="mini"><b>${c.poet}《${c.poem}》</b><br>${c.verse}</div>`).join('') || '<div class="hint">暂无弃牌。</div>';
  $('#resList').innerHTML =
    (state.player.fullDone||[]).map(p=>`<span class="resDone">《${p.title}》${(p.tags||[]).join('·')}</span>`).join('') +
    ((state.enemy.fullDone||[]).length?`<span class="hint" style="width:100%">对方：${(state.enemy.fullDone||[]).map(p=>`《${p.title}》`).join(' ')}</span>`:'') ||
    '<span class="hint">完整打出一首诗后记录在此；同意境诗可触发共鸣。</span>';
  const canAct = !state.over && !state.boon?.pending && (NET.on ? !state.player.submitted && !NET.pending && !state.revealing : state.turn==='player');
  $('#playBtn').disabled = !canAct;
  $('#endBtn').disabled = !canAct;
  const combo = analyzeSelection(); $('#comboInfo').textContent = combo.cards.length ? combo.message : '';
  $('#message').textContent = state.over ? state.result : state.boon?.pending ? '正在选择归卷的诗句，确认后双方补牌。'
    : (NET.on ? (state.revealing ? '双方亮牌，结算中……'
        : ((state.player.submitted||NET.pending) ? '已提交，等待对方出牌……'
          : '联机出牌：选牌后「打出选中诗句」，或「不出牌」。双方都提交后同时结算。'))
      : (state.turn==='player' ? '我方出牌：点选手牌拼颜色链（可跨诗），金框表示当前可接。' : '对方行动中……'));
  $$('#hand .card').forEach(el=> el.onclick=()=>toggleSelect(el.dataset.id));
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
const navTitles={draft:'现场构筑',hero:'选诗人',deck:'墨池 · 配卡组',battle:'对局',online:'友人对战',codex:'诗篇图鉴',forge:'工坊',guide:'玩法教学'};
let editingRoomDeck=false;
const Pages={
  cur:'home',
  show(id){
    if(!document.getElementById('page-'+id)) return;
    if(id!=='hero'&&$('#formStats').open) closeFormStats();
    const more=$('#navMore'),menuFocus=more.open&&more.contains(document.activeElement);
    more.open=false;
    if(!['hero','deck','online'].includes(id)) editingRoomDeck=false;
    const wipe=$('#inkWipe'); wipe.classList.remove('go'); void wipe.offsetWidth; wipe.classList.add('go');
    setTimeout(()=>{
      this.cur=id;
      $$('.page').forEach(p=>p.classList.toggle('show', p.id==='page-'+id));
      $('#navLocation').textContent=navTitles[id]||'';
      $('#navResume').hidden=!state||state.over||id==='battle';
      if(menuFocus&&navTitles[id]) $('#navLocation').focus({preventScroll:true});
      const bg=pageBg(id); if(bg) $('#bgArt').style.backgroundImage=`url('${bg}')`;
      const hooks={hero:renderHeroPage, deck:renderDeckPage, codex:renderCodex, forge:renderForge, online:renderOnlinePage, home:renderHome};
      if(hooks[id]) hooks[id]();
      window.scrollTo({top:0});
    }, 250);
  }
};
$$('button[data-page]').forEach(el=>el.addEventListener('click',()=>Pages.show(el.dataset.page)));
const navMore=$('#navMore');
document.addEventListener('pointerdown',e=>{if(navMore.open&&!navMore.contains(e.target))navMore.open=false});
navMore.addEventListener('focusout',e=>{if(e.relatedTarget&&!navMore.contains(e.relatedTarget))navMore.open=false});
navMore.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&navMore.open){e.preventDefault();e.stopPropagation();navMore.open=false;navMore.querySelector('summary').focus()}
});

/* ===== 首页 ===== */
function renderHome(){
  window.dispatchEvent(new Event('spring:render'));
}
$('#homeSolo').onclick=()=>Pages.show('hero');
$('#homeOnline').onclick=()=>Pages.show('online');
$('#homeGuide').onclick=()=>Pages.show('guide');
$('#guideBuild').onclick=()=>Pages.show('hero');

/* ===== 选将页 ===== */
function selectPoet(p){
  if(build.poet!==p){ build.poet=p; build.heroId=(heroesFor(p)[0]||{}).id||null; build.alloc={initHand:0,drawPerTurn:0,maxPoems:0}; saveBuild(); }
}
const formStats=$('#formStats');
const narrowFolio=window.matchMedia('(max-width:700px)');

function syncFormChoice(){
  const form=currentHero(),stats=heroStats();
  for(const card of $$('#heroForms [data-hero]')){
    const picked=card.dataset.hero===form.id;
    card.classList.toggle('sel',picked);
    card.setAttribute('aria-pressed',String(picked));
  }
  $('#poetGrid .sel img').src=heroArt(build.poet,form.id);
  $('#formStatsName').textContent=build.poet+' · '+form.name;
  $('#heroAlloc').innerHTML=STAT_META.map(m=>`
    <div class="folio-stat"><dt>${m.label}</dt><dd>${stats[m.key]}<small>${m.key==='maxPoems'?'首':'张'}</small></dd></div>
  `).join('');
  if(narrowFolio.matches){
    const tray=$('#heroForms'),card=tray.querySelector('.sel');
    if(card)tray.scrollLeft=card.offsetLeft-(tray.clientWidth-card.offsetWidth)/2;
  }
}
function renderHeroPage(){
  if(!build.poet) selectPoet(Object.keys(config)[0]);
  const list=heroesFor(build.poet);
  if(!list.some(h=>h.id===build.heroId)) build.heroId=list[0].id;
  $('#folioPoet').textContent=build.poet;
  $('#poetGrid').innerHTML=Object.keys(config).map(p=>`
    <button type="button" class="poetCard secondary ${p===build.poet?'sel':''}" data-poet="${escAttr(p)}" aria-pressed="${p===build.poet}">
      <img src="${escAttr(heroArt(p,heroesFor(p)[0]?.id))}" alt=""><span>${escAttr(p)}</span>
    </button>`).join('');
  $('#heroForms').innerHTML=list.map(h=>{
    const skill=Poetry65.skills[h.id],role=Poetry65.heroes[h.id]?.role;
    const title=window.POEM63_PRESETS?.[h.id]?.[0]?.titles?.[0]||config[build.poet].poems[0]?.title;
    return `<button type="button" class="heroCard secondary" data-hero="${escAttr(h.id)}" aria-pressed="false">
      <span class="folio-art">
        ${title?`<img class="folio-landscape" src="${escAttr(artFor(build.poet,title))}" alt="">`:''}
        <img class="folio-portrait" src="${escAttr(poetArtwork(build.poet,'original','full',h.id))}" alt="">
        <strong class="folio-name">${escAttr(h.name)}</strong>
        <span class="folio-picked" aria-hidden="true">✓</span>
      </span>
      <span class="folio-skill"><span class="folio-skill-head"><b class="form-skill-name">${escAttr(skill?.name||'')}</b>${role?`<small data-role="${role}">${role}</small>`:''}</span>
        <span class="folio-rule">${escAttr(skill?.desc||h.flavor||'')}</span></span>
    </button>`;
  }).join('');
  syncFormChoice();
}
$('#poetGrid').onclick=e=>{
  const item=e.target.closest('[data-poet]');
  if(!item||item.dataset.poet===build.poet)return;
  selectPoet(item.dataset.poet);Sfx.pluck('金');renderHeroPage();
};
$('#heroForms').onclick=e=>{
  const item=e.target.closest('[data-hero]');
  if(!item)return;
  build.heroId=item.dataset.hero;build.alloc={initHand:0,drawPerTurn:0,maxPoems:0};
  saveBuild();Sfx.pluck('木');syncFormChoice();
};
function closeFormStats(){
  formStats.close();
  $('#formStatsToggle').setAttribute('aria-expanded','false');
}
$('#formStatsToggle').onclick=()=>{
  if(formStats.open){closeFormStats();return}
  if(narrowFolio.matches)formStats.showModal();else formStats.show();
  $('#formStatsToggle').setAttribute('aria-expanded','true');
};
$('#formStatsClose').onclick=closeFormStats;
formStats.addEventListener('close',()=>$('#formStatsToggle').setAttribute('aria-expanded',String(formStats.open)));
formStats.addEventListener('click',e=>{
  if(e.target!==formStats||!formStats.matches(':modal'))return;
  const r=formStats.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeFormStats();
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&formStats.open&&!formStats.matches(':modal')){
    closeFormStats();$('#formStatsToggle').focus();
  }
});
narrowFolio.addEventListener('change',()=>{if(formStats.open)closeFormStats()});
$('#pinHallForm').onclick=()=>{
  const poet=build.poet,form=build.heroId;
  try {
    const forms=JSON.parse(localStorage.getItem(hallFormsKey))||{};
    localStorage.setItem(hallFormsKey,JSON.stringify({...forms,[poet]:form}));
    localStorage.setItem('poemfight:spring:outfits',JSON.stringify({...equippedPoetStyles(),[poet]:'original'}));
    localStorage.setItem('poemfight:spring:host',poet);
  } catch {toast('未能保存大厅立绘');return}
  window.dispatchEvent(new Event('spring:hostchange'));Pages.show('home');
};
$('#heroToDeck').onclick=()=>Pages.show('deck');

/* ===== 藏诗阁 ===== */
function renderDeckPage(){
  if(!build.poet) selectPoet(Object.keys(config)[0]);
  const poet=build.poet;
  for(const label of $$('#deckBattle span,#deckBattle2 span'))label.textContent=editingRoomDeck?'返回友人房':'开始对战';
  $('#deckPoetName').textContent=poet;
  $('#deckPoetFace').src=heroArt(poet,build.heroId);
  $('#deckPoetFace').alt=poet+' · '+build.heroId;
  const pc=config[poet];
  const maxP=heroStats().maxPoems;
  let picked=pickedTitles().filter(t=>pc.poems.some(pm=>pm.title===t));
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
    const locked=!isPicked && picked.length>=maxP;
    const art=artFor(poet, pm.title);
    const lines=pm.lines.map(ln=>{
      const m=FX_META[ln.type]||{name:ln.type};
      const extra=(ln.extraAccept&&ln.extraAccept.length)?`+${ln.extraAccept.join('')}`:'';
      const glyph=elementGlyphs[ln.color];
      const sign=glyph?`<i class="yy-icon verse-sign" data-glyph="${glyph}" role="img" aria-label="${ln.color}" title="${ln.color}"></i>`:'';
      return `<div class="pLine"><span>${sign}${ln.verse}</span><span class="pEff"><b class="kw" data-kw="${ln.type}">${m.name}</b>${ln.value}${extra}</span></div>`;
    }).join('');
    const reso=pm.full.resonanceTag?`<div class="pRes"><b class="kw" data-kw="reso">✦ 共鸣·${pm.full.resonanceTag}</b>：${opsTextKw(pm.full.resonanceOps)}</div>`:'';
    return `<div class="poemPick ${isPicked?'picked':''} ${locked?'locked':''}" data-title="${escAttr(pm.title)}">
      <div class="pickMark">${isPicked?idx+1:'+'}</div>
      <div class="pArt" style="background-image:url('${art}')"></div>
      <div class="pTags">${pm.tags.map(t=>`<i>${t}</i>`).join('')}</div>
      <div class="pTitle">《${pm.title}》<small class="q-type">${Poetry65Clock.label[Poetry65.poems[poet]?.[pm.title]?.role]||""} · ${Poetry65.poems[poet]?.[pm.title]?.phase||""}期</small></div>
      <div class="pInner">
        ${lines}
        <div class="pFull"><b class="kw" data-kw="full">❖ ${escAttr(pm.full.name||'')}</b><span>${opsTextKw(pm.full.ops)}</span></div>
        ${reso}
      </div>
    </div>`;
  }).join('');
  $$('#deckPoemGrid .poemPick').forEach(el=>el.onclick=()=>{
    const t=el.dataset.title;
    let arr=pickedTitles();
    const i=arr.indexOf(t);
    if(i>=0){ arr.splice(i,1); Sfx.unpick(); }
    else{ if(arr.length>=heroStats().maxPoems){ toast('已达携带上限'); return; } arr.push(t); Sfx.pluck('金'); }
    setPicked(arr); renderDeckPage();
  });
  const n=picked.length, ok=n>=MIN_POEMS&&n<=maxP;
  const tip=n<MIN_POEMS?` <span class="warn">（至少${MIN_POEMS}首）</span>`:n>=maxP?` <span class="warn">（已满）</span>`:'';
  const meta=`${build.heroId||poet} · 已选 <b>${n}</b>/${maxP} 首${tip}`;
  $('#deckCount').innerHTML=meta; $('#deckCount2').innerHTML=meta;
  $('#deckBattle').disabled=!ok; $('#deckBattle2').disabled=!ok;
}
$('#deckAuto').onclick=()=>{ setPicked(autoPick(build.poet, heroStats().maxPoems, heroStats())); Sfx.play(3); renderDeckPage(); };
$('#deckBattle').onclick=$('#deckBattle2').onclick=()=>{
  if(editingRoomDeck){editingRoomDeck=false;Pages.show('online')}
  else startSoloGame();
};
$('#quitBtn').onclick=()=>{
  if(state&&!state.over&&!confirm('对局尚未结束，确定离开？')) return;
  if(NET.on) { cleanupNet(); netStatus('已断开。'); }
  state=null; hideEndOverlay(); Pages.show('home');
};

/* ===== 联机页 ===== */
function renderOnlinePage(){
  const b=currentBuild();
  $('#roomEditDeck').disabled=Boolean(NET.conn||NET.peer);
  $('#roomEditDeck').textContent=validBuild(b)?'更换卡组':'配卡组';
  $('#myBuildSum').innerHTML = validBuild(b)
    ? `<div class="portrait" style="background-image:url('${heroArt(b.poet,b.heroId)}')"></div>
       <div>我的卡组：<b style="color:#ffe27a">${b.heroId||b.poet}</b> · 携 ${b.titles.length} 首 · 起手${b.stats.initHand} / 回抽${b.stats.drawPerTurn}<br>
       <span class="hint">${b.titles.map(t=>`《${t}》`).join('')}</span></div>`
    : `<span class="warn">先选至少 ${MIN_POEMS} 首诗，即可与友人对战。</span>`;
}
$('#roomEditDeck').onclick=()=>{
  if(NET.conn||NET.peer){toast('断开房间后可更换卡组');return}
  editingRoomDeck=true;Pages.show('deck');
};
window.addEventListener('poem512:network',()=>{
  if(Pages.cur==='online') $('#roomEditDeck').disabled=Boolean(NET.conn||NET.peer);
  if(Pages.cur!=='battle') $('#navResume').hidden=!state||state.over;
});
$('#hostBtn').onclick=hostRoom;
$('#joinBtn').onclick=joinRoom;
$('#netDiscBtn').onclick=()=>{ cleanupNet(); netStatus('已断开。'); };

/* ===== 图鉴 ===== */
let codexPoet=null, codexTitle=null;
const roleNames={攻:'进攻',守:'防御',转:'运转'};
function codexEffect(line){
  if(line.type==='chainatk')return '按连携张数攻击，倍率 '+line.value+'。散链最多计两句，本轮散链「势」合计最多攻击 3。';
  return (FX_META[line.type]?.desc||effLabel(line.type,line.value)).replaceAll('N',String(line.value));
}
function renderCodex(){
  if(!config[codexPoet])codexPoet=Object.keys(config)[0];
  const pc=config[codexPoet];
  $('#codexTabs').innerHTML=Object.keys(config).map(p=>`<button type="button" aria-pressed="${p===codexPoet}" data-poet="${escAttr(p)}">${escAttr(p)}</button>`).join('');
  const introduction=(pc.identity||'').split('。').slice(0,2).filter(Boolean).join('。');
  $('#codexHero').innerHTML=`<img src="${escAttr(heroArt(codexPoet))}" alt=""><div><h3>${escAttr(codexPoet)}</h3><p>${escAttr(introduction)}。</p></div>
    <details><summary>诗人与形态</summary><p>${escAttr(pc.identity||'')}</p><ul>${pc.heroes.map(h=>`<li><b>${escAttr(h.name)} · ${escAttr(Poetry65.skills[h.id]?.name||'')}</b> ${escAttr(Poetry65.skills[h.id]?.desc||'')}<small>起手 ${h.base.initHand} · 回抽 ${h.base.drawPerTurn} · 携诗 ${h.base.maxPoems}</small></li>`).join('')}</ul></details>`;
  $('#codexGrid').innerHTML=pc.poems.map(p=>`<button type="button" data-title="${escAttr(p.title)}"><img src="${escAttr(artFor(codexPoet,p.title))}" loading="lazy" alt=""><span>${escAttr(p.title)}</span></button>`).join('');
  showCodexEntry(pc.poems.find(p=>p.title===codexTitle)||pc.poems[0]);
}
function showCodexEntry(pm){
  const entry=$('#codexEntry');
  if(!pm){entry.textContent='暂无诗篇';return}
  codexTitle=pm.title;
  for(const el of $$('#codexGrid button'))el.setAttribute('aria-pressed',String(el.dataset.title===pm.title));
  const rule=Poetry65.poems[codexPoet]?.[pm.title],full=pm.full;
  const related=full.resonanceTag?config[codexPoet].poems.filter(other=>other.title!==pm.title&&other.tags.includes(full.resonanceTag)):[];
  entry.innerHTML=`<img class="archive-scroll" alt="" src="${escAttr(artFor(codexPoet,pm.title))}">
    <div class="archive-sheet"><header><p>${escAttr(codexPoet)}${rule?'　·　'+roleNames[rule.role]+'　·　'+rule.phase+'期':''}</p><h3>${escAttr(pm.title)}</h3></header>
    ${rule?.tip?`<p class="archive-tip">${escAttr(rule.tip)}</p>`:''}
    <ol class="archive-lines">${pm.lines.map((line,i)=>`<li><span class="archive-num">第${CN_NUM[i]||i+1}句</span><div><strong>${escAttr(line.verse)}</strong><small>${escAttr(codexEffect(line))}</small></div><b>${escAttr(effLabel(line.type,line.value))}</b></li>`).join('')}</ol>
    <div class="archive-finish"><h4>整诗 · ${escAttr(full.name||'成篇')}</h4><p>首次一次打出全诗，追加${escAttr(opsText(full.ops))}。</p>
    ${full.resonanceTag?`<p>先打完整首「${escAttr(full.resonanceTag)}」意境的其他诗，再成此篇，追加${escAttr(opsText(full.resonanceOps))}。</p>`:''}
    ${related.length?`<div class="archive-related"><span>共鸣搭配</span>${related.map(p=>`<button type="button" data-related="${escAttr(p.title)}">${escAttr(p.title)} ›</button>`).join('')}</div>`:''}</div>
    <button type="button" class="secondary" data-zoom>查看四张牌面</button></div>`;
}
$('#codexTabs').onclick=e=>{
  const button=e.target.closest('[data-poet]');if(!button||codexPoet===button.dataset.poet)return;
  codexPoet=button.dataset.poet;codexTitle=null;renderCodex();
  $('#codexTabs [aria-pressed=true]').focus({preventScroll:true});
};
$('#codexGrid').onclick=e=>{
  const button=e.target.closest('[data-title]');if(!button)return;
  showCodexEntry(config[codexPoet].poems.find(p=>p.title===button.dataset.title));
  if(matchMedia('(max-width:700px)').matches)$('#codexEntry').scrollIntoView({block:'start'});
};
$('#codexEntry').onclick=e=>{
  if(e.target.closest('[data-zoom]')){openZoom(codexPoet,codexTitle);return}
  const button=e.target.closest('[data-related]');if(!button)return;
  showCodexEntry(config[codexPoet].poems.find(p=>p.title===button.dataset.related));
  $('#codexEntry h3').tabIndex=-1;$('#codexEntry h3').focus({preventScroll:true});$('#codexEntry').scrollIntoView({block:'start'});
};
function openZoom(poet, title){
  const pm=config[poet].poems.find(p=>p.title===title); if(!pm) return;
  const cards=pm.lines.map((ln,i)=>({poet, poem:title, lineNo:i+1, maxLine:pm.lines.length, verse:ln.verse,
    color:ln.color, accept:i<pm.lines.length-1?[pm.lines[i+1].color,...(ln.extraAccept||[])]:(ln.extraAccept||[]), type:ln.type, value:ln.value, tags:pm.tags, id:'z'+i}));
  const reso=pm.full.resonanceTag?`<p>✦ <b class="kw" data-kw="reso">共鸣·${pm.full.resonanceTag}</b>：本局已完整打出过其他【${pm.full.resonanceTag}】诗时追加 —— ${opsTextKw(pm.full.resonanceOps)}</p>`:'';
  $('#zoomBox').innerHTML=`
    <div style="display:flex;gap:14px;flex-wrap:wrap;justify-content:center">${cards.map(c=>cardHTML(c)).join('')}</div>
    <div class="cardZoomInfo">
      <h3>《${title}》· ${poet}</h3>
      <p>${pm.tags.map(t=>`【${t}】`).join('')}</p>
      <p><b class="kw" data-kw="full">❖ ${escAttr(pm.full.name||'')}</b>（凑齐四句一次打出触发）：${opsTextKw(pm.full.ops)}</p>
      ${reso}
      <p class="hint">点击任意处关闭</p>
    </div>`;
  $('#zoomOverlay').classList.add('show');
}
$('#zoomOverlay').onclick=()=>$('#zoomOverlay').classList.remove('show');

/* ===== 工坊（字段化编辑器） ===== */
let forgePoet=null, forgeCfg=null;
function renderForge(){
  if(!forgeCfg) forgeCfg=clone(config);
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
      <label>手牌<input type="number" data-f="hInit" value="${h.base.initHand}" min="3" max="7"></label>
      <label>回抽<input type="number" data-f="hDraw" value="${h.base.drawPerTurn}" min="1" max="4"></label>
      <label>形态携诗上限<input type="number" data-f="hMax" value="${h.base.maxPoems}" readonly></label>
      <label>手上限<input type="number" data-f="hCap" value="${h.base.handCap||HAND_CAP_DEF}" min="5" max="9"></label>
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
        <button class="secondary fDel" data-act="delLine" data-pi="${pi}" data-li="${li}">✕</button>
      </div>`;
    }).join('');
    const fullOps=(pm.full.ops||[]).map((op,oi)=>opRow(op,'full',pi,oi)).join('');
    const resoOps=(pm.full.resonanceOps||[]).map((op,oi)=>opRow(op,'reso',pi,oi)).join('');
    const resoTagSel=`<select data-f="resoTag" data-pi="${pi}"><option value="">无共鸣</option>${ALL_TAGS.map(t=>`<option ${pm.full.resonanceTag===t?'selected':''}>${t}</option>`).join('')}</select>`;
    return `<div class="fPoem" data-pi="${pi}">
      <div class="fPoemHead">
        <input class="fTitle" data-f="title" value="${escAttr(pm.title)}" placeholder="诗名">
        <div class="fTags">${tags}</div>
        <button class="secondary" data-act="addLine" data-pi="${pi}">＋句</button>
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
  $('#forgeBody').innerHTML=`<div class="fHeroes"><b style="font-family:var(--kai);color:#ffe9b8">英雄三形态</b>${heroRows}</div>${poemsHtml}`;
  bindForge();
}
function bindForge(){
  const pc=forgeCfg[forgePoet];
  /* 输入类 */
  $$('#forgeBody .fHeroRow').forEach(row=>{
    const hi=+row.dataset.hi, h=pc.heroes[hi];
    row.querySelector('[data-f=hName]').oninput=e=>{h.name=e.target.value; h.id=e.target.value;};
    row.querySelector('[data-f=hFlavor]').oninput=e=>h.flavor=e.target.value;
    row.querySelector('[data-f=hInit]').oninput=e=>h.base.initHand=+e.target.value||5;
    row.querySelector('[data-f=hDraw]').oninput=e=>h.base.drawPerTurn=+e.target.value||2;
    row.querySelector('[data-f=hMax]').oninput=()=>{h.base.maxPoems=window.poem64Cap(build.poet,h.id);};
    row.querySelector('[data-f=hCap]').oninput=e=>h.base.handCap=+e.target.value||HAND_CAP_DEF;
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
      if(a==='addLine'){ pm.lines.push({verse:'新的诗句', color:'金', type:'attack', value:1, extraAccept:[]}); renderForgeBody(); return; }
      if(a==='delLine'){ if(pm.lines.length<=2){ toast('每首诗至少2句'); return; } pm.lines.splice(+b.dataset.li,1); renderForgeBody(); return; }
      if(a==='delPoem'){ if(pc.poems.length<=2){ toast('每位诗人至少保留2首'); return; } pc.poems.splice(pi,1); renderForgeBody(); return; }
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
    full:{name:'新绝技', ops:[{type:'attack',value:5}]},
    lines:[{verse:'第一句，',color:'金',type:'attack',value:2,extraAccept:[]},
           {verse:'第二句。',color:'木',type:'draw',value:1,extraAccept:[]},
           {verse:'第三句，',color:'水',type:'defense',value:2,extraAccept:[]},
           {verse:'第四句。',color:'火',type:'attack',value:2,extraAccept:[]}]});
  renderForgeBody(); toast('已添加新诗（记得应用保存）');
};
$('#forgeApply').onclick=()=>{
  for(const poet of Object.keys(forgeCfg)){
    for(const pm of forgeCfg[poet].poems){
      if(!pm.title.trim()){ toast(poet+'有未命名的诗'); return; }
      if(pm.lines.length<2){ toast('《'+pm.title+'》至少2句'); return; }
    }
  }
  config=normalizeConfig(clone(forgeCfg)); saveConfig();
  toast('已应用保存 · 下一局生效');
};
$('#forgeExport').onclick=()=>{
  const data=JSON.stringify(forgeCfg||config,null,1);
  const blob=new Blob([data],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download='诗战3.0卡池.json'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  toast('已导出 JSON');
};
$('#forgeImport').onclick=()=>{
  const inp=document.createElement('input'); inp.type='file'; inp.accept='.json,application/json';
  inp.onchange=()=>{ const f=inp.files&&inp.files[0]; if(!f) return; const rd=new FileReader();
    rd.onload=()=>{ try{ const cfg=JSON.parse(rd.result); if(!cfg||typeof cfg!=='object') throw 0;
      forgeCfg=normalizeConfig(cfg); renderForge(); toast('已载入，点「应用保存」生效'); }catch(e){ toast('导入失败：JSON格式不正确'); } };
    rd.readAsText(f); };
  inp.click();
};
$('#forgeReset').onclick=()=>{ if(confirm('恢复默认卡池？你的全部修改将丢失。')){ forgeCfg=clone(DEFAULT_CONFIG); renderForge(); toast('已载入默认，点「应用保存」生效'); } };

/* ===== 音效 ===== */
const Sfx={
  on: localStorage.getItem('poemfight:6.5:sfx')!=='0',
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
  ...Object.fromEntries(Object.entries(Poetry65.skills).map(([form,s])=>[
    'pas_'+form,{ico:'✦',c:'#eac17f',t:form+' · '+s.name,d:s.desc,x:''}
  ])),
  attack:  {ico:'⚔', c:'#ffb3a4', t:'攻击 N', d:'对敌方造成 N 点伤害：先扣对方护甲，余下从其牌库顶弃入墓地；牌库空了改弃手牌。', x:'护甲挡掉的部分不掉命。'},
  defense: {ico:'⛨', c:'#a8cdff', t:'护甲 N', d:'为自己叠加 N 点护甲（上限12）。受攻击时护甲优先抵挡，不随回合消失。', x:'「破军」无视护甲，「裂甲」直接击碎。'},
  draw:    {ico:'✎', c:'#ffd873', t:'抽 N', d:'从自己牌库顶抽 N 张入手。', x:'牌库=命：抽牌是预支生命，换取手上的选择。'},
  pierce:  {ico:'⚡', c:'#ffb066', t:'破军 N', d:'无视护甲，直接从对方牌库顶弃 N 张入其墓地。', x:'专克高护甲守御流。'},
  mend:    {ico:'♻', c:'#8fe3b0', t:'归卷 N', d:'把自己墓地最早的 N 张放回牌库底。', x:'等于回 N 点血。'},
  seek:    {ico:'☌', c:'#c9a6ff', t:'寻句 N', d:'从牌库检索本诗的 N 张其他诗句加入手牌。', x:'凑「整诗爆发」的神器。'},
  chainatk:{ico:'❋', c:'#ff8fb3', t:'势 N', d:'整诗按连携张数×N；散链倍率最多2。', x:'散链势每轮合计攻击最多3；所有生命伤害仍受每轮上限限制。'},
  shred:   {ico:'⛏', c:'#9fc8e8', t:'裂甲 N', d:'击碎对方 N 点护甲（只碎甲，不伤牌库）。', x:'专拆护甲高墙，配合攻击最疼。'},
  chaincap:{ico:'✋', c:'#ffd873', t:'连携上限', d:'一次最多同时打出 4 张牌（整诗恰好4句）。', x:'超过4张无法出牌。'},
  light:   {ico:'⚡', c:'#c9f0dd', t:'携诗取舍', d:'本版至少携带4首，携诗上限由诗人形态固定。', x:'少带更易凑齐整诗，多带增加开局牌量与工具句；本版合法构筑不触发旧版轻装锐气。'},
  handcap: {ico:'✋', c:'#ffd873', t:'手牌上限', d:'手牌达到当前形态上限（7—9张）后，抽牌与寻句不再入手，牌留在牌库。', x:'别囤牌，抽了要用。'},
  full:    {ico:'❖', c:'#ffd873', t:'整诗绝技', d:'同一首诗的4句凑齐一次打出时触发：4句基础效果照常结算，再额外结算绝技。每首诗的绝技一局只触发一次。', x:'用「寻句」加速凑齐。'},
  reso:    {ico:'✦', c:'#9fe0b0', t:'意境共鸣', d:'整诗爆发时，若本局已完整打出过带相同意境标签的其他诗，则追加共鸣效果。', x:'构筑时同标签≥2首才可能触发。'},
  wuxing:  {ico:'◉', c:'#f4d089', t:'五行 · 自身色', d:'此牌的五行属性。上一张牌的「可接」包含此色，即可连在其后一起打出。', x:'金白 木青 水蓝 火赤 土黄。'},
  accept:  {ico:'◎', c:'#9fe0b0', t:'可接色', d:'此牌后面能连接的五行颜色。链可以跨诗、无长度上限。', x:'「止」表示后面接不了牌。'},
  life:    {ico:'♥', c:'#ff8b7d', t:'牌库即命', d:'牌库+手牌就是生命：受攻击先破甲、再削牌库、库空削手牌；两者归零即败。', x:'归卷=回血，抽牌=预支。'},
  armor:   {ico:'⛨', c:'#a8cdff', t:'护甲', d:'受攻击时优先抵挡的护盾，可以叠加，不随回合消失，上限12点。', x:'「破军」无视护甲，「裂甲」直接击碎。'},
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
  setTimeout(cb, 150);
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
  $('#cineVerses').innerHTML=sortedPoem(cards).map((c,i)=>`<span style="animation-delay:${.04+i*.06}s">${c.verse}</span>`).join('');
  $('#cineSkill').textContent=skillName||'整诗爆发';
  $('#cineSkill').style.animationDelay='.22s';
  const rs=$('#cineReso');
  if(resoTag){ rs.style.display='block'; rs.textContent='✦ 共鸣 · '+resoTag+' ✦'; rs.style.animationDelay='.32s'; }
  else rs.style.display='none';
  $('#cineActor').textContent=`${actorName} · 整诗爆发`;
  o.classList.add('show');
  let closed=false;
  const close=()=>{ if(closed)return;closed=true;o.classList.remove('show');o.onclick=null;_cineBusy=false;setTimeout(runCine,65); };
  o.onclick=close;
  setTimeout(close, 880);
}
function showEndOverlay(){
  const o=$('#endOverlay'); if(!o) return;
  if(o.classList.contains('show')&&o.classList.contains(state.outcome))return;
  const figure=o.querySelector('.victory-figure');
  figure.hidden=state.outcome!=='win';
  if(!figure.hidden)figure.src=poetArtwork(state.player.poet,'original','full',state.player.hero);
  o.classList.remove('win','lose','draw');
  o.classList.add(state.outcome||'draw');
  $('#endSeal').textContent = state.outcome==='win'?'勝':state.outcome==='lose'?'負':'和';
  $('#endTitle').textContent = state.outcome==='win'?'胜 利':state.outcome==='lose'?'败 北':'平 局';
  $('#endSub').textContent = state.result||'';
  o.classList.add('show');
  if(state.outcome==='win') Sfx.win(); else if(state.outcome==='lose') Sfx.lose();
}
function hideEndOverlay(){ const o=$('#endOverlay'); if(o) o.classList.remove('show'); }
$('#endRestart').onclick=()=>{ hideEndOverlay(); if(NET.on&&NET.host&&NET.foeBuild){ startOnlineGame(); } else if(!NET.on&&state?.quickDraft){Quick65.open()} else if(!NET.on&&state?.boon){PoemTableBridge.quickStart('boons')} else if(!NET.on){ Pages.show('deck'); } };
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
window.__handSortOn = localStorage.getItem('poemfight:6.5:sort')==='1';
(function(){ const b=$('#handSort'); if(b) b.classList.toggle('secondary', !window.__handSortOn); })();
$('#handSort').onclick=()=>{
  window.__handSortOn=!window.__handSortOn;
  try{ localStorage.setItem('poemfight:6.5:sort', window.__handSortOn?'1':'0'); }catch(e){}
  const b=$('#handSort'); if(b) b.classList.toggle('secondary', !window.__handSortOn);
  Sfx.draw(); if(state) render();
};
$('#hand').addEventListener('wheel',(e)=>{ if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){ e.preventDefault(); $('#hand').scrollLeft+=e.deltaY; } },{passive:false});
$('#playBtn').onclick=playerPlay;
$('#endBtn').onclick=passTurn;

/* ===== 音效开关（导航区） ===== */
(function(){
  const b=$('#sfxBtn');
  function syncIcon(){
    b.setAttribute('aria-pressed',String(Sfx.on));
    b.replaceChildren('音效',Object.assign(document.createElement('small'),{textContent:Sfx.on?'开':'关'}));
  }
  syncIcon();
  b.onclick=()=>{ Sfx.on=!Sfx.on; localStorage.setItem('poemfight:6.5:sfx',Sfx.on?'1':'0'); syncIcon(); if(Sfx.on)Sfx.pluck('金'); };
})();

/* ===== 初始化 ===== */
renderHome();
Pages.show('home');



/* ================================================================
   5.12 视觉重制接线
   仅观察DOM、播放表现、补充可访问性；不读取或改写伤害/数值/卡池/胜负。
   ================================================================ */
(function initPoem512Remaster(){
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
        api.callout(payload.message,{kind:kinds[payload.tone]||payload.tone||'normal',kicker:'TACTICAL NOTICE',duration:payload.duration});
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
          api.fullPoem({name:payload.poem||'整诗爆发',poet:payload.poet||'',kind:'full'});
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
    // The shared ink wipe supplies the page transition.
    const result=legacyShow.call(this,id);
    setTimeout(()=>{
      body.dataset.page=id;
      body.classList.remove('routeLeaving');
      body.classList.add('routeEntered');
      setTimeout(()=>body.classList.remove('routeEntered'),560);
      // Active navigation and the destination heading identify the new page.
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

  /* 4.7把形态加点对象重置时遗漏handCap；这里只补齐缺失的UI字段，数值边界与加点规则仍由4.7原代码判定。 */
  function repairLegacyAllocShape(){
    if(!build.alloc||typeof build.alloc!=='object') build.alloc={};
    for(const meta of STAT_META){
      if(!Number.isFinite(build.alloc[meta.key])) build.alloc[meta.key]=0;
    }
  }
  repairLegacyAllocShape();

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
    if(event.target.closest&&event.target.closest('.statBtn')) repairLegacyAllocShape();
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
      const label=analysis.complete?'整诗引爆 · '+(analysis.cards[0]&&analysis.cards[0].poem||''):(analysis.cards.length>1?'连携出牌 · '+analysis.cards.length+'句':'吟诵诗句');
      showCenter(label,analysis.complete?'success':'play',1200);
      const elements=analysis.cards.map(card=>$('#hand .card[data-id="'+card.id+'"]')).filter(Boolean);
      invokeVfx('play',{
        count:analysis.cards.length,complete:analysis.complete,cards:analysis.cards,elements,
        poem:analysis.cards[0]&&analysis.cards[0].poem,poet:analysis.cards[0]&&analysis.cards[0].poet
      });
    }
  },true);
  $('#endBtn').addEventListener('click',()=>showCenter('本轮不出牌','warn',900),true);

  if(fullscreenToggle){
    const syncFullscreen=()=>{
      const active=Boolean(document.fullscreenElement);
      fullscreenToggle.setAttribute('aria-pressed',active?'true':'false');
      fullscreenToggle.textContent=active?'退出全屏':'全屏显示';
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
      showCenter(`第 ${state.round} 轮 · 请吟诗出牌`,'turn',1150);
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
  window.POEM512_UI=Object.freeze({showCenter,decorate,invokeVfx,pageNames:Object.freeze(pageNames)});
})();
