import fs from 'node:fs/promises';
import {constants as fsConstants,createReadStream} from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';

export const SCHEMA='poemfight-inkscroll-manifest/v1';
export const VERSION='5.17';
export const CARD_ROLES=Object.freeze(['起','承','转','合']);
export const EXPECTED=Object.freeze({poets:6,poems:72,cards:288,cardsPerPoem:4});
export const PRODUCTION_DIMENSIONS=Object.freeze({
  master:Object.freeze({width:8320,height:2880}),
  runtime:Object.freeze({width:2600,height:900}),
  printCard:Object.freeze({width:2080,height:2880}),
  webCard:Object.freeze({width:650,height:900}),
});
export const DRAFT_MINIMUM=Object.freeze({width:1300,height:450});
export const ENCODING_PROFILES=Object.freeze({
  master:Object.freeze({quality:94,alphaQuality:100,smartSubsample:true,effort:6}),
  printCard:Object.freeze({quality:94,alphaQuality:100,smartSubsample:true,effort:6}),
  runtime:Object.freeze({quality:92,alphaQuality:100,smartSubsample:true,effort:5}),
  webCard:Object.freeze({quality:91,alphaQuality:100,smartSubsample:true,effort:5}),
});
export const REASSEMBLY_THRESHOLDS=Object.freeze({
  print:Object.freeze({rmse:3,boundaryRmse:7,p99ChannelDiff:10,maxChannelDiff:64,alphaMaxChannelDiff:0,boundaryBandPixels:4}),
  web:Object.freeze({rmse:5,boundaryRmse:6,p99ChannelDiff:14,maxChannelDiff:80,alphaMaxChannelDiff:0,boundaryBandPixels:3}),
});
const MIB=1024*1024;
export const DELIVERY_BUDGET=Object.freeze({
  targetMinBytes:15*MIB,
  targetMaxBytes:25*MIB,
  completeSetTargetMaxBytes:EXPECTED.poems*25*MIB,
  scope:'master + runtime + 4 print cards + 4 web cards; source excluded',
});
export const PROVENANCE_SCHEMA='poemfight-inkscroll-provenance/v1';

const DEFAULT_SHARP_MODULE='file:///C:/Users/32647/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp/dist/index.mjs';
let sharpPromise;

export async function loadSharp(){
  if(sharpPromise) return sharpPromise;
  sharpPromise=(async()=>{
    const candidates=[];
    if(process.env.POEMFIGHT_SHARP_MODULE){
      const supplied=process.env.POEMFIGHT_SHARP_MODULE;
      candidates.push(supplied.includes('://')?supplied:pathToFileURL(path.resolve(supplied)).href);
    }
    candidates.push('sharp',DEFAULT_SHARP_MODULE);
    const failures=[];
    for(const candidate of candidates){
      try{
        const sharp=(await import(candidate)).default;
        sharp.cache(false);
        sharp.concurrency(2);
        return sharp;
      }
      catch(error){ failures.push(`${candidate}: ${error.code||error.message}`); }
    }
    throw new Error(`无法加载 Sharp。已尝试：\n${failures.join('\n')}`);
  })();
  return sharpPromise;
}

export function toPosix(value){ return value.split(path.sep).join('/'); }

export function safeSegment(value){
  const text=String(value??'')
    .normalize('NFKC')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_')
    .replace(/\s+/g,' ')
    .trim()
    .replace(/[. ]+$/g,'');
  if(!text||text==='.'||text==='..') throw new Error(`无效资产名称：${value}`);
  return text;
}

export function poemDirectoryName(title){ return safeSegment(title); }

export function isExactScrollRatio(width,height){
  return Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width*9===height*26;
}

export function normalizationPlan(metadata,{tolerance=0.005,xAnchor='center',yAnchor='center'}={}){
  const width=Number(metadata&&metadata.width)||0;
  const height=Number(metadata&&metadata.height)||0;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1) throw new Error('源图尺寸无效');
  if(!Number.isFinite(tolerance)||tolerance<0||tolerance>0.05) throw new Error('归一化容差必须在 0%—5% 之间');
  if(!['left','center','right'].includes(xAnchor)) throw new Error('xAnchor 仅支持 left / center / right');
  if(!['top','center','bottom'].includes(yAnchor)) throw new Error('yAnchor 仅支持 top / center / bottom');
  const ratio=width/height;
  const targetRatio=26/9;
  const relativeError=Math.abs(ratio/targetRatio-1);
  if(isExactScrollRatio(width,height)){
    return {status:'exact',width,height,targetWidth:width,targetHeight:height,left:0,top:0,right:0,bottom:0,relativeError};
  }
  if(relativeError>tolerance){
    return {status:'rejected',width,height,targetWidth:0,targetHeight:0,left:0,top:0,right:0,bottom:0,relativeError,reason:`相对 26:9 偏差 ${(relativeError*100).toFixed(3)}%，超过 ${(tolerance*100).toFixed(3)}% 容差`};
  }
  const scale=Math.floor(Math.min(width/26,height/9));
  const targetWidth=scale*26;
  const targetHeight=scale*9;
  if(targetWidth<DRAFT_MINIMUM.width||targetHeight<DRAFT_MINIMUM.height){
    return {status:'rejected',width,height,targetWidth,targetHeight,left:0,top:0,right:width-targetWidth,bottom:height-targetHeight,relativeError,reason:`最大无拉伸裁切仅 ${targetWidth}×${targetHeight}，低于草稿门槛`};
  }
  const deltaX=width-targetWidth;
  const deltaY=height-targetHeight;
  const left=xAnchor==='left'?0:xAnchor==='right'?deltaX:Math.floor(deltaX/2);
  const top=yAnchor==='top'?0:yAnchor==='bottom'?deltaY:Math.floor(deltaY/2);
  return {
    status:'normalizable',width,height,targetWidth,targetHeight,left,top,
    right:deltaX-left,bottom:deltaY-top,relativeError,xAnchor,yAnchor,
  };
}

export async function normalizeSource({sourcePath,tolerance=0.005,xAnchor='center',yAnchor='center'}={}){
  if(!sourcePath) throw new Error('sourcePath 为必填');
  const sharp=await loadSharp();
  const source=path.resolve(sourcePath);
  if(!(await pathExists(source))) throw new Error(`源图不存在：${source}`);
  const metadata=await sharp(source,{limitInputPixels:false}).metadata();
  if(metadata.format!=='png') throw new Error('归一化命令只处理 source.png；其他格式请先另存为 PNG');
  const plan=normalizationPlan(metadata,{tolerance,xAnchor,yAnchor});
  if(plan.status==='rejected') throw new Error(`${path.basename(source)} 拒绝归一化：${plan.reason}`);
  if(plan.status==='exact') return {changed:false,sourcePath:source,backupPath:path.join(path.dirname(source),'source-original.png'),backupCreated:false,plan,sha256:await sha256File(source)};

  const backupPath=path.join(path.dirname(source),'source-original.png');
  let backupCreated=false;
  try{ await fs.copyFile(source,backupPath,fsConstants.COPYFILE_EXCL); backupCreated=true; }
  catch(error){ if(error.code!=='EEXIST') throw error; }

  const temporary=path.join(path.dirname(source),`.normalize-${process.pid}-${crypto.randomBytes(4).toString('hex')}.png`);
  const beforeSha256=await sha256File(source);
  try{
    await sharp(source,{limitInputPixels:false})
      .extract({left:plan.left,top:plan.top,width:plan.targetWidth,height:plan.targetHeight})
      .png({compressionLevel:9,adaptiveFiltering:true})
      .toFile(temporary);
    const resultMetadata=await sharp(temporary,{limitInputPixels:false}).metadata();
    if(resultMetadata.width!==plan.targetWidth||resultMetadata.height!==plan.targetHeight||!isExactScrollRatio(resultMetadata.width,resultMetadata.height)){
      throw new Error('归一化临时文件尺寸校验失败');
    }
    await fs.copyFile(temporary,source);
    return {
      changed:true,sourcePath:source,backupPath,backupCreated,plan,
      beforeSha256,afterSha256:await sha256File(source),backupSha256:await sha256File(backupPath),
    };
  }finally{
    await fs.rm(temporary,{force:true,maxRetries:8,retryDelay:150});
  }
}

export function validateDimensionSet(dimensions=PRODUCTION_DIMENSIONS){
  const {master,runtime,printCard,webCard}=dimensions;
  for(const [name,size] of Object.entries({master,runtime,printCard,webCard})){
    if(!size||!Number.isInteger(size.width)||!Number.isInteger(size.height)||size.width<1||size.height<1){
      throw new Error(`${name} 尺寸无效`);
    }
  }
  if(!isExactScrollRatio(master.width,master.height)||!isExactScrollRatio(runtime.width,runtime.height)){
    throw new Error('母卷尺寸必须严格为 26:9');
  }
  if(master.width!==printCard.width*4||master.height!==printCard.height){
    throw new Error('印刷母卷必须恰好等于四张印刷卡横向并排');
  }
  if(runtime.width!==webCard.width*4||runtime.height!==webCard.height){
    throw new Error('Web 母卷必须恰好等于四张 Web 卡横向并排');
  }
  if(printCard.width*18!==printCard.height*13||webCard.width*18!==webCard.height*13){
    throw new Error('单卡尺寸必须严格为 65:90（13:18）');
  }
  return true;
}

export function validateSourceMetadata(metadata,{quality='production'}={}){
  const width=Number(metadata&&metadata.width)||0;
  const height=Number(metadata&&metadata.height)||0;
  const format=String(metadata&&metadata.format||'').toLowerCase();
  if(!['png','jpeg','webp'].includes(format)) throw new Error('母卷仅接受 PNG、JPEG、WebP');
  if(metadata.orientation&&metadata.orientation!==1) throw new Error('请先烘焙 EXIF 旋转，再提交母卷');
  if(!isExactScrollRatio(width,height)){
    throw new Error(`母卷必须是精确 26:9；当前 ${width}×${height}。请扩图或重绘，不要拉伸人物与建筑`);
  }
  const minimum=quality==='production'?PRODUCTION_DIMENSIONS.master:DRAFT_MINIMUM;
  if(width<minimum.width||height<minimum.height){
    throw new Error(`${quality==='production'?'生产':'草稿'}母卷至少 ${minimum.width}×${minimum.height}；当前 ${width}×${height}`);
  }
  return {width,height,format};
}

export function assertInside(root,target){
  const relative=path.relative(path.resolve(root),path.resolve(target));
  if(!relative||relative.startsWith('..')||path.isAbsolute(relative)){
    throw new Error(`拒绝越界资产路径：${target}`);
  }
}

export async function pathExists(target){
  try{ await fs.access(target); return true; }
  catch{ return false; }
}

export async function sha256File(target){
  const hash=crypto.createHash('sha256');
  await new Promise((resolve,reject)=>{
    const stream=createReadStream(target);
    stream.on('data',chunk=>hash.update(chunk));
    stream.on('end',resolve);
    stream.on('error',reject);
  });
  return hash.digest('hex');
}

function sha256Buffer(buffer){ return crypto.createHash('sha256').update(buffer).digest('hex'); }

function cloneJson(value){ return JSON.parse(JSON.stringify(value)); }

function rawPlaneInput(sharp,plane){
  return sharp(plane.data,{
    raw:{width:plane.info.width,height:plane.info.height,channels:plane.info.channels},
    limitInputPixels:false,
  });
}

async function standardizedPlane(sharp,input,size){
  return sharp(input,{limitInputPixels:false})
    .resize({width:size.width,height:size.height,fit:'fill',kernel:sharp.kernel.lanczos3})
    .toColourspace('srgb')
    .ensureAlpha()
    .raw()
    .toBuffer({resolveWithObject:true});
}

async function resizedPlane(sharp,plane,size){
  return rawPlaneInput(sharp,plane)
    .resize({width:size.width,height:size.height,fit:'fill',kernel:sharp.kernel.lanczos3})
    .toColourspace('srgb')
    .ensureAlpha()
    .raw()
    .toBuffer({resolveWithObject:true});
}

function sourceInterval(index,cardSize){
  return {
    xStart:index*cardSize.width,xEndExclusive:(index+1)*cardSize.width,
    yStart:0,yEndExclusive:cardSize.height,width:cardSize.width,height:cardSize.height,
  };
}

function extractPlaneRegion(plane,interval){
  const channels=plane.info.channels;
  const rowBytes=plane.info.width*channels;
  const outputRowBytes=interval.width*channels;
  const data=Buffer.allocUnsafe(outputRowBytes*interval.height);
  for(let row=0;row<interval.height;row+=1){
    const sourceOffset=(interval.yStart+row)*rowBytes+interval.xStart*channels;
    plane.data.copy(data,row*outputRowBytes,sourceOffset,sourceOffset+outputRowBytes);
  }
  return {data,info:{width:interval.width,height:interval.height,channels}};
}

function sha256PlaneRegion(plane,interval){
  const hash=crypto.createHash('sha256');
  const channels=plane.info.channels;
  const rowBytes=plane.info.width*channels;
  const regionRowBytes=interval.width*channels;
  for(let row=0;row<interval.height;row+=1){
    const offset=(interval.yStart+row)*rowBytes+interval.xStart*channels;
    hash.update(plane.data.subarray(offset,offset+regionRowBytes));
  }
  return hash.digest('hex');
}

function planeProvenance(plane,{generatedFrom,cardSize,cards}){
  const planeRawSha256=sha256Buffer(plane.data);
  return {
    pixelFormat:'rgba8',width:plane.info.width,height:plane.info.height,channels:plane.info.channels,
    rawSha256:planeRawSha256,generatedFrom,
    cards:cards.map(item=>({...item,sourcePlaneRawSha256:planeRawSha256})),
  };
}

function verifyPlaneProvenance(provenance,plane,cardSize,label){
  if(!provenance||provenance.pixelFormat!=='rgba8'||provenance.channels!==4) throw new Error(`${label} 缺少 RGBA8 来源平面`);
  if(provenance.width!==plane.info.width||provenance.height!==plane.info.height) throw new Error(`${label} 来源平面尺寸不一致`);
  const rawSha256=sha256Buffer(plane.data);
  if(provenance.rawSha256!==rawSha256) throw new Error(`${label} 标准化平面 SHA-256 不一致`);
  if(!Array.isArray(provenance.cards)||provenance.cards.length!==4) throw new Error(`${label} 必须记录四个源区间`);
  for(let index=0;index<4;index+=1){
    const expected=sourceInterval(index,cardSize);
    const item=provenance.cards[index];
    if(!item||item.index!==index+1||item.role!==CARD_ROLES[index]) throw new Error(`${label} 第 ${index+1} 张卡来源序号不一致`);
    if(JSON.stringify(item.sourceInterval)!==JSON.stringify(expected)) throw new Error(`${label} 第 ${index+1} 张卡不是精确四等分区间`);
    if(item.sourcePlaneRawSha256!==rawSha256) throw new Error(`${label} 第 ${index+1} 张卡未绑定同一来源平面`);
    if(item.regionRawSha256!==sha256PlaneRegion(plane,expected)) throw new Error(`${label} 第 ${index+1} 张卡源区间 SHA-256 不一致`);
  }
  return true;
}

async function imageDescriptor(sharp,target,assetRoot,expected){
  const metadata=await sharp(target,{limitInputPixels:false}).metadata();
  if(metadata.width!==expected.width||metadata.height!==expected.height){
    throw new Error(`${path.basename(target)} 尺寸错误：应为 ${expected.width}×${expected.height}，实际 ${metadata.width}×${metadata.height}`);
  }
  const stats=await fs.stat(target);
  return {
    path:toPosix(path.relative(assetRoot,target)),
    format:metadata.format,
    width:metadata.width,
    height:metadata.height,
    bytes:stats.size,
    sha256:await sha256File(target),
  };
}

async function decodedRgba(sharp,target){
  return sharp(target,{limitInputPixels:false}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
}

function percentileFromHistogram(histogram,total,percentile){
  const target=Math.max(1,Math.ceil(total*percentile));
  let seen=0;
  for(let value=0;value<histogram.length;value+=1){
    seen+=histogram[value];
    if(seen>=target) return value;
  }
  return histogram.length-1;
}

function roundedMetric(value){ return Number(value.toFixed(6)); }

export async function verifyReassembly(masterPath,cardPaths,{thresholds=REASSEMBLY_THRESHOLDS.print}={}){
  const sharp=await loadSharp();
  const master=await decodedRgba(sharp,masterPath);
  if(cardPaths.length!==4) throw new Error('复拼校验必须恰好提供四张卡');
  const cardWidth=master.info.width/4;
  if(!Number.isInteger(cardWidth)) throw new Error('母卷宽度不能精确四等分');
  const rowBytes=master.info.width*4;
  const cardRowBytes=cardWidth*4;
  const rebuilt=Buffer.alloc(master.data.length);
  for(let index=0;index<4;index+=1){
    const card=await decodedRgba(sharp,cardPaths[index]);
    if(card.info.width!==cardWidth||card.info.height!==master.info.height||card.info.channels!==4){
      throw new Error(`第 ${index+1} 张卡无法与母卷复拼`);
    }
    for(let row=0;row<master.info.height;row+=1){
      const sourceOffset=row*cardRowBytes;
      const targetOffset=row*rowBytes+index*cardRowBytes;
      card.data.copy(rebuilt,targetOffset,sourceOffset,sourceOffset+cardRowBytes);
    }
  }
  const masterRawSha256=sha256Buffer(master.data);
  const reassembledRawSha256=sha256Buffer(rebuilt);
  const histogram=new Uint32Array(256);
  const boundaryHistogram=new Uint32Array(256);
  let squared=0,boundarySquared=0,samples=0,boundarySamples=0,maxChannelDiff=0,alphaMaxChannelDiff=0;
  const band=Math.max(1,Number(thresholds.boundaryBandPixels)||1);
  const cut1=cardWidth,cut2=cardWidth*2,cut3=cardWidth*3;
  for(let y=0;y<master.info.height;y+=1){
    for(let x=0;x<master.info.width;x+=1){
      const offset=(y*master.info.width+x)*4;
      const boundary=(x>=cut1-band&&x<cut1+band)||(x>=cut2-band&&x<cut2+band)||(x>=cut3-band&&x<cut3+band);
      for(let channel=0;channel<3;channel+=1){
        const difference=Math.abs(master.data[offset+channel]-rebuilt[offset+channel]);
        squared+=difference*difference;
        histogram[difference]+=1;
        samples+=1;
        if(difference>maxChannelDiff) maxChannelDiff=difference;
        if(boundary){
          boundarySquared+=difference*difference;
          boundaryHistogram[difference]+=1;
          boundarySamples+=1;
        }
      }
      const alphaDifference=Math.abs(master.data[offset+3]-rebuilt[offset+3]);
      if(alphaDifference>alphaMaxChannelDiff) alphaMaxChannelDiff=alphaDifference;
    }
  }
  const metrics={
    rmse:roundedMetric(Math.sqrt(squared/samples)),
    boundaryRmse:roundedMetric(Math.sqrt(boundarySquared/boundarySamples)),
    p99ChannelDiff:percentileFromHistogram(histogram,samples,.99),
    boundaryP99ChannelDiff:percentileFromHistogram(boundaryHistogram,boundarySamples,.99),
    maxChannelDiff,alphaMaxChannelDiff,samples,boundarySamples,boundaryBandPixels:band,
  };
  const passed=metrics.rmse<=thresholds.rmse&&
    metrics.boundaryRmse<=thresholds.boundaryRmse&&
    metrics.p99ChannelDiff<=thresholds.p99ChannelDiff&&
    metrics.maxChannelDiff<=thresholds.maxChannelDiff&&
    metrics.alphaMaxChannelDiff<=thresholds.alphaMaxChannelDiff;
  if(!passed){
    const error=new Error(`四张有损卡复拼视觉误差超标：RMSE ${metrics.rmse}/${thresholds.rmse}，切线带 RMSE ${metrics.boundaryRmse}/${thresholds.boundaryRmse}，P99 ${metrics.p99ChannelDiff}/${thresholds.p99ChannelDiff}，Max ${metrics.maxChannelDiff}/${thresholds.maxChannelDiff}`);
    error.metrics=metrics;
    error.thresholds=thresholds;
    throw error;
  }
  return {
    passed:true,method:'decoded RGBA approximate reassembly',strictGeometry:true,
    masterRawSha256,reassembledRawSha256,metrics,thresholds:cloneJson(thresholds),
  };
}

export function createEmptyManifest(){
  return {
    schema:SCHEMA,
    version:VERSION,
    generatedAt:null,
    basePath:'../assets/art_v4/',
    expected:{...EXPECTED},
    dimensions:{
      master:'8320x2880',runtime:'2600x900',printCard:'2080x2880',webCard:'650x900',
      scrollAspect:'260:90 (26:9)',cardAspect:'65:90 (13:18)',
    },
    encoding:{schema:'poemfight-webp-encoding/v1',format:'webp',lossy:true,profiles:cloneJson(ENCODING_PROFILES)},
    reassemblyThresholds:cloneJson(REASSEMBLY_THRESHOLDS),
    deliveryBudget:{...DELIVERY_BUDGET,targetRangeMiB:[15,25],completeSetTargetMaxMiB:EXPECTED.poems*25},
    counts:{readyPoems:0,productionReadyPoems:0,printCards:0,webCards:0,derivedBytes:0,derivedMiB:0,overTargetPoems:0},
    poems:[],
  };
}

export function normalizeManifest(manifest){
  if(!manifest||manifest.schema!==SCHEMA||!Array.isArray(manifest.poems)) throw new Error('不是诗战 5.17 长卷清单');
  manifest.encoding={schema:'poemfight-webp-encoding/v1',format:'webp',lossy:true,profiles:cloneJson(ENCODING_PROFILES)};
  manifest.reassemblyThresholds=cloneJson(REASSEMBLY_THRESHOLDS);
  manifest.deliveryBudget={...DELIVERY_BUDGET,targetRangeMiB:[15,25],completeSetTargetMaxMiB:EXPECTED.poems*25};
  const ids=new Set();
  for(const poem of manifest.poems){
    if(!poem||!poem.moduleId||ids.has(poem.moduleId)) throw new Error(`清单存在无效或重复 moduleId：${poem&&poem.moduleId}`);
    ids.add(poem.moduleId);
  }
  manifest.poems.sort((a,b)=>String(a.poet).localeCompare(String(b.poet),'zh-Hans-CN')||String(a.title).localeCompare(String(b.title),'zh-Hans-CN'));
  const derivedBytes=manifest.poems.reduce((sum,item)=>sum+(Number(item.delivery&&item.delivery.bytes)||0),0);
  manifest.counts={
    readyPoems:manifest.poems.length,
    productionReadyPoems:manifest.poems.filter(item=>item.productionReady).length,
    printCards:manifest.poems.reduce((sum,item)=>sum+(item.cards&&item.cards.print?item.cards.print.length:0),0),
    webCards:manifest.poems.reduce((sum,item)=>sum+(item.cards&&item.cards.web?item.cards.web.length:0),0),
    derivedBytes,derivedMiB:Number((derivedBytes/MIB).toFixed(2)),
    overTargetPoems:manifest.poems.filter(item=>item.delivery&&!item.delivery.withinTargetMax).length,
  };
  return manifest;
}

export async function readManifest(assetRoot){
  const target=path.join(assetRoot,'manifest.json');
  if(!(await pathExists(target))) return createEmptyManifest();
  return normalizeManifest(JSON.parse(await fs.readFile(target,'utf8')));
}

export async function writeManifestPair(assetRoot,manifest){
  normalizeManifest(manifest);
  manifest.generatedAt=new Date().toISOString();
  await fs.mkdir(assetRoot,{recursive:true});
  const json=`${JSON.stringify(manifest,null,2)}\n`;
  const js=`/* Generated by tools/art-5.17/inkscroll-pipeline.mjs. */\n`+
    `globalThis.POEM517_INKSCROLL_MANIFEST=${JSON.stringify(manifest,null,2)};\n`;
  await Promise.all([
    fs.writeFile(path.join(assetRoot,'manifest.json'),json,'utf8'),
    fs.writeFile(path.join(assetRoot,'manifest.js'),js,'utf8'),
  ]);
}

async function writeBuffer(target,buffer){
  await fs.mkdir(path.dirname(target),{recursive:true});
  await fs.writeFile(target,buffer);
}

function encodePlane(sharp,plane,webpOptions){
  return rawPlaneInput(sharp,plane).webp(webpOptions).toBuffer();
}

async function slicePlane(sharp,plane,cardSize,targetDirectory,webpOptions){
  const paths=[];
  const cards=[];
  for(let index=0;index<4;index+=1){
    const target=path.join(targetDirectory,`${String(index+1).padStart(2,'0')}.webp`);
    const interval=sourceInterval(index,cardSize);
    const region=extractPlaneRegion(plane,interval);
    const encoded=await encodePlane(sharp,region,webpOptions);
    await writeBuffer(target,encoded);
    paths.push(target);
    cards.push({index:index+1,role:CARD_ROLES[index],sourceInterval:interval,regionRawSha256:sha256Buffer(region.data)});
  }
  return {paths,cards};
}

function deliveryDescriptor(master,runtime,printCards,webCards){
  const bytes=[master,runtime,...printCards,...webCards].reduce((sum,item)=>sum+item.bytes,0);
  return {
    scope:DELIVERY_BUDGET.scope,bytes,miB:Number((bytes/MIB).toFixed(2)),
    targetMinBytes:DELIVERY_BUDGET.targetMinBytes,targetMaxBytes:DELIVERY_BUDGET.targetMaxBytes,
    targetRangeMiB:[DELIVERY_BUDGET.targetMinBytes/MIB,DELIVERY_BUDGET.targetMaxBytes/MIB],
    withinTargetMax:bytes<=DELIVERY_BUDGET.targetMaxBytes,
  };
}

function verifyEncodingContract(encoding){
  if(!encoding||encoding.format!=='webp'||encoding.lossy!==true) throw new Error('缺少 5.17 高质量有损 WebP 编码合同');
  for(const [name,expected] of Object.entries(ENCODING_PROFILES)){
    if(JSON.stringify(encoding.profiles&&encoding.profiles[name])!==JSON.stringify(expected)) throw new Error(`${name} WebP 编码参数与 5.17 合同不一致`);
  }
  return true;
}

export async function ingestScroll({
  input,assetRoot,poet,title,moduleId=`${poet}|${title}`,quality='production',replace=false,
  dimensions=PRODUCTION_DIMENSIONS,updateManifest=true,
}){
  validateDimensionSet(dimensions);
  if(!input||!assetRoot||!poet||!title||!moduleId) throw new Error('input、assetRoot、poet、title、moduleId 均为必填');
  const sharp=await loadSharp();
  const sourcePath=path.resolve(input);
  const root=path.resolve(assetRoot);
  if(!(await pathExists(sourcePath))) throw new Error(`母卷不存在：${sourcePath}`);
  const metadata=await sharp(sourcePath,{limitInputPixels:false}).metadata();
  const source=validateSourceMetadata(metadata,{quality});
  const targetDirectory=path.join(root,'poems',safeSegment(poet),poemDirectoryName(title));
  assertInside(root,targetDirectory);
  await fs.mkdir(targetDirectory,{recursive:true});
  const sourceTarget=path.join(targetDirectory,'source.png');
  const masterPath=path.join(targetDirectory,'master.webp');
  const runtimePath=path.join(targetDirectory,'runtime.webp');
  const printPaths=[0,1,2,3].map(index=>path.join(targetDirectory,`${String(index+1).padStart(2,'0')}.webp`));
  const webPaths=[0,1,2,3].map(index=>path.join(targetDirectory,'web',`${String(index+1).padStart(2,'0')}.webp`));
  const existing=[];
  for(const target of [masterPath,runtimePath,...printPaths,...webPaths]) if(await pathExists(target)) existing.push(target);
  const sourceIsTarget=path.resolve(sourcePath)===path.resolve(sourceTarget);
  if(!sourceIsTarget&&await pathExists(sourceTarget)) existing.push(sourceTarget);
  if(existing.length&&!replace) throw new Error(`资产已存在：${existing[0]}；确认替换时显式使用 --replace`);

  const buildDirectory=path.join(targetDirectory,`.build-${process.pid}-${crypto.randomBytes(4).toString('hex')}`);
  assertInside(targetDirectory,buildDirectory);
  await fs.mkdir(buildDirectory,{recursive:true});
  const buildSource=path.join(buildDirectory,'source.png');
  const buildMaster=path.join(buildDirectory,'master.webp');
  const buildRuntime=path.join(buildDirectory,'runtime.webp');
  try{
    if(!sourceIsTarget){
      if(source.format==='png') await fs.copyFile(sourcePath,buildSource);
      else await sharp(sourcePath,{limitInputPixels:false}).png({compressionLevel:9,adaptiveFiltering:true}).toFile(buildSource);
    }
    const canonicalSource=sourceIsTarget?sourcePath:buildSource;
    const canonicalSourceSha256=await sha256File(canonicalSource);
    const masterPlane=await standardizedPlane(sharp,canonicalSource,dimensions.master);
    const runtimePlane=await resizedPlane(sharp,masterPlane,dimensions.runtime);
    const masterBuffer=await encodePlane(sharp,masterPlane,ENCODING_PROFILES.master);
    const runtimeBuffer=await encodePlane(sharp,runtimePlane,ENCODING_PROFILES.runtime);
    await Promise.all([writeBuffer(buildMaster,masterBuffer),writeBuffer(buildRuntime,runtimeBuffer)]);
    const buildPrint=await slicePlane(sharp,masterPlane,dimensions.printCard,buildDirectory,ENCODING_PROFILES.printCard);
    const buildWeb=await slicePlane(sharp,runtimePlane,dimensions.webCard,path.join(buildDirectory,'web'),ENCODING_PROFILES.webCard);
    const buildPrintPaths=buildPrint.paths;
    const buildWebPaths=buildWeb.paths;
    const [printSeam,webSeam]=await Promise.all([
      verifyReassembly(buildMaster,buildPrintPaths,{thresholds:REASSEMBLY_THRESHOLDS.print}),
      verifyReassembly(buildRuntime,buildWebPaths,{thresholds:REASSEMBLY_THRESHOLDS.web}),
    ]);
    const provenance={
      schema:PROVENANCE_SCHEMA,sourceAssetSha256:canonicalSourceSha256,
      master:planeProvenance(masterPlane,{
        generatedFrom:{kind:'source-asset',sha256:canonicalSourceSha256,operation:'lanczos3 resize to exact master plane'},
        cardSize:dimensions.printCard,cards:buildPrint.cards,
      }),
      runtime:planeProvenance(runtimePlane,{
        generatedFrom:{kind:'master-plane',rawSha256:sha256Buffer(masterPlane.data),operation:'lanczos3 resize to exact runtime plane'},
        cardSize:dimensions.webCard,cards:buildWeb.cards,
      }),
    };
    await Promise.all([
      fs.copyFile(buildMaster,masterPath),fs.copyFile(buildRuntime,runtimePath),
      ...buildPrintPaths.map((sourceFile,index)=>fs.copyFile(sourceFile,printPaths[index])),
      ...buildWebPaths.map(async(sourceFile,index)=>{ await fs.mkdir(path.dirname(webPaths[index]),{recursive:true}); await fs.copyFile(sourceFile,webPaths[index]); }),
    ]);
    if(!sourceIsTarget) await fs.copyFile(buildSource,sourceTarget);
    const [sourceAsset,master,runtime,printCards,webCards]=await Promise.all([
      (async()=>{
        const sourceMeta=await sharp(sourceTarget,{limitInputPixels:false}).metadata();
        const sourceStats=await fs.stat(sourceTarget);
        return {path:toPosix(path.relative(root,sourceTarget)),format:sourceMeta.format,width:sourceMeta.width,height:sourceMeta.height,bytes:sourceStats.size,sha256:await sha256File(sourceTarget)};
      })(),
      imageDescriptor(sharp,masterPath,root,dimensions.master),
      imageDescriptor(sharp,runtimePath,root,dimensions.runtime),
      Promise.all(printPaths.map((target,index)=>imageDescriptor(sharp,target,root,dimensions.printCard).then(item=>({...item,index:index+1,role:CARD_ROLES[index]})))),
      Promise.all(webPaths.map((target,index)=>imageDescriptor(sharp,target,root,dimensions.webCard).then(item=>({...item,index:index+1,role:CARD_ROLES[index]})))),
    ]);
    if(sourceAsset.sha256!==canonicalSourceSha256) throw new Error('发布后的 source.png 与来源平面绑定文件不一致');
    const productionReady=quality==='production'&&source.width>=PRODUCTION_DIMENSIONS.master.width&&source.height>=PRODUCTION_DIMENSIONS.master.height;
    const delivery=deliveryDescriptor(master,runtime,printCards,webCards);
    const warnings=productionReady?[]:['草稿资产可用于 Web 验证，但未通过原生 8320×2880 生产分辨率门槛。'];
    if(!delivery.withinTargetMax) warnings.push(`衍生 WebP 共 ${delivery.miB} MiB，超过单诗 ${delivery.targetRangeMiB[1]} MiB 目标；尺寸与质量合同不自动降级。`);
    const entry={
      moduleId:String(moduleId),poet:String(poet),title:String(title),status:'ready',productionReady,
      qualityTier:productionReady?'production':'draft',updatedAt:new Date().toISOString(),
      source:{filename:path.basename(sourcePath),format:source.format,width:source.width,height:source.height,sha256:await sha256File(sourcePath),asset:sourceAsset},
      encoding:{schema:'poemfight-webp-encoding/v1',format:'webp',lossy:true,profiles:cloneJson(ENCODING_PROFILES)},
      provenance,master,runtime,cards:{print:printCards,web:webCards},
      seamChecks:{print:printSeam,web:webSeam},delivery,warnings,
    };
    if(updateManifest){
      const manifest=await readManifest(root);
      const index=manifest.poems.findIndex(item=>item.moduleId===entry.moduleId);
      if(index>=0) manifest.poems[index]=entry; else manifest.poems.push(entry);
      await writeManifestPair(root,manifest);
    }
    return entry;
  }catch(error){
    throw error;
  }finally{
    await fs.rm(buildDirectory,{recursive:true,force:true,maxRetries:8,retryDelay:150});
  }
}

export async function verifyManifest(assetRoot,{requireComplete=false,requireProduction=false}={}){
  const sharp=await loadSharp();
  const root=path.resolve(assetRoot);
  const manifest=await readManifest(root);
  const failures=[];
  for(const poem of manifest.poems){
    try{
      const descriptors=[poem.source&&poem.source.asset,poem.master,poem.runtime,...(poem.cards?.print||[]),...(poem.cards?.web||[])].filter(Boolean);
      for(const descriptor of descriptors){
        if(!descriptor||typeof descriptor.path!=='string'||descriptor.path.includes('..')||path.isAbsolute(descriptor.path)) throw new Error('清单路径不安全');
        const target=path.resolve(root,...descriptor.path.split('/'));
        assertInside(root,target);
        const metadata=await sharp(target,{limitInputPixels:false}).metadata();
        if(metadata.width!==descriptor.width||metadata.height!==descriptor.height) throw new Error(`${descriptor.path} 尺寸与清单不一致`);
        if(await sha256File(target)!==descriptor.sha256) throw new Error(`${descriptor.path} SHA-256 不一致`);
      }
      verifyEncodingContract(poem.encoding);
      if(!poem.provenance||poem.provenance.schema!==PROVENANCE_SCHEMA) throw new Error('缺少 5.17 来源平面 provenance');
      const sourceAssetPath=path.resolve(root,...poem.source.asset.path.split('/'));
      if(poem.provenance.sourceAssetSha256!==poem.source.asset.sha256) throw new Error('provenance 未绑定当前 source.png');
      const masterSize={width:poem.master.width,height:poem.master.height};
      const runtimeSize={width:poem.runtime.width,height:poem.runtime.height};
      const printCardSize={width:poem.cards.print[0].width,height:poem.cards.print[0].height};
      const webCardSize={width:poem.cards.web[0].width,height:poem.cards.web[0].height};
      validateDimensionSet({master:masterSize,runtime:runtimeSize,printCard:printCardSize,webCard:webCardSize});
      const masterPlane=await standardizedPlane(sharp,sourceAssetPath,masterSize);
      const runtimePlane=await resizedPlane(sharp,masterPlane,runtimeSize);
      verifyPlaneProvenance(poem.provenance.master,masterPlane,printCardSize,'印刷层');
      verifyPlaneProvenance(poem.provenance.runtime,runtimePlane,webCardSize,'Web 层');
      if(poem.provenance.runtime.generatedFrom?.rawSha256!==poem.provenance.master.rawSha256) throw new Error('Web 层未绑定同一标准化印刷母平面');
      const printPaths=poem.cards.print.map(item=>path.resolve(root,...item.path.split('/')));
      const webPaths=poem.cards.web.map(item=>path.resolve(root,...item.path.split('/')));
      await verifyReassembly(path.resolve(root,...poem.master.path.split('/')),printPaths,{thresholds:REASSEMBLY_THRESHOLDS.print});
      await verifyReassembly(path.resolve(root,...poem.runtime.path.split('/')),webPaths,{thresholds:REASSEMBLY_THRESHOLDS.web});
      const delivery=deliveryDescriptor(poem.master,poem.runtime,poem.cards.print,poem.cards.web);
      if(!poem.delivery||poem.delivery.bytes!==delivery.bytes||poem.delivery.withinTargetMax!==delivery.withinTargetMax) throw new Error('交付体积统计与实际描述符不一致');
      if(requireProduction&&!poem.productionReady) throw new Error('尚为草稿资产');
    }catch(error){ failures.push({moduleId:poem.moduleId,message:error.message}); }
  }
  if(requireComplete&&manifest.poems.length!==EXPECTED.poems) failures.push({moduleId:'*',message:`应有 ${EXPECTED.poems} 首，实际 ${manifest.poems.length} 首`});
  if(requireComplete&&manifest.counts.webCards!==EXPECTED.cards) failures.push({moduleId:'*',message:`应有 ${EXPECTED.cards} 张 Web 卡，实际 ${manifest.counts.webCards} 张`});
  if(requireComplete&&manifest.counts.derivedBytes>DELIVERY_BUDGET.completeSetTargetMaxBytes){
    failures.push({moduleId:'*',message:`72 首衍生 WebP 共 ${manifest.counts.derivedMiB} MiB，超过 ${DELIVERY_BUDGET.completeSetTargetMaxBytes/MIB} MiB 总目标`});
  }
  if(failures.length){
    const error=new Error(`长卷资产校验失败：\n${failures.map(item=>`${item.moduleId}: ${item.message}`).join('\n')}`);
    error.failures=failures;
    throw error;
  }
  return {passed:true,manifest,checkedPoems:manifest.poems.length,checkedCards:manifest.counts.printCards+manifest.counts.webCards};
}

export async function loadPoemCatalogue(gameDataPath){
  const source=await fs.readFile(gameDataPath,'utf8');
  const context=vm.createContext({
    console,
    localStorage:{getItem(){return null;},setItem(){},removeItem(){}},
  });
  context.window=context;
  context.globalThis=context;
  vm.runInContext(source,context,{filename:gameDataPath});
  const pools=context.POEM513_DATA&&context.POEM513_DATA.pools;
  if(!Array.isArray(pools)) throw new Error('game-data.js 未导出 POEM513_DATA.pools');
  const entries=[];
  for(const pool of pools){
    for(const poem of pool.poems||[]){
      entries.push({
        moduleId:String(poem.moduleId||`${pool.poet}|${poem.title}`),
        poet:String(pool.poet),title:String(poem.title),
        lines:(poem.cards||[]).map((card,index)=>({index:index+1,role:CARD_ROLES[index],verse:String(card.verse||'')})),
      });
    }
  }
  if(entries.length!==EXPECTED.poems||entries.some(entry=>entry.lines.length!==4)) throw new Error(`卡池应为 ${EXPECTED.poems} 首、每首四句；实际 ${entries.length} 首`);
  return entries;
}

export async function buildQueue({gameDataPath,queuePath}){
  const entries=await loadPoemCatalogue(gameDataPath);
  const queueDirectory=path.dirname(path.resolve(queuePath));
  const queue={
    schema:'poemfight-inkscroll-queue/v1',version:VERSION,
    sourceGameData:toPosix(path.relative(queueDirectory,path.resolve(gameDataPath))),
    instructions:'把每首无字连续母卷放到 input 指定路径。生产稿须为原生 8320×2880；四个 2080×2880 重点区从左到右对应起承转合。',
    entries:entries.map(entry=>({...entry,input:toPosix(path.join('poems',safeSegment(entry.poet),safeSegment(entry.title),'source.png'))})),
  };
  await fs.mkdir(queueDirectory,{recursive:true});
  await fs.writeFile(queuePath,`${JSON.stringify(queue,null,2)}\n`,'utf8');
  return queue;
}
