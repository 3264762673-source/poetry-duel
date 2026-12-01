import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';

const WEB=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const ROOT=path.dirname(WEB), SOURCE=path.join(ROOT,'web-5.18-balanced');
const text=file=>fs.readFileSync(file,'utf8');
const read=name=>text(path.join(WEB,name));
const source=name=>text(path.join(SOURCE,name));
const plain=value=>JSON.parse(JSON.stringify(value));
const results=[];
function test(name,fn){fn();results.push({name,status:'PASS'});console.log('✓ '+name);}
function context(directory=WEB,seed=0x5200512){
  const storage=new Map(),events=[];
  const element={innerHTML:'',textContent:'',classList:{add(){},remove(){}},style:{},dataset:{}};
  const math=Object.create(Math);
  math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/0x100000000;};
  const url=pathToFileURL(path.join(directory,'index.html')).href;
  const ctx=vm.createContext({console,Math:math,URL,setTimeout,clearTimeout,setInterval,clearInterval,
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
    document:{baseURI:url,querySelector:()=>element,querySelectorAll:()=>[],createElement:()=>({style:{},dataset:{}}),head:{appendChild(){}},documentElement:{dataset:{}}},location:{href:url}});
  ctx.window=ctx;ctx.globalThis=ctx;ctx.addEventListener=()=>{};ctx.dispatchEvent=()=>true;
  ctx.__storage=storage;ctx.__element=element;ctx.__events=events;
  for(const name of ['flashHit','slashFX','floatFX','shieldFX','shredFX','drawFX','pierceFX','mendFX','seekFX','chainFX','pasFX','poemCinematic','burstFX','resoFX','showEndOverlay'])ctx[name]=()=>events.push(name);
  return ctx;
}
const run=(ctx,file)=>vm.runInContext(text(file),ctx,{filename:file});
function load(directory=WEB){const ctx=context(directory);for(const name of ['game-data.js','engine.js'])run(ctx,path.join(directory,name));return ctx;}

test('上游 5.12 与衡制 181 项数值锁仍通过',()=>{
  const child=spawnSync(process.execPath,['web-5.18-shared/tests/run-balanced-518.mjs'],{cwd:ROOT,encoding:'utf8'});
  assert.equal(child.status,0,child.stdout+child.stderr);
});
test('5.20last 结算引擎与上游逐字相同，仅替换存档键',()=>{
  assert.equal(read('engine.js').replaceAll('poemfight:5.20last:gufeng:build:v1','poemfight:5.18:balanced:build:v1'),source('engine.js'));
  assert.equal(read('game-data.js').replaceAll('poemfight:5.20last:gufeng:pool:v1','poemfight:5.18:balanced:pool:v1').replaceAll('追加破军1。','追加破军2。'),source('game-data.js'));
  assert.equal(read('netcode.js').replaceAll('POEM520','POEM518').replaceAll('szy520last-','szy518b-').replaceAll('vendor/peerjs-1.5.4.min.js','https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js').replaceAll('\r\n','\n').trimEnd(),source('netcode.js').replaceAll('\r\n','\n').trimEnd());
});
test('六诗人 / 18 形态 / 72 首 / 288 句数据与批准数值一致',()=>{
  const current=load(),baseline=load(SOURCE);
  assert.deepEqual(plain(current.POEM47_DATA.pools),plain(baseline.POEM47_DATA.pools));
  assert.deepEqual(plain(current.POEM47_DATA.counts),{poets:6,heroForms:18,poems:72,cards:288});
  assert.deepEqual(plain(current.POEM47_RULES),plain(baseline.POEM47_RULES));
  assert.equal(current.POEM47_ENGINE.ARMOR_CAP,12);
  assert.equal(current.POEM47_RULES.minPoems,4);
  assert.equal(current.POEM47_RULES.heroPoints,1);
});
test('固定随机序列完整整诗效果、数值与日志和 5.18 衡制相同',()=>{
  const scenario=directory=>{
    const ctx=load(directory),engine=ctx.POEM47_ENGINE,stats={initHand:4,drawPerTurn:2,maxPoems:4,handCap:7};
    const actor=engine.newPlayer('甲','李白',['静夜思','望庐山瀑布','早发白帝城','赠汪伦'],stats,'青莲剑侠');
    const target=engine.newPlayer('乙','杜甫',['春望','登高','绝句','望岳'],stats,'裘马少年');
    const cards=actor.deck.filter(c=>c.poem==='静夜思').sort((a,b)=>a.lineNo-b.lineNo);
    assert.equal(cards.length,4);engine.resolveCards(actor,target,cards);
    return plain({actor,target,events:ctx.__events,log:ctx.__element.innerHTML});
  };
  assert.deepEqual(scenario(WEB),scenario(SOURCE));
});
test('5.20last 存档不读取或覆盖 5.18；同版可握手、旧版被拒绝',()=>{
  const ctx=context();
  ctx.__storage.set('poemfight:5.18:balanced:pool:v1','old-pool');
  ctx.__storage.set('poemfight:5.18:balanced:build:v1','old-build');
  for(const name of ['build-info.js','game-data.js','engine.js','netcode.js'])run(ctx,path.join(WEB,name));
  vm.runInContext('saveConfig();saveBuild();',ctx);
  assert.equal(ctx.__storage.get('poemfight:5.18:balanced:pool:v1'),'old-pool');
  assert.equal(ctx.__storage.get('poemfight:5.18:balanced:build:v1'),'old-build');
  assert.ok(ctx.__storage.has('poemfight:5.20last:gufeng:pool:v1'));
  assert.ok(ctx.__storage.has('poemfight:5.20last:gufeng:build:v1'));
  assert.equal(ctx.poem518HandshakeMismatch(ctx.POEM520_BUILD_INFO),'');
  assert.notEqual(ctx.poem518HandshakeMismatch(JSON.parse(source('build-info.json'))),'');
  assert.equal(ctx.POEM520_BUILD_INFO.profilePayloadSha256,'bb39bb575f8fdc9e0ee0a5422eaa90633be539fc1f2da5dc8a48181dba6faa52');
});
test('静态与 VM 核验：72 首长卷、288 张切片及六位古风诗人路径完整',()=>{
  const ctx=load();
  for(const relative of ['assets/art_v4/manifest.js','web-5.17-shared/inkscroll-runtime-5.17.js','web-5.18-shared/inkscroll-512-verse-adapter.js'])run(ctx,path.join(ROOT,relative));
  const appPrefix=read('app.js').split('const CN_NUM=')[0];
  assert.match(appPrefix,/function artFor\(/);
  assert.match(appPrefix,/function heroArt\(/);
  vm.runInContext(appPrefix,ctx,{filename:'app.js artwork functions'});
  let count=0,scrollCount=0;
  for(const pool of ctx.POEM47_DATA.pools){
    const portraitUrl=new URL(ctx.heroArt(pool.poet),ctx.document.baseURI);
    assert.equal(fileURLToPath(portraitUrl),path.join(ROOT,'assets/art_v3/portraits/gufeng',pool.poet+'.webp'));
    assert.ok(fs.existsSync(fileURLToPath(portraitUrl)));
    for(const poem of pool.poems){
      const scrollUrl=ctx.artFor(pool.poet,poem.title);
      assert.equal(scrollUrl,ctx.POEM517_INKSCROLL.resolveScroll(pool.poet,poem.title));
      assert.ok(scrollUrl.startsWith('file:'));assert.ok(fs.existsSync(fileURLToPath(scrollUrl)));
      scrollCount++;
      poem.cards.forEach((card,index)=>{
        const url=ctx.verseArt(pool.poet,card.verse,card.color);
        assert.equal(url,ctx.POEM517_INKSCROLL.resolveCard(pool.poet,poem.title,index));
        assert.ok(url.startsWith('file:'));assert.ok(fs.existsSync(fileURLToPath(url)));count++;
      });
    }
  }
  assert.equal(scrollCount,72);
  assert.equal(count,288);
  ctx.poemArt=(poet,title)=>'fallback:'+poet+'|'+title;
  assert.equal(ctx.artFor('不存在的诗人','不存在的诗题'),'fallback:不存在的诗人|不存在的诗题');
  const missingRuntime=context();
  missingRuntime.poemArt=(poet,title)=>'fallback:'+poet+'|'+title;
  vm.runInContext(appPrefix,missingRuntime,{filename:'app.js artwork functions without runtime'});
  assert.equal(missingRuntime.artFor('李白','静夜思'),'fallback:李白|静夜思');
});
test('单机所有脚本与 CSS 入口均为本地文件，PeerJS 固定版本哈希匹配',()=>{
  for(const match of read('index.html').matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^"]+)"/g)){
    assert.ok(!/^https?:/i.test(match[1]),match[1]);
    assert.ok(fs.existsSync(path.resolve(WEB,match[1])),match[1]);
  }
  assert.ok(!read('netcode.js').includes("script.src='https:"));
  const digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(WEB,'vendor/peerjs-1.5.4.min.js'))).digest('hex');
  assert.equal(digest,'ad5d8870d1e389914f9cba8d35be313c4327c69ee0a221e482e9bf7621136fe5');
});
test('高适、护甲和形态/卡组教学文案与平衡数值同步',()=>{
  assert.ok(!/追加破军2。|护甲上限15|上限15点|（上限15）/.test(read('index.html')+read('app.js')+read('game-data.js')));
  assert.ok(!/青年才思泉涌（回抽3）|<b>3点<\/b>/.test(read('index.html')));
  assert.match(read('index.html'),/四首诗，共16张/);
});
test('所有运行时 JavaScript 语法检查通过',()=>{
  for(const filename of fs.readdirSync(WEB).filter(name=>name.endsWith('.js'))){
    const child=spawnSync(process.execPath,['--check',path.join(WEB,filename)],{encoding:'utf8'});assert.equal(child.status,0,filename+child.stderr);
  }
});
const report={version:'5.20last',runAt:new Date().toISOString(),status:'PASS',groups:results.length,results,limitations:['美术路径通过静态文件与 VM 核验；本报告不宣称通过真实浏览器 file:// 访问测试。','此脚本不替代真实浏览器 UI 检查或实际网络联机测试。','单机入口无外网脚本依赖；联机仍需要 PeerJS 信令与 WebRTC 网络服务。']};
fs.writeFileSync(path.join(WEB,'tests/report.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(WEB,'tests/report.md'),'# 5.20last 规则与离线资源验证\n\n'+results.map(row=>'- PASS '+row.name).join('\n')+'\n\n'+report.limitations.join('\n\n')+'\n');
console.log(`PASS 5.20last: ${results.length}/${results.length}`);
