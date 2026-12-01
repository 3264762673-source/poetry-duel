/* The host rolls once after a live exchange. Only a choice of grave cards can pause the draw. */
const VerseBoons = (() => {
  const pool = {
    reprise:{name:'旧句重吟',icon:'journal',desc:'最近打出的两张牌若仍在墓地，依次回手，再抽两张。'},
    archive:{name:'辑佚归卷',icon:'codex',desc:'从自己的墓地选三张放回牌库底。不足三张时全部回收。'},
    inspiration:{name:'灵感泉涌',icon:'water',desc:'先抽三张，再从自己的墓地随机回收一张到牌库底。'},
    guard:{name:'砚石为屏',icon:'earth',desc:'获得三点护甲。'},
    provision:{name:'整笺蓄势',icon:'ink',desc:'抽一张，获得两点护甲。'}
  };
  function enable(game){game.boon={match:uid(),round:0,owner:null,pending:null,last:null}}
  function remember(game){
    for(const actor of [game.player,game.enemy]){
      actor.recentVerses=[...(actor.recentVerses||[]),...actor.played.map(card=>card.id)].slice(-2);
    }
  }
  function repriseIds(actor){
    const available=new Set(actor.grave.map(c=>c.id));
    return [...new Set((actor.recentVerses||[]).slice().reverse())].filter(id=>available.has(id));
  }
  function move(actor,ids,pile){
    for(const id of ids){
      const index=actor.grave.findIndex(c=>c.id===id);
      if(index>=0)pile.push(actor.grave.splice(index,1)[0]);
    }
  }
  function armor(actor,n){
    const amount=Math.min(n,ARMOR_CAP-actor.armor);actor.armor+=amount;return amount;
  }
  function settle(game,role,choice){
    const draft=game?.boon;
    if(!draft||game.over||draft.match!==choice.match||draft.round!==choice.round||
       role!==draft.owner||draft.pending!==choice.key||!Object.hasOwn(pool,choice.key))return false;
    const actor=role==='host'?game.player:game.enemy;
    const ids=choice.ids||[];
    if(choice.key==='archive'&&(!Array.isArray(ids)||ids.length!==Math.min(3,actor.grave.length)||
      new Set(ids).size!==ids.length||!ids.every(id=>actor.grave.some(card=>card.id===id))))return false;
    let receipt;
    switch(choice.key){
      case 'reprise':{
        const back=repriseIds(actor).slice(0,handCapOf(actor)-actor.hand.length);
        move(actor,back,actor.hand);receipt='回手 '+back.length+' 张，抽 '+draw(actor,2)+' 张';break;
      }
      case 'archive':
        move(actor,ids,actor.deck);receipt='回收 '+ids.length+' 张至库底';break;
      case 'inspiration':{
        const drawn=draw(actor,3);
        const card=actor.grave[Math.floor(Math.random()*actor.grave.length)];
        if(card)move(actor,[card.id],actor.deck);
        receipt='抽 '+drawn+' 张，随机回收 '+(card?1:0)+' 张至库底';break;
      }
      case 'guard':receipt='获得 '+armor(actor,3)+' 点护甲';break;
      case 'provision':receipt='抽 '+draw(actor,1)+' 张，获得 '+armor(actor,2)+' 点护甲';break;
    }
    draft.pending=null;
    draft.last={round:game.round,owner:role,key:choice.key,receipt};
    const who=NET.on?(role==='host'?'房主':'访客'):(role==='host'?'我方':'对手');
    log('第'+game.round+'轮 · '+who+'触发「'+pool[choice.key].name+'」：'+receipt+'。');
    return true;
  }
  function trigger(game){
    const draft=game.boon;
    if(game.over||draft.round===game.round)return Boolean(draft.pending);
    draft.round=game.round;
    draft.owner=draft.owner==='host'?'guest':'host';
    const keys=Object.keys(pool);
    const key=keys[Math.floor(Math.random()*keys.length)];
    draft.pending=key;
    const actor=draft.owner==='host'?game.player:game.enemy;
    if(key==='archive'&&actor.grave.length>3&&(NET.on||draft.owner==='host'))return true;
    settle(game,draft.owner,{match:draft.match,round:game.round,key,ids:actor.grave.slice(-3).map(c=>c.id)});
    return false;
  }
  function confirmArchive(game,role,choice){
    if(choice.key!=='archive'||!settle(game,role,choice))return false;
    nextRound();
    return true;
  }
  return {pool,enable,remember,trigger,confirmArchive};
})();
