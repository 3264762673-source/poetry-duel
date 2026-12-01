import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const project=path.resolve(here,'../..');
const variants=['gufeng','male','female'];
const poets=['李白','杜甫','王维','白居易','贾岛','高适'];
let passed=0;

function test(name,fn){
  try{ fn(); passed+=1; console.log(`  ✓ ${name}`); }
  catch(error){ console.error(`  ✗ ${name}`); throw error; }
}
function read(relative){ return fs.readFileSync(path.join(project,relative)); }
function text(relative){ return read(relative).toString('utf8'); }
function sha(buffer){ return crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase(); }

function webpSize(buffer){
  assert.equal(buffer.subarray(0,4).toString('ascii'),'RIFF');
  assert.equal(buffer.subarray(8,12).toString('ascii'),'WEBP');
  let offset=12;
  while(offset+8<=buffer.length){
    const type=buffer.subarray(offset,offset+4).toString('ascii');
    const length=buffer.readUInt32LE(offset+4);
    const data=offset+8;
    if(type==='VP8X') return {width:1+buffer.readUIntLE(data+4,3),height:1+buffer.readUIntLE(data+7,3)};
    if(type==='VP8 '){
      assert.equal(buffer.subarray(data+3,data+6).toString('hex'),'9d012a');
      return {width:buffer.readUInt16LE(data+6)&0x3fff,height:buffer.readUInt16LE(data+8)&0x3fff};
    }
    if(type==='VP8L'){
      assert.equal(buffer[data],0x2f);
      const b1=buffer[data+1],b2=buffer[data+2],b3=buffer[data+3],b4=buffer[data+4];
      return {width:1+b1+((b2&0x3f)<<8),height:1+((b2&0xc0)>>6)+(b3<<2)+((b4&0x0f)<<10)};
    }
    offset=data+length+(length&1);
  }
  throw new Error('WebP 尺寸块不存在');
}

console.log('\n诗战 5.16 · 基线、主题、美术与隔离契约\n');

test('web-5.15 冻结基线逐文件 SHA-256 未变化',()=>{
  const lines=text('docs/art-5.16/00_baseline/web-5.15.sha256').trim().split(/\r?\n/);
  for(const line of lines){
    const match=/^([0-9A-F]{64})\s+(.+)$/.exec(line);
    assert.ok(match,`无效基线行：${line}`);
    const file=path.resolve(project,match[2]);
    if(!fs.existsSync(file)&&match[2].startsWith('deliverables/')) continue;
    assert.ok(fs.existsSync(file),`基线文件缺失：${match[2]}`);
    assert.equal(sha(fs.readFileSync(file)),match[1],`基线被改动：${match[2]}`);
  }
});

test('三版主题声明、入口依赖和主题导航完整',()=>{
  for(const id of variants){
    const dir=`web-5.16-${id}`;
    const config=text(`${dir}/theme-config.js`);
    const index=text(`${dir}/index.html`);
    assert.match(config,new RegExp(`id:'${id}'`));
    assert.match(config,new RegExp(`portraits/${id}/`));
    assert.match(index,new RegExp(`data-art-theme="${id}"`));
    assert.match(index,/web-5\.16-shared\/theme-5\.16\.css/);
    assert.match(index,/web-5\.16-shared\/art-runtime-5\.16\.js/);
    assert.match(index,/web-5\.16-shared\/art-editor-5\.16\.js/);
    for(const option of variants) assert.match(index,new RegExp(`value="${option}"`));
  }
});

test('三版游戏实现除主题入口外彼此一致',()=>{
  for(const file of ['app.js','engine.js','game-data.js','netcode.js','guidance.js','vfx.js','styles.css','vfx.css']){
    const reference=read(`web-5.16-gufeng/${file}`);
    for(const id of ['male','female']) assert.deepEqual(read(`web-5.16-${id}/${file}`),reference,`${id}/${file} 与古风版不一致`);
  }
});

test('相对 5.15 只有美术版存储隔离与导出名发生变化',()=>{
  const normalize=(file,source)=>{
    let value=source;
    if(file==='app.js') value=value.replaceAll('诗战5.16卡池.json','诗战5.15卡池.json');
    if(file==='engine.js'){
      value=value.replace("const BUILD_STORAGE_KEY='诗战5.16构筑v1';","const BUILD_STORAGE_KEY='诗战5.15构筑v1';");
      value=value.replace("const LEGACY_BUILD_STORAGE_KEYS=Object.freeze(['诗战5.15构筑v1','诗战5.13构筑v2']);","const LEGACY_BUILD_STORAGE_KEYS=Object.freeze(['诗战5.13构筑v2']);");
    }
    if(file==='game-data.js'){
      value=value.replace("const STORAGE_KEY='诗战5.16卡池v1';","const STORAGE_KEY='诗战5.15卡池v1';");
      value=value.replace("const LEGACY_STORAGE_KEYS=Object.freeze(['诗战5.15卡池v1','诗战5.13卡池v2']);","const LEGACY_STORAGE_KEYS=Object.freeze(['诗战5.13卡池v2']);");
    }
    return value;
  };
  for(const file of ['app.js','engine.js','game-data.js']){
    assert.equal(normalize(file,text(`web-5.16-gufeng/${file}`)),text(`web-5.15/${file}`),`${file} 出现未授权规则改动`);
  }
  for(const file of ['netcode.js','guidance.js','vfx.js','vfx.css']){
    assert.deepEqual(read(`web-5.16-gufeng/${file}`),read(`web-5.15/${file}`),`${file} 不应变化`);
  }
});

test('美术存储按主题隔离，诗卷使用稳定 moduleId，且拒绝 SVG',()=>{
  const runtime=text('web-5.16-shared/art-runtime-5.16.js');
  const editor=text('web-5.16-shared/art-editor-5.16.js');
  assert.match(runtime,/poemfight-art-5\.16/);
  assert.match(runtime,/theme\.id\}\|\$\{kind\}/);
  assert.match(runtime,/moduleId/);
  assert.match(runtime,/image\\\/\(png\|jpeg\|webp\)/);
  assert.doesNotMatch(runtime,/image\/svg/);
  assert.match(editor,/不接收 SVG/);
  assert.match(editor,/8320×2880/);
  assert.match(editor,/2080:1040/);
  assert.match(editor,/2080/);
});

test('三版 18 张立绘均为有效 WebP；新图 2:3、继承古风图 65:90',()=>{
  for(const theme of variants){
    for(const poet of poets){
      const relative=`assets/art_v3/portraits/${theme}/${poet}.webp`;
      const buffer=read(relative);
      assert.ok(buffer.length>120000,`${relative} 文件过小`);
      const expected=theme==='gufeng'?{width:1024,height:1418}:{width:1024,height:1536};
      assert.deepEqual(webpSize(buffer),expected,`${relative} 尺寸错误`);
    }
  }
});

test('5.16 使用独立卡池/构筑键，同时保留只读迁移入口',()=>{
  for(const id of variants){
    const data=text(`web-5.16-${id}/game-data.js`);
    const engine=text(`web-5.16-${id}/engine.js`);
    assert.match(data,/STORAGE_KEY='诗战5\.16卡池v1'/);
    assert.match(data,/LEGACY_STORAGE_KEYS=.*诗战5\.15卡池v1/);
    assert.match(engine,/BUILD_STORAGE_KEY='诗战5\.16构筑v1'/);
    assert.match(engine,/LEGACY_BUILD_STORAGE_KEYS=.*诗战5\.15构筑v1/);
  }
});

console.log(`\nPOEM 5.16 ART PASS：${passed}/7 组契约通过。\n`);
