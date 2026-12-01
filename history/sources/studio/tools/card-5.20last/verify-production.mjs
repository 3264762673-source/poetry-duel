#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadSharp,loadUiTokens} from './lib/render.mjs';
import {applyProfile,buildCardModels,loadAuthoritativeData,loadArtManifest,loadProfile,sha256Buffer,sha256File} from './lib/source-data.mjs';
import {buildReferenceModels} from './lib/reference-data.mjs';

const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
function assert(condition,message){if(!condition)throw new Error(message);}
function stableJson(value){
  if(Array.isArray(value))return `[${value.map(stableJson).join(',')}]`;
  if(value&&typeof value==='object')return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
function same(a,b,message){assert(stableJson(a)===stableJson(b),message);}

async function verifySourceAndModels(manifest){
  assert(manifest.profile.versionCode==='5.20last'&&manifest.profile.cardPrefix==='P520L','成品版号或卡号前缀错误');
  for(const [key,descriptor] of Object.entries(manifest.source)){
    if(!descriptor?.path||!descriptor.sha256)continue;
    assert(await sha256File(path.join(projectRoot,...descriptor.path.split('/')))===descriptor.sha256,`源文件哈希漂移：${key}`);
  }
  const profile=await loadProfile(path.join(projectRoot,'tools/card-5.20last/profiles/balanced.json'));
  same(profile,manifest.profile,'manifest profile 与流水线 profile 不一致');
  assert(sha256Buffer(stableJson(profile.overrides))===profile.approvedLock.overridePayloadSha256,'181项批准覆盖内容哈希失败');
  assert(await sha256File(path.join(projectRoot,profile.approvedLock.sourcePath))===profile.approvedLock.sourceFileSha256,'批准来源哈希失败');
  const authoritative=await loadAuthoritativeData(path.join(projectRoot,'web-5.12/game-data.js'));
  assert(authoritative.sourceSha256===profile.approvedLock.sourceHashes.gameDataSha256,'5.12批准数据源哈希漂移');
  for(const [key,filename] of Object.entries({engineSha256:'engine.js',appSha256:'app.js',readmeSha256:'README.md'})){
    assert(await sha256File(path.join(projectRoot,'web-5.12',filename))===profile.approvedLock.sourceHashes[key],`5.12批准来源漂移：${filename}`);
  }
  const {manifest:artManifest}=await loadArtManifest(path.join(projectRoot,'assets/art_v4/manifest.json'));
  const modeled=applyProfile(authoritative,profile);
  assert(modeled.rules.passives['高适'].pierceValue===1,'高适被动必须为追加破军1');
  const expected=buildCardModels({authoritative,modeled,profile,artManifest,projectRoot});
  const byId=new Map(expected.map(card=>[card.cardId,card]));
  assert(new Set(manifest.cards.map(card=>card.cardId)).size===manifest.cards.length,'正面卡号重复');
  const cardFields=['schema','profile','cardId','moduleId','poet','poem','poemIndex','lineNo','maxLine','role','verse','color','accept','extraAccept','tags','effect','full','resonance','passive'];
  for(const card of manifest.cards){
    const original=byId.get(card.cardId);
    assert(original,`未知卡号：${card.cardId}`);
    for(const field of cardFields)same(card[field],original[field],`${card.cardId} 内容与已批准模型不同：${field}`);
    assert(card.art.productionReady===original.art.productionReady&&card.art.qualityTier===original.art.qualityTier,`${card.cardId} 原画质量标记错误`);
    same(card.art.masterSha256,original.art.masterSha256,`${card.cardId} 古风母卷来源不符`);
    const text=Object.fromEntries(card.render.textQa.map(item=>[item.field,item.text]));
    assert(text.versionCode==='5.20\nlast'&&text.production.includes('| 5.20last |'),`${card.cardId} 图面版本未更新`);
    assert(text.effectKeyword===original.effect.keyword&&text.effectAction===original.effect.action,`${card.cardId} 图面句效不符`);
    assert(text.fullName===`整诗 · ${original.full.name}`,`${card.cardId} 图面整诗标题不符`);
    original.full.ops.forEach((op,index)=>assert(text[`fullOp${index+1}`]===`${['①','②','③'][index]} ${op.text}`,`${card.cardId} 图面整诗操作${index+1}不符`));
    const resonanceText=original.resonance?`共鸣 · ${original.resonance.tag}　${original.resonance.ops.map((op,index)=>`${['①','②','③'][index]} ${op.text}`).join('　')}`:'共鸣 · 无';
    assert(text.resonance===resonanceText,`${card.cardId} 图面共鸣不符`);
    assert(text.passive===`绝艺 · ${original.passive.name}　${original.passive.text}`,`${card.cardId} 图面被动不符`);
    assert(original.art.productionReady||text.draftSeal==='DRAFT / 样张',`${card.cardId} 草稿源标记缺失`);
  }
  const ui=await loadUiTokens(projectRoot);
  const references=buildReferenceModels({profile,modeled,cards:expected,ui:ui.tokens});
  for(const reference of manifest.referenceCards){
    const original=references.find(item=>item.id===reference.id);
    assert(original,`未知参考卡：${reference.id}`);
    const text=Object.fromEntries(reference.textQa.map(item=>[item.field,item.text]));
    same(text.title,original.title,`${reference.id} 标题不符`);
    same(text.kicker,original.kicker,`${reference.id} 说明不符`);
    original.blocks.forEach((block,index)=>{
      same(text[`block${index+1}Heading`],block.heading,`${reference.id} 标题${index+1}不符`);
      same(text[`block${index+1}Body`],block.lines.join('\n'),`${reference.id} 规则正文${index+1}不符`);
    });
    assert(text.version==='5.20\nlast'&&text.footer.includes('| 5.20last |'),'参考卡图面版本未更新');
  }
  const expectedHeroes=modeled.pools.map(pool=>({poet:pool.poet,heroes:pool.heroes.map(hero=>({id:hero.id,name:hero.name,base:{initHand:hero.base.initHand,drawPerTurn:hero.base.drawPerTurn,maxPoems:hero.base.maxPoems,handCap:hero.base.handCap}}))}));
  same(manifest.source.modeledSnapshot.heroes,expectedHeroes,'18个形态基础数值与批准来源不同');
  return {rulesVersion:'5.12',edition:'5.20last',approvedNumericChanges:181,modeledCards:288,modeledPoems:72,poets:6,heroForms:18,gaoShiPierce:1,nonNumericMismatches:0};
}

function verifyTextBounds(qa,label){
  for(const text of qa){
    assert(!text.overflow&&!text.protectedTermSplit&&!text.orphanLine,`${label}/${text.field} 排版QA失败`);
    assert(text.left>=96&&text.top>=96&&text.left+text.width<=2176&&text.top+text.height<=2976,`${label}/${text.field} 实际字形超出裁切边界`);
  }
}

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
  return bytes.length;
}

async function verifyEdition(root){
  const manifest=JSON.parse(await fs.readFile(path.join(root,'manifest.json'),'utf8'));
  const sourceQa=await verifySourceAndModels(manifest);
  let assetBytes=0,hashedAssets=0;
  if(manifest.schema!=='poemfight-card-production-manifest/v1'||!manifest.qa?.passed) throw new Error(`${root} manifest/QA失败`);
  const expectedFronts=manifest.mode==='all'?288:(manifest.profile.id==='balanced'?1:0);
  if(manifest.cards.length!==expectedFronts||manifest.qa.frontActual!==expectedFronts) throw new Error(`${root} 正面数量失败`);
  if(manifest.referenceCards.length!==10) throw new Error(`${root} 参考卡不是10张`);
  if(manifest.source.modeledSnapshot.heroes.length!==6||manifest.source.modeledSnapshot.heroes.some(pool=>pool.heroes.length!==3)) throw new Error(`${root} modeledSnapshot英雄不是6×3`);
  if(manifest.profile.id==='balanced'&&(manifest.profile.overrides.length!==181||manifest.source.profile.approvedLock.counts.totalChanges!==181)) throw new Error('衡制181锁失败');
  for(const card of manifest.cards){
    if(!card.render.qa.passed||!card.renderInputSha256) throw new Error(`${card.cardId} 渲染/Input hash失败`);
    verifyTextBounds(card.render.textQa,card.cardId);
    for(const descriptor of Object.values(card.render.outputs)){assetBytes+=await verifyAsset(root,descriptor);hashedAssets++;}
  }
  for(const reference of manifest.referenceCards){
    if(!reference.qa.passed) throw new Error(`${reference.id} QA失败`);
    verifyTextBounds(reference.textQa,reference.id);
    for(const descriptor of Object.values(reference.outputs)){assetBytes+=await verifyAsset(root,descriptor);hashedAssets++;}
  }
  for(const descriptor of Object.values(manifest.cardBack.outputs)){assetBytes+=await verifyAsset(root,descriptor);hashedAssets++;}
  if(!manifest.cardBack.rotationQa.passed) throw new Error(`${root} 卡背180°失败`);
  const referencePng=(await filesRecursive(path.join(root,'reference-cards'))).filter(file=>path.extname(file).toLowerCase()==='.png');
  if(referencePng.length!==10) throw new Error(`${root}/reference-cards PNG不是10张`);
  const rootPng=(await filesRecursive(root)).filter(file=>!file.includes(`${path.sep}reference-cards${path.sep}`)&&path.extname(file).toLowerCase()==='.png'&&path.basename(file).toLowerCase().includes('back'));
  if(rootPng.length!==1||path.basename(rootPng[0])!=='card-back.png') throw new Error(`${root} 卡背PNG契约失败`);
  if(manifest.mode==='all'&&manifest.cleanArt.length!==360) throw new Error(`${root} clean-art不是72×5`);
  for(const art of manifest.cleanArt){
    const bytes=await fs.readFile(path.join(root,...art.path.split('/')));
    assert(sha256Buffer(bytes)===art.sha256,`无UI画卷哈希失败：${art.path}`);
    const metadata=await (await loadSharp())(bytes,{limitInputPixels:false}).metadata();
    assert(metadata.height===2880&&metadata.width===(path.basename(art.path)==='master.webp'?8320:2080),`无UI画卷尺寸失败：${art.path}`);
    assetBytes+=bytes.length;hashedAssets++;
  }
  const fileCounts={};
  for(const [folder,extension,target] of [['card-fronts/bleed-3mm','.png',expectedFronts],['card-fronts/print-32px-mm','.png',expectedFronts],['card-fronts/web','.webp',expectedFronts],['reference-previews/print-32px-mm','.png',10],['reference-previews/web','.webp',10]]){
    const count=(await filesRecursive(path.join(root,folder))).filter(file=>path.extname(file)===extension).length;
    assert(count===target,`${folder} 文件数量错误：${count}，应为${target}`);fileCounts[folder]=count;
  }
  const result={schema:'poemfight-5.20last-formal-verification/v1',passed:true,verifiedAt:new Date().toISOString(),profile:manifest.profile.id,mode:manifest.mode,fronts:manifest.cards.length,references:referencePng.length,back:1,cleanArtFiles:manifest.cleanArt.length,cleanArtScrolls:manifest.cleanArt.filter(art=>path.basename(art.path)==='master.webp').length,minimumRenderedFontPixels:manifest.qa.minimumRenderedFontPixels,sourceQa,hashedAssets,assetBytes,assetGiB:Number((assetBytes/1024**3).toFixed(3)),fileCounts};
  await fs.mkdir(path.join(root,'qa'),{recursive:true});
  await fs.writeFile(path.join(root,'qa/formal-verification.json'),JSON.stringify(result,null,2)+'\n');
  return result;
}

const input=path.resolve(process.argv[2]||'outputs/card-5.20last-preflight');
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
