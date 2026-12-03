/* The practice scene uses the normal battle in an isolated document so a live match can resume. */
(() => {
  'use strict';
  const byId=id=>document.getElementById(id);
  const params=new URLSearchParams(location.search);
  const storageKey='poemfight:6.5:first-lesson';
  const home=new URL('./',location.href);
  function save(value){try{localStorage.setItem(storageKey,value)}catch{}}
  function signal(action){
    if(parent!==window){parent.postMessage({type:'poetry-first-lesson',action},location.origin);return}
    if(action==='complete'){save('complete');return}
    if(action==='replay'){location.reload();return}
    location.replace(action==='play'?home.href+'?afterLesson=play':home.href);
  }

  if(params.get('lesson')!=='first'){
    const modal=document.createElement('dialog');
    modal.id='lessonWindow';modal.setAttribute('aria-label','李白的实战课');
    document.body.append(modal);
    let frame,opener;
    const openLesson=()=>{
      if(modal.open)return;
      opener=document.activeElement;
      frame=document.createElement('iframe');frame.title='三轮新手实战';frame.src=home.href+'?lesson=first';
      modal.replaceChildren(frame);modal.showModal();
      byId('lessonInvite')?.remove();
      try{if(!localStorage.getItem(storageKey))save('visited')}catch{}
    };
    const closeLesson=()=>{modal.close();modal.replaceChildren();frame=null;opener?.focus?.({preventScroll:true})};
    modal.addEventListener('cancel',event=>{event.preventDefault();closeLesson()});
    window.addEventListener('message',event=>{
      if(!frame||event.source!==frame.contentWindow||event.origin!==location.origin||event.data?.type!=='poetry-first-lesson')return;
      switch(event.data.action){
        case 'complete':save('complete');break;
        case 'replay':frame.src=home.href+'?lesson=first';break;
        case 'exit':closeLesson();break;
        case 'play':closeLesson();PoemTableBridge.quickStart();break;
      }
    });
    byId('guideStart').onclick=openLesson;
    byId('guideSkip').onclick=()=>Pages.show('home');
    let seen=false;
    try{seen=Boolean(localStorage.getItem(storageKey))}catch{}
    if(!seen){
      const invite=document.createElement('aside');invite.id='lessonInvite';
      invite.innerHTML='<button type="button" class="lesson-join"><img src="art/folio-edition/avatars/li-bai-3.webp" alt=""><span><b>第一次来？</b><small>跟李白练一局 →</small></span></button><button type="button" class="lesson-later" aria-label="稍后学习">×</button>';
      byId('page-home').querySelector('.spring-top').append(invite);
      invite.querySelector('.lesson-join').onclick=openLesson;
      invite.querySelector('.lesson-later').onclick=()=>{save('later');invite.remove();byId('homeGuide').focus()};
    }
    if(params.get('afterLesson')==='play')PoemTableBridge.quickStart();
    if(params.get('tutorial')==='1')openLesson();
    return;
  }

  document.body.classList.add('first-lesson');
  if(matchMedia('(max-width: 700px)').matches){
    const quality=byId('tableQuality');
    quality.value='low';quality.dispatchEvent(new Event('change'));
  }
  config=normalizeConfig(clone(DEFAULT_CONFIG));
  const titles=['望庐山瀑布','赠汪伦','独坐敬亭山','将进酒·节选'];
  function seat(name,poet,form,poems){
    const hero=config[poet].heroes.find(h=>h.id===form);
    return newPlayer(name,poet,poems,{...DEF_STATS,...hero.base},form);
  }
  function take(seat,poem,line){
    const index=seat.deck.findIndex(c=>c.poem===poem&&c.lineNo===line);
    if(index<0)throw Error('教学牌缺失 '+poem+line);
    return seat.deck.splice(index,1)[0];
  }
  const own=seat('我方','李白','捉月狂客',titles);
  const foe=seat('对方','杜甫','困守长安',['登高','春望','绝句','望岳']);
  const attack=take(own,titles[0],4),guard=take(own,titles[1],1),finish=take(own,titles[3],1);
  const reserve=take(own,titles[2],2),other=take(own,titles[3],2),reply=take(foe,'登高',3);
  own.hand=[attack];own.deck.unshift(guard,reserve,finish,other);
  foe.hand=[reply];foe.grave=foe.deck.splice(4);
  state={lesson:true,player:own,enemy:foe,round:1,turn:'player',selected:[],netlog:[],over:false,result:'',outcome:''};
  // The opponent passes, then answers with a real attack, then gives the learner the final move.
  enemyChoose=()=>state.round===2?[reply]:[];

  const board=byId('tableExperience');
  const flat=document.createElement('div');flat.className='lesson-flat';
  flat.innerHTML='<div><b>杜甫</b><span></span></div><div><b>你</b><span></span></div>';
  byId('tableStage').append(flat);
  const header=document.createElement('header');header.className='lesson-head';
  header.innerHTML='<strong>初试诗席</strong><ol aria-label="教学进度"><li>进攻</li><li>防守</li><li>破局</li></ol><button id="lessonExit" type="button">退出教学</button>';
  const coach=document.createElement('aside');coach.className='lesson-coach';
  coach.innerHTML='<div class="lesson-guide-face"><img src="art/poet-forms/li-bai-3-face.webp" alt=""><b>李白</b></div><div class="lesson-lines" aria-live="polite" aria-atomic="true"><h1 id="lessonTitle"></h1><p id="lessonText"></p><p id="lessonCorrection"></p></div><div class="lesson-coach-actions"><button id="lessonNext" type="button"></button><button id="lessonHint" type="button" hidden>给我提示</button></div>';
  const seats=document.createElement('div');seats.id='lessonSeats';
  for(const [key,name] of [['enemy','杜甫'],['player','你']]){
    const chip=document.createElement('div');chip.dataset.lessonSeat=key;
    chip.innerHTML='<b>'+name+'</b><span>文心 <strong></strong></span><span>护甲 <strong></strong></span>';
    seats.append(chip);
  }
  board.append(header,coach,seats);
  const summary=document.createElement('div');summary.id='lessonEndActions';
  summary.innerHTML='<button id="lessonReplay" type="button">再练一次</button><button id="lessonDuel" type="button">进入普通对局</button>';
  byId('endOverlay').querySelector('.endBox').append(summary);
  byId('lessonReplay').onclick=()=>signal('replay');byId('lessonDuel').onclick=()=>signal('play');
  byId('lessonExit').onclick=()=>signal('exit');
  let phase='intro',hint=false,correction='',lastPhase='',completed=false,submittedRound=0;
  const wanted=()=>[attack,guard,finish][state.round-1];
  const info={
    intro:['先看懂胜负','杜甫只剩 5 点文心。文心是手牌和牌库的总张数，把他的文心打到 0 就赢了。','看看我的手牌'],
    strike:['选一句进攻','点亮手边的《望庐山瀑布》。牌底写着「攻击 2」，这一句可以打掉对手 2 点文心。'],
    block:['先挡住这次攻击','杜甫这轮会打出「攻击 2」。点《赠汪伦》的「护甲 2」，先替自己挡住这一下。'],
    exam:['哪一张能赢？','杜甫还剩 2 点文心。这次由你看牌底的效果，选一句能直接取胜的诗。'],
    confirm:['把这一句打出去','金边和抬起的牌表示已经选中。点「确认出牌」，双方就会亮牌结算。'],
    wait:['双方亮牌','看牌桌上的攻防，再看文心和护甲的变化。'],
  };
  const choice=()=>['strike','block','exam'][state.round-1];
  function setText(id,value){const el=byId(id);if(el.textContent!==value)el.textContent=value}
  function drawPanel(title,text,next=''){
    setText('lessonTitle',title);setText('lessonText',text);setText('lessonCorrection',correction);
    byId('lessonNext').hidden=!next;setText('lessonNext',next);
    byId('lessonHint').hidden=phase!=='exam'||hint;
  }
  function update(){
    const clash=state.lastClash;
    if(state.over){
      if(!completed){
        completed=true;signal('complete');
        byId('endSub').textContent='你已独立选出制胜句。普通对局也按相同的顺序选牌、确认、结算。';
        byId('lessonDuel').focus({preventScroll:true});
      }
      return;
    }
    if(phase==='wait'&&state.turn==='player'&&clash?.round===submittedRound&&state.round>submittedRound){
      phase=clash.round===1?'afterStrike':'afterBlock';
    }
    const target=wanted();
    if(phase===choice()&&state.selected.includes(target?.id))phase='confirm';
    if(phase==='confirm'&&!state.selected.length&&state.turn==='player')phase=choice();
    const chapter=phase==='afterStrike'?1:phase==='afterBlock'?2:state.round;
    header.querySelectorAll('li').forEach((li,i)=>{
      if(i+1===chapter)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current');
      li.classList.toggle('finished',i+1<chapter);
    });
    for(const chip of seats.children){
      const p=state[chip.dataset.lessonSeat],values=chip.querySelectorAll('strong');
      values[0].textContent=p.hand.length+p.deck.length;values[1].textContent=p.armor;
    }
    for(const [index,side] of ['enemy','player'].entries()){
      const p=state[side],card=p.played[0]||(side==='player'&&p.hand.find(c=>state.selected.includes(c.id)));
      flat.children[index].querySelector('span').textContent=card?card.verse+' · '+card.effectText:'待出牌';
    }
    board.dataset.lessonPhase=phase;
    for(const el of byId('tableHandFan').children){
      const active=el.dataset.cardId===target?.id&&(phase==='strike'||phase==='block'||(phase==='exam'&&hint));
      el.classList.toggle('lesson-target',active);
      el.setAttribute('aria-disabled',String(!['strike','block','exam','confirm'].includes(phase)));
    }
    const play=byId('tablePlay');
    play.disabled=phase!=='confirm';
    if(phase==='afterStrike'){
      drawPanel('这一击打中了','攻击命中，杜甫的文心从 5 降到 '+(foe.hand.length+foe.deck.length)+'。你打出的牌也进入墓地；补牌只是把牌库里的牌移到手上。','试试防守');
    }else if(phase==='afterBlock'){
      const hit=clash.player;
      drawPanel('护甲挡住了','你获得 '+hit.gained+' 点护甲，挡住 '+hit.blocked+' 点攻击，受伤 '+hit.lost+'。杜甫也打出了一张手牌，文心只剩 '+(foe.hand.length+foe.deck.length)+'。','我自己试试');
    }else if(info[phase]){
      const words=info[phase];
      drawPanel(words[0],phase==='confirm'&&state.round>1?'已选「'+target.effectText+'」。点「确认出牌」结算，再点一次这张牌可以撤回。':words[1],words[2]);
    }
    if(lastPhase!==phase){
      if(phase==='confirm')play.focus({preventScroll:true});
      if(phase==='afterBlock'||phase==='afterStrike')byId('lessonNext').focus({preventScroll:true});
      lastPhase=phase;
    }
  }
  byId('lessonNext').onclick=()=>{phase=choice();correction='';update();byId('tableHandFan').querySelector('.lesson-target,button')?.focus({preventScroll:true})};
  byId('lessonHint').onclick=()=>{hint=true;correction='找《将进酒·节选》的第一句，牌底写着「攻击 2」。';update()};
  document.addEventListener('click',event=>{
    const el=event.target.closest?.('#tableHandFan .fan-card,#tablePlay');
    if(!el)return;
    if(el.id==='tablePlay'){
      if(phase!=='confirm'){event.stopImmediatePropagation();return}
      submittedRound=state.round;phase='wait';correction='';return;
    }
    if(!['strike','block','exam','confirm'].includes(phase)){event.stopImmediatePropagation();return}
    const card=own.hand.find(c=>c.id===el.dataset.cardId);
    if(!card||card!==wanted()){
      event.stopImmediatePropagation();
      correction=card?'这句是「'+card.effectText+'」。'+(state.round===2?'杜甫要进攻，找能增加护甲的那句。':'要打掉对手的文心，请找「攻击 2」。'):'请先看牌底的效果。';
      update();return;
    }
    correction='';
  },true);
  // Lock the practice view to its three real actions, including touch long-press and keyboard shortcuts.
  byId('tableStage').inert=true;
  document.addEventListener('contextmenu',e=>{e.preventDefault();e.stopImmediatePropagation()},true);
  document.addEventListener('pointerdown',e=>{if(e.target.closest('#tableHandFan'))e.stopImmediatePropagation()},true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();signal('exit')}
    else if(e.key.toLowerCase()==='i'){e.stopImmediatePropagation()}
  },true);
  PoemTableBridge.subscribe(update);
  Pages.show('battle');render();update();
})();
