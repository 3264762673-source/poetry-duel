/* 5.18 Original mechanism-lock test suite. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  BASELINE_DIR,
  BASELINE_HASHES,
  FIXTURE_PATH,
  LOCK_PATH,
  ORIGINAL_DIR,
  ORIGINAL_STORAGE,
  PROTECTED_NET_FUNCTIONS,
  ROOT_DIR,
  canonicalJson,
  makeOriginalBuildInfo,
  sha256,
  transformOriginalEngine,
  transformOriginalGameData,
  transformOriginalIndex,
  transformOriginalNetcode
} from '../../tools/build-web-518.mjs';

const ART_MANIFEST_JS=path.join(ROOT_DIR,'assets','art_v4','manifest.js');
const INKSCROLL_RUNTIME=path.join(ROOT_DIR,'web-5.17-shared','inkscroll-runtime-5.17.js');
const VERSE_ADAPTER=path.join(ROOT_DIR,'web-5.18-shared','inkscroll-512-verse-adapter.js');
const fixtureSource=fs.readFileSync(FIXTURE_PATH,'utf8');
const fixture=JSON.parse(fixtureSource);
const lock=JSON.parse(fs.readFileSync(LOCK_PATH,'utf8'));

let passed=0;
function test(name,callback){
  callback();
  passed+=1;
  console.log(`✓ ${name}`);
}

function source(file){ return fs.readFileSync(file,'utf8'); }
function plain(value){ return JSON.parse(JSON.stringify(value)); }
function baselineFile(relative){ return relative.includes('/') ? path.join(ROOT_DIR,relative) : path.join(BASELINE_DIR,relative); }
function originalFile(relative){ return path.join(ORIGINAL_DIR,relative); }

function makeContext({storage=new Map(),seed=null}={}){
  const element={innerHTML:'',textContent:'',classList:{add(){},remove(){}},style:{},dataset:{}};
  const math=Object.create(Math);
  if(seed!==null){
    let state=seed>>>0;
    math.random=()=>{
      state=(state*1664525+1013904223)>>>0;
      return state/0x100000000;
    };
  }
  class LocalCustomEvent { constructor(type,init={}){ this.type=type; Object.assign(this,init); } }
  const context=vm.createContext({
    console,
    Math:math,
    URL,
    CustomEvent:LocalCustomEvent,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    localStorage:{
      getItem(key){ return storage.has(key)?storage.get(key):null; },
      setItem(key,value){ storage.set(key,String(value)); },
      removeItem(key){ storage.delete(key); }
    },
    document:{
      baseURI:'http://127.0.0.1:4173/web-5.18-original/index.html',
      querySelector(){ return element; },
      querySelectorAll(){ return []; },
      createElement(){ return {style:{},dataset:{},appendChild(){}}; },
      head:{appendChild(){}},
      documentElement:{dataset:{}}
    },
    location:{href:'http://127.0.0.1:4173/web-5.18-original/index.html'}
  });
  context.window=context;
  context.globalThis=context;
  context.addEventListener=()=>{};
  context.dispatchEvent=()=>true;
  return context;
}

function run(context,file){
  vm.runInContext(source(file),context,{filename:file});
  return context;
}

function extractFunction(sourceText,name){
  const start=sourceText.indexOf(`function ${name}(`);
  if(start<0) throw new Error(`missing function ${name}`);
  const open=sourceText.indexOf('{',start);
  let depth=0, quote='', escaped=false, lineComment=false, blockComment=false;
  for(let index=open;index<sourceText.length;index+=1){
    const char=sourceText[index], next=sourceText[index+1];
    if(lineComment){ if(char==='\n') lineComment=false; continue; }
    if(blockComment){ if(char==='*'&&next==='/'){ blockComment=false; index+=1; } continue; }
    if(quote){
      if(escaped) escaped=false;
      else if(char==='\\') escaped=true;
      else if(char===quote) quote='';
      continue;
    }
    if(char==='/'&&next==='/'){ lineComment=true; index+=1; continue; }
    if(char==='/'&&next==='*'){ blockComment=true; index+=1; continue; }
    if(char==='\''||char==='"'||char==='`'){ quote=char; continue; }
    if(char==='{') depth+=1;
    if(char==='}'){
      depth-=1;
      if(depth===0) return sourceText.slice(start,index+1);
    }
  }
  throw new Error(`unterminated function ${name}`);
}

function structureHash(sourceText){
  // Token-like normalisation: ignores whitespace/comments while retaining every operator and literal.
  return sha256(sourceText.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n\r]*/g,'').replace(/\s+/g,' '));
}

function evalDataAndEngine(directory,{storage=new Map(),seed=null}={}){
  const context=makeContext({storage,seed});
  run(context,path.join(directory,'game-data.js'));
  run(context,path.join(directory,'engine.js'));
  return context;
}

function snapshotScenario(directory){
  const context=evalDataAndEngine(directory,{seed:0x518047});
  const data=plain(context.POEM47_DATA);
  const engine=context.POEM47_ENGINE;
  const stats={...data.pools[0].heroes[0].base};
  const player=engine.newPlayer('校验方','李白',['静夜思','望庐山瀑布'],stats,'青莲剑侠');
  const drawn=engine.draw(player,4);
  const damage=engine.damage(player,5);
  const analysis=engine.analyzeCards(player.hand.slice(0,Math.min(player.hand.length,2)));
  return plain({player,drawn,damage,analysis});
}

test('冻结 5.12 母本、5.17 runtime 与 art manifest 哈希全部匹配',()=>{
  for(const [relative,expected] of Object.entries(BASELINE_HASHES)){
    assert.equal(sha256(source(baselineFile(relative))),expected,relative);
  }
  assert.deepEqual(lock.sourceHashes,BASELINE_HASHES);
});

test('本地 fixture 固化的是冻结 5.12 数据，并锁定 6 / 72 / 288',()=>{
  const baseline=makeContext();
  run(baseline,path.join(BASELINE_DIR,'game-data.js'));
  assert.deepEqual(plain(baseline.POEM47_DATA),fixture);
  assert.equal(sha256(fixtureSource),lock.fixture.sha256);
  assert.deepEqual(fixture.counts,{poets:6,heroForms:18,poems:72,cards:288});
  assert.equal(sha256(canonicalJson(fixture.pools)),lock.fixture.gameplayDataHash);
});

test('允许 diff 精确等于生成器白名单，数值路径白名单为空',()=>{
  const baselineGameData=source(path.join(BASELINE_DIR,'game-data.js'));
  const baselineEngine=source(path.join(BASELINE_DIR,'engine.js'));
  const baselineNetcode=source(path.join(BASELINE_DIR,'netcode.js'));
  const baselineIndex=source(path.join(BASELINE_DIR,'index.html'));
  assert.equal(source(originalFile('game-data.js')),transformOriginalGameData(baselineGameData));
  assert.equal(source(originalFile('engine.js')),transformOriginalEngine(baselineEngine));
  assert.equal(source(originalFile('netcode.js')),transformOriginalNetcode(baselineNetcode));
  assert.equal(source(originalFile('index.html')),transformOriginalIndex(baselineIndex));
  for(const [relative,expectedHash] of Object.entries(lock.generatedOutputHashes)){
    assert.equal(sha256(source(originalFile(relative))),expectedHash,`${relative} generated output hash`);
  }
  const normalizedGameData=source(originalFile('game-data.js'))
    .replace("const STORAGE_KEY='poemfight:5.18:original:pool:v1';","const STORAGE_KEY='诗战4.7卡池v1';");
  assert.equal(normalizedGameData,baselineGameData,'game-data has only the isolated pool-key diff');
  const normalizedEngine=source(originalFile('engine.js'))
    .replaceAll("localStorage.getItem('poemfight:5.18:original:build:v1')","localStorage.getItem('诗战4.7构筑')")
    .replaceAll("localStorage.setItem('poemfight:5.18:original:build:v1'","localStorage.setItem('诗战4.7构筑'");
  assert.equal(normalizedEngine,baselineEngine,'engine has only the isolated build-key diffs');
  for(const name of ['app.js','guidance.js','vfx.js','styles.css','vfx.css']){
    assert.equal(source(originalFile(name)),source(path.join(BASELINE_DIR,name)),`${name} must be byte-identical`);
  }
  assert.deepEqual(lock.approvedNumericPaths||[],[],'Original must not carry a numeric overlay');
});

test('结算、同步与对局启动函数保持字节与结构哈希不变',()=>{
  const baselineNetcode=source(path.join(BASELINE_DIR,'netcode.js'));
  const originalNetcode=source(originalFile('netcode.js'));
  for(const name of PROTECTED_NET_FUNCTIONS){
    const before=extractFunction(baselineNetcode,name);
    const after=extractFunction(originalNetcode,name);
    assert.equal(sha256(before),lock.protectedNetFunctionHashes[name],`${name} baseline hash`);
    assert.equal(after,before,`${name} byte lock`);
    assert.equal(structureHash(after),structureHash(before),`${name} structural lock`);
  }
});

test('build-info 声明 Original 原典、冻结机制 hash 和独立房间前缀',()=>{
  const context=makeContext();
  run(context,originalFile('build-info.js'));
  const info=plain(context.POEM518_BUILD_INFO);
  assert.deepEqual(info,plain(makeOriginalBuildInfo(fixture)));
  assert.equal(info.edition,'original');
  assert.equal(info.roomPrefix,'szy518o-');
  assert.equal(info.configMode,'official');
  assert.equal(info.activeConfigHash,info.gameplayDataHash);
});

test('5.12 verseArt 的 288 张默认卡均映射到 5.17 四切片',()=>{
  const context=makeContext();
  run(context,path.join(BASELINE_DIR,'game-data.js'));
  const fallback=context.verseArt;
  run(context,ART_MANIFEST_JS);
  run(context,INKSCROLL_RUNTIME);
  run(context,VERSE_ADAPTER);
  let mapped=0;
  for(const poet of fixture.pools){
    for(const poem of poet.poems){
      poem.cards.forEach((card,index)=>{
        const expected=context.POEM517_INKSCROLL.resolveCard(poet.poet,poem.title,index);
        assert.ok(expected,`${poet.poet}/${poem.title}/${index+1} missing ready art`);
        assert.equal(context.verseArt(poet.poet,card.verse,card.color),expected);
        mapped+=1;
      });
    }
  }
  assert.equal(mapped,288);
  assert.equal(context.verseArt('不存在','不存在句','火'),fallback('不存在','不存在句','火'));
});

test('adapter 在 art runtime 缺席时对已知卡和未知卡都回退 5.12 SVG',()=>{
  const context=makeContext();
  run(context,path.join(BASELINE_DIR,'game-data.js'));
  const fallback=context.verseArt;
  const known=fixture.pools[0].poems[0].cards[0];
  run(context,VERSE_ADAPTER);
  assert.equal(context.verseArt('李白',known.verse,known.color),fallback('李白',known.verse,known.color));
  assert.equal(context.verseArt('不存在','不存在句','火'),fallback('不存在','不存在句','火'));
});

test('卡池与构筑只使用 Original 私有 storage 键，旧 5.12 键不参与读取',()=>{
  const oldPool=plain(fixture.defaultConfig);
  oldPool['李白'].poems[0].lines[0].value=999;
  const oldOnlyPoolStorage=new Map([['诗战4.7卡池v1',JSON.stringify(oldPool)]]);
  const oldOnlyPoolContext=makeContext({storage:oldOnlyPoolStorage});
  run(oldOnlyPoolContext,originalFile('game-data.js'));
  vm.runInContext('globalThis.__configSnapshot=JSON.parse(JSON.stringify(config));',oldOnlyPoolContext);
  assert.notEqual(oldOnlyPoolContext.__configSnapshot['李白'].poems[0].lines[0].value,999);
  vm.runInContext('saveConfig();',oldOnlyPoolContext);
  assert.equal(oldOnlyPoolStorage.get('诗战4.7卡池v1'),JSON.stringify(oldPool));
  assert.ok(oldOnlyPoolStorage.has(ORIGINAL_STORAGE.pool));

  const newPool=plain(fixture.defaultConfig);
  newPool['李白'].poems[0].lines[0].value=777;
  const newPoolContext=makeContext({storage:new Map([[ORIGINAL_STORAGE.pool,JSON.stringify(newPool)]])});
  run(newPoolContext,originalFile('game-data.js'));
  vm.runInContext('globalThis.__configSnapshot=JSON.parse(JSON.stringify(config));',newPoolContext);
  assert.equal(newPoolContext.__configSnapshot['李白'].poems[0].lines[0].value,777);

  const savedBuild={poet:'李白',heroId:'青莲剑侠',alloc:{initHand:0,drawPerTurn:0,maxPoems:0,handCap:0},picked:{}};
  const oldBuildContext=evalDataAndEngine(ORIGINAL_DIR,{storage:new Map([['诗战4.7构筑',JSON.stringify(savedBuild)]])});
  vm.runInContext('globalThis.__buildSnapshot=JSON.parse(JSON.stringify(build));',oldBuildContext);
  assert.equal(oldBuildContext.__buildSnapshot.poet,null);
  vm.runInContext('saveBuild();',oldBuildContext);
  assert.equal(oldBuildContext.localStorage.getItem('诗战4.7构筑'),JSON.stringify(savedBuild));
  assert.ok(oldBuildContext.localStorage.getItem(ORIGINAL_STORAGE.build));
  const newBuildContext=evalDataAndEngine(ORIGINAL_DIR,{storage:new Map([[ORIGINAL_STORAGE.build,JSON.stringify(savedBuild)]])});
  vm.runInContext('globalThis.__buildSnapshot=JSON.parse(JSON.stringify(build));',newBuildContext);
  assert.equal(newBuildContext.__buildSnapshot.poet,'李白');
});

test('握手在开局前比较 buildInfo；不匹配关闭连接且不写 foeBuild',()=>{
  const context=makeContext();
  let closed=false;
  run(context,originalFile('build-info.js'));
  run(context,originalFile('game-data.js'));
  run(context,originalFile('engine.js'));
  run(context,originalFile('netcode.js'));
  vm.runInContext('globalThis.__net=NET;globalThis.__onNetData=onNetData;',context);
  context.__net.host=true;
  context.__net.conn={close(){ closed=true; }};
  const mismatched={...plain(context.POEM518_BUILD_INFO),mechanismHash:'different'};
  context.__onNetData({type:'hello',build:{poet:'李白',heroId:'青莲剑侠'},buildInfo:mismatched});
  assert.equal(closed,true);
  assert.equal(context.__net.foeBuild,null);
  const netcode=source(originalFile('netcode.js'));
  assert.match(netcode,/POEM518_ROOM_PREFIX='szy518o-'/);
  assert.match(netcode,/buildInfo:POEM518_BUILD_INFO/);
});

test('固定随机种子的 5.12 与 Original 对局状态快照完全相同',()=>{
  assert.deepEqual(snapshotScenario(BASELINE_DIR),snapshotScenario(ORIGINAL_DIR));
});

test('既有 5.12 rules 与 guidance 用例在 Original 输出上仍通过',()=>{
  for(const relative of ['web-5.18-original/tests/rules-parity.test.mjs','web-5.18-original/tests/guidance.test.mjs']){
    const result=spawnSync(process.execPath,[relative],{cwd:ROOT_DIR,encoding:'utf8'});
    process.stdout.write(result.stdout);
    if(result.stderr) process.stderr.write(result.stderr);
    assert.equal(result.status,0,relative);
  }
});

console.log(`\n5.18 Original mechanism lock: ${passed} groups passed.`);
