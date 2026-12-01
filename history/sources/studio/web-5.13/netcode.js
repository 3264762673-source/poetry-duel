/* 5.13 PeerJS协议：固定四首诗/十六张，房主权威，双方暗置同时亮牌。 */
const NET_RULE_VERSION='5.13';
const NET_DECK_POEMS=4;
const NET_DECK_SIZE=16;
const ONLINE_STATS=Object.freeze({initHand:6,drawPerTurn:2,maxPoems:4,handCap:8});

(function ensurePeerJsFallback(){
  if(typeof document==='undefined'||typeof Peer!=='undefined') return;
  const script=document.createElement('script');
  script.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
  script.async=true;
  script.dataset.poem513PeerFallback='true';
  document.head.appendChild(script);
})();

/* ================================================================
   联机（PeerJS 房主权威 · 5.13双方暗置同时亮牌）
   ================================================================ */
const NET={on:false,host:false,pending:false,peer:null,conn:null,foeBuild:null,code:'',
  send(o){ try{ if(this.conn&&this.conn.open) this.conn.send({...o,version:NET_RULE_VERSION}); }catch(e){} }};
let onlineMyBuild=null;
function badge(){ const b=$('#netBadge'); if(!b)return; if(NET.on){ b.classList.remove('off'); b.textContent=(NET.host?'房主':'访客')+' · 已联机'+(NET.code?' · '+NET.code:''); } else { b.classList.add('off'); b.textContent='未联机'; } }
function netStatus(h){ const el=$('#netStatus'); if(el)el.innerHTML=h; badge(); }
function sanitizeCode(c){ return (c||'').trim().toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,24); }
function poemLinesOf(poem){ return Array.isArray(poem&&poem.lines)?poem.lines:Array.isArray(poem&&poem.cards)?poem.cards:[]; }
function canonicalOnlineBuild(raw){
  if(!raw||typeof raw!=='object'||typeof raw.poet!=='string'||!Array.isArray(raw.titles)) return null;
  const pc=config[raw.poet]||DEFAULT_CONFIG[raw.poet];
  if(!pc||!Array.isArray(pc.poems)) return null;
  const titles=[...new Set(raw.titles.filter(title=>typeof title==='string'))];
  if(titles.length!==NET_DECK_POEMS) return null;
  const poems=titles.map(title=>pc.poems.find(poem=>poem.title===title));
  if(poems.some(poem=>!poem||poemLinesOf(poem).length!==4)) return null;
  if(poems.reduce((total,poem)=>total+poemLinesOf(poem).length,0)!==NET_DECK_SIZE) return null;
  const heroes=Array.isArray(pc.heroes)?pc.heroes:[];
  const hero=heroes.find(item=>item.id===raw.heroId)||heroes[0]||null;
  return {poet:raw.poet,titles,heroId:hero?hero.id:raw.poet,stats:{...ONLINE_STATS}};
}
function currentBuild(){ return canonicalOnlineBuild({poet:build.poet,titles:pickedTitles(),heroId:build.heroId}); }
function validBuild(b){ return Boolean(canonicalOnlineBuild(b)); }
function cleanupNet(){ try{NET.conn&&NET.conn.close();}catch(e){} try{NET.peer&&NET.peer.destroy();}catch(e){} NET.peer=NET.conn=null; NET.on=false; NET.pending=false; badge(); }
function serStateForGuest(){
  const o=JSON.parse(JSON.stringify(state));
  o.player.hand=o.player.hand.map(()=>({hidden:true}));
  o.player.deck=o.player.deck.map(()=>({hidden:true}));
  o.enemy.deck=o.enemy.deck.map(()=>({hidden:true}));
  if(!(state.player.submitted&&state.enemy.submitted)) o.player.played=[];
  return JSON.stringify(o);
}
function broadcastState(){ if(NET.on&&NET.host&&state) NET.send({type:'state',st:serStateForGuest()}); }
function flipSide(side){ return side==='player'?'enemy':side==='enemy'?'player':side; }
function flipSideMap(value){
  if(!value||typeof value!=='object') return value;
  return {...value,player:value.enemy,enemy:value.player};
}
function flipClashForGuest(value){
  if(!value||typeof value!=='object') return value;
  return {...value,
    playerChain:value.enemyChain,enemyChain:value.playerChain,
    winner:flipSide(value.winner),target:flipSide(value.target),
    advantageBefore:flipSide(value.advantageBefore),advantageAfter:flipSide(value.advantageAfter),
    multipliers:flipSideMap(value.multipliers),heartDamage:flipSideMap(value.heartDamage),
    breaksAfter:flipSideMap(value.breaksAfter)};
}
function flipMomentumForGuest(value){
  if(!value||typeof value!=='object') return value;
  return {...value,slots:flipSideMap(value.slots),breaks:flipSideMap(value.breaks),
    advantage:flipSide(value.advantage),last:flipClashForGuest(value.last)};
}
function invertHostOutcome(outcome){ return outcome==='win'?'lose':outcome==='lose'?'win':outcome==='draw'?'draw':outcome; }
function onlineResultText(outcome,timedResult){
  if(timedResult){
    if(outcome==='win') return '5.13六轮终局：我方按成章→文心→吟破→伤害→诗稿→句势→护势判定胜利！';
    if(outcome==='lose') return '5.13六轮终局：对方按成章→文心→吟破→伤害→诗稿→句势→护势判定胜利，我方落败。';
    return '5.13六轮终局：双方全部终局指标相同，平局。';
  }
  if(outcome==='win') return '5.13联机决胜：我方率先双章或令对方文心归零，胜利！';
  if(outcome==='lose') return '5.13联机决胜：对方率先双章或令我方文心归零，我方落败。';
  return '5.13联机决胜：双方成章、文心与句势相同，平局。';
}
function applyNetState(str){
  const o=JSON.parse(str);
  const hostOutcome=o.outcome;
  const me=o.enemy, foe=o.player;
  state=Object.assign({},o,{player:me,enemy:foe});
  state.momentum=flipMomentumForGuest(o.momentum);
  state.lastClash=state.momentum&&state.momentum.last?state.momentum.last:flipClashForGuest(o.lastClash);
  if(o.timedResult&&typeof o.timedResult==='object'){
    state.timedResult={...o.timedResult,outcome:invertHostOutcome(o.timedResult.outcome),player:o.timedResult.enemy,enemy:o.timedResult.player};
  }
  NET.pending=false;
  if(state.over){
    state.outcome=invertHostOutcome(hostOutcome);
    state.result=onlineResultText(state.outcome,state.timedResult);
  }
  if(Pages.cur!=='battle') Pages.show('battle');
  if(state.netlog) $('#log').innerHTML=state.netlog.map(h=>`<p>${h}</p>`).join('');
  render();
  if(state.over) showEndOverlay(); else hideEndOverlay();
}
function submitSide(side, cards){ playCards(side, cards); side.submitted=true; broadcastState(); }
function submitPass(side){
  if(side&&Array.isArray(side.hand)&&side.hand.length){
    if(state&&side===state.player&&typeof toast==='function') toast('手牌不为空：本轮必须至少吟出1句。');
    return false;
  }
  side.played=[]; side.submitted=true; broadcastState(); return true;
}
function maybeResolve(){
  if(!NET.host||!state) return;
  if(state.player.submitted&&state.enemy.submitted&&!state.revealing){
    state.revealing=true; broadcastState(); render();
    setTimeout(onlineResolve, 950);
  }
}
function onlineResolve(){
  if(!state||!NET.host) return;
  resolveDuelRound(state);
  state.player.played=[]; state.enemy.played=[];
  state.player.submitted=false; state.enemy.submitted=false; state.revealing=false;
  if(checkEnd()){ broadcastState(); render(); return; }
  if(finishByRoundLimit(state)){ broadcastState(); render(); return; }
  state.round++;
  state.momentum=refillMomentumSlots(state.momentum,state.round);
  syncMomentumAliases(state);
  const p=draw(state.player,ONLINE_STATS.drawPerTurn), e=draw(state.enemy,ONLINE_STATS.drawPerTurn);
  log(`<b>第${state.round}轮</b>：我方抽${p}张，对方抽${e}张。`);
  state.turn='player'; broadcastState(); render();
}
function applyGuestSubmit(ids){
  if(!state||state.over||state.enemy.submitted||state.revealing) return;
  const requested=Array.isArray(ids)?ids:[];
  if(requested.length<1||requested.length>CHAIN_CAP||new Set(requested).size!==requested.length){
    NET.send({type:'action-error',message:`每轮必须提交1-${CHAIN_CAP}张不重复的手牌。`});
    broadcastState(); return;
  }
  const cards=state.enemy.hand.filter(c=>requested.includes(c.id));
  if(cards.length!==requested.length){
    NET.send({type:'action-error',message:'提交中包含不在当前手牌里的句牌。'});
    broadcastState(); return;
  }
  const ana=analyzeCards(cards);
  if(!ana.ok){ NET.send({type:'action-error',message:ana.message||'提交的吟句不合法。'}); broadcastState(); return; }
  submitSide(state.enemy, ana.cards); render(); maybeResolve();
}
function applyGuestPass(){
  if(!state||state.over||state.enemy.submitted||state.revealing) return;
  if(!submitPass(state.enemy)){
    NET.send({type:'action-error',message:'手牌不为空：本轮必须至少吟出1句。'});
    broadcastState(); return;
  }
  render(); maybeResolve();
}
function startOnlineGame(){
  hideEndOverlay();
  const hb=canonicalOnlineBuild(onlineMyBuild), gb=canonicalOnlineBuild(NET.foeBuild);
  if(!hb||!gb){ netStatus('<span class="warn">5.13联机构筑必须恰好4首诗、16张牌。</span>'); return; }
  state={ player:newPlayer('我方',hb.poet,hb.titles,hb.stats,hb.heroId),
          enemy:newPlayer('对方',gb.poet,gb.titles,gb.stats,gb.heroId),
          round:1, turn:'player', selected:[], over:false, result:'', outcome:'', netlog:[],ruleVersion:NET_RULE_VERSION,
          momentum:createMomentumState(1),phase513:'neutral',lastClash:null };
  state.player.submitted=false; state.enemy.submitted=false; state.revealing=false;
  $('#log').innerHTML='';
  log(`<b>5.13联机开始：</b>双方固定四首诗/16张，起手${ONLINE_STATS.initHand}、每轮抽${ONLINE_STATS.drawPerTurn}、手牌上限${ONLINE_STATS.handCap}。`);
  draw(state.player,ONLINE_STATS.initHand); draw(state.enemy,ONLINE_STATS.initHand);
  log(`双方抽起始手牌：我方 ${ONLINE_STATS.initHand} 张、对方 ${ONLINE_STATS.initHand} 张。`);
  Pages.show('battle'); render(); broadcastState();
}
function onNetData(m){
  try{
    if(!m||m.version!==NET_RULE_VERSION){
      NET.send({type:'protocol-error',message:'规则版本不一致：双方必须使用诗战5.13。'});
      netStatus('<span class="warn">规则版本不一致：双方必须使用诗战5.13。</span>');
      return;
    }
    if(NET.host){
      if(m.type==='hello'){
        const foeBuild=canonicalOnlineBuild(m.build);
        if(!foeBuild){ NET.send({type:'protocol-error',message:'构筑无效：5.13联机必须恰好4首诗、16张牌。'}); return; }
        NET.foeBuild=foeBuild;
        NET.send({type:'hello-ack'});
        netStatus('<b>对方已加入（'+(foeBuild.heroId||foeBuild.poet)+'）！</b>开始5.13对战。');
        startOnlineGame();
      }
      else if(m.type==='submit'){ applyGuestSubmit(m.ids); }
      else if(m.type==='pass'){ applyGuestPass(); }
    }else{
      if(m.type==='hello-ack'){ netStatus('<b>5.13规则握手完成。</b>等待房主开局…'); }
      else if(m.type==='protocol-error'){ netStatus('<span class="warn">'+(m.message||'5.13联机协议错误')+'</span>'); }
      else if(m.type==='action-error'){ netStatus('<span class="warn">'+(m.message||'本轮动作不合法')+'</span>'); NET.pending=false; }
      else if(m.type==='state'){ applyNetState(m.st); }
      else if(m.type==='fx' && m.cine){
        const c=m.cine;
        _cineQueue.push({cards:c.cards, skillName:c.skillName,
          actorName: c.actorSide==='host' ? '对方' : '我方', resoTag:c.resoTag});
        runCine();
      }
    }
  }catch(e){ if(state) log('网络数据异常：'+e.message); }
}
function setupConn(c){
  c.on('open',()=>{ NET.on=true; badge();
    if(NET.host) netStatus('<b>对方已连接！</b>等待对方卡组…');
    else { netStatus('<b>已连上房主！</b>校验5.13规则并发送16张构筑…'); NET.send({type:'hello',build:onlineMyBuild}); }
  });
  c.on('data',onNetData);
  c.on('close',()=>{ NET.on=false; badge(); netStatus('<span class="warn">连接已断开。</span>'); if(state&&!state.over){ state.over=true; log('<b>⚠ 对方断开连接，对战中止。</b>'); render(); } });
  c.on('error',()=>{});
}
function hostRoom(){
  let code=sanitizeCode($('#roomCode').value); if(!code){ code='shi'+Math.floor(Math.random()*9000+1000); $('#roomCode').value=code; }
  if(typeof Peer==='undefined'){ netStatus('<span class="warn">PeerJS 未能加载（需联网）。</span>'); return; }
  const b=currentBuild(); if(!validBuild(b)){ netStatus('<span class="warn">请先准备恰好4首诗（16张）的5.13标准构筑，再创建房间。</span>'); return; }
  onlineMyBuild=b; cleanupNet(); NET.host=true; NET.code=code;
  netStatus('创建房间中… 房号 <b>'+code+'</b>');
  NET.peer=new Peer('szy-'+code);
  NET.peer.on('open',()=>netStatus('✅ 房间已就绪：房号 <b>'+code+'</b>。把它告诉对方，等待加入…'));
  NET.peer.on('connection',c=>{ NET.conn=c; setupConn(c); });
  NET.peer.on('error',e=>netStatus('<span class="warn">错误：'+e.type+'（房号可能被占用，换一个更独特的）</span>'));
}
function joinRoom(){
  const code=sanitizeCode($('#roomCode').value);
  if(!code){ netStatus('<span class="warn">请输入房号。</span>'); return; }
  if(typeof Peer==='undefined'){ netStatus('<span class="warn">PeerJS 未能加载（需联网）。</span>'); return; }
  const b=currentBuild(); if(!validBuild(b)){ netStatus('<span class="warn">请先准备恰好4首诗（16张）的5.13标准构筑，再加入房间。</span>'); return; }
  onlineMyBuild=b; cleanupNet(); NET.host=false; NET.code=code;
  netStatus('连接房间 <b>'+code+'</b> 中…');
  NET.peer=new Peer();
  NET.peer.on('open',()=>{ const c=NET.peer.connect('szy-'+code,{reliable:true}); NET.conn=c; setupConn(c); });
  NET.peer.on('error',e=>netStatus('<span class="warn">错误：'+e.type+'（房号不存在 / 网络受限）</span>'));
}



/* 5.13联机状态桥；保留POEM512_NET别名供旧表现层订阅。 */
(function exposePoem513Network(root){
  const listeners=new Set();
  function snapshot(){
    return Object.freeze({
      ready:true,online:Boolean(NET.on),host:Boolean(NET.host),pending:Boolean(NET.pending),
      roomCode:NET.code||'',connected:Boolean(NET.conn&&NET.conn.open)
    });
  }
  function refresh(){
    const value=snapshot();
    listeners.forEach(fn=>{try{fn(value);}catch(_){}});
    if(typeof CustomEvent!=='undefined'){
      root.dispatchEvent(new CustomEvent('poem513:network',{detail:value}));
      root.dispatchEvent(new CustomEvent('poem512:network',{detail:value}));
    }
    return value;
  }
  const api=Object.freeze({
    version:NET_RULE_VERSION,
    protocol:'5.13-peerjs-host-authoritative-simultaneous-reveal',
    deck:Object.freeze({poems:NET_DECK_POEMS,cards:NET_DECK_SIZE}),
    fixedStats:ONLINE_STATS,
    messageTypes:Object.freeze(['hello','hello-ack','protocol-error','action-error','submit','pass','state','fx']),
    snapshot,refresh,
    subscribe(fn){if(typeof fn!=='function')return()=>{};listeners.add(fn);fn(snapshot());return()=>listeners.delete(fn);}
  });
  root.POEM513_NET=api;
  root.POEM512_NET=api;
  root.addEventListener('load',()=>{refresh();root.setInterval(refresh,1200);},{once:true});
})(typeof window!=='undefined'?window:globalThis);
