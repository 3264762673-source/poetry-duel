/* ===== 牌组构造（引擎级；accept 数据层含 extraAccept） ===== */
function makeDeck(poet, selectedTitles){
  const pc = config[poet] || DEFAULT_CONFIG[poet];
  let poems = pc.poems;
  if(Array.isArray(selectedTitles) && selectedTitles.length){
    poems = poems.filter(p=> selectedTitles.includes(p.title));
  }
  return poems.flatMap((poem,pIndex)=> poem.lines.map((ln,i)=>{
    const nxt = i < poem.lines.length - 1 ? [poem.lines[i+1].color] : [];
    const accept = [...new Set([...nxt, ...(ln.extraAccept||[])])];
    const pf = poem.full || {name:'整诗爆发',ops:[]};
    return { id:uid(), poet, poem:poem.title, poemIndex:pIndex, lineNo:i+1, maxLine:poem.lines.length,
      verse:ln.verse, color:ln.color, accept, type:ln.type, value:ln.value,
      legacyType:ln.legacyType||ln.type, legacyValue:Number.isFinite(Number(ln.legacyValue))?Number(ln.legacyValue):ln.value,
      moduleId:poem.moduleId||`${poet}|${poem.title}`, moduleSize:poem.moduleSize||4,
      learningTier:poem.learningTier||'core', complexity:Number(ln.complexity)||Number(poem.complexity)||1,
      lineRole:ln.lineRole||['起','承','转','合'][i]||`第${i+1}句`,
      cardRole:ln.cardRole||['起势','承接','转机','合章'][i]||`第${i+1}句`, timing:ln.timing||'出句时',
      tags:(poem.tags||[]).slice(), fullName:pf.name, fullOps:clone(pf.ops||[]),
      legacyFullOps:clone(pf.legacyOps||pf.ops||[]),
      resonanceTag:pf.resonanceTag||null, resonanceOps:pf.resonanceOps?clone(pf.resonanceOps):null,
      legacyResonanceOps:pf.legacyResonanceOps?clone(pf.legacyResonanceOps):null,
      effectText:effLabel(ln.type,ln.value) };
  }));
}
function newPlayer(name, poet, selectedTitles, stats, heroId){
  const pc=config[poet]||DEFAULT_CONFIG[poet]||{poems:[]};
  const chosen=pc.poems.filter(p=>Array.isArray(selectedTitles)&&selectedTitles.includes(p.title));
  const hero=(pc.heroes||[]).find(h=>h.id===heroId)||(pc.heroes||[])[0]||{};
  const manuscripts={};
  chosen.forEach(pm=>{ manuscripts[pm.title]={title:pm.title,tags:(pm.tags||[]).slice(),lines:[],max:pm.lines.length||4,third:false,complete:false}; });
  return {name, poet, hero:heroId||null, formStyle:hero.style||'steady', formStyleName:hero.styleName||'守章',
    stats:{...DEF_STATS}, selectedPoems:chosen.map(p=>p.title),
    deck:shuffle(makeDeck(poet, selectedTitles)), hand:[], grave:[], armor:0,
    heart:HEART_MAX, maxHeart:HEART_MAX, played:[], fullDone:[], manuscripts,
    perfectPoems:0, formFlags:{}, damageTaken:0};
}
function handCapOf(p){ return (p&&p.stats&&p.stats.handCap)||HAND_CAP_DEF; }
function draw(p,n){ let c=0; const cap=handCapOf(p); while(n-- >0 && p.deck.length && p.hand.length<cap){ p.hand.push(p.deck.shift()); c++; } return c; }
function damage(target, amount){
  let left=Math.max(0,Number(amount)||0);
  const blocked=Math.min(target.armor,left); target.armor-=blocked; left-=blocked;
  if(!Number.isFinite(target.heart)) target.heart=HEART_MAX;
  const heartLost=Math.min(target.heart,left);
  target.heart-=heartLost;
  target.damageTaken=(Number(target.damageTaken)||0)+heartLost;
  /* deckLost/handLost保留为0，兼容旧日志与外部扩展读取。 */
  return {blocked, heartLost, deckLost:0, handLost:0};
}

/* ===== 5.15 句势核心（纯函数，可被单机、联机与测试共用） ===== */
function clampChainLength(value){ return Math.max(0,Math.min(CHAIN_CAP,Math.floor(Number(value)||0))); }
function battleStage(round){
  const n=Math.max(1,Math.floor(Number(round)||1));
  return n<=2?'opening':n<=4?'midgame':'endgame';
}
function chainPressure(chainLen){
  const n=clampChainLength(chainLen);
  return n<2?0:n*(n-1); // 1/2/3/4句 => 0/2/6/12
}
function chainMultiplier(chainLen, options={}){
  const n=Math.max(1,clampChainLength(chainLen));
  let value=Number(CHAIN_MULTIPLIERS[n])||1;
  if(options.advantage) value+=ADVANTAGE_MULTIPLIER_BONUS;
  if(options.stage==='endgame') value+=ENDGAME_MULTIPLIER_BONUS;
  return value;
}
function scaleOffense(value, chainLen, options={}){
  return Math.max(0,Math.ceil((Number(value)||0)*chainMultiplier(chainLen,options)));
}
function offensiveValue(type,value,context={}){
  const base=Math.max(0,Number(value)||0);
  if(context.noChainScale) return base;
  if(type==='chainatk') return base*Math.max(1,clampChainLength(context.chainLen));
  return scaleOffense(base,context.chainLen||1,{advantage:Boolean(context.advantage),stage:context.stage||'opening'});
}
function createMomentumState(round=1){
  return {
    version:RULE_VERSION,
    stage:battleStage(round), phase:'neutral',
    slots:{player:VERSE_SLOT_MAX,enemy:VERSE_SLOT_MAX},
    advantage:null, tension:0, standoffRounds:0,
    breaks:{player:0,enemy:0}, last:null
  };
}
function normalizeMomentum(input, round=1){
  const source=input&&typeof input==='object'?input:{};
  const slots=source.slots&&typeof source.slots==='object'?source.slots:{};
  const breaks=source.breaks&&typeof source.breaks==='object'?source.breaks:{};
  return {
    version:RULE_VERSION,
    stage:battleStage(round),
    phase:source.phase||'neutral',
    /* 吟破当轮保留0供HUD展示；由下一轮准备阶段显式回满。 */
    slots:{
      player:Number.isFinite(Number(slots.player))?Math.max(0,Math.min(VERSE_SLOT_MAX,Number(slots.player))):VERSE_SLOT_MAX,
      enemy:Number.isFinite(Number(slots.enemy))?Math.max(0,Math.min(VERSE_SLOT_MAX,Number(slots.enemy))):VERSE_SLOT_MAX
    },
    advantage:source.advantage==='player'||source.advantage==='enemy'?source.advantage:null,
    tension:Math.max(0,Math.min(2,Math.floor(Number(source.tension)||0))),
    standoffRounds:Math.max(0,Math.floor(Number(source.standoffRounds)||0)),
    breaks:{player:Math.max(0,Math.floor(Number(breaks.player)||0)),enemy:Math.max(0,Math.floor(Number(breaks.enemy)||0))},
    last:source.last||null
  };
}
function refillMomentumSlots(input,round=1){
  const next=normalizeMomentum(input,round);
  if(next.slots.player===0) next.slots.player=VERSE_SLOT_MAX;
  if(next.slots.enemy===0) next.slots.enemy=VERSE_SLOT_MAX;
  next.stage=battleStage(round);
  return next;
}
function resolveVerseClash(previous, playerChain, enemyChain, round=1){
  const before=normalizeMomentum(previous,round);
  const p=clampChainLength(playerChain), e=clampChainLength(enemyChain);
  const advantageBefore=before.advantage;
  const multipliers={
    player:chainMultiplier(p,{advantage:advantageBefore==='player',stage:before.stage}),
    enemy:chainMultiplier(e,{advantage:advantageBefore==='enemy',stage:before.stage})
  };
  const next={...before,slots:{...before.slots},breaks:{...before.breaks},last:null};
  let winner=null,target=null,basePressure=0,pressure=0,slotBefore=null,slotAfter=null,burst=false,message='';

  if(p===e){
    next.phase='standoff';
    next.tension=Math.min(2,before.tension+1);
    next.standoffRounds=before.standoffRounds+1;
    next.advantage=null; // 守方接出等长连携，即可化解上一波优势
    message=p===0?'双方按兵不动，进入对峙。':`双方同为${p}句连携，对峙升温${next.tension}层。`;
  }else{
    winner=p>e?'player':'enemy'; target=winner==='player'?'enemy':'player';
    /* 取“净句压”而不是胜方总值：对方接出的句子确实能抵消攻势。 */
    basePressure=Math.max(0,chainPressure(winner==='player'?p:e)-chainPressure(winner==='player'?e:p));
    pressure=basePressure+before.tension*2;
    next.tension=0; next.standoffRounds=0;
    if(pressure<=0){
      next.phase='probe';
      next.advantage=advantageBefore===winner?winner:null;
      message=`${winner==='player'?'我方':'对方'}单句试探，尚未形成连携压力。`;
    }else{
      slotBefore=before.slots[target];
      slotAfter=Math.max(0,slotBefore-pressure);
      next.slots[target]=slotAfter;
      burst=slotAfter===0;
      if(burst){
        next.phase='advantage'; next.advantage=winner; next.breaks[winner]+=1;
        message=`${winner==='player'?'我方':'对方'}以${winner==='player'?p:e}句连携吟破句势，夺得下一轮优势！`;
      }else{
        next.phase='pressure';
        next.advantage=advantageBefore===winner?winner:null;
        message=`${winner==='player'?'我方':'对方'}施加${pressure}点句压，${target==='player'?'我方':'对方'}句势剩余${slotAfter}。`;
      }
    }
  }
  next.last={round:Math.max(1,Math.floor(Number(round)||1)),playerChain:p,enemyChain:e,winner,target,
    basePressure,pressure,slotBefore,slotAfter,burst,advantageBefore,advantageAfter:next.advantage,
    multipliers,message};
  return next;
}
function syncMomentumAliases(battleState){
  if(!battleState) return null;
  battleState.momentum=normalizeMomentum(battleState.momentum,battleState.round);
  battleState.phase513=battleState.momentum.phase;
  battleState.lastClash=battleState.momentum.last;
  return battleState.momentum;
}

/* ===== 战斗状态与流程（与2.0一致） ===== */
let state=null;
function log(html){ $('#log').innerHTML = `<p>${html}</p>` + $('#log').innerHTML; if(state){ state.netlog=state.netlog||[]; state.netlog.unshift(html); if(state.netlog.length>80)state.netlog.length=80; } }
function selectedCards(){ return state ? state.player.hand.filter(c=>state.selected.includes(c.id)) : []; }
function isCompletePoem(cards){
  if(cards.length===0) return false;
  const first = cards[0];
  const samePoem = cards.every(c=>c.poem===first.poem && c.poet===first.poet);
  const nums = cards.map(c=>c.lineNo).sort((a,b)=>a-b);
  return samePoem && cards.length===first.maxLine && nums.every((n,i)=>n===i+1);
}
function sortedPoem(cards){ return [...cards].sort((a,b)=>a.lineNo-b.lineNo); }
function findColorChain(cards){
  if(cards.length<=1) return cards;
  if(isCompletePoem(cards)){
    const ordered = sortedPoem(cards);
    if(ordered.every((c,i)=> i===ordered.length-1 || canConnect(c, ordered[i+1]))) return ordered;
  }
  let result = null;
  function dfs(path, rest){
    if(result) return;
    if(rest.length===0){ result = path; return; }
    const last = path[path.length-1];
    for(let i=0;i<rest.length;i++){
      if(canConnect(last, rest[i])) dfs([...path, rest[i]], [...rest.slice(0,i), ...rest.slice(i+1)]);
    }
  }
  for(let i=0;i<cards.length;i++) dfs([cards[i]], [...cards.slice(0,i), ...cards.slice(i+1)]);
  return result;
}
function analyzeCards(cards){
  if(cards.length===0) return {ok:false,cards,message:'未选择'};
  if(cards.length>CHAIN_CAP) return {ok:false,cards,message:`连携上限${CHAIN_CAP}张：一次最多打出${CHAIN_CAP}张牌。`};
  const ordered = findColorChain(cards);
  if(!ordered) return {ok:false,cards,message:'连携失败：选中的牌无法按「可接色 → 自身色」连成一条链。'};
  const complete = isCompletePoem(ordered);
  const chain = ordered.map(c=>c.color).join(' → ');
  return {ok:true,cards:ordered,complete,message: complete ? `整诗！颜色链：${chain}` : cards.length>1 ? `连携成立：${chain}` : `单句出牌：${cards[0].color}`};
}
function analyzeSelection(){ return analyzeCards(selectedCards()); }
function playCards(actor, cards){
  actor.played = cards;
  cards.forEach(c=>{ actor.hand = actor.hand.filter(x=>x.id!==c.id); actor.grave.push(c); });
}
function verseList(cards){ return cards.map(c=>`<span class="verseLog">${c.verse}</span>`).join(' → '); }

/* ===== 诗稿：跨轮保留凑句进度，所有爆发都从“把同一首诗写完整”产生 ===== */
function ensureManuscript(actor, card){
  actor.manuscripts=actor.manuscripts||{};
  const title=card&&card.poem;
  if(!title) return null;
  if(!actor.manuscripts[title]) actor.manuscripts[title]={
    title,tags:(card.tags||[]).slice(),lines:[],max:Number(card.maxLine)||4,
    third:false,complete:false,jiaTriggered:false
  };
  return actor.manuscripts[title];
}
function manuscriptLineCount(actor, poem){
  const rec=actor&&actor.manuscripts&&actor.manuscripts[poem];
  return rec&&Array.isArray(rec.lines)?rec.lines.length:0;
}
function manuscriptTotal(actor){
  return Object.values((actor&&actor.manuscripts)||{}).reduce((sum,rec)=>sum+(Array.isArray(rec.lines)?rec.lines.length:0),0);
}
function fetchMissingLine(actor, card, amount=1){
  const rec=ensureManuscript(actor,card); if(!rec) return [];
  const got=[]; const cap=handCapOf(actor);
  const inHand=new Set(actor.hand.filter(c=>c.poem===card.poem).map(c=>c.lineNo));
  const missing=new Set(Array.from({length:rec.max},(_,i)=>i+1).filter(n=>!rec.lines.includes(n)&&!inHand.has(n)));
  while(got.length<amount&&actor.hand.length<cap&&missing.size){
    const idx=actor.deck.findIndex(c=>c.poem===card.poem&&missing.has(c.lineNo));
    if(idx<0) break;
    const found=actor.deck.splice(idx,1)[0]; actor.hand.push(found); got.push(found); missing.delete(found.lineNo);
  }
  return got;
}
function recordManuscriptLine(actor,target,card,ctx={}){
  const rec=ensureManuscript(actor,card); if(!rec) return {added:false,record:null};
  const before=rec.lines.length;
  if(rec.lines.includes(card.lineNo)) return {added:false,record:rec,before,after:before};
  rec.lines.push(card.lineNo); rec.lines.sort((a,b)=>a-b);
  const after=rec.lines.length; const events=[];

  const roundKey=String(ctx.round||1);
  actor.formFlags=actor.formFlags||{};
  if(actor.formStyle==='rush'&&ctx.chainLen>=2&&ctx.chainLen<=3&&actor.formFlags.rushRound!==roundKey){
    actor.formFlags.rushRound=roundKey;
    events.push({kind:'form',text:`疾吟 → ${applyOp(actor,target,{type:'attack',value:1},{...ctx,noChainScale:true})}`});
  }else if(actor.formStyle==='steady'&&actor.formFlags.steadyRound!==roundKey){
    actor.formFlags.steadyRound=roundKey;
    const old=actor.armor; actor.armor=Math.min(ARMOR_CAP,actor.armor+1);
    events.push({kind:'form',text:`守章 → 护势+${actor.armor-old}`});
  }
  if(actor.formStyle==='scholar'&&!actor.formFlags.scholarGame&&after===2){
    actor.formFlags.scholarGame=true;
    events.push({kind:'form',text:`推敲 → ${applyOp(actor,target,{type:'draw',value:1},{...ctx,noChainScale:true})}`});
  }
  if(actor.poet==='贾岛'&&after===2&&!rec.jiaTriggered){
    rec.jiaTriggered=true;
    const got=fetchMissingLine(actor,card,1);
    events.push({kind:'poet',text:`苦吟推敲 → 提前寻来${got.length}句`});
  }
  if(after===3&&!rec.third){
    rec.third=true;
    const got=fetchMissingLine(actor,card,1);
    events.push({kind:'third',text:got.length?`三句引章 → 将第${got[0].lineNo}句收入手中`:'三句引章 → 缺句不在诗囊或手牌已满'});
  }
  const completed=!rec.complete&&after>=rec.max;
  if(completed) rec.complete=true;
  return {added:true,record:rec,before,after,completed,events};
}

function poemCardsForCinematic(actor,card0,currentCards){
  const byLine=new Map();
  [...(actor.grave||[]),...(actor.hand||[]),...(actor.deck||[]),...(currentCards||[])].forEach(c=>{
    if(c.poem===card0.poem&&!byLine.has(c.lineNo)) byLine.set(c.lineNo,c);
  });
  return [...byLine.values()].sort((a,b)=>a.lineNo-b.lineNo).slice(0,card0.maxLine||4);
}
function resolveChapter(actor,target,card0,ctx,currentCards,perfect=false){
  actor.fullDone=actor.fullDone||[];
  if(actor.fullDone.some(p=>p.title===card0.poem)) return false;
  const resoHit=Boolean(card0.resonanceTag&&actor.fullDone.some(p=>p.title!==card0.poem&&(p.tags||[]).includes(card0.resonanceTag)));
  const cineCards=poemCardsForCinematic(actor,card0,currentCards);
  poemCinematic(cineCards.length?cineCards:[card0],card0.fullName||'成章',actor,resoHit?card0.resonanceTag:null);
  const parts=[]; let opIndex=0;
  for(const op of (card0.fullOps||[])){
    const adjusted=actor.poet==='王维'&&opIndex===0?{type:op.type,value:(Number(op.value)||0)+1}:op;
    parts.push(applyOp(actor,target,adjusted,{...ctx,card:card0,big:true,noChainScale:true})); opIndex++;
  }
  if(actor.poet==='王维'&&(card0.fullOps||[]).length) pasFX(actor,'辋川心印');
  burstFX(target);
  log(`<b>成章：《${card0.poem}》「${card0.fullName||'整诗成章'}」</b>${perfect?'〔一气呵成〕':''} → ${parts.join('，')||'—'}`);
  if(resoHit&&card0.resonanceOps){
    resoFX(actor,'共鸣 · '+card0.resonanceTag);
    const rparts=(card0.resonanceOps||[]).map(op=>applyOp(actor,target,op,{...ctx,card:card0,big:true,noChainScale:true}));
    log(`<b>✦ 共鸣·${card0.resonanceTag}</b> → ${rparts.join('，')}`);
  }
  if(perfect) actor.perfectPoems=(Number(actor.perfectPoems)||0)+1;
  if(actor.poet==='杜甫'){
    const oldArmor=actor.armor,oldHeart=actor.heart;
    actor.armor=Math.min(ARMOR_CAP,actor.armor+2); actor.heart=Math.min(actor.maxHeart||HEART_MAX,actor.heart+1);
    pasFX(actor,'沉郁顿挫');
    log(`　〖沉郁顿挫〗成章 → 护势+${actor.armor-oldArmor}，文心+${actor.heart-oldHeart}`);
  }
  actor.fullDone.push({title:card0.poem,tags:(card0.tags||[]).slice(),round:ctx.round||1,perfect:Boolean(perfect)});
  return true;
}

/* ===== 效果结算（内容层词表；攻/防/抽三种与2.0逐字同义） ===== */
function applyOp(actor, target, op, ctx={}){
  const v=Number(op.value)||0;
  const offensiveOptions={advantage:Boolean(ctx.advantage),stage:ctx.stage||'opening'};
  switch(op.type){
    case 'attack': {
      const dealt=offensiveValue('attack',v,ctx);
      const r=damage(target,dealt); flashHit(target); slashFX(target,ctx.big); floatFX(target,'-'+r.heartLost+' 文心','dmg'+(ctx.big?' big':''));
      return `锋${dealt}（护势抵消${r.blocked}/文心-${r.heartLost}${ctx.noChainScale?'':`，连携×${chainMultiplier(ctx.chainLen||1,offensiveOptions)}`}）`;
    }
    case 'defense': {
      const dv = Math.ceil(v/2);
      const before=actor.armor;
      actor.armor=Math.min(ARMOR_CAP, actor.armor+dv);
      const got=actor.armor-before;
      shieldFX(actor); floatFX(actor,'+'+got+' 护','def'+(ctx.big?' big':''));
      return `守${got}`+(got<dv?`（护势已达上限${ARMOR_CAP}）`:'');
    }
    case 'shred': {
      const amount=v;
      const s=Math.min(target.armor, amount); target.armor-=s;
      shredFX(target); floatFX(target,'-'+s+' 甲','def');
      return `削势${s}（击碎护势）`;
    }
    case 'draw': { const n=draw(actor,v); drawFX(actor,n); floatFX(actor,'+'+n+' 观句','draw'); if(n<v && actor.hand.length>=handCapOf(actor)) floatFX(actor,'手满','draw'); return `观句${n}`+(n<v&&actor.hand.length>=handCapOf(actor)?'（手满）':''); }
    case 'pierce': {
      /* 破是稳定的穿甲工具，不吃连携倍率；长链价值由句势与成章承担。 */
      const amount=v;
      if(!Number.isFinite(target.heart)) target.heart=HEART_MAX;
      const lost=Math.min(target.heart,amount); target.heart-=lost;
      target.damageTaken=(Number(target.damageTaken)||0)+lost;
      flashHit(target); pierceFX(target); floatFX(target,'-'+lost+' 文心','pierce'+(ctx.big?' big':''));
      return `破${lost}（无视护势直伤文心）`;
    }
    case 'mend': {
      const n=Math.min(v, actor.grave.length - (ctx.keepPlayed? (actor.played||[]).length : 0), actor.grave.length);
      const take=Math.max(0,n);
      const back=actor.grave.splice(0, take);
      actor.deck.push(...back);
      if(!Number.isFinite(actor.heart)) actor.heart=HEART_MAX;
      if(!Number.isFinite(actor.maxHeart)) actor.maxHeart=HEART_MAX;
      const sustain=ctx.sustain||(ctx.sustain={healingRemaining:1});
      const healed=Math.min(actor.maxHeart-actor.heart,Math.ceil(take/2),Math.max(0,Number(sustain.healingRemaining)||0));
      actor.heart+=healed;
      sustain.healingRemaining=Math.max(0,(Number(sustain.healingRemaining)||0)-healed);
      mendFX(actor,take); floatFX(actor,'+'+take+' 归卷 / +'+healed+' 文心','mend');
      return `回句${take}（回诗囊底，文心+${healed}）`;
    }
    case 'seek': {
      const got=ctx.card?fetchMissingLine(actor,ctx.card,v):[];
      seekFX(actor); floatFX(actor,'+'+got.length+' 寻句','seek');
      return `寻句${got.length}（检索《${ctx.card?ctx.card.poem:''}》尚未写入诗稿的句）`;
    }
    case 'chainatk': {
      const total=offensiveValue('chainatk',v,ctx);
      const r=damage(target,total); flashHit(target); chainFX(target,ctx.chainLen||1); slashFX(target,true); floatFX(target,'-'+r.heartLost+' 文心','dmg'+(ctx.big?' big':''));
      return ctx.noChainScale
        ? `连势${v}（追加值不再乘连携；护势抵消${r.blocked}/文心-${r.heartLost}）`
        : `连势：${ctx.chainLen}句×${v}=${total}（不再叠乘连携倍率；护势抵消${r.blocked}/文心-${r.heartLost}）`;
    }
  }
  return '';
}
function resolveCards(actor, target, cards, roundContext={}){
  let ana = analyzeCards(cards); if(!ana.ok) return;
  const ctx={...roundContext,chainLen:ana.cards.length,keepPlayed:true,
    sustain:roundContext.sustain||{healingRemaining:1}};
  log(`<b>${actor.name}</b>打出：${verseList(ana.cards)}（${ana.message}）`);
  const completed=[];
  for(const c of ana.cards){
    const txt=applyOp(actor, target, {type:c.type, value:c.value}, {...ctx, card:c});
    log(`　${c.verse} → ${txt}`);
    const progress=recordManuscriptLine(actor,target,c,ctx);
    if(progress.added){
      log(`　诗稿《${c.poem}》：${progress.after}/${progress.record.max}句`);
      for(const event of progress.events||[]){
        if(event.kind==='poet') pasFX(actor,POET_PASSIVE[actor.poet]?POET_PASSIVE[actor.poet].name:'诗人绝艺');
        log(`　　${event.text}`);
      }
      if(progress.completed) completed.push(c);
    }
  }
  /* 诗人绝艺的触发点也围绕连接质量。 */
  const PAS=POET_PASSIVE[actor.poet];
  if(PAS){
    if(actor.poet==='李白' && ana.cards.length>=CHAIN_CAP && !actor.formFlags.liFourGame){
      actor.formFlags.liFourGame=true;
      pasFX(actor, PAS.name);
      log(`　〖${PAS.name}〗本局首次四句连携 → ${applyOp(actor,target,{type:'attack',value:1},{...ctx,noChainScale:true})}`);
    }
    if(actor.poet==='高适' && ana.cards.length>=2 && roundContext.clashWinner===roundContext.side){
      pasFX(actor, PAS.name);
      log(`　〖${PAS.name}〗以至少两句赢下对抗 → ${applyOp(actor,target,{type:'pierce',value:1},{...ctx,noChainScale:true})}`);
    }
    if(actor.poet==='白居易' && new Set(ana.cards.map(c=>c.poet+'|'+c.poem)).size>=2){
      pasFX(actor, PAS.name);
      log(`　〖${PAS.name}〗跨诗连携 → ${applyOp(actor,target,{type:'draw',value:1},{...ctx,noChainScale:true})}`);
    }
  }
  const perfectPoem=ana.complete?ana.cards[0].poem:null;
  for(const c of completed) resolveChapter(actor,target,c,ctx,ana.cards,Boolean(perfectPoem===c.poem));
}
function isDefeated(player){ return Boolean(player)&&Number(player.heart)<=0; }
function directOutcome(player,enemy){
  const pDead=isDefeated(player),eDead=isDefeated(enemy);
  const pChapter=(player.fullDone||[]).length>=CHAPTER_WIN_COUNT;
  const eChapter=(enemy.fullDone||[]).length>=CHAPTER_WIN_COUNT;
  if(!(pDead||eDead||pChapter||eChapter)) return null;
  if((pDead&&eDead)||(pChapter&&eChapter)){
    const delta=(Number(player.heart)||0)-(Number(enemy.heart)||0);
    return {outcome:delta===0?'draw':delta>0?'win':'lose',byChapter:pChapter||eChapter};
  }
  return {outcome:(eDead||pChapter)?'win':'lose',byChapter:pChapter||eChapter};
}
function checkEnd(){
  const direct=directOutcome(state.player,state.enemy);
  if(direct){
    state.over=true;
    state.outcome=direct.outcome;
    const byChapter=direct.byChapter;
    state.result=state.outcome==='draw'?'双方同时达成终局条件且文心相同，平局。'
      : state.outcome==='win'?(byChapter?'我方率先成就双章，胜利！':'对方文心归零，我方胜利！')
      :(byChapter?'对方率先成就双章，我方落败。':'我方文心归零，对方胜利。');
    log(`<b>${state.result}</b>`);
    showEndOverlay();
    return true;
  }
  return false;
}

function roundLimitMetrics(player,enemy,momentum,side){
  const m=normalizeMomentum(momentum,ROUND_LIMIT);
  return {
    chapters:(player.fullDone||[]).length,
    manuscript:manuscriptTotal(player),
    breaks:Number(m.breaks[side])||0,
    damageDealt:Number(enemy.damageTaken)||0,
    heart:Number(player.heart)||0,
    verseSlot:Number(m.slots[side])||0,
    armor:Number(player.armor)||0
  };
}
function compareRoundLimitMetrics(left,right){
  for(const key of ['chapters','heart','breaks','damageDealt','manuscript','verseSlot','armor']){
    const delta=(Number(left[key])||0)-(Number(right[key])||0);
    if(delta!==0) return delta>0?1:-1;
  }
  return 0;
}
function determineRoundLimitOutcome(player,enemy,momentum){
  const playerMetrics=roundLimitMetrics(player,enemy,momentum,'player');
  const enemyMetrics=roundLimitMetrics(enemy,player,momentum,'enemy');
  const comparison=compareRoundLimitMetrics(playerMetrics,enemyMetrics);
  return {outcome:comparison===0?'draw':comparison>0?'win':'lose',player:playerMetrics,enemy:enemyMetrics};
}
function finishByRoundLimit(battleState=state){
  if(!battleState||battleState.over||Number(battleState.round)<ROUND_LIMIT) return false;
  const judged=determineRoundLimitOutcome(battleState.player,battleState.enemy,battleState.momentum);
  battleState.over=true; battleState.outcome=judged.outcome; battleState.timedResult=judged;
  battleState.result=judged.outcome==='draw'
    ? `六轮终局：双方成章、文心、吟破与诗稿进度完全相同，平局。`
    : `六轮终局：${judged.outcome==='win'?'我方':'对方'}按成章→文心→吟破→伤害→诗稿进度判定胜利。`;
  if(battleState===state){ log(`<b>${battleState.result}</b>`); showEndOverlay(); }
  return true;
}
function toggleSelect(id){
  if(!state||state.over) return;
  if(NET.on){ if(state.player.submitted||NET.pending||state.revealing)return; }
  else { if(state.turn!=='player')return; }
  const i=state.selected.indexOf(id);
  const card=state.player.hand.find(c=>c.id===id);
  if(i>=0){ state.selected.splice(i,1); Sfx.unpick(); }
  else{
    if(state.selected.length>=CHAIN_CAP){ toast(`连携上限${CHAIN_CAP}张`); return; }
    state.selected.push(id); if(card) Sfx.pluck(card.color);
  }
  render();
}
function playerPlay(){
  const ana = analyzeSelection();
  if(!ana.ok){ $('#message').textContent=ana.message; toast(ana.message); return; }
  if(NET.on){
    if(state.player.submitted||NET.pending||state.revealing) return;
    Sfx.play(ana.cards.length);
    if(NET.host){ submitSide(state.player, ana.cards); state.selected=[]; render(); maybeResolve(); }
    else { NET.send({type:'submit', ids: state.selected.slice()}); NET.pending=true; render(); }
    return;
  }
  const els=$$('#hand .card.selected');
  Sfx.play(ana.cards.length);
  flyFX(els, $('#playerPlayed'), ()=>{
    playCards(state.player, ana.cards); state.selected=[]; render();
    setTimeout(()=>{ enemyTurn(); }, 450);
  });
}
function longestColorChain(cards, limit=4){
  let best = [];
  function dfs(path, rest){
    if(path.length > best.length) best = path;
    if(path.length >= limit) return;
    const last = path[path.length-1];
    for(let i=0;i<rest.length;i++){ if(canConnect(last, rest[i])) dfs([...path, rest[i]], [...rest.slice(0,i), ...rest.slice(i+1)]); }
  }
  for(let i=0;i<cards.length;i++) dfs([cards[i]], [...cards.slice(0,i), ...cards.slice(i+1)]);
  return best;
}
/* 智将AI：整诗优先 → 链枚举打分（新词表估价） → 斩杀检测 */
function aiVal(c){
  switch(c.type){
    case 'attack': return c.value;
    case 'pierce': return c.value*1.2;
    case 'defense': return c.value*0.95;
    case 'draw': return c.value*0.8;
    case 'mend': return c.value*1.35;
    case 'seek': return c.value*1.6;
    case 'chainatk': return c.value*2.2;
    case 'shred': return c.value*0.45;
    default: return c.value;
  }
}
function aiAtk(c, len){ return c.type==='attack'?c.value : c.type==='pierce'?c.value : c.type==='chainatk'?c.value*len : 0; }
function enemyChoose(){
  const me=state.enemy, foe=state.player;
  const h = [...me.hand];
  if(!h.length) return [];
  /* 枚举可行链；AI把“新增诗稿、三句引章、四句成章”放在单卡收益之前。 */
  const chains=[]; let nodes=0;
  (function dfs(path, rest){
    if(nodes>7000) return; nodes++;
    if(path.length) chains.push(path);
    if(path.length>=CHAIN_CAP) return;
    const last=path[path.length-1];
    for(let i=0;i<rest.length;i++){
      if(!path.length || canConnect(last, rest[i])) dfs([...path, rest[i]], [...rest.slice(0,i), ...rest.slice(i+1)]);
    }
  })([], h);
  const foeLife=(Number(foe.heart)||HEART_MAX)+foe.armor;
  const myLife=Number(me.heart)||HEART_MAX;
  const opponentChain=(foe.played||[]).length;
  let best=null, bestScore=-1e9;
  const lateGame = battleStage(state.round)==='endgame';
  for(const ch of chains){
    let atk=0;
    const netPressure=Math.max(0,chainPressure(ch.length)-chainPressure(opponentChain));
    let score=ch.length*0.6+netPressure*1.5;
    const projected={};
    for(const c of ch){
      score+=aiVal(c); atk+=aiAtk(c, ch.length);
      const rec=me.manuscripts&&me.manuscripts[c.poem];
      if(!projected[c.poem]) projected[c.poem]=new Set((rec&&rec.lines)||[]);
      const before=projected[c.poem].size; projected[c.poem].add(c.lineNo);
      if(projected[c.poem].size>before) score+=4;
      if(myLife<7 && (c.type==='defense'||c.type==='mend')) score+=c.value*0.35;
      if(lateGame && (c.type==='defense'||c.type==='mend')) score-=c.value*0.8;
      if(c.type==='seek') score+=1.4;
      if(c.type==='shred') score += foe.armor>0 ? Math.min(c.value,foe.armor)*0.7 : -c.value*0.3;
    }
    for(const [poem,lines] of Object.entries(projected)){
      const old=manuscriptLineCount(me,poem);
      if(old<2&&lines.size>=2) score+=2;
      if(old<3&&lines.size>=3) score+=12;
      if(old<4&&lines.size>=4) score+=60;
    }
    if(isCompletePoem(ch)) score+=12;
    if(me.hand.length>=handCapOf(me)) score+=ch.length*1.2;
    if(me.poet==='李白' && ch.length>=CHAIN_CAP) score+=1.8;
    if(me.poet==='白居易' && new Set(ch.map(c=>c.poet+'|'+c.poem)).size>=2) score+=1.1;
    if(me.poet==='高适' && ch.length>opponentChain&&ch.length>=2) score+=1.0;
    if((state.momentum&&state.momentum.advantage)==='enemy') score+=atk*0.9;
    if(lateGame) score+=atk*1.25;
    if(atk>=foeLife) score+=200;
    if(score>bestScore){ bestScore=score; best=ch; }
  }
  if(best && best.length) return best;
  return [h.sort((a,b)=>aiVal(b)-aiVal(a))[0]].filter(Boolean);
}
function enemyTurn(){
  if(checkEnd()) { render(); return; }
  state.turn='enemy'; $('#enemyAction').textContent='思考中…'; render();
  setTimeout(()=>{
    const chosen = enemyChoose(); playCards(state.enemy, chosen); $('#enemyAction').textContent=''; render();
    setTimeout(()=>roundResolve(), 850);
  }, 1100);
}
function resolveDuelRound(battleState=state){
  if(!battleState) return null;
  const current=syncMomentumAliases(battleState);
  const playerCards=(battleState.player.played||[]).slice();
  const enemyCards=(battleState.enemy.played||[]).slice();
  const activeAdvantage=current.advantage;
  const playerDamageBefore=Number(battleState.enemy.damageTaken)||0;
  const enemyDamageBefore=Number(battleState.player.damageTaken)||0;
  battleState.momentum=resolveVerseClash(current,playerCards.length,enemyCards.length,battleState.round);
  syncMomentumAliases(battleState);
  log(`<b>句势对抗：</b>${battleState.momentum.last.message}`);

  const clashWinner=battleState.momentum.last&&battleState.momentum.last.winner;
  const playerContext={side:'player',round:battleState.round,clashWinner,advantage:activeAdvantage==='player',stage:current.stage};
  const enemyContext={side:'enemy',round:battleState.round,clashWinner,advantage:activeAdvantage==='enemy',stage:current.stage};
  /* 优势方只决定表现/结算顺序；双方已提交的句链都必须结算，再统一判定终局。 */
  if(activeAdvantage==='enemy'){
    resolveCards(battleState.enemy,battleState.player,enemyCards,enemyContext);
    resolveCards(battleState.player,battleState.enemy,playerCards,playerContext);
  }else if(activeAdvantage==='player'){
    resolveCards(battleState.player,battleState.enemy,playerCards,playerContext);
    resolveCards(battleState.enemy,battleState.player,enemyCards,enemyContext);
  }else{
    resolveCards(battleState.player,battleState.enemy,playerCards,playerContext);
    resolveCards(battleState.enemy,battleState.player,enemyCards,enemyContext);
  }
  const last=battleState.momentum.last;
  last.heartDamage={
    player:Math.max(0,(Number(battleState.enemy.damageTaken)||0)-playerDamageBefore),
    enemy:Math.max(0,(Number(battleState.player.damageTaken)||0)-enemyDamageBefore)
  };
  last.breaksAfter={...battleState.momentum.breaks};
  battleState.lastClash=last;
  return last;
}
function roundResolve(){
  resolveDuelRound(state);
  state.player.played=[]; state.enemy.played=[];
  if(checkEnd()){ render(); return; }
  if(finishByRoundLimit(state)){ render(); return; }
  setTimeout(nextRound, 900);
}
function nextRound(){
  state.round++;
  if(state.momentum){ state.momentum=refillMomentumSlots(state.momentum,state.round); syncMomentumAliases(state); }
  const p=draw(state.player, state.player.stats.drawPerTurn), e=draw(state.enemy, state.enemy.stats.drawPerTurn);
  Sfx.draw();
  log(`<b>第${state.round}轮</b>：我方抽${p}张，对方抽${e}张。`);
  if(checkEnd()){ render(); return; }
  state.turn='player'; render();
}
function passTurn(){
  if(state&&state.player&&state.player.hand&&state.player.hand.length){
    toast('有句可吟：本轮必须至少打出1句。');
    return;
  }
  if(NET.on){
    if(!state||state.over||state.player.submitted||NET.pending||state.revealing)return;
    if(NET.host){ submitPass(state.player); state.selected=[]; render(); maybeResolve(); }
    else { NET.send({type:'pass'}); NET.pending=true; state.selected=[]; render(); }
    return;
  }
  state.player.played=[]; state.selected=[]; enemyTurn();
}

/* ===== 构筑状态（选将+藏诗阁） ===== */
const BUILD_STORAGE_KEY='诗战5.17构筑v1';
const LEGACY_BUILD_STORAGE_KEYS=Object.freeze(['诗战5.16构筑v1','诗战5.15构筑v1','诗战5.13构筑v2']);
let build = { poet:null, heroId:null, alloc:{initHand:0,drawPerTurn:0,maxPoems:0,handCap:0}, picked:{} };
try{
  let b=null;
  for(const key of [BUILD_STORAGE_KEY,...LEGACY_BUILD_STORAGE_KEYS]){
    b=JSON.parse(localStorage.getItem(key)||'null');
    if(b&&b.poet&&config[b.poet]){
      build=Object.assign(build,b,{alloc:{initHand:0,drawPerTurn:0,maxPoems:0,handCap:0}});
      if(key!==BUILD_STORAGE_KEY) localStorage.setItem(BUILD_STORAGE_KEY,JSON.stringify(build));
      break;
    }
  }
}catch(e){}
function saveBuild(){ try{ localStorage.setItem(BUILD_STORAGE_KEY, JSON.stringify(build)); }catch(e){} }
function currentHero(){ const list=heroesFor(build.poet); return list.find(h=>h.id===build.heroId) || list[0] || null; }
function heroStats(){
  return {...DEF_STATS};
}
function heroPointsUsed(){ return 0; }
function heroPointsLeft(){ return 0; }
function pickedTitles(){ return (build.picked[build.poet]||[]).slice(); }
function setPicked(arr){ build.picked[build.poet]=arr; saveBuild(); }
const MIN_POEMS = DECK_POEMS;
function validCurrentBuild(){
  const t=pickedTitles();
  return build.poet && new Set(t).size===DECK_POEMS && t.length===DECK_POEMS;
}

/* ===== 对局启动 ===== */
function startSoloGame(){
  hideEndOverlay();
  if(!validCurrentBuild()){ toast('请先在藏诗阁选择恰好4首诗（16张）'); Pages.show('deck'); return; }
  const poets=Object.keys(config).filter(p=>p!==build.poet);
  const ePoet=poets[Math.floor(Math.random()*poets.length)]||build.poet;
  const eList=heroesFor(ePoet);
  const eHero=eList[Math.floor(Math.random()*eList.length)]||null;
  const eStats={...DEF_STATS, ...(eHero?eHero.base:{})};
  const eTitles=autoPick(ePoet, eStats.maxPoems, eStats);
  state={player:newPlayer('我方', build.poet, pickedTitles(), heroStats(), build.heroId||build.poet),
         enemy:newPlayer('对方', ePoet, eTitles, eStats, eHero&&eHero.id),
         round:1, turn:'player', selected:[], over:false, result:'', outcome:'', netlog:[],
         momentum:createMomentumState(1), phase513:'neutral', lastClash:null};
  $('#log').innerHTML='';
  log(`<b>开战：</b>我方【${build.heroId||build.poet}】（起手${state.player.stats.initHand}/回抽${state.player.stats.drawPerTurn}/携${pickedTitles().length}首，牌库${state.player.deck.length}）对阵 <b>${ePoet}</b>（携${eTitles.length}首）。`);
  draw(state.player, state.player.stats.initHand); draw(state.enemy, state.enemy.stats.initHand);
  log(`双方抽起始手牌：我方 ${state.player.stats.initHand} 张、对方 ${state.enemy.stats.initHand} 张。`);
  Pages.show('battle'); render();
}
/* 一键成军：意境重合 + 按英雄形态倾向选诗（快攻带锋、厚重带盾） */
function autoPick(poet, maxN, stats){
  const poems=(config[poet]||{}).poems||[];
  if(!poems.length) return [];
  const cnt={};
  poems.forEach(pm=>pm.tags.forEach(t=>cnt[t]=(cnt[t]||0)+1));
  const st=stats||DEF_STATS;
  const rush=(st.drawPerTurn||2)>=3, slow=(st.drawPerTurn||2)<=1;
  function bias(pm){
    let atk=0, sus=0;
    for(const ln of pm.lines){
      if(ln.type==='attack'||ln.type==='pierce'||ln.type==='chainatk'||ln.type==='shred') atk+=ln.value;
      if(ln.type==='seek') atk+=ln.value*2;   // 快攻=快速凑整诗，寻句是加速器
      if(ln.type==='defense'||ln.type==='mend') sus+=ln.value;
    }
    for(const op of pm.full.ops||[]){
      if(op.type==='attack'||op.type==='pierce'||op.type==='chainatk') atk+=op.value*0.5;
      if(op.type==='defense'||op.type==='mend') sus+=op.value*0.5;
    }
    if(rush) return atk*0.9;   // 快攻不指望共鸣，火力优先
    if(slow) return sus*0.5;
    return 0;
  }
  const scored=poems.map(pm=>{
    let tagTerm=pm.tags.reduce((a,t)=>a+(cnt[t]||0),0) + (pm.full.resonanceTag?1.5:0);
    if(rush) tagTerm*=0.3;   // 快局用不上共鸣，火力优先
    return {t:pm.title, s:tagTerm + bias(pm) + Math.random()*.6};
  });
  scored.sort((a,b)=>b.s-a.s);
  return scored.slice(0, maxN).map(x=>x.t);
}



/* 5.15 规则出口：UI、PeerJS房主结算与回归测试共用同一套纯函数。 */
(function exposePoem513Rules(root){
  const api=Object.freeze({
    version:RULE_VERSION,
    CHAIN_CAP,ARMOR_CAP,HAND_CAP_DEF,HEART_MAX,VERSE_SLOT_MAX,ROUND_LIMIT,
    DECK_POEMS,DECK_SIZE,LIBRARY_POEMS,LIBRARY_SIZE,CHAPTER_WIN_COUNT,
    canConnect,isCompletePoem,sortedPoem,findColorChain,analyzeCards,
    makeDeck,newPlayer,handCapOf,draw,damage,resolveCards,isDefeated,directOutcome,checkEnd,
    ensureManuscript,manuscriptLineCount,manuscriptTotal,fetchMissingLine,
    recordManuscriptLine,resolveChapter,
    battleStage,chainPressure,chainMultiplier,scaleOffense,
    createMomentumState,normalizeMomentum,refillMomentumSlots,resolveVerseClash,syncMomentumAliases,
    resolveDuelRound,roundLimitMetrics,compareRoundLimitMetrics,
    determineRoundLimitOutcome,finishByRoundLimit
  });
  root.POEM513_ENGINE=api;
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
