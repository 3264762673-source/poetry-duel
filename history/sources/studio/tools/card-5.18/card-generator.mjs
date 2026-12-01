#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  applyProfile,buildCardModels,EFFECT_ORDER,loadArtManifest,loadAuthoritativeData,loadProfile,
  selectRepresentativeCards,sha256File,
} from './lib/source-data.mjs';
import {CANVAS,LAYOUT,loadFonts,loadUiTokens,renderCard,renderStitch} from './lib/render.mjs';

const TOOL_ROOT=path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT=path.resolve(TOOL_ROOT,'../..');

function parseArgs(argv){
  const options={
    profile:path.join(TOOL_ROOT,'profiles','original.json'),
    output:null,
    representative:true,
    minimum:12,
  };
  for(let index=0;index<argv.length;index+=1){
    const arg=argv[index];
    if(arg==='--profile') options.profile=path.resolve(argv[++index]);
    else if(arg==='--out') options.output=path.resolve(argv[++index]);
    else if(arg==='--representative') options.representative=true;
    else if(arg==='--all') options.representative=false;
    else if(arg==='--minimum') options.minimum=Number(argv[++index]);
    else if(arg==='--help') options.help=true;
    else throw new Error(`未知参数：${arg}`);
  }
  if(!Number.isInteger(options.minimum)||options.minimum<4||options.minimum>288) throw new Error('--minimum 必须为 4—288 的整数');
  return options;
}

function usage(){
  return `
诗战 5.18 数据驱动卡面生成器

  node tools/card-5.18/card-generator.mjs --profile tools/card-5.18/profiles/original.json --representative
  node tools/card-5.18/card-generator.mjs --profile <balanced.json> --all --out <output>

参数：
  --representative  按最长题/句、密度、诗人、句效和 0/1/2/4 接色选择样卡（默认）
  --minimum N      代表样卡最少数，默认 12
  --all            渲染 288 张（生产前请先替换原生 8K 母卷）
  --out PATH       输出目录
`;
}

function posixRelative(root,filename){ return path.relative(root,filename).split(path.sep).join('/'); }
function serializableCard(card){
  return {
    schema:card.schema,profile:card.profile,cardId:card.cardId,moduleId:card.moduleId,
    poet:card.poet,poem:card.poem,poemIndex:card.poemIndex,lineNo:card.lineNo,maxLine:card.maxLine,role:card.role,
    verse:card.verse,color:card.color,accept:card.accept,extraAccept:card.extraAccept,tags:card.tags,
    effect:card.effect,full:card.full,resonance:card.resonance,passive:card.passive,
    art:{
      qualityTier:card.art.qualityTier,productionReady:card.art.productionReady,
      masterPath:card.art.masterRelative,masterSha256:card.art.masterSha256,
      printArtPath:card.art.printArtRelative,printArtSha256:card.art.printArtSha256,
      sourceSha256:card.art.sourceSha256,masterWidth:card.art.masterWidth,masterHeight:card.art.masterHeight,
    },
    selectionReasons:card.selectionReasons||[],
  };
}

function fieldCompleteness(card){
  const missing=[];
  const required={
    cardId:card.cardId,poet:card.poet,poem:card.poem,verse:card.verse,color:card.color,
    role:card.role,effectType:card.effect?.type,effectKeyword:card.effect?.keyword,
    effectAction:card.effect?.action,effectReminder:card.effect?.reminder,
    fullName:card.full?.name,passiveName:card.passive?.name,passiveText:card.passive?.text,
    version:card.profile?.versionCode,masterSha256:card.art?.masterSha256,
  };
  for(const [field,value] of Object.entries(required)) if(value==null||value==='') missing.push(field);
  if(!Array.isArray(card.accept)) missing.push('accept');
  if(!Array.isArray(card.full?.ops)||!card.full.ops.length) missing.push('full.ops');
  if(card.resonance&&(!card.resonance.tag||!card.resonance.ops?.length)) missing.push('resonance');
  return missing;
}

async function main(){
  const options=parseArgs(process.argv.slice(2));
  if(options.help){ console.log(usage()); return; }
  const gameDataPath=path.join(PROJECT_ROOT,'web-5.12','game-data.js');
  const artManifestPath=path.join(PROJECT_ROOT,'assets','art_v4','manifest.json');
  const authoritative=await loadAuthoritativeData(gameDataPath);
  const profile=await loadProfile(options.profile);
  const modeled=applyProfile(authoritative,profile);
  const {manifest:artManifest,manifestSha256}=await loadArtManifest(artManifestPath);
  const allCards=buildCardModels({authoritative,modeled,profile,artManifest,projectRoot:PROJECT_ROOT});
  const selection=options.representative
    ?selectRepresentativeCards(allCards,{minimum:options.minimum})
    :{cards:allCards,stitchModule:allCards[0].moduleId,metrics:{mode:'all'}};
  const outputRoot=options.output||path.join(PROJECT_ROOT,'outputs','card-5.18-samples',profile.id);
  const ui=await loadUiTokens(PROJECT_ROOT);
  const fonts=await loadFonts();
  const iconCache=new Map();
  const rendered=[];
  console.log(`开始渲染 ${selection.cards.length} 张 ${profile.versionName} 样卡 → ${outputRoot}`);
  for(let index=0;index<selection.cards.length;index+=1){
    const card=selection.cards[index];
    const missing=fieldCompleteness(card);
    if(missing.length) throw new Error(`${card.cardId} 字段缺失：${missing.join(', ')}`);
    const result=await renderCard({card,outputRoot,ui,fonts,iconCache});
    rendered.push({...serializableCard(card),render:result});
    console.log(`[${index+1}/${selection.cards.length}] ${card.cardId} ${card.poet}《${card.poem}》${card.lineNo}`);
  }
  const renderedById=new Map(rendered.map(item=>[item.cardId,item.render]));
  const stitchCards=allCards.filter(card=>card.moduleId===selection.stitchModule).sort((a,b)=>a.lineNo-b.lineNo);
  const absentStitch=stitchCards.filter(card=>!renderedById.has(card.cardId));
  if(absentStitch.length){
    for(const card of absentStitch){
      card.selectionReasons=['四卡复拼补渲染'];
      const result=await renderCard({card,outputRoot,ui,fonts,iconCache});
      rendered.push({...serializableCard(card),render:result});
      renderedById.set(card.cardId,result);
    }
  }
  const stitch=await renderStitch({cards:stitchCards,renderedById,outputRoot});
  const effectCoverage=[...new Set(rendered.map(item=>item.effect.type))];
  const poetCoverage=[...new Set(rendered.map(item=>item.poet))];
  const acceptCoverage=[...new Set(rendered.map(item=>item.accept.length))].sort((a,b)=>a-b);
  const minFont=Math.min(...rendered.flatMap(item=>item.render.textQa.map(box=>box.fontSize)));
  const failedCards=rendered.filter(item=>!item.render.qa.passed);
  const manifest={
    schema:'poemfight-card-sample-manifest/v1',
    generatedAt:new Date().toISOString(),
    profile,
    source:{
      gameData:{path:'web-5.12/game-data.js',sha256:authoritative.sourceSha256,counts:authoritative.data.counts},
      artManifest:{path:'assets/art_v4/manifest.json',sha256:manifestSha256,readyPoems:artManifest.counts.readyPoems,productionReadyPoems:artManifest.counts.productionReadyPoems},
      uiTokens:{path:'assets/ui-5.18/tokens.json',sha256:ui.sha256},
      fonts:{files:Object.fromEntries(Object.entries(fonts.files).map(([key,value])=>[key,{runtimePath:value,sha256:fonts.hashes[key]}]))},
    },
    canvas:{
      trim:{...CANVAS.trim,physicalMm:'65x90'},
      bleed:{...CANVAS.bleed,physicalMm:'71x96',bleedMm:3},
      stitch:{...CANVAS.scroll,physicalMm:'260x90'},
      web:CANVAS.web,safeInsetPixels:CANVAS.safe.pixels,safeInsetMm:3.25,
    },
    layout:LAYOUT,
    selection:{representative:options.representative,requestedMinimum:options.minimum,actual:rendered.length,stitchModule:selection.stitchModule,metrics:selection.metrics},
    qa:{
      passed:failedCards.length===0&&effectCoverage.length===EFFECT_ORDER.length&&poetCoverage.length===6&&[0,1,2,4].every(value=>acceptCoverage.includes(value)),
      cardCount:rendered.length,uniqueCardIds:new Set(rendered.map(item=>item.cardId)).size,
      effects:effectCoverage,poets:poetCoverage,acceptCounts:acceptCoverage,
      allEightEffects:EFFECT_ORDER.every(type=>effectCoverage.includes(type)),allSixPoets:poetCoverage.length===6,
      boundaryAcceptCounts:[0,1,2,4].every(value=>acceptCoverage.includes(value)),
      minimumRenderedFontPixels:minFont,failedCards:failedCards.map(item=>item.cardId),
      draftArt:artManifest.counts.productionReadyPoems!==72,
      note:artManifest.counts.productionReadyPoems===72?'母卷达到生产源门槛':'72 首当前皆为约 2K 草稿源放大衍生；样卡强制显示 DRAFT / 样张',
    },
    stitchPreviews:[stitch],
    cards:rendered,
  };
  if(!manifest.qa.passed) throw new Error(`样卡 QA 未通过：${JSON.stringify(manifest.qa)}`);
  await fs.mkdir(path.join(outputRoot,'qa'),{recursive:true});
  await fs.writeFile(path.join(outputRoot,'manifest.json'),`${JSON.stringify(manifest,null,2)}\n`,'utf8');
  await fs.writeFile(path.join(outputRoot,'selection.json'),`${JSON.stringify({selection:manifest.selection,cards:rendered.map(card=>({cardId:card.cardId,poet:card.poet,poem:card.poem,lineNo:card.lineNo,effect:card.effect.type,accept:card.accept,reasons:card.selectionReasons}))},null,2)}\n`,'utf8');
  const qaReport={schema:'poemfight-card-sample-qa/v1',manifest:'../manifest.json',...manifest.qa,stitch:stitch.qa,cards:rendered.map(card=>({cardId:card.cardId,passed:card.render.qa.passed,textFields:card.render.qa.textFields,minimumFontSize:card.render.qa.minimumFontSize,outputs:card.render.outputs}))};
  await fs.writeFile(path.join(outputRoot,'qa','report.json'),`${JSON.stringify(qaReport,null,2)}\n`,'utf8');
  const markdown=`# 5.18 ${profile.versionName}样卡 QA\n\n- 样卡：${rendered.length}\n- 诗人：${poetCoverage.join('、')}\n- 句效：${effectCoverage.join(' / ')}\n- 接色数边界：${acceptCoverage.join(' / ')}\n- 最小实际渲染字号：${minFont}px\n- 卡面尺寸：2080×2880 trim；2272×3072（3 mm bleed）；650×900 WebP\n- 四卡复拼：${stitch.moduleId}，8320×2880\n- 结果：${manifest.qa.passed?'PASS':'FAIL'}\n- 美术门禁：${manifest.qa.note}\n- PDF：本子任务按要求未生成\n`;
  await fs.writeFile(path.join(outputRoot,'qa','report.md'),markdown,'utf8');
  console.log(`\nPASS：${rendered.length} 张样卡 + 1 组四卡复拼。`);
  console.log(`manifest: ${path.join(outputRoot,'manifest.json')}`);
}

main().catch(error=>{
  console.error(`\n[card-5.18] ${error.stack||error.message}`);
  process.exitCode=1;
});
