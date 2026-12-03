/* Presentation only: uses the same public snapshot as the table. */
(function(){
 const box=document.createElement('aside');box.id='poemGoals';box.hidden=true;box.setAttribute('aria-label','留诗与成篇目标');
 box.innerHTML='<details open><summary>成篇目标</summary><div id="poemGoalsBody"></div></details>';
 document.getElementById('tableExperience').append(box);
 const body=box.querySelector('#poemGoalsBody');
 let deckKey='',expanded=null;
 body.addEventListener('click',event=>{
  const row=event.target.closest('summary')?.parentElement;
  if(!row)return;
  event.preventDefault();
  expanded=row.open?null:row.dataset.title;
  for(const item of body.children)item.open=item.dataset.title===expanded;
 });
 const paint=()=>{
  const s=PoemTableBridge.getPublicState(),inspector=document.getElementById('tableInspector');
  box.hidden=!s||!inspector.hidden;if(box.hidden)return;
  const focused=document.activeElement.closest('#poemGoalsBody details')?.dataset.title;
  body.replaceChildren();
  const poems=config[s.player.poet]?.poems.filter(p=>state.player.titles.includes(p.title))||[];
  const key=JSON.stringify([s.player.poet,poems.map(p=>p.title)]);
  if(deckKey!==key){
   deckKey=key;
   const heldCount=p=>new Set(s.player.hand.filter(c=>c.poem===p.title).map(c=>c.lineNo)).size;
   expanded=[...poems].sort((a,b)=>heldCount(b)-heldCount(a))[0]?.title;
  }
  for(const p of poems){
   const held=s.player.hand.filter(c=>c.poem===p.title),numbers=new Set(held.map(c=>c.lineNo));
   const missing=[1,2,3,4].filter(n=>!numbers.has(n));
   const spent=s.player.grave.filter(c=>c.poem===p.title).length;
   const res=p.full.resonanceTag,ready=!!res&&s.player.fullDone.some(f=>f.title!==p.title&&f.tags.includes(res));
   const el=document.createElement('details');el.className='goal-entry';el.dataset.title=p.title;el.dataset.ready=String(numbers.size===4);el.open=p.title===expanded;
   const h=document.createElement('summary');h.textContent=p.title;
   const count=document.createElement('span');count.textContent=numbers.size+'/4';h.append(count);
   const progress=document.createElement('div');progress.className='poem-pips';
   for(let n=1;n<=4;n++){const pip=document.createElement('i');pip.textContent=String(n);pip.dataset.held=String(numbers.has(n));progress.append(pip);}
   const status=document.createElement('p');status.textContent=missing.length?'缺第'+missing.join('、')+'句'+(spent?' · '+spent+'句在墓地':''):'四句已齐，可选中整诗打出';
   const done=s.player.fullDone.some(f=>f.title===p.title);
   const reward=document.createElement('p');reward.className='goal-reward';
   reward.textContent=done?'本局已触发成篇':'成篇　'+opsText(p.full.ops);
   const resonance=document.createElement('p');resonance.className='goal-resonance';resonance.textContent=res?(ready?'共鸣已点亮 · ':'先完成另一首'+res+'意境诗 → ')+opsText(p.full.resonanceOps):'保留核心句，用其他诗的工具句过渡';
   el.append(h,reward,progress,status);if(res&&!done)el.append(resonance);body.append(el);
   if(p.title===focused)h.focus({preventScroll:true});
  }
 };
 PoemTableBridge.subscribe(paint);new MutationObserver(paint).observe(document.getElementById('tableInspector'),{attributes:true,attributeFilter:['hidden']});paint();
})();
