/* 6.3: presentation bridge. All actions delegate to the existing 5.20last engine. */
(function(root){
  'use strict';
  const listeners=new Set();
  const emit=()=>listeners.forEach(fn=>{try{fn()}catch(e){console.error('[table]',e)}});
  const oldRender=render;
  render=function(){const result=oldRender.apply(this,arguments);emit();return result};
  const oldShow=Pages.show.bind(Pages);
  Pages.show=function(id){oldShow(id);document.body.classList.toggle('table-battle',id==='battle');setTimeout(emit,220)};
  function canAct(){return !!state&&!state.over&&!state.boon?.pending&&(NET.on?!state.player.submitted&&!NET.pending&&!state.revealing:state.turn==='player')}
  function getPublicState(){const s=root.PoemTableLayout?.publicSnapshot(state,NET.on);if(!s)return null;const a=analyzeSelection();const receipt=state.lastClash;const lastClash=receipt&&NET.on&&!NET.host?{round:receipt.round,player:receipt.enemy,enemy:receipt.player}:receipt;return {...s,lastClash,canAct:canAct(),selection:{ok:a.ok,complete:!!a.complete,message:a.message,ids:a.cards.map(c=>c.id)},handSort:!!root.__handSortOn,pending:!!NET.pending,log:[...(state.netlog||[])],passives:{player:Poetry65.skills[state.player.hero],enemy:Poetry65.skills[state.enemy.hero]}}}
  function cardInfo(c){if(!c||c.hidden)return null;const entry=root.POEM517_INKSCROLL?.entryFor(c.poet,c.poem);const art=root.POEM517_INKSCROLL?.resolveCard(c.poet,c.poem,c.lineNo-1)||verseArt(c.poet,c.verse,c.color);const hi=entry?.cards?.print?.[c.lineNo-1]?.path;return {...c,art,largeArt:hi?new URL(hi,root.POEM517_INKSCROLL.baseUrl).href:art,scrollArt:artFor(c.poet,c.poem),effect:FX_META[c.type],fullText:opsText(c.fullOps),resonanceText:opsText(c.resonanceOps)}}
  function lookup(id,zone){const s=getPublicState();if(!s||!root.PoemTableLayout.isPublicCard(zone,s.network,s.bothSubmitted))return null;const [side,area]=zone.split('-');return cardInfo(s[side]?.[area==='hand'?'hand':area==='played'?'played':'grave']?.find(c=>c.id===id))}
  function prepareQuickBuild(){
    if(validCurrentBuild())return;
    build.poet='李白';build.heroId=heroesFor('李白')[0].id;
    build.alloc={initHand:0,drawPerTurn:0,maxPoems:0,handCap:1};
    build.picked['李白']=['静夜思','望庐山瀑布','早发白帝城','赠汪伦'];saveBuild();
  }
  function quickStart(mode){
    if(state&&!state.over){Pages.show('battle');emit();return}
    if(NET.on){Pages.show('online');return}
    prepareQuickBuild();startSoloGame(mode);
  }
  root.PoemTableBridge=Object.freeze({version:'6.3',subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},getPublicState,cardInfo,lookup,quickStart,prepareQuickBuild,canAct,
    select(id){if(canAct()&&state.player.hand.some(c=>c.id===id))toggleSelect(id)},
    play(){if(canAct())playerPlay()},pass(){if(canAct())passTurn()},
    sort(){document.getElementById('handSort').click()},
    clear(){if(canAct()){state.selected=[];render()}},
    reviewPoet(poet,form){return {name:poet,art:heroArt(poet,form),passive:Poetry65.skills[form||hallForm(poet)||heroesFor(poet)[0]?.id]}},
    fits(id){if(!state)return false;const c=state.player.hand.find(c=>c.id===id);return !!c&&analyzeCards([...selectedCards(),c]).ok},
    returnBuild(){Pages.show('hero')},
  });
  // The legacy fly effect expects visible HTML rectangles. Cards now animate as WebGL meshes.
  const oldFly=flyFX;
  flyFX=function(els,target,done){if(document.body.classList.contains('table-enabled')){state.turn='animating';emit();root.dispatchEvent(new CustomEvent('poem63:play'));setTimeout(done,110);return}return oldFly.apply(this,arguments)};
  const oldPlayerPlay=playerPlay;
  playerPlay=function(){if(canAct())return oldPlayerPlay.apply(this,arguments)};
  document.getElementById('tableQuickStart').onclick=quickStart;
  document.addEventListener('contextmenu',event=>{const el=event.target.closest?.('.card[data-id]');if(!el||!state)return;for(const zone of ['player-hand','player-played','enemy-played']){const c=lookup(el.dataset.id,zone);if(c){event.preventDefault();root.PoemTable?.inspect(c,zone);return}}});
  // A 3D view must never reveal pending submissions through a graveyard inspection.
  const oldSerialize=serStateForGuest;
  serStateForGuest=function(){const o=JSON.parse(oldSerialize());if(state&&!(state.player.submitted&&state.enemy.submitted)){const hidden=new Set(state.player.played.map(c=>c.id));o.player.grave=o.player.grave.map(c=>hidden.has(c.id)?{hidden:true}:c)}return JSON.stringify(o)};
  // Present a table immediately; starting a duel still requires the explicit quick-start button.
  Pages.show('home');
})(globalThis);
