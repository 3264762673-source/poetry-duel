/* Local tested deck presets; no external services. */
FX_META.chainatk.desc='整诗伤害=连携张数×N；散链倍率最多2，每轮散链势合计攻击最多3。';
FX_META.mend.desc='墓地N张返回牌库底；每轮散链最多2张，整诗额度放宽至5张。';
for(const type of ['attack','pierce','chainatk']) FX_META[type].desc+=' 每轮生命伤害共享上限：对手开局牌量的60%，向下取整。';
(function(){
 const key='poemfight:6.4test:preset-starts',original=renderDeckPage;
 const usage=()=>{try{return JSON.parse(localStorage.getItem(key)||'{}')}catch{return {}}};
 const exact=p=>p.titles.length===pickedTitles().length&&p.titles.every(t=>pickedTitles().includes(t));
 renderDeckPage=function(){
  original();const host=document.getElementById('deckStylePresets');host.replaceChildren();host.className='archetype-presets';
  const header=document.createElement('header');header.innerHTML='<b>形态流派</b><span>选择一套，再按自己的思路换诗</span>';host.append(header);
  const presets=(window.POEM63_PRESETS[build.heroId]||[]).filter(p=>p.poet===build.poet&&p.titles.length<=heroStats().maxPoems&&p.titles.every(t=>config[build.poet].poems.some(pm=>pm.title===t))),stats=usage();
  for(const p of presets){
   const button=document.createElement('button');button.type='button';button.className='archetype-card';button.dataset.deckStyle=p.style;button.dataset.presetId=p.id;button.setAttribute('aria-pressed',String(exact(p)));
   const title=document.createElement('strong');title.textContent=p.style;
   const badge=document.createElement('small');badge.className='archetype-count';badge.textContent=p.titles.length+'首 / '+p.titles.length*4+'张 · '+p.axis;
   const description=document.createElement('p');description.textContent=p.play;
   const combo=document.createElement('p');combo.className='archetype-combo';combo.textContent=p.combo;
   const footer=document.createElement('span');footer.className='archetype-stats';footer.textContent='本机单机开局 '+(stats[p.id]||0)+' 次'+(p.benchmark?' · 模拟得分率 '+(p.benchmark.rate*100).toFixed(1)+'%':'');
   const poems=document.createElement('span');poems.className='archetype-titles';poems.textContent=p.titles.join(' / ');
   button.append(title,badge,description,combo,poems,footer);
   button.onclick=()=>{setPicked(p.titles.slice());renderDeckPage();toast('已装入「'+p.style+'」'+p.titles.length+'首诗');};host.append(button);
  }
  const note=document.createElement('small');note.className='archetype-note';note.textContent='模拟得分率把平局按半胜计算，详见实验报告。开局计数只记录本机单机对战，不代表其他玩家使用率。';host.append(note);
 };
 const oldStart=startSoloGame;
 startSoloGame=function(){const previous=state;const result=oldStart.apply(this,arguments);if(state&&state!==previous){const p=(window.POEM63_PRESETS[build.heroId]||[]).find(exact);if(p){const values=usage();values[p.id]=(values[p.id]||0)+1;try{localStorage.setItem(key,JSON.stringify(values))}catch{}}}return result;};
})();
