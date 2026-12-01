import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
export function makeSimulator(before=false){
 const root=path.resolve(before?'godotpoemfight/web-6.3':'godotpoemfight/web-6.35test'),math=Object.create(Math),noop=()=>{},el={innerHTML:'',textContent:''};
 const c=vm.createContext({console,structuredClone,Math:math,Date,JSON,localStorage:{getItem:()=>null,setItem:noop},document:{getElementById:()=>el,querySelector:()=>el},setTimeout:noop,render:noop,showEndOverlay:noop,Sfx:{draw:noop},hideEndOverlay:noop,Pages:{show:noop}});c.window=c;c.globalThis=c;
 for(const f of ['flashHit','slashFX','floatFX','shieldFX','shredFX','drawFX','pierceFX','mendFX','seekFX','chainFX','pasFX','poemCinematic','burstFX','resoFX'])c[f]=noop;
 if(!before)vm.runInContext(fs.readFileSync(path.join(root,'card-profile-635.js'),'utf8'),c);
 vm.runInContext(fs.readFileSync(path.join(root,'game-data.js'),'utf8'),c);
 vm.runInContext(fs.readFileSync(path.join(root,'engine.js'),'utf8'),c);
 vm.runInContext(`
 log=()=>{};
 const simForms=Object.keys(config).flatMap(poet=>heroesFor(poet).map(h=>({poet,hero:h.name,id:h.id,stats:{...DEF_STATS,...h.base}})));
 globalThis.meta=JSON.parse(JSON.stringify({forms:simForms,pools:Object.keys(config).map(poet=>({poet,poems:config[poet].poems}))}));
 globalThis.simulate=(a,b,ad,bd,seed)=>{
  let x=seed>>>0;Math.random=()=>{x+=0x6D2B79F5;let t=x;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};
  const fa=simForms[a],fb=simForms[b],p=newPlayer('A',fa.poet,ad,fa.stats,fa.id),q=newPlayer('B',fb.poet,bd,fb.stats,fb.id);
  state={player:p,enemy:q,round:1,selected:[],turn:'player',over:false};draw(p,p.stats.initHand);draw(q,q.stats.initHand);
  const choose=(self,foe)=>{const op=state.player,oe=state.enemy;state.player=foe;state.enemy=self;const cards=enemyChoose();state.player=op;state.enemy=oe;return cards};
  let capBad=0,conserveBad=0,reso=0;resoFX=()=>{reso++};
  for(let r=1;r<=80;r++){
   state.round=r;if(r>1){draw(p,p.stats.drawPerTurn);draw(q,q.stats.drawPerTurn)}
   if(checkEnd())return {winner:state.outcome==='win'?0:state.outcome==='lose'?1:-1,round:r,timeout:false,full:p.fullDone.length+q.fullDone.length,capBad,conserveBad,reso};
   const pc=choose(p,q);playCards(p,pc);const qc=choose(q,p);playCards(q,qc);
   resolveCards(p,q,pc);resolveCards(q,p,qc);p.played=[];q.played=[];
   for(const t of [p,q]){const all=[...t.deck,...t.hand,...t.grave];if(all.length!==16||new Set(all.map(c=>c.id)).size!==16)conserveBad++;if(t.effectBudget?.damage>9)capBad++}
   if(checkEnd())return {winner:state.outcome==='win'?0:state.outcome==='lose'?1:-1,round:r,timeout:false,full:p.fullDone.length+q.fullDone.length,capBad,conserveBad,reso};
  }
  return {winner:-1,round:80,timeout:true,full:p.fullDone.length+q.fullDone.length,capBad,conserveBad,reso};
 };`,c);
 return {meta:c.meta,game:c.simulate};
}
