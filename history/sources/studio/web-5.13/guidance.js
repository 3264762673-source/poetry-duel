/* ================================================================
   5.13 前后接句与连携压力引导
   只读取 canConnect / analyzeCards 及公开状态，不参与出牌、结算或数值。
   ================================================================ */
(function initPoem513ConnectionGuide(global){
  'use strict';

  const KIND_META=Object.freeze({
    front:{label:'◀ 接前',className:'link-front'},
    back:{label:'接后 ▶',className:'link-back'},
    both:{label:'◀ 两端 ▶',className:'link-both'},
    insert:{label:'↔ 中插',className:'link-insert'},
    reorder:{label:'⟳ 自动重排',className:'link-reorder'},
    invalid:{label:'× 不可接',className:'link-invalid'},
    cap:{label:'已达上限',className:'link-invalid'}
  });

  function accepts(card){
    return Array.isArray(card&&card.accept)?card.accept:[];
  }

  function colorList(colors){
    return colors&&colors.length?colors.join(' / '):'无';
  }
  function pressureOf(length){ return Math.max(0,length*(length-1)); }

  /* 纯表现分类：trialOrder 必须来自引擎 analyzeCards，分类本身不决定合法性。 */
  function classifyCandidate(candidate,ordered,trialOrder,canLink,capReached=false){
    if(capReached){
      return {kind:'cap',legal:false,detail:'连携已达上限；先取消一张已选诗句再调整。',equation:''};
    }
    if(!candidate||!ordered||!ordered.length||!trialOrder){
      const first=ordered&&ordered[0],last=ordered&&ordered[ordered.length-1];
      const detail=first&&last
        ? `不能接前：此牌可接 ${colorList(accepts(candidate))}，需包含 ${first.color}；不能接后：链尾可接 ${colorList(accepts(last))}，此牌为 ${candidate&&candidate.color||'未知'}。`
        : '当前选择无法形成合法颜色链。';
      return {kind:'invalid',legal:false,detail,equation:''};
    }
    const first=ordered[0],last=ordered[ordered.length-1];
    const atFront=Boolean(canLink(candidate,first));
    const atBack=Boolean(canLink(last,candidate));
    if(atFront&&atBack){
      return {kind:'both',legal:true,detail:`既可放在链首，也可放在链尾；加入后为${trialOrder.length}句连携，基础压力${pressureOf(trialOrder.length)}。`,equation:`${candidate.color} → ${first.color} / ${last.color} → ${candidate.color}`};
    }
    if(atFront){
      return {kind:'front',legal:true,detail:`放在当前链首之前：此牌可接 ${first.color}；加入后压力${pressureOf(trialOrder.length)}。`,equation:`${candidate.color} → ${first.color}`};
    }
    if(atBack){
      return {kind:'back',legal:true,detail:`放在当前链尾之后：链尾可接此牌的 ${candidate.color}；加入后压力${pressureOf(trialOrder.length)}。`,equation:`${last.color} → ${candidate.color}`};
    }
    for(let index=0;index<ordered.length-1;index+=1){
      if(canLink(ordered[index],candidate)&&canLink(candidate,ordered[index+1])){
        return {kind:'insert',legal:true,detail:`可插入第 ${index+1} 与第 ${index+2} 句之间；加入后压力${pressureOf(trialOrder.length)}。`,equation:`${ordered[index].color} → ${candidate.color} → ${ordered[index+1].color}`};
      }
    }
    const trialColors=trialOrder.map(card=>card.color).join(' → ');
    return {kind:'reorder',legal:true,detail:`加入后仍合法；系统将重排为${trialOrder.length}句连携，基础压力${pressureOf(trialOrder.length)}。`,equation:trialColors};
  }

  const guidanceApi=Object.freeze({classifyCandidate,pressureOf});
  global.POEM513_GUIDANCE=guidanceApi;
  global.POEM512_GUIDANCE=guidanceApi;

  if(typeof document==='undefined'||typeof render!=='function') return;

  const guide=document.getElementById('chainGuide');
  const guideTitle=document.getElementById('chainGuideTitle');
  const guideFlow=document.getElementById('chainGuideFlow');
  const guideDetail=document.getElementById('chainGuideDetail');
  if(!guide||!guideTitle||!guideFlow||!guideDetail) return;

  function setGuideState(name,title,detail){
    guide.className='chainGuide '+name;
    guideTitle.textContent=title;
    guideDetail.textContent=detail;
  }

  function elementToken(color,label=color){
    const token=document.createElement('span');
    token.className='chainElement';
    const palette=typeof colorHex==='object'&&colorHex?colorHex:null;
    token.style.setProperty('--element-color',(palette&&palette[color])||'#d9a314');
    token.textContent=label;
    return token;
  }

  function textNode(className,text){
    const node=document.createElement('span');
    node.className=className;
    node.textContent=text;
    return node;
  }

  function renderIdle(){
    setGuideState('is-idle','选择任意诗句作为起点','每轮至少吟一句。新句会永久写入对应诗稿；同诗3句引章找缺句，4句成章。');
    guideFlow.replaceChildren(textNode('guideInstruction','起句 → 接句 → 三句引章 → 四句成章 · 双章获胜'));
  }

  function renderValid(ordered){
    const capped=ordered.length>=CHAIN_CAP;
    const pressure=pressureOf(ordered.length),burst=ordered.length>=3;
    const milestone=typeof selectedMilestone513==='function'&&state&&state.player?selectedMilestone513(state.player,ordered):null;
    const milestoneText=milestone?`《${milestone.title}》${milestone.label}`:'';
    setGuideState(capped?'is-cap':burst?'is-burst':'is-valid',capped?`四句终结 · 压势 ${pressure}`:burst?`三句成势 · 压势 ${pressure}`:`连携 ×${ordered.length} · 压势 ${pressure}`,
      milestoneText?`${milestoneText}；结算后写入公开诗稿。`:capped?'四句连携达到上限：基础句压12；本次每个新句位都会推进对应诗稿。':burst?'三句基础句压6；对手仅出一／零句时，净压6可直接吟破满槽。':`当前顺序：${ordered.map(card=>card.color).join(' → ')}。继续接句，同时推进诗稿。`);
    guideFlow.replaceChildren();
    const front=textNode('guideEndpoint front','◀ 前插需接');
    guideFlow.append(front,elementToken(ordered[0].color));
    guideFlow.append(textNode('guideDivider','│'));
    ordered.forEach((card,index)=>{
      guideFlow.append(elementToken(card.color,String(index+1)+'·'+card.color));
      if(index<ordered.length-1) guideFlow.append(textNode('guideArrow','→'));
    });
    guideFlow.append(textNode('guideDivider','│'));
    guideFlow.append(textNode('guideEndpoint back','链尾开放'));
    const tailAccept=accepts(ordered[ordered.length-1]);
    if(tailAccept.length) tailAccept.forEach(color=>guideFlow.append(elementToken(color)));
    else guideFlow.append(textNode('guideStop','止'));
    guideFlow.append(textNode('guideEndpoint back','▶'));
    guideFlow.append(textNode('guidePressure513',burst?`爆发 ${pressure}`:`压势 ${pressure}`));
  }

  function renderBroken(selected,analysis){
    setGuideState('is-broken','颜色链断开 · 取消标红诗句',analysis.message||'选中的诗句无法形成合法颜色链。');
    guideFlow.replaceChildren();
    selected.forEach((card,index)=>{
      guideFlow.append(elementToken(card.color,String(index+1)+'·'+card.color));
      if(index<selected.length-1) guideFlow.append(textNode('guideBreak','×'));
    });
    guideFlow.append(textNode('guideErrorText','当前选择不可打出'));
  }

  function addTip(cardElement,classification){
    const meta=KIND_META[classification.kind]||KIND_META.invalid;
    cardElement.classList.add(meta.className);
    cardElement.classList.toggle('canlink',classification.legal);
    cardElement.classList.toggle('dimmed',!classification.legal);
    cardElement.dataset.linkKind=classification.kind;
    cardElement.dataset.linkReason=classification.detail;
    cardElement.title=classification.detail;
    cardElement.setAttribute('aria-label',`${(cardElement.textContent||'诗句').trim()}；${meta.label}；${classification.detail}`);

    const oldTip=cardElement.querySelector('.linkTip');
    if(oldTip) oldTip.remove();
    const tip=document.createElement('div');
    tip.className='linkTip '+meta.className;
    const label=document.createElement('b');
    label.textContent=meta.label;
    tip.appendChild(label);
    if(classification.equation){
      const equation=document.createElement('small');
      equation.textContent=classification.equation;
      tip.appendChild(equation);
    }
    cardElement.appendChild(tip);

    const reason=document.createElement('div');
    reason.className='linkReason';
    reason.textContent=classification.detail;
    cardElement.appendChild(reason);
  }

  function clearLegacyGuidance(cardElement){
    cardElement.classList.remove('canlink','dimmed','link-front','link-back','link-both','link-insert','link-reorder','link-invalid','chain-start','chain-end','chain-conflict','remove-fix');
    delete cardElement.dataset.linkKind;
    delete cardElement.dataset.linkReason;
    cardElement.removeAttribute('title');
    cardElement.removeAttribute('aria-label');
    cardElement.querySelectorAll('.linkTip,.linkReason,.endpointFlag').forEach(node=>node.remove());
  }

  function handCardElement(id){
    return Array.from(document.querySelectorAll('#hand .card')).find(element=>element.dataset.id===id)||null;
  }

  function decorateSelected(ordered){
    ordered.forEach((card,index)=>{
      const element=handCardElement(card.id);
      if(!element) return;
      if(index===0) element.classList.add('chain-start');
      if(index===ordered.length-1) element.classList.add('chain-end');
      const flag=document.createElement('span');
      flag.className='endpointFlag '+(index===0?'front':'')+(index===ordered.length-1?' back':'');
      flag.textContent=index===0&&index===ordered.length-1?'起句 · 链首/链尾':index===0?'链首':index===ordered.length-1?'链尾':'链中';
      element.appendChild(flag);
    });
  }

  function renderConnectionGuidance(){
    if(!state||!state.player||!Array.isArray(state.player.hand)){
      renderIdle();
      return;
    }
    const handElements=Array.from(document.querySelectorAll('#hand .card'));
    handElements.forEach(clearLegacyGuidance);
    const selected=selectedCards();
    if(!selected.length){
      renderIdle();
      document.getElementById('playBtn')?.classList.remove('chain-ready','chain-blocked','burst-ready');
      delete guide.dataset.chainLength;
      delete guide.dataset.pressure;
      return;
    }
    const analysis=analyzeCards(selected);
    const playButton=document.getElementById('playBtn');
    playButton&&playButton.classList.toggle('chain-ready',analysis.ok);
    playButton&&playButton.classList.toggle('chain-blocked',!analysis.ok);
    playButton&&playButton.classList.toggle('burst-ready',Boolean(analysis.ok&&analysis.cards&&analysis.cards.length>=3));

    if(!analysis.ok){
      renderBroken(selected,analysis);
      selected.forEach(card=>{
        const element=handCardElement(card.id);
        if(!element) return;
        element.classList.add('chain-conflict');
        const remaining=selected.filter(item=>item.id!==card.id);
        if(!remaining.length||analyzeCards(remaining).ok){
          element.classList.add('remove-fix');
          const reason=document.createElement('div');
          reason.className='linkReason selectedReason';
          reason.textContent='取消此牌可恢复合法颜色链';
          element.appendChild(reason);
          element.title='取消此牌可恢复合法颜色链';
        }
      });
      handElements.filter(element=>!element.classList.contains('selected')).forEach(element=>{
        addTip(element,{kind:'invalid',legal:false,equation:'',detail:'当前已选诗句处于断链状态；先取消一张标红诗句，再继续连接。'});
      });
      return;
    }

    const ordered=analysis.cards;
    guide.dataset.chainLength=String(ordered.length);
    guide.dataset.pressure=String(pressureOf(ordered.length));
    renderValid(ordered);
    decorateSelected(ordered);
    const capped=ordered.length>=CHAIN_CAP;
    handElements.filter(element=>!element.classList.contains('selected')).forEach(element=>{
      const candidate=state.player.hand.find(card=>card.id===element.dataset.id);
      if(!candidate) return;
      const trial=analyzeCards([...selected,candidate]);
      const classification=classifyCandidate(candidate,ordered,trial.ok?trial.cards:null,canConnect,capped);
      addTip(element,classification);
    });
  }

  const legacyRender=render;
  render=function renderWithConnectionGuide(){
    const result=legacyRender.apply(this,arguments);
    renderConnectionGuidance();
    return result;
  };

  renderConnectionGuidance();
})(globalThis);
