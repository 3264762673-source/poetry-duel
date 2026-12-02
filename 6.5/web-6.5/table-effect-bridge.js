/* Observe completed engine operations. Visual feedback never changes rule state. */
(() => {
  const emit = detail => window.dispatchEvent(new CustomEvent('poem63:effect', {detail}));
  const side = actor => actor === state?.player ? 'player' : 'enemy';
  const attacks=new Set(['attack','chainatk','pierce','shred']);
  const emptySeat=()=>({hits:0,lost:0,blocked:0,guarded:0,gained:0,broken:0});
  const settle=roundResolve;
  roundResolve=function(){
    if(state&&!state.over)state.lastClash={round:state.round,player:emptySeat(),enemy:emptySeat()};
    return settle.apply(this,arguments);
  };
  const apply = applyOp;
  applyOp = function(actor, target, op, ctx) {
    const lifeBefore=target.deck.length+target.hand.length,armorBefore=target.armor,ownBefore=actor.armor;
    const result = apply.apply(this, arguments);
    const receipt=state?.lastClash;
    if(receipt?.round===state.round){
      const defender=receipt[side(target)],self=receipt[side(actor)];
      if(op.type==='defense'){self.guarded++;self.gained+=actor.armor-ownBefore;}
      if(op.type==='shred')defender.broken+=armorBefore-target.armor;
      else if(attacks.has(op.type)){
        defender.hits++;defender.lost+=lifeBefore-target.deck.length-target.hand.length;
        defender.blocked+=armorBefore-target.armor;
      }
    }
    if (document.body.classList.contains('table-enabled')) emit({
      kind: op.type, actor: side(actor), target: side(target), result,
      title: ctx?.card?.poem || (ctx?.big ? '整诗绝技' : '诗人绝艺'),
      verse: ctx?.card?.verse || '', color: ctx?.card?.color || '金', big: !!ctx?.big
    });
    return result;
  };
  const resolve = resolveCards;
  resolveCards = function(actor, target, cards) {
    if (document.body.classList.contains('table-enabled') && analyzeCards(cards).ok)
      emit({kind:'play', actor:side(actor), target:side(target), title:'落句成章', result:cards.length+' 句入席', color:cards[0]?.color||'金'});
    return resolve.apply(this, arguments);
  };
  const resonance = resoFX;
  resoFX = function(actor, name) {
    if (document.body.classList.contains('table-enabled')) emit({kind:'resonance',actor:side(actor),target:side(actor),title:name,result:'意境共鸣触发',color:'金',big:true});
    return resonance.apply(this,arguments);
  };
  const banner=document.createElement('div');
  banner.id='clashReceipt';banner.hidden=true;banner.setAttribute('role','status');
  document.getElementById('page-battle').append(banner);
  let lastRound=0,timer;
  PoemTableBridge.subscribe(()=>{
    const receipt=state?.lastClash;
    if(!receipt){lastRound=0;banner.hidden=true;return}
    if(receipt.round===lastRound)return;
    lastRound=receipt.round;clearTimeout(timer);banner.replaceChildren();
    for(const seat of ['enemy','player']){
      const key=NET.on&&!NET.host?(seat==='player'?'enemy':'player'):seat;
      const hit=receipt[key],parts=[];
      if(hit.hits)parts.push(hit.lost?'受伤 −'+hit.lost:hit.blocked?'伤害挡下':'伤害 0');
      if(hit.blocked)parts.push('格挡 '+hit.blocked);
      if(hit.broken)parts.push('碎甲 −'+hit.broken);
      if(hit.guarded)parts.push(hit.gained?'护甲 +'+hit.gained:'护甲已满');
      if(!parts.length)continue;
      const row=document.createElement('div'),who=document.createElement('b'),amount=document.createElement('strong');
      row.className=hit.lost||hit.broken?'impact-hit':'impact-guard';
      who.textContent=seat==='player'?'我方':'对方';amount.textContent=parts.join('　');
      row.append(who,amount);banner.append(row);
    }
    banner.hidden=!banner.childElementCount;
    if(!banner.hidden)timer=setTimeout(()=>{banner.hidden=true},1450);
  });
})();
