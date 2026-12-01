/* ===== 牌组构造（引擎级；accept 数据层含 extraAccept） ===== */
POET_PASSIVE['王维'].desc+=' 前三轮每轮首次成功抽牌后额外抽1张，仍受手牌上限限制。';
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
      tags:(poem.tags||[]).slice(), fullName:pf.name, fullOps:clone(pf.ops||[]),
      resonanceTag:pf.resonanceTag||null, resonanceOps:pf.resonanceOps?clone(pf.resonanceOps):null,
      effectText:effLabel(ln.type,ln.value) };
  }));
}
function newPlayer(name, poet, selectedTitles, stats, heroId){
  /* 4.7 轻装锐气：携诗每少于4首一首，开局+4护甲（少带的命换成先手护势） */
  const pc=config[poet]||DEFAULT_CONFIG[poet]||{poems:[]};
  let nP=pc.poems.length;
  if(Array.isArray(selectedTitles)&&selectedTitles.length) nP=pc.poems.filter(p=>selectedTitles.includes(p.title)).length;
  const lightArmor=Math.max(0,(4-nP))*4;
  return {name, poet, hero:heroId||null, stats:stats||{...DEF_STATS}, initialLife:nP*4, titles:pc.poems.filter(p=>!selectedTitles?.length||selectedTitles.includes(p.title)).map(p=>p.title),
    deck:shuffle(makeDeck(poet, selectedTitles)), hand:[], grave:[], armor:lightArmor, played:[], fullDone:[]};
}
function handCapOf(p){ return (p&&p.stats&&p.stats.handCap)||HAND_CAP_DEF; }
function draw(p,n){ let c=0; const cap=handCapOf(p); while(n-- >0 && p.deck.length && p.hand.length<cap){ p.hand.push(p.deck.shift()); c++; }
  if(c>0&&p.poet==='王维'&&state&&state.round<=3&&p.earlyDrawRound!==state.round){p.earlyDrawRound=state.round;if(p.deck.length&&p.hand.length<cap){p.hand.push(p.deck.shift());c++;}}
  return c;
}
function damage(target, amount){
  let left=amount;
  const blocked=Math.min(target.armor,left); target.armor-=blocked; left-=blocked;
  let deckLost=0, handLost=0;
  while(left>0 && target.deck.length){ target.grave.push(target.deck.shift()); left--; deckLost++; }
  while(left>0 && target.hand.length){ target.grave.push(target.hand.shift()); left--; handLost++; }
  return {blocked, deckLost, handLost};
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
  return samePoem && cards.length===first.maxLine && nums[0]===1 && nums[nums.length-1]===first.maxLine;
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

/* ===== 效果结算（内容层词表；攻/防/抽三种与2.0逐字同义） ===== */
function roundBudget(actor){
  if(!actor.effectBudget||actor.effectBudget.round!==state.round)actor.effectBudget={round:state.round,damage:0,mend:0,chainDamage:0};
  return actor.effectBudget;
}
function cappedDamage(actor,target,amount){
  const budget=roundBudget(actor),remaining=Math.max(0,Math.floor(target.initialLife*.6)-budget.damage);
  const result=damage(target,Math.min(amount,target.armor+remaining));
  budget.damage+=result.deckLost+result.handLost;return result;
}
function applyOp(actor, target, op, ctx){
  const v=Number(op.value)||0;
  switch(op.type){
    case 'attack': {
      const r=cappedDamage(actor,target,v); flashHit(target); slashFX(target,ctx.big); floatFX(target,'-'+(r.deckLost+r.handLost),'dmg'+(ctx.big?' big':''));
      return `攻击${v}（挡${r.blocked}/削库${r.deckLost}/削手${r.handLost}）`;
    }
    case 'defense': {
      const dv = v + (actor.poet==='杜甫'&&!ctx.phaseAccent?1:0);   // 沉郁顿挫
      const before=actor.armor;
      actor.armor=Math.min(ARMOR_CAP, actor.armor+dv);
      const got=actor.armor-before;
      shieldFX(actor); floatFX(actor,'+'+got+' 护','def'+(ctx.big?' big':''));
      return `护甲${got}`+(actor.poet==='杜甫'&&!ctx.phaseAccent&&got>0?'〔沉郁+1〕':'')+(got<dv?`（已达上限${ARMOR_CAP}）`:'');
    }
    case 'shred': {
      const s=Math.min(target.armor, v); target.armor-=s;
      shredFX(target); floatFX(target,'-'+s+' 甲','def');
      return `裂甲${s}（击碎护甲）`;
    }
    case 'draw': { const n=draw(actor,v); drawFX(actor,n); floatFX(actor,'+'+n+' 抽','draw'); if(n<v && actor.hand.length>=handCapOf(actor)) floatFX(actor,'手满','draw'); return `抽${n}张`+(n<v&&actor.hand.length>=handCapOf(actor)?'（手满）':''); }
    case 'pierce': {
      const budget=roundBudget(actor);let n=Math.min(v,Math.max(0,Math.floor(target.initialLife*.6)-budget.damage)), lost=0;
      while(n-- >0 && target.deck.length){ target.grave.push(target.deck.shift()); lost++; }
      budget.damage+=lost;flashHit(target); pierceFX(target); floatFX(target,'-'+lost+' 破军','pierce'+(ctx.big?' big':''));
      return `破军${lost}（无视护甲削库）`;
    }
    case 'mend': {
      const budget=roundBudget(actor),limit=ctx.complete?5:2;
      const n=Math.min(v,Math.max(0,limit-budget.mend),actor.grave.length - (ctx.keepPlayed? (actor.played||[]).length : 0), actor.grave.length);
      const take=Math.max(0,n);
      const back=actor.grave.splice(0, take);
      actor.deck.push(...back);budget.mend+=take;
      mendFX(actor,take); floatFX(actor,'+'+take+' 归卷','mend');
      return `归卷${take}（回牌库底）`;
    }
    case 'seek': {
      let got=0;
      const sv = v + (actor.poet==='贾岛'?1:0);   // 苦吟推敲
      const cap=handCapOf(actor);
      if(ctx.card){
        for(let i=0;i<sv && actor.hand.length<cap;i++){
          const idx=actor.deck.findIndex(d=>d.poet===ctx.card.poet && d.poem===ctx.card.poem);
          if(idx>=0){ actor.hand.push(actor.deck.splice(idx,1)[0]); got++; }
        }
      }
      seekFX(actor); floatFX(actor,'+'+got+' 寻句','seek');
      return `寻句${got}（检索《${ctx.card?ctx.card.poem:''}》）`+(actor.poet==='贾岛'?'〔苦吟+1〕':'');
    }
    case 'chainatk': {
      const budget=roundBudget(actor),raw=(ctx.complete?(ctx.chainLen||1):Math.min(2,ctx.chainLen||1))*v;
      const total=ctx.complete?raw:Math.min(raw,Math.max(0,3-budget.chainDamage));if(!ctx.complete)budget.chainDamage+=total;
      const r=cappedDamage(actor,target,total); flashHit(target); chainFX(target,ctx.chainLen||1); slashFX(target,true); floatFX(target,'-'+(r.deckLost+r.handLost)+' 势','dmg'+(ctx.big?' big':''));
      return `势：本次攻击${total}${ctx.complete?'〔整诗倍率〕':'〔散链限额〕'}（挡${r.blocked}/削库${r.deckLost}/削手${r.handLost}）`;
    }
  }
  return '';
}
function resolveCards(actor, target, cards){
  let ana = analyzeCards(cards); if(!ana.ok) return;
  const ctx={chainLen:ana.cards.length, keepPlayed:true,complete:ana.complete};
  log(`<b>${actor.name}</b>打出：${verseList(ana.cards)}（${ana.message}）`);
  for(const c of ana.cards){
    const txt=applyOp(actor, target, {type:c.type, value:c.value}, {...ctx, card:c});
    log(`　${c.verse} → ${txt}`);
    const budget=roundBudget(actor);
    if(!budget.phasePoem && Poetry65Clock.match(c,state.round)){
      const {role,phase}=Poetry65.poems[c.poet][c.poem];
      budget.phasePoem=c.poem;
      actor.phaseHits=(actor.phaseHits||0)+1;
      actor.phaseHistory=actor.phaseHistory||{};
      actor.phaseHistory[phase]=(actor.phaseHistory[phase]||0)+1;
      const result=applyOp(actor,target,{type:Poetry65Clock.effect[role],value:1},{...ctx,card:c,phaseAccent:true});
      log('　应时 · '+phase+'期《'+c.poem+'》 → '+result);
    }
  }
  /* —— 4.5 诗人绝艺（连携触发类） —— */
  const PAS=POET_PASSIVE[actor.poet];
  if(PAS){
    if(actor.poet==='李白' && ana.cards.length>=CHAIN_CAP){
      pasFX(actor, PAS.name);
      log(`　〖${PAS.name}〗满${CHAIN_CAP}张连携 → ${applyOp(actor,target,{type:'attack',value:2},{...ctx})}`);
    }
    if(actor.poet==='高适' && ana.cards.length>=2 && ana.cards.some(c=>c.type==='attack'||c.type==='chainatk')){
      pasFX(actor, PAS.name);
      log(`　〖${PAS.name}〗攻击连携 → ${applyOp(actor,target,{type:'pierce',value:1},{...ctx})}`);
    }
    if(actor.poet==='白居易' && new Set(ana.cards.map(c=>c.poet+'|'+c.poem)).size>=2){
      pasFX(actor, PAS.name);
      log(`　〖${PAS.name}〗跨诗连携 → ${applyOp(actor,target,{type:'draw',value:1},{...ctx})}`);
    }
  }
  if(ana.complete){
    const card0 = ana.cards[0];
    const fullName = card0.fullName || '整诗爆发';
    const encored = (actor.fullDone||[]).some(p=>p.title===card0.poem);   // 4.6：绝技一局一次
    if(encored){
      log(`<b>《${card0.poem}》已咏过</b>——四句效果照常，绝技一局只惊艳一次。`);
    }else{
    let resoHit = false;
    if(card0.resonanceTag){
      resoHit = (actor.fullDone||[]).some(p=>p.title!==card0.poem && (p.tags||[]).includes(card0.resonanceTag));
    }
    poemCinematic(ana.cards, fullName, actor, resoHit ? card0.resonanceTag : null);
    const parts=[];
    const wwBonus = actor.poet==='王维' ? 1 : 0;   // 辋川心印：绝技每项+1
    if(wwBonus) pasFX(actor, '辋川心印');
    for(const op of (card0.fullOps||[])) parts.push(applyOp(actor, target, wwBonus?{type:op.type,value:(Number(op.value)||0)+wwBonus}:op, {...ctx, card:card0, big:true}));
    burstFX(target);
    log(`<b>整诗爆发：《${card0.poem}》「${fullName}」</b>${wwBonus?'〔辋川心印·每项+1〕':''} → ${parts.join('，')||'—'}`);
    if(resoHit && card0.resonanceOps){
      resoFX(actor, '共鸣 · '+card0.resonanceTag);
      const rparts=[];
      for(const op of card0.resonanceOps) rparts.push(applyOp(actor, target, op, {...ctx, card:card0, big:true}));
      log(`<b>✦ 共鸣·${card0.resonanceTag}</b> → ${rparts.join('，')}`);
    }
    actor.fullDone=actor.fullDone||[];
    actor.fullDone.push({title:card0.poem, tags:card0.tags||[]});
    }
  }
}
function checkEnd(){
  const pDead = state.player.deck.length===0 && state.player.hand.length===0;
  const eDead = state.enemy.deck.length===0 && state.enemy.hand.length===0;
  if(pDead || eDead){
    state.over=true;
    state.outcome = (eDead&&pDead)?'draw':eDead?'win':'lose';
    state.result = state.outcome==='draw' ? '双方同时无牌，平局。' : state.outcome==='win' ? '对方牌库与手牌归零，我方胜利！' : '我方牌库与手牌归零，对方胜利。';
    log(`<b>${state.result}</b>`);
    showEndOverlay();
    return true;
  }
  return false;
}
function toggleSelect(id){
  if(state?.boon?.options.length) return;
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
  if(state?.boon?.options.length) return;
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
  /* 1) 手上已有可打的整诗 → 直接爆发 */
  for(const key of [...new Set(h.map(c=>`${c.poet}|${c.poem}`))]){
    const cards=h.filter(c=>`${c.poet}|${c.poem}`===key);
    if(isCompletePoem(cards)){
      const ordered=sortedPoem(cards);
      if(ordered.every((c,i)=> i===ordered.length-1 || canConnect(c, ordered[i+1]))) return ordered;
    }
  }
  /* 2) 快凑齐的诗（差1~2句且缺句还在自己牌库里）标记为「保护中」 */
  const groups={};
  h.forEach(c=>{ const k=c.poet+'|'+c.poem; (groups[k]=groups[k]||[]).push(c); });
  const protecting=new Set();
  const handFullish = me.hand.length >= handCapOf(me);     // 手牌已满：抽牌被跳过，缺句进不来，此刻护诗=死锁
  for(const k of Object.keys(groups)){
    const g=groups[k], maxLine=g[0].maxLine;
    const missing=maxLine-g.length;
    const doneAlready=(me.fullDone||[]).some(p=>p.title===g[0].poem);
    if(missing>=1 && missing<=2 && !handFullish && !doneAlready){
      const inDeck=me.deck.filter(d=>`${d.poet}|${d.poem}`===k).length;
      if(inDeck>=missing) protecting.add(k);
    }
  }
  /* 3) 枚举可行链并打分 */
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
  const foeLife = foe.deck.length + foe.hand.length + foe.armor;
  const myLife = me.deck.length + me.hand.length;
  let best=null, bestScore=-1e9;
  const lateGame = state.round>9;    // 拖局破解：9轮后进攻权重快速上升（斩拖局尾巴，不缩正常局）
  for(const ch of chains){
    let atk=0, score=ch.length*0.3;
    for(const c of ch){
      score+=aiVal(c); atk+=aiAtk(c, ch.length);
      /* 别拆保护中的整诗组件（除非这条链本身把该诗打完整） */
      const k=c.poet+'|'+c.poem;
      if(protecting.has(k) && !isCompletePoem(ch.filter(x=>`${x.poet}|${x.poem}`===k))) score-=5.5;
      /* 濒死时防御/归卷更值钱 */
      if(myLife<8 && (c.type==='defense'||c.type==='mend')) score+=c.value*0.5;
      /* 14轮后决死心态；16轮后含奶链直接判死（-100），有任何进攻选项就绝不再奶 */
      if(state.round>14 && (c.type==='defense'||c.type==='mend')) score-=c.value*1.0;
      if(state.round>16 && (c.type==='defense'||c.type==='mend')) score-=100;
      /* 凑诗期寻句加分 */
      if(c.type==='seek' && protecting.size) score+=1.2;
      /* 裂甲只在对方有甲时有价值 */
      if(c.type==='shred') score += foe.armor>0 ? Math.min(c.value,foe.armor)*0.7 : -c.value*0.3;
    }
    /* 手满压力：奖励长链清手，腾出抽牌空间 */
    if(me.hand.length>=handCapOf(me)) score+=ch.length*1.2;
    /* 4.5 诗人绝艺的粗略估值 */
    if(me.poet==='李白' && ch.length>=CHAIN_CAP) score+=1.8;
    if(me.poet==='白居易' && new Set(ch.map(c=>c.poet+'|'+c.poem)).size>=2) score+=1.1;
    if(me.poet==='高适' && ch.length>=2 && ch.some(c=>c.type==='attack'||c.type==='chainatk')) score+=1.0;
    if(lateGame) score+=atk*(0.6+Math.min(1.8,(state.round-9)*0.25));
    if(atk>=foeLife) score+=200;
    if(score>bestScore){ bestScore=score; best=ch; }
  }
  if(best && best.length) return best;
  return [h.sort((a,b)=>aiVal(b)-aiVal(a))[0]].filter(Boolean);
}
function enemyTurn(){
  if(state.over) return;
  state.turn='enemy'; $('#enemyAction').textContent='思考中…'; render();
  setTimeout(()=>{
    const chosen = enemyChoose(); playCards(state.enemy, chosen); $('#enemyAction').textContent=''; render();
    setTimeout(()=>roundResolve(), 850);
  }, 1100);
}
function roundResolve(){
  if(state.boon) VerseBoons.remember(state);
  resolveCards(state.player,state.enemy,state.player.played);
  resolveCards(state.enemy,state.player,state.enemy.played);
  state.player.played=[]; state.enemy.played=[];
  if(checkEnd()){ render(); return; }
  setTimeout(nextRound, 900);
}
function nextRound(){
  state.round++;
  const p=draw(state.player, state.player.stats.drawPerTurn), e=draw(state.enemy, state.enemy.stats.drawPerTurn);
  Sfx.draw();
  log(`<b>第${state.round}轮</b>：我方抽${p}张，对方抽${e}张。`);
  if(checkEnd()){ render(); return; }
  if(state.boon) VerseBoons.begin(state);
  state.turn='player'; render();
}
function passTurn(){
  if(state?.boon?.options.length) return;
  if(NET.on){
    if(!state||state.over||state.player.submitted||NET.pending||state.revealing)return;
    if(NET.host){ submitPass(state.player); state.selected=[]; render(); maybeResolve(); }
    else { NET.send({type:'pass'}); NET.pending=true; state.selected=[]; render(); }
    return;
  }
  state.player.played=[]; state.selected=[]; enemyTurn();
}

/* ===== 构筑状态（选将+藏诗阁） ===== */
let build = { poet:null, heroId:null, alloc:{initHand:0,drawPerTurn:0,maxPoems:0,handCap:0}, picked:{} };
try{ const b=JSON.parse(localStorage.getItem('poemfight:6.5:gufeng:build:v1')||'null'); if(b&&b.poet&&config[b.poet]) build=Object.assign(build,b); }catch(e){}
function saveBuild(){ build.alloc={initHand:0,drawPerTurn:0,maxPoems:0,handCap:0}; try{ localStorage.setItem('poemfight:6.5:gufeng:build:v1', JSON.stringify(build)); }catch(e){} }
function currentHero(){ const list=heroesFor(build.poet); return list.find(h=>h.id===build.heroId) || list[0] || null; }
function heroStats(){
  const h=currentHero(); const s={...DEF_STATS};
  if(h) for(const k in h.base) s[k]=h.base[k];
  // 6.3: hero form base values are fixed; legacy allocation is ignored.
  return s;
}
function heroPointsUsed(){ return Object.values(build.alloc).reduce((a,b)=>a+b,0); }
function heroPointsLeft(){ return HERO_POINTS - heroPointsUsed(); }
function pickedTitles(){ return (build.picked[build.poet]||[]).slice(); }
function setPicked(arr){ build.picked[build.poet]=arr; saveBuild(); }
const MIN_POEMS = 4;
function validCurrentBuild(){
  const t=pickedTitles();
  return !!(config[build.poet]?.heroes.some(h=>h.id===build.heroId)&&new Set(t).size===t.length&&t.length>=MIN_POEMS&&t.length<=window.poem64Cap(build.poet,build.heroId)&&t.every(title=>config[build.poet].poems.some(pm=>pm.title===title)));
}

/* ===== 对局启动 ===== */
function startSoloGame(mode,lineup){
  const own=lineup?.own||currentBuild();
  hideEndOverlay();
  if(!validBuild(own)){toast('请先在墨池完成构筑');Pages.show('deck');return}
  const poets=Object.keys(config).filter(p=>p!==own.poet);
  const ePoet=lineup?.opponent.poet||poets[Math.floor(Math.random()*poets.length)];
  const eList=heroesFor(ePoet);
  const eHero=lineup?eList.find(h=>h.id===lineup.opponent.heroId):eList[Math.floor(Math.random()*eList.length)];
  const eStats={...DEF_STATS,...eHero.base};
  const presets=(globalThis.POEM63_PRESETS?.[eHero.id]||[]).filter(p=>p.poet===ePoet&&p.titles.length<=eStats.maxPoems);
  const preset=presets.length?presets[Math.floor(Math.random()*presets.length)]:null;
  const eTitles=lineup?.opponent.titles||preset?.titles||autoPick(ePoet,eStats.maxPoems,eStats);
  state={player:newPlayer('我方',own.poet,own.titles,own.stats,own.heroId),
         enemy:newPlayer('对方',ePoet,eTitles,eStats,eHero.id),
         quickDraft:mode==='quick65',round:1,turn:'player',selected:[],over:false,result:'',outcome:'',netlog:[]};
  $('#log').innerHTML='';
  log('<b>开战：</b>'+own.heroId+'（'+own.titles.length+'首）对阵 '+eHero.id+'（'+eTitles.length+'首）。');
  draw(state.player, state.player.stats.initHand); draw(state.enemy, state.enemy.stats.initHand);
  log(`双方抽起始手牌：我方 ${state.player.stats.initHand} 张、对方 ${state.enemy.stats.initHand} 张。`);
  if(mode==='boons'){VerseBoons.enable(state);VerseBoons.begin(state)}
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



/* 5.12 只读规则出口：直接引用上方4.7原函数，页面本身也调用同一份实现。 */
(function exposePoem47Rules(root){
  const api=Object.freeze({
    CHAIN_CAP,ARMOR_CAP,HAND_CAP_DEF,
    canConnect,isCompletePoem,sortedPoem,findColorChain,analyzeCards,
    makeDeck,newPlayer,handCapOf,draw,damage,resolveCards,checkEnd
  });
  root.POEM47_ENGINE=api;
  root.POEM512_ENGINE=api;
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
