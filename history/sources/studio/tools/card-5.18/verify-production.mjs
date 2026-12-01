#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {loadSharp} from './lib/render.mjs';
import {sha256Buffer} from './lib/source-data.mjs';

async function filesRecursive(root){
  const files=[];
  async function visit(folder){
    let entries=[];
    try{ entries=await fs.readdir(folder,{withFileTypes:true}); }catch(error){ if(error.code==='ENOENT') return;throw error; }
    for(const entry of entries){ const filename=path.join(folder,entry.name);if(entry.isDirectory())await visit(filename);else files.push(filename); }
  }
  await visit(root);return files;
}

async function verifyAsset(root,descriptor){
  const filename=path.join(root,...descriptor.path.split('/'));
  const bytes=await fs.readFile(filename);
  if(bytes.length!==descriptor.bytes||sha256Buffer(bytes)!==descriptor.sha256) throw new Error(`hash/bytes失败：${descriptor.path}`);
  const metadata=await (await loadSharp())(bytes,{limitInputPixels:false}).metadata();
  if(metadata.width!==descriptor.width||metadata.height!==descriptor.height) throw new Error(`尺寸失败：${descriptor.path}`);
}

async function verifyEdition(root){
  const manifest=JSON.parse(await fs.readFile(path.join(root,'manifest.json'),'utf8'));
  if(manifest.schema!=='poemfight-card-production-manifest/v1'||!manifest.qa?.passed) throw new Error(`${root} manifest/QA失败`);
  const expectedFronts=manifest.mode==='all'?288:(manifest.profile.id==='balanced'?1:0);
  if(manifest.cards.length!==expectedFronts||manifest.qa.frontActual!==expectedFronts) throw new Error(`${root} 正面数量失败`);
  if(manifest.referenceCards.length!==10) throw new Error(`${root} 参考卡不是10张`);
  if(manifest.source.modeledSnapshot.heroes.length!==6||manifest.source.modeledSnapshot.heroes.some(pool=>pool.heroes.length!==3)) throw new Error(`${root} modeledSnapshot英雄不是6×3`);
  if(manifest.profile.id==='balanced'&&(manifest.profile.overrides.length!==181||manifest.source.profile.approvedLock.counts.totalChanges!==181)) throw new Error('衡制181锁失败');
  for(const card of manifest.cards){
    if(!card.render.qa.passed||!card.renderInputSha256) throw new Error(`${card.cardId} 渲染/Input hash失败`);
    for(const descriptor of Object.values(card.render.outputs)) await verifyAsset(root,descriptor);
  }
  for(const reference of manifest.referenceCards){
    if(!reference.qa.passed) throw new Error(`${reference.id} QA失败`);
    for(const descriptor of Object.values(reference.outputs)) await verifyAsset(root,descriptor);
  }
  for(const descriptor of Object.values(manifest.cardBack.outputs)) await verifyAsset(root,descriptor);
  if(!manifest.cardBack.rotationQa.passed) throw new Error(`${root} 卡背180°失败`);
  const referencePng=(await filesRecursive(path.join(root,'reference-cards'))).filter(file=>path.extname(file).toLowerCase()==='.png');
  if(referencePng.length!==10) throw new Error(`${root}/reference-cards PNG不是10张`);
  const rootPng=(await filesRecursive(root)).filter(file=>!file.includes(`${path.sep}reference-cards${path.sep}`)&&path.extname(file).toLowerCase()==='.png'&&path.basename(file).toLowerCase().includes('back'));
  if(rootPng.length!==1||path.basename(rootPng[0])!=='card-back.png') throw new Error(`${root} 卡背PNG契约失败`);
  if(manifest.mode==='all'&&manifest.cleanArt.length!==360) throw new Error(`${root} clean-art不是72×5`);
  return {profile:manifest.profile.id,mode:manifest.mode,fronts:manifest.cards.length,references:referencePng.length,back:1,minimumRenderedFontPixels:manifest.qa.minimumRenderedFontPixels,approvedChanges:manifest.profile.overrides.length};
}

const input=path.resolve(process.argv[2]||'outputs/card-5.18-preflight');
const roots=[];
for(const edition of ['original','balanced']){ const candidate=path.join(input,edition);try{await fs.access(path.join(candidate,'manifest.json'));roots.push(candidate);}catch{} }
if(!roots.length) roots.push(input);
const results=[];
for(const root of roots) results.push(await verifyEdition(root));
if(roots.length===2){
  const cross=JSON.parse(await fs.readFile(path.join(input,'cross-edition-qa.json'),'utf8'));
  if(!cross.passed||cross.checkedCards!==288||cross.nonNumericMismatches.length) throw new Error('跨版同源QA失败');
}
console.log(JSON.stringify({passed:true,roots:roots.map(root=>path.resolve(root)),results},null,2));
