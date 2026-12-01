/* The guest sees their own list of poems. Every selection still goes through the original legality check. */
(()=>{
  const battle=document.getElementById('page-battle');
  const bank=document.createElement('section');
  bank.id='verseBank';bank.hidden=true;bank.setAttribute('aria-label','我的诗匣');
  bank.innerHTML='<div class="bank-time"><strong></strong><small></small></div><div class="bank-slots"></div>';
  battle.prepend(bank);
  let last='';
  function sync(){
    const s=state;
    bank.hidden=!s||s.over;
    if(bank.hidden){last='';return}
    const side=s.player,phase=Poetry65Clock.phase(s.round),can=PoemTableBridge.canAct();
    const used=side.effectBudget?.round===s.round&&side.effectBudget.phasePoem;
    const key=JSON.stringify([side.poet,side.titles,s.round,used,can,s.selected,side.hand.map(c=>c.id)]);
    if(key===last)return;
    last=key;
    bank.querySelector('strong').textContent=phase+'期 · 第'+s.round+'轮';
    bank.querySelector('small').textContent=used?'已应时 · '+used:'首句应时 +1';
    const slots=bank.querySelector('.bank-slots'),focus=document.activeElement?.closest('#verseBank button')?.dataset.title;
    slots.replaceChildren(...(side.titles||[]).map(title=>{
      const rule=Poetry65.poems[side.poet]?.[title];
      const held=side.hand.filter(c=>c.poem===title);
      const combo=longestColorChain(held);
      const on=combo.length>0&&combo.length===s.selected.length&&combo.every(c=>s.selected.includes(c.id));
      const b=document.createElement('button');b.type='button';b.dataset.title=title;
      b.dataset.match=String(!used&&rule?.phase===phase);
      b.setAttribute('aria-pressed',String(on));b.disabled=!can||!combo.length;
      const line=document.createElement('span');line.textContent=(rule?rule.role+' · '+rule.phase+'期':'自定')+'　'+held.length+'/4';
      const name=document.createElement('b');name.textContent=title;b.append(line,name);
      b.title=held.length?'预选本诗 '+combo.length+' 句，再点出牌':'手中暂无此诗';
      b.onclick=()=>{if(!PoemTableBridge.canAct())return;s.selected=on?[]:combo.map(c=>c.id);render()};
      return b;
    }));
    if(focus)Array.from(slots.children).find(b=>b.dataset.title===focus)?.focus({preventScroll:true});
  }
  PoemTableBridge.subscribe(sync);sync();
})();
