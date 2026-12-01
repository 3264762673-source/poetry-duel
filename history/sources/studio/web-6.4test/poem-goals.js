/* Presentation only: uses the same public snapshot as the table. */
(function(){
 const box=document.createElement('aside');box.id='poemGoals';box.hidden=true;box.setAttribute('aria-label','留诗与成篇目标');
 box.innerHTML='<details open><summary>留诗待成 <small>四句成篇 · 意境共鸣</small></summary><div id="poemGoalsBody"></div></details>';
 document.getElementById('tableExperience').append(box);
 const paint=()=>{
  const s=PoemTableBridge.getPublicState(),inspector=document.getElementById('tableInspector');
  box.hidden=!s||!inspector.hidden;if(box.hidden)return;
  const body=box.querySelector('#poemGoalsBody');body.replaceChildren();
  const poems=config[s.player.poet]?.poems.filter(p=>pickedTitles().includes(p.title))||[];
  for(const p of poems){
   const held=s.player.hand.filter(c=>c.poem===p.title),numbers=new Set(held.map(c=>c.lineNo));
   const missing=[1,2,3,4].filter(n=>!numbers.has(n));
   const spent=s.player.grave.filter(c=>c.poem===p.title).length;
   const res=p.full.resonanceTag,ready=!!res&&s.player.fullDone.some(f=>f.title!==p.title&&f.tags.includes(res));
   const el=document.createElement('section');el.dataset.ready=String(numbers.size===4);
   const h=document.createElement('h3');h.textContent=p.title+' · '+numbers.size+'/4';
   const progress=document.createElement('div');progress.className='poem-pips';
   for(let n=1;n<=4;n++){const pip=document.createElement('i');pip.textContent=String(n);pip.dataset.held=String(numbers.has(n));progress.append(pip);}
   const status=document.createElement('p');status.textContent=missing.length?'缺第'+missing.join('、')+'句'+(spent?' · '+spent+'句在墓地':''):'四句已齐，可选中整诗打出';
   const reward=document.createElement('p');let ops=p.full.ops;
   if(s.player.poet==='高适'&&['除夜作','送李少府贬峡中王少府贬长沙','醉后赠张九旭','咏史'].includes(p.title))ops=[...ops,{type:'attack',value:2}];
   reward.textContent='成篇：'+opsText(ops)+(s.player.poet==='王维'?'（被动每项再+1）':'');
   const resonance=document.createElement('p');resonance.className='goal-resonance';resonance.textContent=res?(ready?'共鸣已点亮 · ':'先完成另一首'+res+'意境诗 → ')+opsText(p.full.resonanceOps):'保留核心句，用其他诗的工具句过渡';
   el.append(h,progress,status,reward,resonance);body.append(el);
  }
  const note=document.createElement('small');note.textContent='留牌会占手位，必要时拆诗自救。效果受本轮限额与手牌上限约束。';body.append(note);
 };
 PoemTableBridge.subscribe(paint);new MutationObserver(paint).observe(document.getElementById('tableInspector'),{attributes:true,attributeFilter:['hidden']});paint();
})();
