/* 5.12 保持4.7 PeerJS协议；仅将原内联CDN后备移入独立脚本。 */
(function ensurePeerJsFallback(){
  if(typeof document==='undefined'||typeof Peer!=='undefined') return;
  const script=document.createElement('script');
  script.src='vendor/peerjs-1.5.4.min.js';
  script.async=true;
  script.dataset.poem512PeerFallback='true';
  document.head.appendChild(script);
})();

/* ================================================================
   联机（PeerJS 房主权威 · 双方暗置同时亮牌 —— 协议与2.0一致）
   ================================================================ */
const NET={on:false,host:false,pending:false,peer:null,conn:null,foeBuild:null,code:'',
  send(o){ try{ if(this.conn&&this.conn.open) this.conn.send(o); }catch(e){} }};
let onlineMyBuild=null;
const POEM520_ROOM_PREFIX='szy65-';
const POEM520_HELLO_FIELDS=Object.freeze(["protocol","edition","mechanismHash","gameplayDataHash","configMode","activeConfigHash"]);
const POEM520_BUILD_INFO=Object.freeze(
  (typeof globalThis!=='undefined'&&globalThis.POEM520_BUILD_INFO&&typeof globalThis.POEM520_BUILD_INFO==='object')
    ? globalThis.POEM520_BUILD_INFO
    : {}
);
function poem518HandshakeMismatch(remote){
  if(!remote||typeof remote!=='object') return '缺少 buildInfo';
  for(const field of POEM520_HELLO_FIELDS){
    if(remote[field]!==POEM520_BUILD_INFO[field]) return field+' 不一致';
  }
  return '';
}
function poem518RejectHandshake(reason){
  netStatus('<span class="warn">联机版本不匹配（'+reason+'），未开始对局。</span>');
  try{ if(NET.conn) NET.conn.close(); }catch(e){}
}

function badge(){ const b=$('#netBadge'); if(!b)return; if(NET.on){ b.classList.remove('off'); b.textContent=(NET.host?'房主':'访客')+' · 已联机'+(NET.code?' · '+NET.code:''); } else { b.classList.add('off'); b.textContent='未联机'; } }
function netStatus(h){ const el=$('#netStatus'); if(el)el.innerHTML=h; badge(); }
function sanitizeCode(c){ return (c||'').trim().toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,24); }
function currentBuild(){ return {poet:build.poet, titles:pickedTitles(), heroId:build.heroId, stats:heroStats()}; }
function validBuild(b){
 const pc=b&&config[b.poet],h=pc?.heroes.find(h=>h.id===b.heroId);
 return !!(h&&Array.isArray(b.titles)&&new Set(b.titles).size===b.titles.length&&b.titles.length>=MIN_POEMS&&b.titles.length<=window.poem64Cap(b.poet,h.id)&&b.titles.every(t=>pc.poems.some(p=>p.title===t))&&b.stats&&Object.keys(DEF_STATS).every(k=>b.stats[k]===({...DEF_STATS,...h.base})[k]));
}
function cleanupNet(){ try{NET.conn&&NET.conn.close();}catch(e){} try{NET.peer&&NET.peer.destroy();}catch(e){} NET.peer=NET.conn=null; NET.on=false; NET.pending=false; badge(); }
function serStateForGuest(){
  const o=JSON.parse(JSON.stringify(state));
  delete o.player.titles;
  o.player.hand=o.player.hand.map(()=>({hidden:true}));
  o.player.deck=o.player.deck.map(()=>({hidden:true}));
  o.enemy.deck=o.enemy.deck.map(()=>({hidden:true}));
  if(!(state.player.submitted&&state.enemy.submitted)) o.player.played=[];
  return JSON.stringify(o);
}
function broadcastState(){ if(NET.on&&NET.host&&state) NET.send({type:'state',st:serStateForGuest()}); }
function applyNetState(str){
  const o=JSON.parse(str);
  const me=o.enemy, foe=o.player;
  state=Object.assign({},o,{player:me,enemy:foe});
  NET.pending=false;
  if(state.over){
    const meDead=state.player.deck.length===0&&state.player.hand.length===0;
    const foeDead=state.enemy.deck.length===0&&state.enemy.hand.length===0;
    state.outcome=(meDead&&foeDead)?'draw':foeDead?'win':'lose';
    state.result=state.outcome==='draw'?'双方同时无牌，平局。':state.outcome==='win'?'对方牌库与手牌归零，我方胜利！':'我方牌库与手牌归零，对方胜利。';
  }
  if(Pages.cur!=='battle') Pages.show('battle');
  if(state.netlog) $('#log').innerHTML=state.netlog.map(h=>`<p>${h}</p>`).join('');
  render();
  if(state.over) showEndOverlay(); else hideEndOverlay();
}
function submitSide(side, cards){ playCards(side, cards); side.submitted=true; }
function submitPass(side){ side.played=[]; side.submitted=true; }
function maybeResolve(){
  if(!NET.host||!state) return;
  if(state.player.submitted&&state.enemy.submitted&&!state.revealing){
    state.revealing=true; render();
    setTimeout(onlineResolve, 950);
  }
}
function onlineResolve(){
  if(!state||!NET.host) return;
  if(state.boon) VerseBoons.remember(state);
  resolveCards(state.player,state.enemy,state.player.played);
  resolveCards(state.enemy,state.player,state.enemy.played);
  state.player.played=[]; state.enemy.played=[];
  state.player.submitted=false; state.enemy.submitted=false; state.revealing=false;
  if(checkEnd()){ render(); return; }
  state.round++;
  const p=draw(state.player,state.player.stats.drawPerTurn), e=draw(state.enemy,state.enemy.stats.drawPerTurn);
  log(`<b>第${state.round}轮</b>：我方抽${p}张，对方抽${e}张。`);
  if(checkEnd()){ render(); return; }
  if(state.boon) VerseBoons.begin(state);
  state.turn='player'; render();
}
function applyGuestSubmit(ids){
  if(!state||state.over||state.enemy.submitted||state.revealing||state.boon?.options.length) return;
  const cards=state.enemy.hand.filter(c=>ids.includes(c.id));
  const ana=analyzeCards(cards);
  if(!ana.ok){ broadcastState(); return; }
  submitSide(state.enemy, ana.cards); render(); maybeResolve();
}
function applyGuestPass(){
  if(!state||state.over||state.enemy.submitted||state.revealing||state.boon?.options.length) return;
  submitPass(state.enemy); render(); maybeResolve();
}
function startOnlineGame(){
  hideEndOverlay();
  const hb=onlineMyBuild, gb=NET.foeBuild;
  state={ player:newPlayer('我方',hb.poet,hb.titles,hb.stats,hb.heroId),
          enemy:newPlayer('对方',gb.poet,gb.titles,gb.stats,gb.heroId),
          round:1, turn:'player', selected:[], over:false, result:'', outcome:'', netlog:[] };
  state.player.submitted=false; state.enemy.submitted=false; state.revealing=false;
  $('#log').innerHTML='';
  log(`<b>联机开始：</b>我方【${hb.heroId||hb.poet}】(起手${hb.stats.initHand}/回抽${hb.stats.drawPerTurn}) vs 对方【${gb.heroId||gb.poet}】(起手${gb.stats.initHand}/回抽${gb.stats.drawPerTurn})。`);
  draw(state.player,hb.stats.initHand); draw(state.enemy,gb.stats.initHand);
  log(`双方抽起始手牌：我方 ${hb.stats.initHand} 张、对方 ${gb.stats.initHand} 张。`);
  if(NET.roomMode==='boons'){VerseBoons.enable(state);VerseBoons.begin(state)}
  Pages.show('battle'); render();
}
function onNetData(m){
  try{
    if(NET.host){
      if(m.type==='hello'){ const mismatch=poem518HandshakeMismatch(m.buildInfo); if(mismatch){ poem518RejectHandshake(mismatch); return; } if(NET.roomMode==='boons'&&m.boonVersion!==1){poem518RejectHandshake('访客需要支持诗签对弈的版本');return} NET.foeBuild=m.build; netStatus('<b>对方已加入（'+(m.build.heroId||m.build.poet)+'）！</b>开始对战。'); startOnlineGame(); }
      else if(m.type==='boon-choice'){if(state?.boon){VerseBoons.settle(state,'guest',m);render()}}
      else if(m.type==='submit'){ applyGuestSubmit(m.ids); }
      else if(m.type==='pass'){ applyGuestPass(); }
    }else{
      if(m.type==='state'){ applyNetState(m.st); }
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
    else { netStatus('<b>已连上房主！</b>发送我的卡组…'); NET.send({type:'hello',build:onlineMyBuild,buildInfo:POEM520_BUILD_INFO,boonVersion:1}); }
  });
  c.on('data',onNetData);
  c.on('close',()=>{ NET.on=false; badge(); netStatus('<span class="warn">连接已断开。</span>'); if(state&&!state.over){ state.over=true; log('<b>⚠ 对方断开连接，对战中止。</b>'); render(); } });
  c.on('error',()=>{});
}
function hostRoom(){
  let code=sanitizeCode($('#roomCode').value); if(!code){ code='shi'+Math.floor(Math.random()*9000+1000); $('#roomCode').value=code; }
  if(typeof Peer==='undefined'){ netStatus('<span class="warn">PeerJS 未能加载（需联网）。</span>'); return; }
  const b=currentBuild(); if(!validBuild(b)){ netStatus('<span class="warn">请先点「配卡组」备好卡组（≥'+MIN_POEMS+'首），再创建房间。</span>'); return; }
  onlineMyBuild=b; cleanupNet(); NET.host=true; NET.code=code;
  NET.roomMode=$('#roomMode').value==='boons'?'boons':'classic';
  netStatus('创建房间中… 房号 <b>'+code+'</b>');
  NET.peer=new Peer(POEM520_ROOM_PREFIX+code);
  NET.peer.on('open',()=>netStatus('✅ 房间已就绪：房号 <b>'+code+'</b>。把它告诉对方，等待加入…'));
  NET.peer.on('connection',c=>{ NET.conn=c; setupConn(c); });
  NET.peer.on('error',e=>netStatus('<span class="warn">错误：'+e.type+'（房号可能被占用，换一个更独特的）</span>'));
}
function joinRoom(){
  const code=sanitizeCode($('#roomCode').value);
  if(!code){ netStatus('<span class="warn">请输入房号。</span>'); return; }
  if(typeof Peer==='undefined'){ netStatus('<span class="warn">PeerJS 未能加载（需联网）。</span>'); return; }
  const b=currentBuild(); if(!validBuild(b)){ netStatus('<span class="warn">请先点「配卡组」备好卡组（≥'+MIN_POEMS+'首），再加入房间。</span>'); return; }
  onlineMyBuild=b; cleanupNet(); NET.host=false; NET.code=code;
  netStatus('连接房间 <b>'+code+'</b> 中…');
  NET.peer=new Peer();
  NET.peer.on('open',()=>{ const c=NET.peer.connect(POEM520_ROOM_PREFIX+code,{reliable:true}); NET.conn=c; setupConn(c); });
  NET.peer.on('error',e=>netStatus('<span class="warn">错误：'+e.type+'（房号不存在 / 网络受限）</span>'));
}



/* 只读联机状态桥：不拦截、不改写4.7封包。 */
(function exposePoem47Network(root){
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
    if(typeof CustomEvent!=='undefined') root.dispatchEvent(new CustomEvent('poem512:network',{detail:value}));
    return value;
  }
  root.POEM512_NET=Object.freeze({
    protocol:'4.7-peerjs-host-authoritative',
    messageTypes:Object.freeze(['hello','submit','pass','state','fx']),
    snapshot,refresh,
    subscribe(fn){if(typeof fn!=='function')return()=>{};listeners.add(fn);fn(snapshot());return()=>listeners.delete(fn);}
  });
  root.addEventListener('load',()=>{refresh();root.setInterval(refresh,1200);},{once:true});
})(typeof window!=='undefined'?window:globalThis);
