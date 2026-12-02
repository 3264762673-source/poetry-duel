import {chainHint,ELEMENT_COLORS} from './chain-hints.mjs';
// Screen-space presentation: readable fan, original status strips, fixed camera controls.
const $=id=>document.getElementById(id);
export function mountTableUI(){
 const root=$('tableExperience'),fan=document.createElement('div');fan.id='tableHandFan';fan.setAttribute('aria-label','我的扇形手牌');root.appendChild(fan);
 const arrange=()=>{const count=fan.children.length;if(!count)return;const width=Math.min(166,Math.max(100,fan.clientWidth/5.7)),step=Math.min(width-12,(fan.clientWidth-width)/Math.max(1,count-1));fan.style.setProperty('--card-width',width+'px');fan.style.setProperty('--fan-step',step+'px');fan.style.setProperty('--exposed-width',Math.max(44,step-8)+'px')};new ResizeObserver(arrange).observe(fan);fan.arrange=arrange;
 const enemy=$('enemyStrip'),player=$('playerPortrait').closest('.sideStrip');
 for(const [el,side]of [[enemy,'enemy'],[player,'player']]){el.classList.add('table-original-strip',side);root.appendChild(el)}
 const round=document.querySelector('.table-round');root.appendChild(round);
 root.appendChild($('tablePlay'));$('tablePlay').textContent='确认出牌';
 $('tableView').hidden=true;$('tableResetView').hidden=true;
 $('tableHover').textContent='固定视角 · 右键查看卡牌';
 $('tableHelpPanel').querySelectorAll('p')[3].textContent='牌桌视角固定。手牌左键选入连携，右键查看大图与效果；Esc 关闭详情。';
 $('table2D').addEventListener('click',()=>{const enabled=!document.body.classList.contains('table-enabled');if(enabled){root.append(enemy,player)}else{const arena=$('arena');arena.prepend(enemy);arena.insertBefore(player,arena.querySelector('.handWrap'))}});
 return fan;
}
export function renderHandFan(fan,s,bridge,inspect){
 const hand=s.handSort?[...s.player.hand].sort((a,b)=>(a.poet+a.poem).localeCompare(b.poet+b.poem)||a.lineNo-b.lineNo):s.player.hand;
 const active=document.activeElement?.dataset?.cardId;const ordered=s.selection.ids.map(id=>s.player.hand.find(c=>c.id===id)).filter(Boolean);
 fan.replaceChildren();fan.style.setProperty('--fan-count',hand.length);
 hand.forEach((raw,i)=>{const c=bridge.cardInfo(raw),selected=s.selected.includes(c.id),b=document.createElement('button');b.type='button';b.className='fan-card'+(selected?' selected':'');b.dataset.cardId=c.id;b.dataset.effect=c.type;b.setAttribute('aria-pressed',String(selected));b.setAttribute('aria-label',`${c.poem}，第${c.lineNo}句，${c.verse}，${c.effectText}`);b.style.setProperty('--fan-index',i);b.style.setProperty('--fan-offset',i-(hand.length-1)/2);b.style.setProperty('--fan-angle',`${(i-(hand.length-1)/2)*2.4}deg`);b.style.setProperty('--fan-drop',`${Math.abs(i-(hand.length-1)/2)**2*1.1}px`);
 const img=document.createElement('img');img.src=c.art;img.alt='';img.draggable=false;
 const heading=document.createElement('strong');heading.className='fan-name';heading.textContent=c.poem;
 const ordinal=document.createElement('span');ordinal.className='fan-ordinal';ordinal.textContent=`${c.lineNo} / 4`;
 const verse=document.createElement('span');verse.className='fan-verse';verse.textContent=c.verse;
 const effect=document.createElement('span');effect.className='fan-effect';effect.textContent=c.effectText;
 const chain=document.createElement('span');chain.className='fan-chain';chain.append(document.createTextNode('接 '));for(const color of c.accept){const dot=document.createElement('i');dot.textContent=color;dot.style.setProperty('--element-color',ELEMENT_COLORS[color]);chain.appendChild(dot)}if(!c.accept.length)chain.append(document.createTextNode('止'));const element=document.createElement('span');element.className='fan-element';element.textContent=c.color;element.style.setProperty('--element-color',ELEMENT_COLORS[c.color]);const hint=chainHint(c,ordered,selected,s.canAct,bridge.fits(c.id));b.dataset.link=hint.kind;const hintEl=document.createElement('span');hintEl.className='fan-link-hint';hintEl.textContent=selected?'已选 '+(s.selection.ids.indexOf(c.id)+1):hint.text;b.setAttribute('aria-label',b.getAttribute('aria-label')+'，'+c.color+'，'+hint.text);
 const order=document.createElement('span');order.className='fan-order';order.textContent=selected?String(s.selection.ids.indexOf(c.id)+1):'';
 b.append(img,heading,ordinal,verse,effect,chain,order,element,hintEl);let held=false;b.onclick=()=>{if(held){held=false;return}if(bridge.canAct())bridge.select(c.id)};b.oncontextmenu=e=>{e.preventDefault();inspect(c,'player-hand')};b.ondblclick=()=>inspect(c,'player-hand');let hold;
 b.onpointerdown=e=>{held=false;if(e.pointerType==='touch')hold=setTimeout(()=>{held=true;inspect(c,'player-hand');hold=null},550)};b.onpointerup=b.onpointercancel=()=>{clearTimeout(hold)};
 fan.appendChild(b);
 });
 fan.arrange();
 if(active)fan.querySelector(`[data-card-id="${CSS.escape(active)}"]`)?.focus({preventScroll:true});
}
