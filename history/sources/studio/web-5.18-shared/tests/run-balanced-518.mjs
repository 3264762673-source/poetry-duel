/* 5.18 Balanced: profile whitelist, mechanism lock, isolation and RNG-shape tests. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {
  BALANCED_DIR,
  BALANCED_FIXTURE_PATH,
  BALANCED_LOCK_PATH,
  BALANCED_PROFILE_PAYLOAD_SHA256,
  BALANCED_STORAGE,
  BASELINE_DIR,
  BASELINE_HASHES,
  FIXTURE_PATH,
  ORIGINAL_DIR,
  ORIGINAL_STORAGE,
  PROTECTED_NET_FUNCTIONS,
  ROOT_DIR,
  assertBalancedProfileAgainstPools,
  canonicalJson,
  loadBalancedProfile,
  makeBalancedBuildInfo,
  nonNumericShapeHash,
  numericDiffs,
  sha256,
  transformBalancedEngine,
  transformBalancedGameData,
  transformBalancedIndex,
  transformBalancedNetcode
} from '../../tools/build-web-518.mjs';

const ART_MANIFEST_JS=path.join(ROOT_DIR,'assets','art_v4','manifest.js');
const INKSCROLL_RUNTIME=path.join(ROOT_DIR,'web-5.17-shared','inkscroll-runtime-5.17.js');
const VERSE_ADAPTER=path.join(ROOT_DIR,'web-5.18-shared','inkscroll-512-verse-adapter.js');
const EDITION_CSS=path.join(ROOT_DIR,'web-5.18-shared','edition-5.18.css');
const originalFixtureSource=fs.readFileSync(FIXTURE_PATH,'utf8');
const balancedFixtureSource=fs.readFileSync(BALANCED_FIXTURE_PATH,'utf8');
const originalFixture=JSON.parse(originalFixtureSource);
const balancedFixture=JSON.parse(balancedFixtureSource);
const lock=JSON.parse(fs.readFileSync(BALANCED_LOCK_PATH,'utf8'));
const profile=await loadBalancedProfile();

let passed=0;
function test(name,callback){
  callback();
  passed+=1;
  console.log(`✓ ${name}`);
}

function source(file){ return fs.readFileSync(file,'utf8'); }
function plain(value){ return JSON.parse(JSON.stringify(value)); }
function baselineFile(relative){ return relative.includes('/')?path.join(ROOT_DIR,relative):path.join(BASELINE_DIR,relative); }
function balancedFile(relative){ return path.join(BALANCED_DIR,relative); }

function makeContext({storage=new Map(),seed=null,eventLog=null}={}){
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
      baseURI:'http://127.0.0.1:8058/web-5.18-balanced/index.html',
      querySelector(){ return element; },
      querySelectorAll(){ return []; },
      createElement(){ return {style:{},dataset:{},appendChild(){}}; },
      head:{appendChild(){}},
      documentElement:{dataset:{}}
    },
    location:{href:'http://127.0.0.1:8058/web-5.18-balanced/index.html'}
  });
  context.window=context;
  context.globalThis=context;
  context.addEventListener=()=>{};
  context.dispatchEvent=()=>true;
  context.__element=element;
  if(eventLog){
    for(const name of ['flashHit','slashFX','floatFX','shieldFX','shredFX','drawFX','pierceFX','mendFX','seekFX','chainFX','pasFX','poemCinematic','burstFX','resoFX','showEndOverlay']){
      context[name]=()=>eventLog.push(name);
    }
  }
  return context;
}

function run(context,file){
  vm.runInContext(source(file),context,{filename:file});
  return context;
}

function evalDataAndEngine(directory,{storage=new Map(),seed=null,eventLog=null}={}){
  const context=makeContext({storage,seed,eventLog});
  run(context,path.join(directory,'game-data.js'));
  run(context,path.join(directory,'engine.js'));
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

function numericStructureHash(sourceText){
  const normalized=sourceText
    .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n\r]*/g,'')
    .replace(/(?<![A-Za-z_$])\d+(?:\.\d+)?(?![A-Za-z_$])/g,'<number>')
    .replace(/\s+/g,' ');
  return sha256(normalized);
}

function replaceSystemNeedle(change){
  const needle=change.sourceNeedle;
  const match=new RegExp(`(?<![0-9])${String(change.old)}(?![0-9])`).exec(needle);
  assert.ok(match,`system old literal missing: ${change.target}`);
  return needle.slice(0,match.index)+String(change.next)+needle.slice(match.index+String(change.old).length);
}

function valueShape(value){
  if(typeof value==='number') return '<number>';
  if(typeof value==='string') return value.replace(/\d+/g,'<number>');
  if(Array.isArray(value)) return value.map(valueShape);
  if(value&&typeof value==='object') return Object.fromEntries(Object.keys(value).sort().map(key=>[key,valueShape(value[key])]));
  return value;
}

function cardLayout(card){
  return {
    poet:card.poet,
    poem:card.poem,
    poemIndex:'<number>',
    lineNo:'<number>',
    maxLine:'<number>',
    verse:card.verse,
    color:card.color,
    accept:[...card.accept],
    type:card.type,
    tags:[...card.tags],
    fullName:card.fullName,
    resonanceTag:card.resonanceTag,
    fullOpTypes:card.fullOps.map(op=>op.type),
    resonanceOpTypes:card.resonanceOps?card.resonanceOps.map(op=>op.type):null
  };
}

function playerLayout(player){
  return {
    name:player.name,
    poet:player.poet,
    hero:player.hero,
    stats:Object.keys(player.stats).sort(),
    deck:player.deck.map(cardLayout),
    hand:player.hand.map(cardLayout),
    grave:player.grave.map(cardLayout),
    played:player.played.map(cardLayout),
    fullDone:[...player.fullDone].sort(),
    armor:'<number>',
    hp:'<number>',
    maxHp:'<number>'
  };
}

function rngShapeScenario(directory){
  const events=[];
  const context=evalDataAndEngine(directory,{seed:0x518B041,eventLog:events});
  const engine=context.POEM47_ENGINE;
  const stats={initHand:4,drawPerTurn:2,maxPoems:4,handCap:7};
  const actor=engine.newPlayer('甲','李白',['静夜思','望庐山瀑布','早发白帝城','赠汪伦'],stats,'青莲剑侠');
  const target=engine.newPlayer('乙','杜甫',['春望','登高','绝句','望岳'],stats,'裘马少年');
  const fullPoem=actor.deck.filter(card=>card.poem==='静夜思').sort((left,right)=>left.lineNo-right.lineNo);
  assert.equal(fullPoem.length,4);
  engine.resolveCards(actor,target,fullPoem);
  return plain({
    events,
    log:context.__element.innerHTML.replace(/\d+/g,'<number>'),
    actor:playerLayout(actor),
    target:playerLayout(target)
  });
}

test('冻结 profile payload、来源 hash 与 8 + 36 + 137 计数均匹配',()=>{
  assert.equal(profile.selfCheck.payloadSha256,BALANCED_PROFILE_PAYLOAD_SHA256);
  assert.deepEqual(profile.selfCheck.counts,{systemChanges:8,heroChanges:36,poolNumericChanges:137,totalChanges:181});
  assert.equal(lock.profile.payloadSha256,BALANCED_PROFILE_PAYLOAD_SHA256);
  for(const [relative,expected] of Object.entries(BASELINE_HASHES)) assert.equal(sha256(source(baselineFile(relative))),expected,relative);
});

test('Balanced fixture 是 Original fixture 加 profile 的确定性 181 项 overlay',()=>{
  const expectedPools=assertBalancedProfileAgainstPools(profile,originalFixture.pools);
  assert.deepEqual(balancedFixture.pools,expectedPools);
  assert.equal(sha256(balancedFixtureSource),lock.balancedFixture.sha256);
  assert.equal(nonNumericShapeHash(originalFixture.pools),profile.shapeHash);
  assert.equal(nonNumericShapeHash(balancedFixture.pools),profile.shapeHash);
  const expected=new Map([...profile.heroChanges,...profile.poolNumericChanges].map(change=>[change.target,change]));
  const actual=numericDiffs(originalFixture.pools,balancedFixture.pools,'POOLS');
  assert.equal(actual.length,173);
  assert.equal(actual.length,expected.size);
  for(const change of actual){
    const approved=expected.get(change.target);
    assert.ok(approved,change.target);
    assert.equal(change.old,approved.old,`${change.target} old`);
    assert.equal(change.next,approved.next,`${change.target} next`);
  }
  assert.deepEqual(balancedFixture.counts,{poets:6,heroForms:18,poems:72,cards:288});
});

test('181 条数值白名单与生成源码精确匹配，未出现额外 source diff',()=>{
  const baselineGameData=source(path.join(BASELINE_DIR,'game-data.js'));
  const baselineEngine=source(path.join(BASELINE_DIR,'engine.js'));
  const baselineNetcode=source(path.join(BASELINE_DIR,'netcode.js'));
  const baselineIndex=source(path.join(BASELINE_DIR,'index.html'));
  assert.equal(source(balancedFile('game-data.js')),transformBalancedGameData(baselineGameData,profile));
  assert.equal(source(balancedFile('engine.js')),transformBalancedEngine(baselineEngine,profile));
  assert.equal(source(balancedFile('netcode.js')),transformBalancedNetcode(baselineNetcode));
  assert.equal(source(balancedFile('index.html')),transformBalancedIndex(baselineIndex));
  const approved=[...profile.systemChanges,...profile.heroChanges,...profile.poolNumericChanges].map(change=>change.target);
  assert.equal(approved.length,181);
  assert.deepEqual(lock.approvedNumericPaths,approved);
  for(const [relative,expectedHash] of Object.entries(lock.generatedOutputHashes)){
    assert.equal(sha256(source(balancedFile(relative))),expectedHash,`${relative} output hash`);
  }
  for(const change of profile.systemChanges){
    const baseline=change.file==='engine.js'?baselineEngine:baselineGameData;
    const balanced=source(balancedFile(change.file));
    assert.equal(baseline.split(change.sourceNeedle).length-1,1,`${change.target} baseline needle`);
    assert.equal(balanced.split(replaceSystemNeedle(change)).length-1,1,`${change.target} balanced needle`);
  }
});

test('结算与联机同步函数保持字节锁；高适数值变更只保留相同结构',()=>{
  const baselineNetcode=source(path.join(BASELINE_DIR,'netcode.js'));
  const balancedNetcode=source(balancedFile('netcode.js'));
  for(const name of PROTECTED_NET_FUNCTIONS){
    const before=extractFunction(baselineNetcode,name);
    const after=extractFunction(balancedNetcode,name);
    assert.equal(after,before,`${name} byte lock`);
    assert.equal(sha256(after),lock.protectedNetFunctionHashes[name],`${name} hash lock`);
  }
  const baselineEngine=source(path.join(BASELINE_DIR,'engine.js'));
  const balancedEngine=source(balancedFile('engine.js'));
  assert.equal(numericStructureHash(extractFunction(baselineEngine,'resolveCards')),numericStructureHash(extractFunction(balancedEngine,'resolveCards')));
  const baselineGameData=source(path.join(BASELINE_DIR,'game-data.js'));
  const balancedGameData=source(balancedFile('game-data.js'));
  assert.equal(extractFunction(balancedGameData,'canConnect'),extractFunction(baselineGameData,'canConnect'),'canConnect must remain byte-identical');
  for(const name of ['isCompletePoem','sortedPoem','findColorChain','analyzeCards','makeDeck','newPlayer','handCapOf','draw','damage','applyOp','checkEnd','enemyChoose','autoPick','heroStats','validCurrentBuild','startSoloGame']){
    assert.equal(extractFunction(balancedEngine,name),extractFunction(baselineEngine,name),`${name} must remain byte-identical`);
  }
});

test('Balanced build-info、私有 storage 与 szy518b- 握手均隔离 Original/5.12',()=>{
  const infoContext=makeContext();
  run(infoContext,balancedFile('build-info.js'));
  assert.deepEqual(plain(infoContext.POEM518_BUILD_INFO),plain(makeBalancedBuildInfo(balancedFixture,profile)));
  assert.equal(infoContext.POEM518_BUILD_INFO.edition,'balanced');
  assert.equal(infoContext.POEM518_BUILD_INFO.roomPrefix,'szy518b-');
  assert.equal(infoContext.POEM518_BUILD_INFO.profilePayloadSha256,BALANCED_PROFILE_PAYLOAD_SHA256);

  const oldPool=plain(originalFixture.defaultConfig);
  oldPool['李白'].poems[0].lines[0].value=999;
  const poolStorage=new Map([
    ['诗战4.7卡池v1',JSON.stringify(oldPool)],
    [ORIGINAL_STORAGE.pool,JSON.stringify(oldPool)]
  ]);
  const poolContext=makeContext({storage:poolStorage});
  run(poolContext,balancedFile('game-data.js'));
  vm.runInContext('globalThis.__configSnapshot=JSON.parse(JSON.stringify(config));saveConfig();',poolContext);
  assert.notEqual(poolContext.__configSnapshot['李白'].poems[0].lines[0].value,999);
  assert.equal(poolStorage.get('诗战4.7卡池v1'),JSON.stringify(oldPool));
  assert.equal(poolStorage.get(ORIGINAL_STORAGE.pool),JSON.stringify(oldPool));
  assert.ok(poolStorage.has(BALANCED_STORAGE.pool));

  const savedBuild={poet:'李白',heroId:'青莲剑侠',alloc:{initHand:0,drawPerTurn:0,maxPoems:0,handCap:0},picked:{}};
  const buildStorage=new Map([['诗战4.7构筑',JSON.stringify(savedBuild)],[ORIGINAL_STORAGE.build,JSON.stringify(savedBuild)]]);
  const buildContext=evalDataAndEngine(BALANCED_DIR,{storage:buildStorage});
  vm.runInContext('globalThis.__buildSnapshot=JSON.parse(JSON.stringify(build));saveBuild();',buildContext);
  assert.equal(buildContext.__buildSnapshot.poet,null);
  assert.equal(buildStorage.get('诗战4.7构筑'),JSON.stringify(savedBuild));
  assert.equal(buildStorage.get(ORIGINAL_STORAGE.build),JSON.stringify(savedBuild));
  assert.ok(buildStorage.has(BALANCED_STORAGE.build));

  let closed=false;
  const netContext=makeContext();
  run(netContext,balancedFile('build-info.js'));
  run(netContext,balancedFile('game-data.js'));
  run(netContext,balancedFile('engine.js'));
  run(netContext,balancedFile('netcode.js'));
  vm.runInContext('globalThis.__net=NET;globalThis.__onNetData=onNetData;',netContext);
  netContext.__net.host=true;
  netContext.__net.conn={close(){ closed=true; }};
  const originalInfo=JSON.parse(source(path.join(ORIGINAL_DIR,'build-info.json')));
  netContext.__onNetData({type:'hello',build:{poet:'李白',heroId:'青莲剑侠'},buildInfo:originalInfo});
  assert.equal(closed,true);
  assert.equal(netContext.__net.foeBuild,null);
  assert.match(source(balancedFile('netcode.js')),/POEM518_ROOM_PREFIX='szy518b-'/);
});

test('Balanced 在导航 logo 后持续显示“· 衡制”版本章',()=>{
  const balancedIndex=source(balancedFile('index.html'));
  const originalIndex=source(path.join(ORIGINAL_DIR,'index.html'));
  const editionCss=source(EDITION_CSS);
  assert.match(originalIndex,/<\/div><span class="editionTag">原典规则<\/span>/);
  assert.match(balancedIndex,/<\/div><span class="editionTag">衡制规则<\/span>/);
  assert.match(editionCss,/html\[data-poem-edition="original"\] \.editionTag::after\{\s*content:" · 原典";/);
  assert.match(editionCss,/html\[data-poem-edition="balanced"\] \.editionTag::after\{\s*content:" · 衡制";/);
});

test('Balanced 保持 288 张 5.17 四切片映射，缺 runtime 时回退 SVG',()=>{
  const context=makeContext();
  run(context,balancedFile('game-data.js'));
  const fallback=context.verseArt;
  run(context,ART_MANIFEST_JS);
  run(context,INKSCROLL_RUNTIME);
  run(context,VERSE_ADAPTER);
  let mapped=0;
  for(const poet of balancedFixture.pools){
    for(const poem of poet.poems){
      poem.cards.forEach((card,index)=>{
        const expected=context.POEM517_INKSCROLL.resolveCard(poet.poet,poem.title,index);
        assert.ok(expected,`${poet.poet}/${poem.title}/${index+1}`);
        assert.equal(context.verseArt(poet.poet,card.verse,card.color),expected);
        mapped+=1;
      });
    }
  }
  assert.equal(mapped,288);
  const fallbackContext=makeContext();
  run(fallbackContext,balancedFile('game-data.js'));
  const originalFallback=fallbackContext.verseArt;
  run(fallbackContext,VERSE_ADAPTER);
  assert.equal(fallbackContext.verseArt('不存在','不存在句','火'),originalFallback('不存在','不存在句','火'));
  assert.equal(typeof fallback,'function');
});

test('固定 RNG 下卡序、效果触发顺序、日志结构与状态 shape 不变',()=>{
  assert.deepEqual(rngShapeScenario(ORIGINAL_DIR),rngShapeScenario(BALANCED_DIR));
});

test('Original、5.12 与 Balanced 既有 guidance 测试全部仍通过',()=>{
  for(const relative of [
    'web-5.18-shared/tests/run-original-518.mjs',
    'web-5.12/tests/source-parity.test.mjs',
    'web-5.12/tests/rules-parity.test.mjs',
    'web-5.12/tests/guidance.test.mjs',
    'web-5.18-balanced/tests/guidance.test.mjs'
  ]){
    const result=spawnSync(process.execPath,[relative],{cwd:ROOT_DIR,encoding:'utf8'});
    process.stdout.write(result.stdout);
    if(result.stderr) process.stderr.write(result.stderr);
    assert.equal(result.status,0,relative);
  }
});

console.log(`\n5.18 Balanced mechanism lock: ${passed} groups passed.`);
