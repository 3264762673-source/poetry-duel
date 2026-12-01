/* Local tested deck presets; no external services. */
FX_META.chainatk.desc='整诗伤害=连携张数×N；散链倍率最多2，每轮散链势合计攻击最多3。';
FX_META.mend.desc='墓地N张返回牌库底；每轮散链最多2张，整诗额度放宽至5张。';
for(const type of ['attack','pierce','chainatk']) FX_META[type].desc+=' 每轮生命伤害共享上限：对手开局牌量的60%，向下取整。';
(function(){
 const original=renderDeckPage;
 renderDeckPage=function(){
  original();const host=document.getElementById('deckStylePresets');host.replaceChildren();
  const label=document.createElement('span');label.textContent='设计流派 · 一键装入';host.append(label);
  const presets=(window.POEM63_PRESETS[build.heroId]||[]).filter(p=>p.poet===build.poet&&p.titles.every(t=>config[build.poet].poems.some(pm=>pm.title===t)));
  for(const p of presets){
   const button=document.createElement('button');button.className='secondary';button.textContent=p.style+(p.classification.includes('偏弱')?' · 偏弱候选':'');
   button.title=p.titles.join(' / ')+'\n'+p.play;button.dataset.deckStyle=p.style;
   button.setAttribute('aria-pressed',String(p.titles.every(t=>pickedTitles().includes(t))));
   button.onclick=()=>{setPicked(p.titles.slice());renderDeckPage();toast('已装入'+p.style+'四首诗，可继续手动调整');};host.append(button);
  }
 };
})();
