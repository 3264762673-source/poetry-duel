import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const project=path.resolve(here,'../..');
const variants=['gufeng','male','female'];
const coreFiles=['app.js','engine.js','game-data.js','netcode.js','guidance.js','vfx.js','styles.css','vfx.css'];
let passed=0;

function read(relative){ return fs.readFileSync(path.join(project,relative),'utf8'); }
function buffer(relative){ return fs.readFileSync(path.join(project,relative)); }
function test(name,callback){ callback(); passed+=1; console.log(`  ✓ ${name}`); }

function normalizedTo516(file,source){
  let value=source;
  if(file==='app.js') value=value.replaceAll('诗战5.17卡池.json','诗战5.16卡池.json');
  if(file==='game-data.js'){
    value=value.replace("const STORAGE_KEY='诗战5.17卡池v1';","const STORAGE_KEY='诗战5.16卡池v1';");
    value=value.replace("const LEGACY_STORAGE_KEYS=Object.freeze(['诗战5.16卡池v1','诗战5.15卡池v1','诗战5.13卡池v2']);","const LEGACY_STORAGE_KEYS=Object.freeze(['诗战5.15卡池v1','诗战5.13卡池v2']);");
  }
  if(file==='engine.js'){
    value=value.replace("const BUILD_STORAGE_KEY='诗战5.17构筑v1';","const BUILD_STORAGE_KEY='诗战5.16构筑v1';");
    value=value.replace("const LEGACY_BUILD_STORAGE_KEYS=Object.freeze(['诗战5.16构筑v1','诗战5.15构筑v1','诗战5.13构筑v2']);","const LEGACY_BUILD_STORAGE_KEYS=Object.freeze(['诗战5.15构筑v1','诗战5.13构筑v2']);");
  }
  return value;
}

console.log('\n诗战 5.17 · 三主题连续母卷 Web 接入契约\n');

test('三版入口声明主题、连续母卷依赖和 5.15 规则标识',()=>{
  for(const id of variants){
    const index=read(`web-5.17-${id}/index.html`);
    const theme=read(`web-5.17-${id}/theme-config.js`);
    assert.match(theme,/POEM517_THEME/);
    assert.match(theme,new RegExp(`id:'${id}'`));
    assert.match(index,new RegExp(`data-art-theme="${id}"`));
    assert.match(index,/5\.17 SCROLL ART \/\/ 5\.15 RULES/);
    assert.match(index,/assets\/art_v4\/manifest\.js/);
    assert.match(index,/web-5\.17-shared\/inkscroll-runtime-5\.17\.js/);
    assert.match(index,/web-5\.17-shared\/art-runtime-5\.17\.js/);
    assert.match(index,/web-5\.17-shared\/art-editor-5\.17\.js/);
    assert.doesNotMatch(index,/web-5\.16-shared/);
  }
});

test('三版八个玩法与表现核心文件逐字一致',()=>{
  for(const file of coreFiles){
    const reference=buffer(`web-5.17-gufeng/${file}`);
    for(const id of ['male','female']) assert.deepEqual(buffer(`web-5.17-${id}/${file}`),reference,`${id}/${file}`);
  }
});

test('相对各自 5.16，玩法文件仅有 5.17 存储隔离和导出名变化',()=>{
  for(const id of variants){
    for(const file of ['app.js','engine.js','game-data.js']){
      assert.equal(normalizedTo516(file,read(`web-5.17-${id}/${file}`)),read(`web-5.16-${id}/${file}`),`${id}/${file} 出现额外变化`);
    }
    for(const file of ['netcode.js','guidance.js','vfx.js','styles.css','vfx.css']){
      assert.deepEqual(buffer(`web-5.17-${id}/${file}`),buffer(`web-5.16-${id}/${file}`),`${id}/${file} 不应变化`);
    }
  }
});

test('卡池与构筑写入独立 5.17 键，并按 5.16→5.15→5.13 只读迁移',()=>{
  for(const id of variants){
    const data=read(`web-5.17-${id}/game-data.js`);
    const engine=read(`web-5.17-${id}/engine.js`);
    assert.match(data,/STORAGE_KEY='诗战5\.17卡池v1'/);
    assert.match(data,/LEGACY_STORAGE_KEYS=.*诗战5\.16卡池v1.*诗战5\.15卡池v1.*诗战5\.13卡池v2/);
    assert.match(engine,/BUILD_STORAGE_KEY='诗战5\.17构筑v1'/);
    assert.match(engine,/LEGACY_BUILD_STORAGE_KEYS=.*诗战5\.16构筑v1.*诗战5\.15构筑v1.*诗战5\.13构筑v2/);
    assert.match(data,/if\(key!==STORAGE_KEY\) localStorage\.setItem\(STORAGE_KEY/);
    assert.match(engine,/if\(key!==BUILD_STORAGE_KEY\) localStorage\.setItem\(BUILD_STORAGE_KEY/);
  }
});

test('脚本顺序形成 用户自定义 > art_v4 > 5.16 回退',()=>{
  const index=read('web-5.17-gufeng/index.html');
  const positions=['game-data.js','assets/art_v4/manifest.js','inkscroll-runtime-5.17.js','art-runtime-5.17.js','engine.js','app.js','art-editor-5.17.js'].map(name=>index.indexOf(name));
  assert.ok(positions.every(position=>position>=0));
  assert.deepEqual([...positions].sort((a,b)=>a-b),positions,'美术包装器加载顺序错误');
  const scroll=read('web-5.17-shared/inkscroll-runtime-5.17.js');
  const custom=read('web-5.17-shared/art-runtime-5.17.js');
  assert.match(scroll,/const originalScroll=.*global\.poemScrollArt/);
  assert.match(scroll,/const resolved=entry&&assetUrl\(entry\.runtime\)/);
  assert.match(scroll,/return resolved\|\|originalScroll\(poet,title\)/);
  assert.match(custom,/const originalScroll=.*global\.poemScrollArt/);
  assert.match(custom,/const stored=memory\.get\(assetId\('scroll'/);
  assert.match(custom,/if\(stored\) return stored\.url;\s*return originalScroll\(poet,title\)/);
});

test('5.17 自定义美术 IndexedDB 独立，编辑器仍支持整卷、四卡、单卡与主题包',()=>{
  const runtime=read('web-5.17-shared/art-runtime-5.17.js');
  const editor=read('web-5.17-shared/art-editor-5.17.js');
  assert.match(runtime,/DB_NAME='poemfight-art-5\.17'/);
  assert.doesNotMatch(runtime,/DB_NAME='poemfight-art-5\.16'/);
  assert.match(runtime,/global\.POEM517_ART/);
  assert.match(runtime,/poem517:art-change/);
  assert.match(editor,/global\.POEM517_ART/);
  assert.match(editor,/5\.17 SCROLL ART \/\/ 5\.15 RULES/);
  assert.match(editor,/上传整卷/);
  assert.match(editor,/上传四张卡/);
  assert.match(editor,/替换该张/);
  assert.match(editor,/导出当前主题包/);
  assert.match(editor,/导入主题包/);
  assert.match(editor,/不接收 SVG/);
});

test('三版主题选择器互相导航且保留对应 5.16 立绘目录',()=>{
  const runtime=read('web-5.17-shared/art-runtime-5.17.js');
  for(const id of variants){
    assert.match(runtime,new RegExp(`web-5\\.17-${id}/index\\.html`));
    const index=read(`web-5.17-${id}/index.html`);
    for(const option of variants) assert.match(index,new RegExp(`value="${option}"`));
    const config=read(`web-5.17-${id}/theme-config.js`);
    assert.match(config,new RegExp(`art_v3/portraits/${id}/`));
  }
});

test('规则版本继续锁定 5.15，联机协议文件没有分叉',()=>{
  for(const id of variants){
    const data=read(`web-5.17-${id}/game-data.js`);
    assert.match(data,/const RULE_VERSION = '5\.15'/);
    assert.deepEqual(buffer(`web-5.17-${id}/netcode.js`),buffer('web-5.16-gufeng/netcode.js'));
  }
});

console.log(`\nPOEM 5.17 WEB VARIANTS PASS：${passed}/8 组契约通过。\n`);
