(() => {
  'use strict';
  const byId=id=>document.getElementById(id);
  const intro=byId('boonIntro'),dialog=byId('boonDraft'),battle=byId('page-battle');
  const offers=byId('boonOffers'),targets=byId('boonTargets'),accept=byId('boonAccept');
  const badge=document.createElement('button');
  badge.id='boonSeat';badge.type='button';badge.hidden=true;
  byId('nav').prepend(badge);
  let token='',selected='',shelved=false,sent=false;
  const selectedCards=new Set();
  function localRole(){return NET.on&&!NET.host?'guest':'host'}
  function node(tag,text){const el=document.createElement(tag);el.textContent=text;return el}
  byId('boonEntry').onclick=()=>{
    const continuing=state&&!state.over;
    byId('boonSolo').textContent=continuing?'继续当前对局':'单人试炼';
    byId('boonIntroStatus').textContent=continuing?'当前对局进行中。结束或离开后可新开试炼。':'';
    byId('boonFriend').disabled=Boolean(continuing);
    intro.showModal();
  };
  intro.querySelector('.boon-close').onclick=()=>intro.close();
  byId('boonSolo').onclick=()=>{intro.close();PoemTableBridge.quickStart('boons')};
  byId('boonFriend').onclick=()=>{intro.close();PoemTableBridge.prepareQuickBuild();byId('roomMode').value='boons';Pages.show('online')};
  function paintSelection(){
    const archive=selected==='archive',need=Math.min(3,state.player.grave.length);
    for(const b of offers.children)b.setAttribute('aria-pressed',String(b.dataset.key===selected));
    targets.hidden=!archive;
    if(archive){
      targets.querySelector('p').textContent='选牌回库底　'+selectedCards.size+' / '+need;
      for(const b of targets.querySelectorAll('button')){
        const on=selectedCards.has(b.dataset.id);
        b.setAttribute('aria-pressed',String(on));b.disabled=!on&&selectedCards.size>=need;
      }
    }
    accept.disabled=sent||!selected||(archive&&selectedCards.size!==need);
    accept.textContent=sent?'等待房主确认':'确认诗签';
  }
  function populate(draft){
    selected='';selectedCards.clear();sent=false;
    byId('boonRound').textContent='诗签对弈　·　第 '+draft.round+' 轮';
    const p=state.player;
    byId('boonHand').textContent='手牌 '+p.hand.length+'/'+handCapOf(p)+'　牌库 '+p.deck.length+'　墓地 '+p.grave.length+'　护甲 '+p.armor+'/'+ARMOR_CAP;
    offers.replaceChildren(...draft.options.map(key=>{
      const info=VerseBoons.pool[key],b=document.createElement('button');b.type='button';b.dataset.key=key;
      b.append(gameIcon(info.icon),node('strong',info.name),node('span',info.desc));
      b.onclick=()=>{selected=key;paintSelection()};return b;
    }));
    targets.replaceChildren(node('p',''));
    const list=node('div','');
    for(const c of p.grave){
      const b=node('button',c.verse);b.type='button';b.dataset.id=c.id;
      b.onclick=()=>{if(selectedCards.has(c.id))selectedCards.delete(c.id);else selectedCards.add(c.id);paintSelection()};
      list.append(b);
    }
    targets.append(list);paintSelection();
  }
  function sync(){
    const draft=state?.boon,visible=battle.classList.contains('show')&&!state?.over&&draft;
    badge.hidden=!visible;
    if(!visible){delete battle.dataset.boonPending;if(dialog.open)dialog.close();return}
    const mine=draft.owner===localRole(),waiting=draft.options.length>0;
    battle.dataset.boonPending=String(waiting);
    if(!waiting){
      if(dialog.open)dialog.close();
      const last=draft.last;
      badge.textContent=last?(last.owner===localRole()?'我方':'对方')+' · '+VerseBoons.pool[last.key].name:'诗签对弈';
      badge.title=last?.receipt||'';badge.disabled=true;return;
    }
    badge.disabled=!mine;badge.textContent=mine?'返回择签':'等待对方择签';badge.title='第 '+draft.round+' 轮';
    if(!mine){if(dialog.open)dialog.close();return}
    const next=draft.match+'-'+draft.round;
    if(token!==next){token=next;shelved=false;populate(draft)}
    if(!shelved&&!dialog.open&&!document.querySelector('dialog[open]'))dialog.showModal();
  }
  function inspect(){shelved=true;dialog.close();badge.focus({preventScroll:true})}
  byId('boonInspect').onclick=inspect;
  dialog.addEventListener('cancel',e=>{e.preventDefault();inspect()});
  badge.onclick=()=>{shelved=false;sync()};
  accept.onclick=()=>{
    const draft=state?.boon;
    if(!draft||token!==draft.match+'-'+draft.round||!draft.options.includes(selected)||accept.disabled)return;
    const choice={match:draft.match,round:draft.round,key:selected,ids:[...selectedCards]};
    if(NET.on&&!NET.host){
      if(!NET.conn?.open){toast('连接已断开');return}
      sent=true;paintSelection();NET.send({type:'boon-choice',...choice});
    }else if(VerseBoons.settle(state,'host',choice))render();
  };
  PoemTableBridge.subscribe(sync);
  new MutationObserver(()=>{if(!state?.boon)delete battle.dataset.boonPending;sync()}).observe(battle,{attributes:true,attributeFilter:['class']});
  document.addEventListener('close',()=>queueMicrotask(sync),true);
  sync();
})();
