/* Each shuffled pool is held for the duration of the draft, including undo. */
const Quick65=(()=>{
  const el=id=>document.getElementById(id);
  let run=null;
  const offers=Poetry65Clock.offers;
  function titlesFor(poet){
    const poems=config[poet]?.poems||[];
    return Object.keys(Poetry65.poems[poet]).filter(title=>{
      const entries=poems.filter(p=>p.title===title);
      return entries.length===1&&entries[0].lines.length===4;
    });
  }
  function formsFor(poet){return heroesFor(poet).filter(h=>Object.hasOwn(Poetry65.heroes,h.id)&&h.base.maxPoems>=4)}
  function pack(poet){return shuffle(titlesFor(poet))}
  function opponent(poet){
    const name=shuffle(run.roster.filter(x=>x!==poet))[0]||poet;
    const form=shuffle(formsFor(name))[0];
    const bias=Poetry65.heroes[form.id];
    const picks=[];
    for(let i=0;i<4;i++){
      const pool=pack(name), offer=offers(pool,name,picks);
      const candidates=pool.filter(t=>offer.includes(t));
      const preference=i%2===0?'role':'phase';
      picks.push(candidates.find(t=>Poetry65.poems[name][t][preference]===bias[preference])||candidates[0]);
    }
    return {poet:name,heroId:form.id,titles:picks};
  }
  function choosePoet(poet,form){
    const packs=run.deals[poet]??=Array.from({length:4},()=>pack(poet));
    Object.assign(run,{poet,form,picks:[],packs});
    paint();
  }
  function open(room=false){
    if(!room&&state&&!state.over){Pages.show('battle');return}
    if(room&&(NET.on||NET.peer))return;
    const roster=Object.keys(Poetry65.poems).filter(p=>titlesFor(p).length>=4&&formsFor(p).length);
    if(!roster.length){toast('现场构筑需要同一诗人的四首四句原诗，可在工坊调整诗库。');return}
    const poet=roster.includes(build.poet)?build.poet:roster[0];
    run={room,deals:{},roster};
    run.foe=room?null:opponent(poet);
    el('qPoet').replaceChildren(...roster.map(p=>new Option(p,p)));
    choosePoet(poet,formsFor(poet).find(h=>h.id===build.heroId)?.id||formsFor(poet)[0].id);
    Pages.show('draft');
  }
  function paint(){
    const {poet,form,room,foe,picks,packs}=run;
    el('qFace').src=heroArt(poet,form);
    el('qPoet').value=poet;
    const formSelect=el('qForm');
    formSelect.replaceChildren(...formsFor(poet).map(h=>new Option(h.name,h.id)));
    formSelect.value=form;
    for(const select of [el('qPoet'),formSelect])select.disabled=picks.length>0;
    const skill=Poetry65.skills[form];
    el('qHeroTip').textContent=skill.name+' · '+skill.desc;
    el('qFoe').textContent=room?'友人房 · 备战':'对手　'+foe.poet+' · '+foe.heroId;
    el('qFoeTip').textContent=room?'选好卡组后回到房间。':Poetry65.skills[foe.heroId].name+' · '+Poetry65.skills[foe.heroId].desc;
    el('qCount').textContent=picks.length+' / 4';
    el('qUndo').disabled=!picks.length;
    el('qLaunch').disabled=picks.length!==4;
    el('qLaunch').textContent=room?'带入友人房':'入席对战';
    el('qTray').replaceChildren(...Array.from({length:4},(_,i)=>{
      const slot=document.createElement('div'),title=picks[i];
      slot.className='q-slot';slot.dataset.empty=String(!title);
      const badge=document.createElement('small'),name=document.createElement('b');
      const rule=Poetry65.poems[poet][title];
      if(rule)slot.dataset.role=rule.role;
      badge.textContent=rule?Poetry65Clock.label[rule.role]+' · '+rule.phase+'期':'诗位 '+(i+1);
      name.textContent=title||'待选';
      slot.append(badge,name);return slot;
    }));
    el('qPickTitle').textContent=picks.length===4?'诗匣已备齐':'第'+['一','二','三','四'][picks.length]+'选 · 取一首';
    el('qOffers').replaceChildren(...(picks.length===4?[]:offers(packs[picks.length],poet,picks).map(title=>{
      const rule=Poetry65.poems[poet][title], poem=config[poet].poems.find(p=>p.title===title);
      const b=document.createElement('button');b.type='button';b.className='q-card';b.dataset.role=rule.role;
      const art=document.createElement('img');art.alt='';art.src=artFor(poet,title);
      const tag=document.createElement('small');tag.textContent=Poetry65Clock.label[rule.role]+' · '+rule.phase+'期';
      const name=document.createElement('strong');name.textContent=title;
      const line=document.createElement('span');line.textContent=rule.tip;
      const details=document.createElement('span');details.className='q-effects';
      details.textContent=poem.lines.map(l=>effLabel(l.type,l.value)).join(' / ');
      b.append(art,tag,name,line,details);
      b.onclick=()=>{if(run.picks.length<4&&!run.picks.includes(title)){run.picks.push(title);paint();(el('qOffers').firstElementChild||el('qLaunch')).focus({preventScroll:true})}};
      return b;
    })));
  }
  el('qPoet').onchange=e=>choosePoet(e.target.value,formsFor(e.target.value)[0].id);
  el('qForm').onchange=e=>{run.form=e.target.value;paint()};
  el('qUndo').onclick=()=>{run.picks.pop();paint()};
  el('qLaunch').onclick=()=>{
    if(!run||run.picks.length!==4)return;
    const {poet,form,foe,picks,room}=run;
    const own={poet,heroId:form,titles:picks.slice(),stats:{...DEF_STATS,...heroesFor(poet).find(h=>h.id===form).base}};
    if(!validBuild(own))return;
    run=null;el('qLaunch').disabled=true;
    if(room){selectPoet(poet);build.heroId=form;setPicked(own.titles);Pages.show('online')}
    else startSoloGame('quick65',{own,opponent:foe});
  };
  el('qRoomDraft').onclick=()=>open(true);
  return {open};
})();
