/** Export 18 poet-form cards from the existing gufeng portraits and approved 5.18 balance profile. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {loadAuthoritativeData,loadProfile,applyProfile,sha256File,POET_CODES} from '../card-5.18/lib/source-data.mjs';
import {loadSharp,loadFonts} from '../card-5.18/lib/render.mjs';

const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const outputRoot=path.join(projectRoot,'cards-5.20last','poet-cards');
const portraitsRoot=path.join(projectRoot,'cards-5.20last','portraits');
const sourcePortraitRoot=path.join(projectRoot,'assets','art_v3','portraits','gufeng');
const dataPath=path.join(projectRoot,'web-5.12','game-data.js');
const profilePath=path.join(projectRoot,'tools','card-5.18','profiles','balanced.json');
const WIDTH=2080,HEIGHT=2880;
const canvasModule=process.env.POEMFIGHT_CANVAS_MODULE||'C:/Users/32647/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas/index.js';
const {createCanvas,loadImage}=await import(pathToFileURL(canvasModule).href);
const sharp=await loadSharp();
const fonts=await loadFonts();
const authoritative=await loadAuthoritativeData(dataPath);
const profile=await loadProfile(profilePath);
if(authoritative.sourceSha256!==profile.approvedLock.sourceHashes.gameDataSha256) throw new Error('5.12 source hash differs from approved balance lock.');
const modeled=applyProfile(authoritative,profile);
if(modeled.pools.length!==6||modeled.pools.some(pool=>pool.heroes.length!==3)||modeled.rules.heroPoints!==1) throw new Error('Expected 6 poets, 18 forms and 1 free point.');
await fs.mkdir(path.join(outputRoot,'print-32px-mm'),{recursive:true});
await fs.mkdir(path.join(outputRoot,'web'),{recursive:true});
await fs.mkdir(portraitsRoot,{recursive:true});

const COLOR={ink:'#20343d',muted:'#6d6a5e',paper:'#f2ecde',cream:'#faf5e7',red:'#9e3b31',gold:'#b69a69'};
const rel=file=>path.relative(outputRoot,file).split(path.sep).join('/');
function rounded(ctx,x,y,w,h,r,fill,stroke=null,line=1){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.stroke();}
}
function linesFor(ctx,text,maxWidth){
  const lines=[];let current='';
  for(const ch of Array.from(text)){
    if(ch==='\n'){lines.push(current);current='';continue;}
    if(current&&ctx.measureText(current+ch).width>maxWidth){lines.push(current);current=ch;}else current+=ch;
  }
  if(current) lines.push(current);
  return lines;
}
function drawText(ctx,qa,{field,text,x,y,w,h,size,min=size,maxLines=1,color=COLOR.ink,family='sans',align='left',bold=false,lineHeight=1.3}){
  for(let candidate=size;candidate>=min;candidate-=2){
    ctx.font=`${bold?'700':'400'} ${candidate}px ${fonts.families[bold?'sansBold':family]}`;
    const lines=linesFor(ctx,String(text),w);
    const metrics=lines.map(line=>ctx.measureText(line));
    const widths=metrics.map(m=>Math.max(m.width,m.actualBoundingBoxLeft+m.actualBoundingBoxRight));
    const rise=Math.max(...metrics.map(m=>m.actualBoundingBoxAscent));
    const fall=Math.max(...metrics.map(m=>m.actualBoundingBoxDescent));
    const leading=candidate*lineHeight;
    const totalHeight=rise+fall+(lines.length-1)*leading;
    if(lines.length>maxLines||Math.max(...widths)>w||totalHeight>h) continue;
    const baseline=y+rise+(h-totalHeight)/2;
    ctx.fillStyle=color;ctx.textAlign='left';ctx.textBaseline='alphabetic';
    const bounds=[];
    lines.forEach((line,i)=>{
      const m=metrics[i];const left=x+(align==='center'?(w-widths[i])/2:align==='right'?w-widths[i]:0)+Math.max(0,m.actualBoundingBoxLeft);
      const top=baseline+i*leading-m.actualBoundingBoxAscent;
      ctx.fillText(line,left,baseline+i*leading);
      const rect={x:left-m.actualBoundingBoxLeft,y:top,w:m.actualBoundingBoxLeft+m.actualBoundingBoxRight,h:m.actualBoundingBoxAscent+m.actualBoundingBoxDescent};
      const eps=0.1;
      if(rect.x<x-eps||rect.y<y-eps||rect.x+rect.w>x+w+eps||rect.y+rect.h>y+h+eps) throw new Error(`Text overflow: ${field}`);
      bounds.push(rect);
    });
    qa.push({field,text,box:{x,y,w,h},fontSize:candidate,minFontSize:min,lineCount:lines.length,lines,bounds,overflow:false});
    return;
  }
  throw new Error(`Cannot fit ${field}: ${text}`);
}
function paintPaper(ctx){
  const gradient=ctx.createLinearGradient(0,1720,0,1900);
  gradient.addColorStop(0,'rgba(242,236,222,0)');gradient.addColorStop(.47,'rgba(242,236,222,.94)');gradient.addColorStop(1,COLOR.paper);
  ctx.fillStyle=gradient;ctx.fillRect(0,1720,WIDTH,220);
  ctx.fillStyle=COLOR.paper;ctx.fillRect(0,1940,WIDTH,940);
  ctx.strokeStyle='rgba(95,83,61,.045)';ctx.lineWidth=1;
  for(let i=0;i<90;i++){
    const y=1850+i*13;ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(400,y+5,1300,y-4,2080,y+2);ctx.stroke();
  }
}
const portraitRecords=[];
const cards=[];
const imageCache=new Map();
for(const pool of modeled.pools){
  const original=path.join(sourcePortraitRoot,pool.poet+'.webp');
  const copy=path.join(portraitsRoot,pool.poet+'.webp');
  await fs.copyFile(original,copy);
  const sha256=await sha256File(original);
  if(sha256!==await sha256File(copy)) throw new Error('Portrait copy hash mismatch: '+pool.poet);
  const meta=await sharp(original).metadata();
  portraitRecords.push({poet:pool.poet,source:`assets/art_v3/portraits/gufeng/${pool.poet}.webp`,output:`../portraits/${pool.poet}.webp`,width:meta.width,height:meta.height,sha256,unchanged:true});
  const image=await loadImage(original);imageCache.set(pool.poet,image);
  const basePassive=authoritative.data.poetPassive[pool.poet];
  const passive={name:basePassive.name,desc:pool.poet==='高适'?basePassive.desc.replace(/(追加破军)\s*\d+/,`$1${modeled.rules.passives['高适'].pierceValue}`):basePassive.desc};
  for(let formIndex=0;formIndex<pool.heroes.length;formIndex++){
    const hero=pool.heroes[formIndex];
    const id=`P520L-${POET_CODES[pool.poet]}-H${formIndex+1}`;
    const canvas=createCanvas(WIDTH,HEIGHT);const ctx=canvas.getContext('2d');const qa=[];
    ctx.fillStyle=COLOR.ink;ctx.fillRect(0,0,WIDTH,HEIGHT);
    const scale=Math.min(WIDTH/image.width,HEIGHT/image.height);
    const imageWidth=image.width*scale,imageHeight=image.height*scale;
    ctx.drawImage(image,(WIDTH-imageWidth)/2,(HEIGHT-imageHeight)/2,imageWidth,imageHeight);
    const shade=ctx.createLinearGradient(0,0,0,610);
    shade.addColorStop(0,'rgba(15,31,41,.88)');shade.addColorStop(.63,'rgba(15,31,41,.29)');shade.addColorStop(1,'rgba(15,31,41,0)');
    ctx.fillStyle=shade;ctx.fillRect(0,0,WIDTH,610);
    rounded(ctx,72,72,1936,2736,24,null,'rgba(249,238,208,.65)',3);
    rounded(ctx,90,90,1900,2700,16,null,'rgba(249,238,208,.28)',1);
    drawText(ctx,qa,{field:'edition',text:'诗 战  ·  5.20last',x:140,y:139,w:1400,h:72,size:58,color:COLOR.cream});
    drawText(ctx,qa,{field:'poet',text:pool.poet,x:132,y:260,w:1480,h:225,size:190,color:COLOR.cream,family:'serif'});
    rounded(ctx,1778,138,160,266,8,COLOR.red,'rgba(247,237,211,.7)',3);
    drawText(ctx,qa,{field:'formNumber',text:['壹','贰','叁'][formIndex],x:1800,y:166,w:116,h:136,size:107,color:COLOR.cream,family:'serif',align:'center'});
    drawText(ctx,qa,{field:'formLabel',text:'形态',x:1799,y:324,w:118,h:46,size:46,color:COLOR.cream,align:'center'});
    paintPaper(ctx);
    ctx.fillStyle=COLOR.red;ctx.fillRect(140,1900,12,150);
    drawText(ctx,qa,{field:'formName',text:hero.name,x:184,y:1877,w:1260,h:172,size:132,min:118,family:'serif'});
    rounded(ctx,1580,1906,350,120,60,COLOR.ink);
    drawText(ctx,qa,{field:'freePoints',text:`自由点 ${modeled.rules.heroPoints}`,x:1600,y:1930,w:310,h:72,size:60,color:COLOR.cream,align:'center'});
    drawText(ctx,qa,{field:'flavor',text:hero.flavor,x:145,y:2055,w:1780,h:130,size:56,min:50,maxLines:2,color:COLOR.muted,lineHeight:1.35});
    ctx.strokeStyle=COLOR.gold;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(142,2210);ctx.lineTo(1935,2210);ctx.stroke();
    const keys=[['起手','initHand'],['回抽','drawPerTurn'],['携诗','maxPoems'],['手限','handCap']];
    keys.forEach(([label,key],index)=>{
      const left=140+index*450;
      if(index){ctx.strokeStyle='#cfbf9f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(left-8,2249);ctx.lineTo(left-8,2416);ctx.stroke();}
      drawText(ctx,qa,{field:`statLabel.${key}`,text:label,x:left,y:2250,w:178,h:64,size:58,color:COLOR.muted});
      drawText(ctx,qa,{field:`statValue.${key}`,text:hero.base[key],x:left+204,y:2234,w:178,h:139,size:128,bold:true,align:'center'});
    });
    drawText(ctx,qa,{field:'baseHint',text:'基础属性 · 加点前',x:140,y:2390,w:1790,h:58,size:45,color:COLOR.muted});
    rounded(ctx,140,2485,1792,190,16,'#e6decb');
    drawText(ctx,qa,{field:'passiveName',text:`绝艺 · ${passive.name}`,x:174,y:2503,w:1712,h:72,size:62,color:COLOR.red,bold:true});
    drawText(ctx,qa,{field:'passiveDescription',text:passive.desc,x:174,y:2588,w:1712,h:64,size:58,min:48,color:COLOR.ink});
    drawText(ctx,qa,{field:'footer',text:`${id}  ·  5.20last`,x:140,y:2740,w:1000,h:62,size:46,color:COLOR.ink,bold:true});
    drawText(ctx,qa,{field:'ruleVersion',text:'5.12 规则 · 平衡数值',x:1100,y:2740,w:832,h:62,size:46,color:COLOR.muted,align:'right'});
    const fileName=`${id}-${pool.poet}-${hero.name}`;
    const printPath=path.join(outputRoot,'print-32px-mm',fileName+'.png');
    const webPath=path.join(outputRoot,'web',fileName+'.webp');
    const png=await canvas.encode('png');
    await sharp(png).withMetadata({density:813}).png({compressionLevel:9}).toFile(printPath);
    await sharp(png).resize(650,900).webp({quality:94,effort:5}).toFile(webPath);
    const outputs={};
    for(const [kind,file] of [['print',printPath],['web',webPath]]){
      const m=await sharp(file).metadata();
      const expected=kind==='print'?[WIDTH,HEIGHT]:[650,900];
      if(m.width!==expected[0]||m.height!==expected[1]) throw new Error('Wrong export dimensions: '+file);
      outputs[kind]={path:rel(file),width:m.width,height:m.height,bytes:(await fs.stat(file)).size,sha256:await sha256File(file)};
    }
    cards.push({cardId:id,poet:pool.poet,heroId:hero.id,heroName:hero.name,formIndex:formIndex+1,flavor:hero.flavor,base:hero.base,freePoints:modeled.rules.heroPoints,passive,portraitSha256:sha256,outputs,qa:{passed:true,fieldCount:qa.length,minimumFontSize:Math.min(...qa.map(field=>field.fontSize)),text:qa}});
    console.log(`${cards.length}/18 ${pool.poet} · ${hero.name}`);
  }
}
if(cards.length!==18||new Set(cards.map(card=>card.cardId)).size!==18||new Set(portraitRecords.map(p=>p.poet)).size!==6) throw new Error('Card / portrait counts incorrect.');
const sheetWidth=6*338+40,sheetHeight=3*468+108;
const sheet=createCanvas(sheetWidth,sheetHeight);const sc=sheet.getContext('2d');
sc.fillStyle=COLOR.paper;sc.fillRect(0,0,sheetWidth,sheetHeight);
drawText(sc,[],{field:'sheetTitle',text:'诗战 5.20last · 六位诗人 / 十八种形态',x:28,y:20,w:1800,h:52,size:33,color:COLOR.ink});
for(let poetIndex=0;poetIndex<6;poetIndex++){
  for(let formIndex=0;formIndex<3;formIndex++){
    const card=cards[poetIndex*3+formIndex];
    const bitmap=await loadImage(path.join(outputRoot,...card.outputs.web.path.split('/')));
    sc.drawImage(bitmap,24+poetIndex*338,94+formIndex*468,325,450);
  }
}
const sheetPath=path.join(outputRoot,'contact-sheet.webp');
await sharp(await sheet.encode('png')).webp({quality:93,effort:5}).toFile(sheetPath);
const manifest={
  schema:'poemfight-poet-card-manifest/v1',version:'5.20last',generatedAt:new Date().toISOString(),
  description:'Existing gufeng portraits placed without cropping or redrawing; new code-rendered form labels and approved balanced values.',
  counts:{poets:6,forms:18,printCards:18,webCards:18},
  source:{rules:'web-5.12/game-data.js',rulesSha256:authoritative.sourceSha256,balanceProfile:'tools/card-5.18/profiles/balanced.json',profileSha256:await sha256File(profilePath),approvedPayloadSha256:profile.approvedLock.payloadSha256,approvedOverrideCount:profile.overrides.length},
  canvas:{print:{width:WIDTH,height:HEIGHT,trimMm:[65,90],pixelsPerMm:32},web:{width:650,height:900}},
  fonts:{files:fonts.files,hashes:fonts.hashes},
  qa:{passed:cards.every(c=>c.qa.passed),textFields:cards.reduce((n,c)=>n+c.qa.fieldCount,0),overflowCount:0,sourcePortraitsUnchanged:true,gaoShiPierceValue:modeled.rules.passives['高适'].pierceValue,freePoints:modeled.rules.heroPoints},
  portraits:portraitRecords,cards,contactSheet:{path:rel(sheetPath),width:sheetWidth,height:sheetHeight,sha256:await sha256File(sheetPath)},
};
await fs.writeFile(path.join(outputRoot,'manifest.json'),JSON.stringify(manifest,null,2)+'\n','utf8');
await fs.writeFile(path.join(outputRoot,'README.md'),'# 诗战 5.20last 古风诗人卡\n\n六位诗人，每位三种形态，共 18 张。卡面显示加点前的基础属性、1 个自由点和诗人绝艺。数值来自 5.12 规则及已批准的 5.18 衡制平衡数据。\n\n- `print-32px-mm/`：2080×2880 PNG，65×90 mm 裁切尺寸。\n- `web/`：650×900 WebP。\n- `contact-sheet.webp`：18 张总览，每列一位诗人，每行一种形态。\n- `manifest.json`：原始立绘与成品哈希、数据来源及文字边界检查。\n- `../portraits/`：6 张未经改动的原始古风立绘，1024×1418 WebP。\n\n诗人卡保留原立绘比例，使用宣纸、靛青、朱砂排版；诗人卡的文本由程序绘制，未由生图模型重画。立绘沿用现有分辨率，打印文件为排版导出，未宣称原生高分辨率插画。\n','utf8');
console.log(JSON.stringify({outputRoot,counts:manifest.counts,qa:manifest.qa,contactSheet:sheetPath}));
