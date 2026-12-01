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
test('Only card effect fields change; all colors, links, tags, poems and fixed heroes remain identical',()=>{
 const before=JSON.parse(vm.runInNewContext(read('../web-6.3/game-data.js')+';JSON.stringify(config)',{localStorage:{getItem:()=>null}}));
 const {run}=engine(),after=plain(run('config'));
 const strip=cfg=>{for(const p of Object.values(cfg))for(const poem of p.poems){for(const card of poem.lines){delete card.type;delete card.value;}delete poem.full.ops;delete poem.full.resonanceOps;}return cfg};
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
 for(const f of ['build-info.js','card-profile-635.js','game-data.js','engine.js','netcode.js'])vm.runInContext(read(f),c,{filename:f});
 for(const f of ['../assets/art_v4/manifest.js','../web-5.17-shared/inkscroll-runtime-5.17.js'])vm.runInContext(read(f),c,{filename:f});
 vm.runInContext(read('table-bridge.js'),c);return {c,timers,storage,run:s=>vm.runInContext(s,c)};
}
test('Round damage cap shares attack and pierce, excludes armor and resets next round',()=>{
 const {c,run}=engine();c.PoemTableBridge.quickStart();
 run("state.enemy.armor=4;applyOp(state.player,state.enemy,{type:'attack',value:10},{})");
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
test('6.35test keeps all rule code unchanged except isolated storage keys',()=>{assert.equal(read('engine.js').replaceAll('poemfight:6.35test','poemfight:6.3').replaceAll('\r\n','\n'),read('../web-6.3/engine.js').replaceAll('\r\n','\n')); const {c}=engine();assert.equal(c.POEM47_DATA.counts.cards,288);assert.equal(c.POEM47_ENGINE.CHAIN_CAP,4);assert.equal(c.POEM47_ENGINE.ARMOR_CAP,12)});
test('Quick start, selection and submission use real engine; double play is locked',()=>{const {c,run,timers}=engine();const b=c.PoemTableBridge;b.quickStart();let s=b.getPublicState();assert.equal(s.player.life,16);assert.equal(s.player.hand.length,5);assert.equal(s.enemy.hand.every(c=>c.hidden),true);assert.equal(s.player.cap,7);b.select(s.player.hand[0].id);assert.equal(b.getPublicState().selection.ok,true);b.play();assert.equal(b.canAct(),false);b.play();const animation=timers.filter(t=>t.ms===180);assert.equal(animation.length,1);animation[0].fn();s=b.getPublicState();assert.equal(s.player.played.length,1);assert.equal(s.player.grave.length,1);assert.equal(s.player.life,15);assert.equal(s.selected.length,0);assert.equal(run('state.turn'),'animating')});
test('Network snapshot and serializer do not expose pending opponent cards',()=>{const {c,run}=engine();c.PoemTableBridge.quickStart();run('NET.on=true;NET.host=true;playCards(state.enemy,[state.enemy.hand[0]]);state.enemy.submitted=true;playCards(state.player,[state.player.hand[0]]);');const s=c.PoemTableBridge.getPublicState();assert.equal(s.enemy.played.length,0);assert.equal(s.enemy.grave.length,0);const serialized=JSON.parse(run('serStateForGuest()'));assert.equal(serialized.player.grave[0].hidden,true);assert.equal(serialized.player.played.length,0);assert.equal(c.PoemTableBridge.lookup(run('state.enemy.grave[0].id'),'enemy-grave'),null);run('state.player.submitted=true');assert.equal(c.PoemTableBridge.getPublicState().enemy.played.length,1);assert.equal(c.PoemTableBridge.getPublicState().enemy.grave.length,1)});
test('Every original card has local web art and high resolution art for inspection',()=>{const {c}=engine();let n=0;for(const pool of c.POEM47_DATA.pools){for(const card of c.POEM47_ENGINE.makeDeck(pool.poet||pool.name)){const info=c.PoemTableBridge.cardInfo(card);assert.ok(info.effect?.desc);assert.ok(info.fullText);for(const uri of [info.art,info.largeArt])assert.ok(fs.existsSync(fileURLToPath(uri)),uri);assert.notEqual(info.art,info.largeArt);n++}}assert.equal(n,288)});
test('Hand fan stays on table through maximum hand size; four slots do not overlap',()=>{for(let n=1;n<=9;n++)for(const enemy of [false,true])for(const p of handLayout(n,enemy)){assert.ok(Math.abs(p.x)+TABLE_LAYOUT.card.width/2<10);assert.ok(Math.abs(p.z)+TABLE_LAYOUT.card.height*p.scale/2<7.5)}for(let i=1;i<4;i++)assert.ok(TABLE_LAYOUT.slotsX[i]-TABLE_LAYOUT.slotsX[i-1]>TABLE_LAYOUT.card.width)});
test('Three raycaster picks card face using projected pointer location',()=>{const camera=new THREE.PerspectiveCamera(39,1.6,.1,130);camera.position.set(0,24,19);camera.lookAt(0,0,.3);camera.updateMatrixWorld();const card=new THREE.Mesh(new THREE.PlaneGeometry(1.95,2.7));card.rotation.x=-Math.PI/2;card.position.set(1.45,.2,1.9);card.updateMatrixWorld();const p=card.position.clone().project(camera),r=new THREE.Raycaster();r.setFromCamera(new THREE.Vector2(p.x,p.y),camera);assert.equal(r.intersectObject(card).length,1);r.setFromCamera(new THREE.Vector2(-.99,-.99),camera);assert.equal(r.intersectObject(card).length,0)});
test('All Three UI references exist exactly once and scripts load in order',()=>{const html=read('index.html'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,'duplicate IDs');for(const src of ['table3d.mjs','table-bridge.js'])for(const m of read(src).matchAll(/(?:\$\(|getElementById\()'([^']+)'\)/g))assert.ok(ids.includes(m[1]),'Missing '+m[1]);assert.ok(html.indexOf('table-bridge.js')>html.indexOf('app.js'));assert.ok(html.indexOf('table3d.bundle.js')>html.indexOf('table-bridge.js'))});
test('Blender GLB parses in Three.js, contains real geometry, no external assets',async()=>{const data=fs.readFileSync(path.join(root,'models/poetry-table.glb'));assert.equal(data.toString('ascii',0,4),'glTF');const json=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));assert.ok(json.meshes.length>30);assert.ok(!json.images?.some(i=>i.uri));const gltf=await new GLTFLoader().register(()=>({name:'NODE_GEOMETRY_ONLY',loadTexture:()=>Promise.resolve(new THREE.Texture())})).parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');const bounds=new THREE.Box3().setFromObject(gltf.scene);assert.ok(bounds.max.x>=9.9&&bounds.min.x<=-9.9);assert.ok(bounds.max.z>=7.4&&bounds.min.z<=-7.4)});

