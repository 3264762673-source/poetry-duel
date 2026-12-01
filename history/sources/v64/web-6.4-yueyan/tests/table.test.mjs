import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {TABLE_LAYOUT,handLayout,isPublicCard,publicSnapshot} from '../table-layout.mjs';
import {effectRoute} from '../table-effects.mjs';
import {chainHint} from '../chain-hints.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),plain=v=>JSON.parse(JSON.stringify(v));
test('Only card effects and authorized carry caps change; colors, links, tags and other fixed stats stay identical',()=>{
 const before=JSON.parse(vm.runInNewContext(read('../../6.3/web-6.3/game-data.js')+';JSON.stringify(config)',{localStorage:{getItem:()=>null}}));
 const {run}=engine(),after=plain(run('config'));
 const strip=cfg=>{for(const p of Object.values(cfg)){for(const h of p.heroes)delete h.base.maxPoems;for(const poem of p.poems){for(const card of poem.lines){delete card.type;delete card.value;}delete poem.full.ops;delete poem.full.resonanceOps;}}return cfg};
 assert.deepEqual(strip(after),strip(before));
 const valid=run("Object.values(config).every(p=>p.poems.every(pm=>[...pm.lines,...pm.full.ops,...(pm.full.resonanceOps||[])].every(op=>FX_META[op.type]&&Number.isInteger(op.value)&&op.value>=0)))");assert.equal(valid,true);
});
test('3D script waits for detail dialogs before binding their events',()=>{assert.ok(read('index.html').includes('<script defer src="table3d.bundle.js"></script>'))});
test('Fixed stats ignore allocations for all 18 hero forms and clear them on save',()=>{
 const {run}=engine();const result=run(`Object.keys(config).flatMap(poet=>heroesFor(poet).map(h=>{build.poet=poet;build.heroId=h.id;build.alloc={initHand:9,drawPerTurn:9,maxPoems:9,handCap:9};return JSON.stringify(heroStats())===JSON.stringify({...DEF_STATS,...h.base})}))`);
 assert.equal(result.length,18);assert.ok(result.every(Boolean));run('saveBuild()');assert.equal(run('heroPointsUsed()'),0);assert.ok(!read('app.js').includes('data-stat='));
});
test('Connection hints distinguish front, back, both, reordering and full chains',()=>{
 const chain=[{color:'水',accept:['火']}];
 assert.equal(chainHint({color:'金',accept:['水']},chain).kind,'front');
 assert.equal(chainHint({color:'火',accept:['土']},chain).kind,'back');
 assert.equal(chainHint({color:'火',accept:['水']},chain).kind,'both');
 assert.equal(chainHint({color:'木',accept:[]},chain).kind,'blocked');
 assert.equal(chainHint({color:'木',accept:[]},chain,false,true,true).kind,'reorder');
 assert.equal(chainHint({color:'火',accept:['水']},Array(4).fill(chain[0])).kind,'blocked');
 assert.equal(chainHint(chain[0],chain,true).kind,'selected');
});
test('3D effect routes follow the correct player and deck positions',()=>{
 for(const actor of ['player','enemy']){const target=actor==='player'?'enemy':'player',sign=actor==='player'?1:-1;
  assert.equal(effectRoute({actor,target,kind:'attack'}).to[2],-sign*1.9);
  assert.equal(effectRoute({actor,target,kind:'defense'}).to[2],sign*1.9);
  assert.equal(effectRoute({actor,target,kind:'draw'}).from[0],sign*7.7);
  assert.equal(effectRoute({actor,target,kind:'mend'}).from[0],-sign*7.7);
 }
});
test('Effect observer emits actual capped results and never applies operations twice',()=>{
 const {c,run}=engine(),events=[];c.CustomEvent=class{constructor(type,options){this.type=type;this.detail=options.detail}};c.dispatchEvent=e=>events.push(e);
 c.PoemTableBridge.quickStart();run(read('table-effect-bridge.js'));
 run('state.player.armor=11');const result=run("applyOp(state.player,state.enemy,{type:'defense',value:4},{})");
 assert.equal(run('state.player.armor'),12);assert.equal(events.at(-1).detail.result,result);assert.equal(events.at(-1).detail.kind,'defense');assert.equal(events.at(-1).detail.actor,'player');assert.equal(events.filter(e=>e.type==='poem63:effect').length,1);
 for(const kind of ['attack','draw','shred','pierce','mend','seek','chainatk']){run(`applyOp(state.player,state.enemy,{type:'${kind}',value:1},{card:state.player.hand[0],chainLen:2})`);assert.equal(events.at(-1).detail.kind,kind);assert.equal(typeof events.at(-1).detail.result,'string')}
 const count=events.length;c.document.body.classList.contains=()=>false;run("applyOp(state.player,state.enemy,{type:'defense',value:1},{})");assert.equal(events.length,count);
});
function engine(){const elements=new Map(),timers=[],storage=new Map();const el=id=>{if(!elements.has(id))elements.set(id,{innerHTML:'',textContent:'',dataset:{},style:{},classList:{add(){},remove(){},toggle(){},contains:()=>true},click(){}});return elements.get(id)};
 const c=vm.createContext({console,structuredClone,URL,CustomEvent:class{},Math,location:{href:pathToFileURL(path.join(root,'index.html')).href},document:{baseURI:pathToFileURL(path.join(root,'index.html')).href,documentElement:{dataset:{}},body:el('body'),getElementById:el,querySelector:el,querySelectorAll:()=>[],createElement:()=>el('created'),head:{appendChild(){}},addEventListener(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setTimeout:(fn,ms)=>{timers.push({fn,ms})},clearTimeout(){},setInterval(){},clearInterval(){},render(){},Pages:{show(){},cur:'battle'},flyFX(){},Sfx:new Proxy({},{get:()=>()=>{}}),toast(){},hideEndOverlay(){},artFor:()=>'',heroArt:()=>'',PoemTableLayout:{publicSnapshot,isPublicCard},dispatchEvent(){},addEventListener(){}});c.window=c;c.globalThis=c;
 for(const fx of ['flashHit','slashFX','floatFX','shieldFX','shredFX','drawFX','pierceFX','mendFX','seekFX','chainFX','pasFX','poemCinematic','burstFX','resoFX','showEndOverlay'])c[fx]=()=>{};
 for(const f of ['build-info.js','card-profile-635.js','forms-64.js','game-data.js','deck-presets.js','engine.js','verse-boons.js','netcode.js'])vm.runInContext(read(f),c,{filename:f});
 for(const f of ['../assets/art_v4/manifest.js','../web-5.17-shared/inkscroll-runtime-5.17.js'])vm.runInContext(read(f),c,{filename:f});
 vm.runInContext(read('table-bridge.js'),c);return {c,timers,storage,run:s=>vm.runInContext(s,c)};
}
test('All 18 carry caps are enforced on config import; exactly two single forms allow six',()=>{
 const {run}=engine();const caps=plain(run('Object.keys(config).map(p=>heroesFor(p).map(h=>h.base.maxPoems))'));
 assert.deepEqual(caps,[[4,5,4],[5,4,5],[5,5,4],[5,5,4],[6,5,4],[6,5,5]]);
 const imported=plain(run('(()=>{const c=clone(config);Object.values(c).forEach(p=>p.heroes.forEach(h=>h.base.maxPoems=99));normalizeConfig(c);return Object.values(c).map(p=>p.heroes.map(h=>h.base.maxPoems))})()'));
 assert.deepEqual(imported,caps);
});
test('36 unique presets pass local and host checks; forged caps, duplicate and unknown poems fail',()=>{
 const {run}=engine();assert.equal(run(`Object.values(POEM63_PRESETS).flat().length`),36);
 assert.equal(run(`Object.values(POEM63_PRESETS).every(ps=>ps.length===2&&new Set(ps.map(p=>p.titles.slice().sort().join('|'))).size===2)`),true);
 assert.equal(run(`Object.values(POEM63_PRESETS).flat().every(p=>{build.poet=p.poet;build.heroId=p.hero;setPicked(p.titles.slice());return p.titles.length===heroStats().maxPoems&&validCurrentBuild()&&validBuild(currentBuild())})`),true);
 for(const expression of ["b.titles[1]=b.titles[0]","b.titles[1]='不存在的诗'","b.titles.pop()","b.stats.maxPoems=6","b.titles=config['李白'].poems.slice(0,6).map(p=>p.title)"]){
  assert.equal(run(`(()=>{const b={poet:'李白',heroId:'青莲剑侠',titles:POEM63_PRESETS['青莲剑侠'][0].titles.slice(),stats:{...DEF_STATS,...config['李白'].heroes[0].base}};${expression};return validBuild(b)})()`),false);
 }
 run("build.poet='李白';build.heroId='青莲剑侠';setPicked(['静夜思','静夜思','静夜思','静夜思'])");assert.equal(run('validCurrentBuild()'),false);
});
test('Actual 4/5/6 poem decks have 16/20/24 life and shared round damage limits 9/12/14',()=>{
 const {run}=engine();for(const n of [4,5,6]){
  const v=plain(run(`(()=>{const titles=config['贾岛'].poems.slice(0,${n}).map(p=>p.title),stats={...DEF_STATS,...config['贾岛'].heroes[0].base};const p=newPlayer('p','贾岛',titles,stats,'云房无本'),e=newPlayer('e','贾岛',titles,stats,'云房无本');state={player:p,enemy:e,round:1};draw(e,5);e.armor=0;applyOp(p,e,{type:'pierce',value:99},{});return {initial:e.initialLife,remaining:e.deck.length+e.hand.length,total:e.hand.length+e.deck.length+e.grave.length,damage:roundBudget(p).damage}})()`));
  assert.equal(v.initial,n*4);assert.equal(v.total,n*4);assert.equal(v.damage,Math.floor(n*4*.6));assert.equal(v.remaining,n*4-v.damage);
 }
});
test('Solo opponents always use a legal preset matching their actual form',()=>{
 const {run}=engine();run("build.poet='李白';build.heroId='青莲剑侠';setPicked(POEM63_PRESETS['青莲剑侠'][0].titles.slice())");
 for(let i=0;i<60;i++){run('startSoloGame()');assert.equal(run(`(()=>{const e=state.enemy,t=[...new Set([...e.deck,...e.hand].map(c=>c.poem))];return POEM63_PRESETS[e.hero].some(p=>p.titles.length===t.length&&p.titles.every(x=>t.includes(x)))&&t.length===e.stats.maxPoems})()`),true)}
});
test('Round damage cap shares attack and pierce, excludes armor and resets next round',()=>{
 const {c,run}=engine();c.PoemTableBridge.quickStart();
 run("state.enemy=newPlayer('enemy','李白',config['李白'].poems.slice(0,4).map(p=>p.title),{...DEF_STATS,maxPoems:4},'青莲剑侠');state.enemy.armor=4;applyOp(state.player,state.enemy,{type:'attack',value:10},{})");
 assert.equal(run('state.enemy.armor'),0);assert.equal(run('roundBudget(state.player).damage'),6);
 run("applyOp(state.player,state.enemy,{type:'pierce',value:10},{})");assert.equal(run('roundBudget(state.player).damage'),9);
 run("applyOp(state.player,state.enemy,{type:'attack',value:20},{})");assert.equal(run('state.enemy.deck.length+state.enemy.hand.length'),7);
 run("state.round++;applyOp(state.player,state.enemy,{type:'attack',value:2},{})");assert.equal(run('roundBudget(state.player).damage'),2);
});
test('Scatter chain attack and recovery limits preserve the complete poem advantage',()=>{
 const {c,run}=engine();c.PoemTableBridge.quickStart();
 run("state.enemy.armor=0;applyOp(state.player,state.enemy,{type:'chainatk',value:2},{chainLen:4,complete:false});applyOp(state.player,state.enemy,{type:'chainatk',value:2},{chainLen:4,complete:false})");
 assert.equal(run('roundBudget(state.player).damage'),3);
 run("state.round++;applyOp(state.player,state.enemy,{type:'chainatk',value:2},{chainLen:4,complete:true})");assert.equal(run('roundBudget(state.player).damage'),8);
 run("state.player.grave.push(...state.player.deck.splice(0,8));applyOp(state.player,state.enemy,{type:'mend',value:8},{complete:false})");assert.equal(run('roundBudget(state.player).mend'),2);
 run("applyOp(state.player,state.enemy,{type:'mend',value:8},{complete:true})");assert.equal(run('roundBudget(state.player).mend'),5);
});
test('Wang Wei gains at most one extra draw per early round and respects hand capacity',()=>{
 const {c,run}=engine();c.PoemTableBridge.quickStart();run("state.player.poet='王维';state.player.deck.push(...state.player.hand.splice(0));state.round=1");
 assert.equal(run('draw(state.player,1)'),2);assert.equal(run('draw(state.player,1)'),1);
 run('state.round=2');assert.equal(run('draw(state.player,1)'),2);
 run('state.round=3');assert.equal(run('draw(state.player,1)'),2);assert.equal(run('state.player.hand.length'),7);
 run('state.round=4;state.player.deck.push(state.player.hand.pop())');assert.equal(run('draw(state.player,1)'),1);
});
test('Gao Shi supplement is limited to the four documented complete poems',()=>{
 const {run}=engine();const changed=run("config['高适'].poems.filter(p=>JSON.stringify(makeDeck('高适',[p.title])[0].fullOps)!==JSON.stringify(p.full.ops)).map(p=>p.title)");
 assert.deepEqual(plain(changed).sort(),['除夜作','送李少府贬峡中王少府贬长沙','醉后赠张九旭','咏史'].sort());
});
test('Classic battle resolution matches 6.35 apart from optional boon-mode hooks',()=>{
 const hooks=new Set(['if(state?.boon?.options.length) return;','if(state.boon) VerseBoons.remember(state);','if(state.boon) VerseBoons.begin(state);']);
 const core=s=>s.split('/* ===== 构筑状态')[0].replaceAll('\r\n','\n').split('\n').filter(line=>!hooks.has(line.trim())).join('\n');
 assert.equal(core(read('engine.js')),core(read('../../6.35test/web-6.35test/engine.js')));
 const {c}=engine();assert.equal(c.POEM47_DATA.counts.cards,288);assert.equal(c.POEM47_ENGINE.CHAIN_CAP,4);assert.equal(c.POEM47_ENGINE.ARMOR_CAP,12);
});
test('Boon draft changes owner by round and rejects out-of-turn, stale and repeat choices',()=>{
 const {c,run}=engine();c.PoemTableBridge.quickStart('boons');
 assert.equal(run('new Set(state.boon.options).size'),3);assert.equal(c.PoemTableBridge.canAct(),false);
 run("NET.on=true;NET.host=true;let choice={key:state.boon.options[0],match:state.boon.match,round:1,ids:[]};");
 assert.equal(run("VerseBoons.settle(state,'guest',choice)"),false);
 run('applyGuestPass();passTurn()');assert.equal(run('!!state.enemy.submitted||!!state.player.submitted'),false);
 assert.equal(run("VerseBoons.settle(state,'host',choice)"),true);assert.equal(run("VerseBoons.settle(state,'host',choice)"),false);
 run('onlineResolve()');assert.equal(run('state.boon.owner'),'guest');assert.equal(run("VerseBoons.settle(state,'guest',choice)"),false);
 assert.equal(run('JSON.parse(serStateForGuest()).boon.round'),2);
});
test('Boon recycling moves distinct cards, skips damage discards for reprise, respects limits and validates grave selections',()=>{
 const {c,run}=engine();c.PoemTableBridge.quickStart('boons');
 run(`let a=state.player,used=a.hand.slice(0,2);playCards(a,used);VerseBoons.remember(state);
      let removed=a.deck.shift();a.grave.push(removed);
      const choose=(key,ids=[])=>VerseBoons.settle(state,'host',{round:state.round,match:state.boon.match,key,ids});
      state.boon.options=['reprise'];`);
 assert.equal(run("choose('reprise')"),true);
 assert(run('used.every(c=>a.hand.includes(c))&&a.grave.includes(removed)&&a.hand.length<=handCapOf(a)'));
 run("a.grave.push(...a.deck.splice(0,3));let ids=a.grave.slice(-3).map(c=>c.id);state.boon.options=['archive']");
 assert.equal(run("choose('archive',[ids[0],ids[0],ids[1]])"),false);
 assert.equal(run("choose('archive',ids)"),true);assert.deepEqual(plain(run('a.deck.slice(-3).map(c=>c.id)')),plain(run('ids')));
 run("state.boon.options=['inspiration'];let total=a.hand.length+a.deck.length+a.grave.length;choose('inspiration')");
 assert(run('a.deck.at(-1)===removed&&total===new Set([...a.hand,...a.deck,...a.grave].map(c=>c.id)).size'));
 run('state.round=2;VerseBoons.begin(state)');assert.equal(run('state.boon.last.owner'),'guest');assert.equal(run('state.boon.options.length'),0);
});
test('Quick start, selection and submission use real engine; double play is locked',()=>{const {c,run,timers}=engine();const b=c.PoemTableBridge;b.quickStart();let s=b.getPublicState();assert.equal(s.player.life,16);assert.equal(s.player.hand.length,5);assert.equal(s.enemy.hand.every(c=>c.hidden),true);assert.equal(s.player.cap,7);b.select(s.player.hand[0].id);assert.equal(b.getPublicState().selection.ok,true);b.play();assert.equal(b.canAct(),false);b.play();const animation=timers.filter(t=>t.ms===180);assert.equal(animation.length,1);animation[0].fn();s=b.getPublicState();assert.equal(s.player.played.length,1);assert.equal(s.player.grave.length,1);assert.equal(s.player.life,15);assert.equal(s.selected.length,0);assert.equal(run('state.turn'),'animating')});
test('Network snapshot and serializer do not expose pending opponent cards',()=>{const {c,run}=engine();c.PoemTableBridge.quickStart();run('NET.on=true;NET.host=true;playCards(state.enemy,[state.enemy.hand[0]]);state.enemy.submitted=true;playCards(state.player,[state.player.hand[0]]);');const s=c.PoemTableBridge.getPublicState();assert.equal(s.enemy.played.length,0);assert.equal(s.enemy.grave.length,0);const serialized=JSON.parse(run('serStateForGuest()'));assert.equal(serialized.player.grave[0].hidden,true);assert.equal(serialized.player.played.length,0);assert.equal(c.PoemTableBridge.lookup(run('state.enemy.grave[0].id'),'enemy-grave'),null);run('state.player.submitted=true');assert.equal(c.PoemTableBridge.getPublicState().enemy.played.length,1);assert.equal(c.PoemTableBridge.getPublicState().enemy.grave.length,1)});
test('Every original card has local web art and high resolution art for inspection',()=>{const {c}=engine();let n=0;for(const pool of c.POEM47_DATA.pools){for(const card of c.POEM47_ENGINE.makeDeck(pool.poet||pool.name)){const info=c.PoemTableBridge.cardInfo(card);assert.ok(info.effect?.desc);assert.ok(info.fullText);for(const uri of [info.art,info.largeArt])assert.ok(fs.existsSync(fileURLToPath(uri)),uri);assert.notEqual(info.art,info.largeArt);n++}}assert.equal(n,288)});
test('Hand fan stays on table through maximum hand size; four slots do not overlap',()=>{for(let n=1;n<=9;n++)for(const enemy of [false,true])for(const p of handLayout(n,enemy)){assert.ok(Math.abs(p.x)+TABLE_LAYOUT.card.width/2<10);assert.ok(Math.abs(p.z)+TABLE_LAYOUT.card.height*p.scale/2<7.5)}for(let i=1;i<4;i++)assert.ok(TABLE_LAYOUT.slotsX[i]-TABLE_LAYOUT.slotsX[i-1]>TABLE_LAYOUT.card.width)});
test('Three raycaster picks card face using projected pointer location',()=>{const camera=new THREE.PerspectiveCamera(39,1.6,.1,130);camera.position.set(0,24,19);camera.lookAt(0,0,.3);camera.updateMatrixWorld();const card=new THREE.Mesh(new THREE.PlaneGeometry(1.95,2.7));card.rotation.x=-Math.PI/2;card.position.set(1.45,.2,1.9);card.updateMatrixWorld();const p=card.position.clone().project(camera),r=new THREE.Raycaster();r.setFromCamera(new THREE.Vector2(p.x,p.y),camera);assert.equal(r.intersectObject(card).length,1);r.setFromCamera(new THREE.Vector2(-.99,-.99),camera);assert.equal(r.intersectObject(card).length,0)});
test('All Three UI references exist exactly once and scripts load in order',()=>{const html=read('index.html'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,'duplicate IDs');for(const src of ['table3d.mjs','table-bridge.js'])for(const m of read(src).matchAll(/(?:\$\(|getElementById\()'([^']+)'\)/g))assert.ok(ids.includes(m[1]),'Missing '+m[1]);assert.ok(html.indexOf('table-bridge.js')>html.indexOf('app.js'));assert.ok(html.indexOf('table3d.bundle.js')>html.indexOf('table-bridge.js'))});
test('Blender GLB parses in Three.js, contains real geometry, no external assets',async()=>{const data=fs.readFileSync(path.join(root,'models/poetry-table.glb'));assert.equal(data.toString('ascii',0,4),'glTF');const json=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));assert.ok(json.meshes.length>30);assert.ok(!json.images?.some(i=>i.uri));const gltf=await new GLTFLoader().register(()=>({name:'NODE_GEOMETRY_ONLY',loadTexture:()=>Promise.resolve(new THREE.Texture())})).parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');const bounds=new THREE.Box3().setFromObject(gltf.scene);assert.ok(bounds.max.x>=9.9&&bounds.min.x<=-9.9);assert.ok(bounds.max.z>=7.4&&bounds.min.z<=-7.4)});

