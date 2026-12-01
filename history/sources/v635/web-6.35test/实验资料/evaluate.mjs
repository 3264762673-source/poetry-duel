import fs from 'node:fs';
import {makeSimulator} from './simulator.mjs';
const out='outputs/poem635test-20260909',recipes=JSON.parse(fs.readFileSync(out+'/recipes.json')),results={};
for(const before of [true,false]){
 const sim=makeSimulator(before),rows=[];
 for(let a=0;a<18;a++)for(let b=a+1;b<18;b++)for(let seed=0;seed<10;seed++){
  const ad=recipes[sim.meta.forms[a].poet][seed%2].titles,bd=recipes[sim.meta.forms[b].poet][(seed>>1)%2].titles;
  for(const reverse of [false,true])rows.push({a:reverse?b:a,b:reverse?a:b,seed,reverse,...sim.game(reverse?b:a,reverse?a:b,reverse?bd:ad,reverse?ad:bd,965000+a*311+b*31+seed)});
 }
 fs.writeFileSync(out+(before?'/baseline-games.json':'/test-games.json'),JSON.stringify(rows));
 const mean=k=>rows.reduce((s,r)=>s+r[k],0)/rows.length;
 results[before?'baseline':'test']={games:rows.length,fullPerGame:mean('full'),withFull:rows.filter(r=>r.full>0).length/rows.length,resoPerGame:mean('reso'),meanRound:mean('round'),draws:rows.filter(r=>r.winner<0).length,timeouts:rows.filter(r=>r.timeout).length,capBad:mean('capBad'),conserveBad:mean('conserveBad'),forms:sim.meta.forms.map((f,i)=>{const rr=rows.filter(r=>(r.a===i||r.b===i)&&Math.floor(r.a/3)!==Math.floor(r.b/3));const w=rr.filter(r=>r.winner>=0&&(r.winner===0?r.a:r.b)===i).length,d=rr.filter(r=>r.winner<0).length;return {...f,n:rr.length,w,d,score:(w+.5*d)/rr.length};})};
 console.log(before?'BASELINE':'TEST',JSON.stringify({...results[before?'baseline':'test'],forms:undefined}));
}
fs.writeFileSync(out+'/evaluation.json',JSON.stringify(results,null,2));

