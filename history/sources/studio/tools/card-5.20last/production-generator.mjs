#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  applyProfile,buildCardModels,densityScore,loadArtManifest,loadAuthoritativeData,loadProfile,sha256Buffer,sha256File,
} from './lib/source-data.mjs';
import {CANVAS,LAYOUT,loadFonts,loadSharp,loadUiTokens,renderCard,renderCardBack,renderReferenceCard} from './lib/render.mjs';
import {buildReferenceModels} from './lib/reference-data.mjs';

const toolRoot=path.dirname(fileURLToPath(import.meta.url));
const projectRoot=path.resolve(toolRoot,'../..');
const approvedBalancedPath=path.join(projectRoot,'docs','design-5.18','02_analysis','supporting','5.18-balanced-profile.json');
const PIPELINE_VERSION='card-5.20last-production/1.0.0';
const RENDERER_SHA256=await sha256File(path.join(toolRoot,'lib','render.mjs'));

function parseArgs(argv){
  const options={mode:'preflight',edition:'balanced',concurrency:2,output:null};
  for(let index=0;index<argv.length;index+=1){
    const arg=argv[index];
    if(arg==='--preflight') options.mode='preflight';
    else if(arg==='--all') options.mode='all';
    else if(arg==='--edition') options.edition=argv[++index];
    else if(arg==='--concurrency') options.concurrency=Number(argv[++index]);
    else if(arg==='--out') options.output=path.resolve(argv[++index]);
    else if(arg==='--help') options.help=true;
    else throw new Error(`未知参数：${arg}`);
  }
  if(!['original','balanced','both'].includes(options.edition)) throw new Error('--edition 仅支持 original / balanced / both');
  if(!Number.isInteger(options.concurrency)||options.concurrency<1||options.concurrency>4) throw new Error('--concurrency 必须为1—4；高分辨率默认2');
  return options;
}

function usage(){ return `
诗战 5.20last 正式卡图流水线

  node tools/card-5.20last/production-generator.mjs --preflight --edition balanced --concurrency 2
  node tools/card-5.20last/production-generator.mjs --all --edition balanced --concurrency 2

--preflight  输出1张最高密度的改数值正面、1张卡背、10张参考卡（默认）
--all        输出288正面、卡背、10参考卡、72卷clean-art；执行前须通过同渲染器预检
--concurrency N  有界并行1—4，默认2
`; }

async function writeAtomic(filename,value){
  await fs.mkdir(path.dirname(filename),{recursive:true});
  const temporary=`${filename}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  await fs.writeFile(temporary,typeof value==='string'?value:`${JSON.stringify(value,null,2)}\n`,'utf8');
  await fs.rename(temporary,filename);
}

async function mapLimit(items,limit,worker){
  const output=new Array(items.length);
  let cursor=0;
  async function run(){
    while(true){
      const index=cursor++;
      if(index>=items.length) return;
      output[index]=await worker(items[index],index);
    }
  }
  await Promise.all(Array.from({length:Math.min(limit,items.length)},run));
  return output;
}

function posix(root,filename){ return path.relative(root,filename).split(path.sep).join('/'); }
function serializableCard(card){
  return {
    schema:card.schema,profile:card.profile,cardId:card.cardId,moduleId:card.moduleId,
    poet:card.poet,poem:card.poem,poemIndex:card.poemIndex,lineNo:card.lineNo,maxLine:card.maxLine,role:card.role,
    verse:card.verse,color:card.color,accept:card.accept,extraAccept:card.extraAccept,tags:card.tags,
    effect:card.effect,full:card.full,resonance:card.resonance,passive:card.passive,
    art:{qualityTier:card.art.qualityTier,productionReady:card.art.productionReady,masterPath:card.art.masterRelative,masterSha256:card.art.masterSha256,printArtPath:card.art.printArtRelative,printArtSha256:card.art.printArtSha256,sourceSha256:card.art.sourceSha256,masterWidth:card.art.masterWidth,masterHeight:card.art.masterHeight},
  };
}

function numericRules(modeled){
  const base={};
  for(const key of ['chainCap','armorCap','defaultHandCap','heroPoints','minPoems','maxPoems','lightArmorPerMissingPoem']) if(Number.isFinite(modeled.rules[key])) base[key]=modeled.rules[key];
  base.statMeta=Object.fromEntries(Object.entries(modeled.rules.statMeta||{}).map(([key,value])=>[key,{min:value.min,max:value.max}]));
  base.passives={'高适':{pierceValue:modeled.rules.passives?.['高适']?.pierceValue}};
  return base;
}

function modeledSnapshot(modeled){
  return {
    rules:numericRules(modeled),
    heroes:modeled.pools.map(pool=>({poet:pool.poet,heroes:pool.heroes.map(hero=>({id:hero.id,name:hero.name,base:{initHand:hero.base.initHand,drawPerTurn:hero.base.drawPerTurn,maxPoems:hero.base.maxPoems,handCap:hero.base.handCap}}))})),
  };
}

function nonNumericSignature(card){
  return {
    moduleId:card.moduleId,poet:card.poet,poem:card.poem,lineNo:card.lineNo,role:card.role,verse:card.verse,
    color:card.color,accept:card.accept,extraAccept:card.extraAccept,tags:card.tags,effectType:card.effect.type,
    fullName:card.full.name,fullOpOrder:card.full.ops.map(op=>op.type),
    resonance:card.resonance?{tag:card.resonance.tag,opOrder:card.resonance.ops.map(op=>op.type)}:null,
    passiveName:card.passive.name,passiveTextShape:card.passive.text.replace(/\d+/g,'#'),
    artMaster:card.art.masterRelative,artPrint:card.art.printArtRelative,
  };
}

function numericSignature(card){
  return {effect:card.effect.value,full:card.full.ops.map(op=>op.value),resonance:card.resonance?.ops.map(op=>op.value)||[],passiveText:card.passive.text};
}

function crossEditionQa(original,balanced){
  if(original.length!==288||balanced.length!==288) throw new Error('跨版校验需要两版各288模型');
  const mismatches=[];
  let numericChangedCards=0;
  for(let index=0;index<288;index+=1){
    const a=original[index],b=balanced[index];
    if(JSON.stringify(nonNumericSignature(a))!==JSON.stringify(nonNumericSignature(b))) mismatches.push({index,original:a.cardId,balanced:b.cardId});
    if(JSON.stringify(numericSignature(a))!==JSON.stringify(numericSignature(b))) numericChangedCards++;
    if(b.cardId.replace(/^P520L-/,'P518O-')!==a.cardId) mismatches.push({index,reason:'cardId',original:a.cardId,balanced:b.cardId});
  }
  return {passed:mismatches.length===0,checkedCards:288,numericChangedCards,nonNumericMismatches:mismatches};
}

async function verifyBalancedLock(profile){
  if(profile.id!=='balanced') return {overrides:0,sourceHash:await sha256File(path.join(projectRoot,'web-5.12','game-data.js'))};
  const bytes=await fs.readFile(approvedBalancedPath);
  if(sha256Buffer(bytes)!==profile.approvedLock.sourceFileSha256) throw new Error('批准 balanced profile 文件哈希漂移');
  if(profile.overrides.length!==181||profile.approvedLock.counts.totalChanges!==181) throw new Error('balanced lock 不是181项');
  return profile.approvedLock;
}

async function verifyDescriptor(outputRoot,descriptor){
  const filename=path.join(outputRoot,...descriptor.path.split('/'));
  const bytes=await fs.readFile(filename);
  if(bytes.length!==descriptor.bytes||sha256Buffer(bytes)!==descriptor.sha256) return false;
  const metadata=await (await loadSharp())(bytes,{limitInputPixels:false}).metadata();
  return metadata.width===descriptor.width&&metadata.height===descriptor.height;
}

async function validResume(outputRoot,entry,renderInputSha256){
  if(!entry?.render?.outputs||entry.renderInputSha256!==renderInputSha256) return false;
  try{ return (await Promise.all(Object.values(entry.render.outputs).map(item=>verifyDescriptor(outputRoot,item)))).every(Boolean); }
  catch{ return false; }
}

async function renderFronts({cards,outputRoot,ui,fonts,concurrency,profile,profileSha256}){
  const checkpointPath=path.join(outputRoot,'.checkpoint.json');
  const manifestPath=path.join(outputRoot,'manifest.json');
  let seed=null;
  for(const candidate of [checkpointPath,manifestPath]){
    try{ const value=JSON.parse(await fs.readFile(candidate,'utf8'));if(value.profileId===profile.id||value.profile?.id===profile.id){seed=value;break;} }catch{}
  }
  const priorCards=new Map((seed?.cards||[]).map(card=>[card.cardId,card]));
  const completed=new Map();
  let commitTail=Promise.resolve();
  const commit=()=>{
    const checkpoint={schema:'poemfight-card-checkpoint/v1',pipelineVersion:PIPELINE_VERSION,profileId:profile.id,updatedAt:new Date().toISOString(),cards:[...completed.values()]};
    commitTail=commitTail.then(()=>writeAtomic(checkpointPath,checkpoint));
    return commitTail;
  };
  const results=await mapLimit(cards,concurrency,async(card,index)=>{
    const renderInputSha256=sha256Buffer(Buffer.from(JSON.stringify({pipelineVersion:PIPELINE_VERSION,rendererSha256:RENDERER_SHA256,card:serializableCard(card),uiSha256:ui.sha256,profileSha256,fontHashes:fonts.hashes,canvas:CANVAS,layout:LAYOUT})));
    const previous=priorCards.get(card.cardId);
    if(previous&&await validResume(outputRoot,previous,renderInputSha256)){
      completed.set(card.cardId,previous);await commit();
      console.log(`[${profile.id} ${index+1}/${cards.length}] resume ${card.cardId}`);
      return previous;
    }
    const render=await renderCard({card,outputRoot,ui,fonts,iconCache:new Map()});
    const entry={...serializableCard(card),renderInputSha256,render};
    completed.set(card.cardId,entry);await commit();
    console.log(`[${profile.id} ${index+1}/${cards.length}] render ${card.cardId}`);
    return entry;
  });
  await commitTail;
  return {cards:results,checkpointPath};
}

async function materializeCleanArt({cards,outputRoot}){
  const byModule=new Map();
  for(const card of cards){ if(!byModule.has(card.moduleId)) byModule.set(card.moduleId,[]);byModule.get(card.moduleId).push(card); }
  const descriptors=[];
  for(const group of byModule.values()){
    group.sort((a,b)=>a.lineNo-b.lineNo);
    const folder=path.join(outputRoot,'clean-art',group[0].poet,group[0].poem);
    await fs.mkdir(folder,{recursive:true});
    const assets=[{source:group[0].art.masterPath,name:'master.webp',sha256:group[0].art.masterSha256},...group.map(card=>({source:card.art.printArtPath,name:`${String(card.lineNo).padStart(2,'0')}.webp`,sha256:card.art.printArtSha256}))];
    for(const asset of assets){
      const destination=path.join(folder,asset.name);
      let ready=false;
      try{ ready=(await sha256File(destination))===asset.sha256; }catch{}
      if(!ready){
        try{ await fs.link(asset.source,destination); }
        catch(error){ if(error.code==='EEXIST') throw new Error(`clean-art 已存在但哈希不符：${destination}`);await fs.copyFile(asset.source,destination); }
      }
      descriptors.push({path:posix(outputRoot,destination),sha256:asset.sha256});
    }
  }
  if(descriptors.length!==360) throw new Error(`clean-art 应为72×5，实际${descriptors.length}`);
  return descriptors;
}

async function editionContext(profileId,shared){
  const profile=await loadProfile(path.join(toolRoot,'profiles',`${profileId}.json`));
  await verifyBalancedLock(profile);
  const modeled=applyProfile(shared.authoritative,profile);
  const cards=buildCardModels({authoritative:shared.authoritative,modeled,profile,artManifest:shared.artManifest,projectRoot});
  return {profile,modeled,cards,references:buildReferenceModels({profile,modeled,cards,ui:shared.ui.tokens})};
}

function outputRootFor(options,profileId){
  if(options.output) return options.edition==='both'?path.join(options.output,profileId):options.output;
  if(options.mode==='preflight') return path.join(projectRoot,'outputs','card-5.20last-preflight',profileId);
  return path.join(projectRoot,profileId==='balanced'?'cards-5.20last':'cards-5.20last-original-baseline');
}

async function buildEdition({context,shared,options,crossQa}){
  const {profile,modeled,cards,references}=context;
  const outputRoot=outputRootFor(options,profile.id);
  await fs.mkdir(outputRoot,{recursive:true});
  const frontModels=options.mode==='all'?cards:(profile.id==='balanced'?[...cards].filter((card,index)=>JSON.stringify(numericSignature(card))!==JSON.stringify(numericSignature(shared.original.cards[index]))).sort((a,b)=>densityScore(b)-densityScore(a)).slice(0,1):[]);
  const profilePath=path.join(toolRoot,'profiles',`${profile.id}.json`);
  const profileSha256=await sha256File(profilePath);
  const fronts=await renderFronts({cards:frontModels,outputRoot,ui:shared.ui,fonts:shared.fonts,concurrency:options.concurrency,profile,profileSha256});
  const cardBack=await renderCardBack({profile,outputRoot,ui:shared.ui});
  const referenceCards=await mapLimit(references,options.concurrency,reference=>renderReferenceCard({reference,outputRoot,ui:shared.ui,fonts:shared.fonts,iconCache:new Map()}));
  const cleanArt=options.mode==='all'?await materializeCleanArt({cards,outputRoot}):[];
  const failedFronts=fronts.cards.filter(card=>!card.render.qa.passed).map(card=>card.cardId);
  if(fronts.cards.length!==frontModels.length||failedFronts.length||(options.mode==='all'&&fronts.cards.length!==288)) throw new Error(`${profile.id} 正面门禁失败：期望${frontModels.length}，实际${fronts.cards.length}，失败${failedFronts.join(',')}`);
  const minimumRenderedFontPixels=fronts.cards.length?Math.min(...fronts.cards.flatMap(card=>card.render.textQa.map(box=>box.fontSize))):null;
  const manifest={
    schema:'poemfight-card-production-manifest/v1',pipelineVersion:PIPELINE_VERSION,mode:options.mode,generatedAt:new Date().toISOString(),profile,
    source:{
      gameData:{path:'web-5.12/game-data.js',sha256:shared.authoritative.sourceSha256},
      artManifest:{path:'assets/art_v4/manifest.json',sha256:shared.artManifestSha256},
      uiTokens:{path:'assets/ui-5.18/tokens.json',sha256:shared.ui.sha256},
      renderer:{path:'tools/card-5.20last/lib/render.mjs',sha256:RENDERER_SHA256},
      profile:{path:`tools/card-5.20last/profiles/${profile.id}.json`,sha256:profileSha256,approvedLock:profile.approvedLock||null},
      modeledSnapshot:modeledSnapshot(modeled),
    },
    canvas:{trim:{...CANVAS.trim,physicalMm:'65x90'},bleed:{...CANVAS.bleed,physicalMm:'71x96',bleedMm:3},web:CANVAS.web,safeInsetPixels:CANVAS.safe.pixels,layout:LAYOUT},
    qa:{passed:true,frontTarget:options.mode==='all'?288:frontModels.length,frontActual:fronts.cards.length,failedFronts,minimumRenderedFontPixels,referenceCards:referenceCards.length,cardBacks:1,crossEdition:crossQa,draftArt:shared.artManifest.counts.productionReadyPoems!==72},
    cards:fronts.cards,cardBack,referenceCards,cleanArt,
  };
  if(referenceCards.length!==10||referenceCards.some(item=>!item.qa.passed)||!cardBack.rotationQa.passed||!crossQa.passed) throw new Error(`${profile.id} 预检失败`);
  await writeAtomic(path.join(outputRoot,'manifest.json'),manifest);
  await writeAtomic(path.join(outputRoot,'qa','report.json'),{schema:'poemfight-card-production-qa/v1',profile:profile.id,mode:options.mode,passed:true,fronts:fronts.cards.length,references:referenceCards.length,backRotation:cardBack.rotationQa,crossEdition:crossQa,approvedLock:profile.approvedLock||null});
  const readme=`# 诗战 5.20last ${profile.versionName}卡图\n\n- 版本：${profile.versionCode}\n- 规则：5.12；严格应用已批准的181项数值调整；高适追加破军1。\n- 模式：${options.mode}\n- 正面：${fronts.cards.length}${options.mode==='preflight'?'（预检，不是全量）':' / 288'}\n- 参考卡：10张；卡背：1张。\n- 普通卡各有2080×2880裁切PNG、2272×3072出血PNG、650×900网页WebP；参考卡预览位于reference-previews。\n- 全量clean-art含72卷8320×2880母卷及288张无UI切片；诗人卡由独立脚本生成到poet-cards。\n- 当前母卷为草稿源放大衍生，普通卡与参考卡保留DRAFT / 样张；大画布不代表原始绘画具有同等细节。\n- manifest.json记录来源、数据、尺寸与哈希；qa/formal-verification.json为正式验证报告。\n`;
  await writeAtomic(path.join(outputRoot,'README.md'),readme);
  try{ await fs.unlink(fronts.checkpointPath); }catch(error){ if(error.code!=='ENOENT') throw error; }
  return {profile:profile.id,outputRoot,manifest:path.join(outputRoot,'manifest.json'),fronts:fronts.cards.length,references:referenceCards.length,cardBack:cardBack.outputs.bleed.path};
}

async function main(){
  const options=parseArgs(process.argv.slice(2));
  if(options.help){ console.log(usage());return; }
  const authoritative=await loadAuthoritativeData(path.join(projectRoot,'web-5.12','game-data.js'));
  const {manifest:artManifest,manifestSha256:artManifestSha256}=await loadArtManifest(path.join(projectRoot,'assets','art_v4','manifest.json'));
  const ui=await loadUiTokens(projectRoot);
  const fonts=await loadFonts();
  const shared={authoritative,artManifest,artManifestSha256,ui,fonts};
  const original=await editionContext('original',shared);
  const balanced=await editionContext('balanced',shared);
  shared.original=original;shared.balanced=balanced;
  const crossQa=crossEditionQa(original.cards,balanced.cards);
  if(!crossQa.passed) throw new Error(`O/B非数值字段不一致：${JSON.stringify(crossQa.nonNumericMismatches.slice(0,3))}`);
  if(options.mode==='all'){
    const preflight=JSON.parse(await fs.readFile(path.join(projectRoot,'outputs/card-5.20last-preflight/balanced/manifest.json'),'utf8'));
    if(!preflight.qa.passed||preflight.profile.versionCode!=='5.20last'||preflight.source.renderer?.sha256!==RENDERER_SHA256||preflight.source.profile.sha256!==await sha256File(path.join(toolRoot,'profiles/balanced.json'))) throw new Error('请先通过当前 5.20last renderer/profile 的预检');
  }
  const requested=options.edition==='both'?[original,balanced]:[options.edition==='original'?original:balanced];
  const results=[];
  for(const context of requested) results.push(await buildEdition({context,shared,options,crossQa}));
  if(options.mode==='preflight') await writeAtomic(path.join(projectRoot,'outputs','card-5.20last-preflight','cross-edition-qa.json'),crossQa);
  console.log(JSON.stringify({passed:true,mode:options.mode,concurrency:options.concurrency,crossEdition:crossQa,results},null,2));
}

main().catch(error=>{console.error(`\n[card-5.20last production] ${error.stack||error.message}`);process.exitCode=1;});
