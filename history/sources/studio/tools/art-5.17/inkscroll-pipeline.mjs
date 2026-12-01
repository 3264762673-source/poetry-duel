#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  EXPECTED,buildQueue,ingestScroll,isExactScrollRatio,loadSharp,normalizationPlan,normalizeSource,pathExists,verifyManifest,
} from './inkscroll-lib.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const projectRoot=path.resolve(here,'../..');
const defaultAssetRoot=path.join(projectRoot,'assets','art_v4');
const defaultGameData=path.join(projectRoot,'web-5.16-gufeng','game-data.js');

function usage(){
  console.log(`诗战 5.17 连续长卷资产工具

命令：
  node tools/art-5.17/inkscroll-pipeline.mjs queue [--out <queue.json>]
  node tools/art-5.17/inkscroll-pipeline.mjs status [--queue <queue.json>] [--verbose]
  node tools/art-5.17/inkscroll-pipeline.mjs normalize [--queue <queue.json> | --input <source.png>] [--dry-run]
  node tools/art-5.17/inkscroll-pipeline.mjs ingest --input <图> --poet <诗人> --title <诗名> [--module-id <id>] [--draft] [--replace]
  node tools/art-5.17/inkscroll-pipeline.mjs batch --queue <queue.json> [--draft] [--replace] [--skip-missing]
  node tools/art-5.17/inkscroll-pipeline.mjs verify [--complete] [--production]

通用参数：
  --asset-root <目录>  默认 assets/art_v4
  --game-data <文件>  默认 web-5.16-gufeng/game-data.js

normalize 参数：
  --tolerance 0.005                 默认最多偏离目标比例 0.5%
  --x-anchor left|center|right      默认中心裁切
  --y-anchor top|center|bottom      默认中心裁切

生产门槛：原生 8320×2880、精确 26:9；输出尺寸不降级。master/印刷卡为 q94，runtime 为 q92，Web 卡为 q91 的高质量 WebP。
--draft 只用于构图联调，允许最低 1300×450，但会在清单中标记为非生产资产。`);
}

function parse(argv){
  const command=argv[0]||'help';
  const flags=new Set();
  const values={};
  for(let index=1;index<argv.length;index+=1){
    const token=argv[index];
    if(!token.startsWith('--')) throw new Error(`无法识别参数：${token}`);
    const name=token.slice(2);
    const next=argv[index+1];
    if(next&&!next.startsWith('--')){ values[name]=next; index+=1; }
    else flags.add(name);
  }
  return {command,flags,values};
}

function resolveFromCwd(value,fallback){ return path.resolve(value||fallback); }

async function runQueue(options){
  const assetRoot=resolveFromCwd(options.values['asset-root'],defaultAssetRoot);
  const gameData=resolveFromCwd(options.values['game-data'],defaultGameData);
  const output=resolveFromCwd(options.values.out,path.join(assetRoot,'queue.json'));
  const queue=await buildQueue({gameDataPath:gameData,queuePath:output});
  console.log(`QUEUE PASS：${queue.entries.length} 首 / ${queue.entries.reduce((sum,item)=>sum+item.lines.length,0)} 张卡`);
  console.log(output);
}

async function runIngest(options){
  const {input,poet,title}=options.values;
  if(!input||!poet||!title) throw new Error('ingest 必须提供 --input、--poet、--title');
  const assetRoot=resolveFromCwd(options.values['asset-root'],defaultAssetRoot);
  const entry=await ingestScroll({
    input:resolveFromCwd(input),assetRoot,poet,title,
    moduleId:options.values['module-id']||`${poet}|${title}`,
    quality:options.flags.has('draft')?'draft':'production',
    replace:options.flags.has('replace'),
  });
  console.log(`INGEST PASS：${entry.moduleId}`);
  console.log(`母卷 ${entry.master.width}×${entry.master.height}；印刷卡 ${entry.cards.print.length} 张；Web 卡 ${entry.cards.web.length} 张`);
  console.log(`双层同源近似复拼：print=${entry.seamChecks.print.passed?'PASS':'FAIL'} (RMSE ${entry.seamChecks.print.metrics.rmse})，web=${entry.seamChecks.web.passed?'PASS':'FAIL'} (RMSE ${entry.seamChecks.web.metrics.rmse})`);
  console.log(`衍生 WebP：${entry.delivery.miB} MiB / 单诗目标上限 ${entry.delivery.targetRangeMiB[1]} MiB${entry.delivery.withinTargetMax?'':' · OVER TARGET'}`);
  if(!entry.productionReady) console.warn('注意：这是草稿资产，不能标记为印刷生产完成。');
}

async function runStatus(options){
  const assetRoot=resolveFromCwd(options.values['asset-root'],defaultAssetRoot);
  const queuePath=resolveFromCwd(options.values.queue,path.join(assetRoot,'queue.json'));
  const queue=JSON.parse(await fs.readFile(queuePath,'utf8'));
  if(queue.schema!=='poemfight-inkscroll-queue/v1'||!Array.isArray(queue.entries)) throw new Error('无效长卷队列');
  const sharp=await loadSharp();
  const rows=[];
  for(const item of queue.entries){
    const input=path.resolve(path.dirname(queuePath),...String(item.input||'').split('/'));
    if(!(await pathExists(input))){ rows.push({moduleId:item.moduleId,status:'missing',width:0,height:0,input}); continue; }
    try{
      const metadata=await sharp(input,{limitInputPixels:false}).metadata();
      const width=Number(metadata.width)||0,height=Number(metadata.height)||0;
      const exact=isExactScrollRatio(width,height);
      const status=!exact?'invalid-ratio':width>=8320&&height>=2880?'production':width>=1300&&height>=450?'draft':'too-small';
      rows.push({moduleId:item.moduleId,status,width,height,input});
    }catch(error){ rows.push({moduleId:item.moduleId,status:'decode-error',width:0,height:0,input,message:error.message}); }
  }
  const counts=Object.fromEntries(['production','draft','missing','invalid-ratio','too-small','decode-error'].map(status=>[status,rows.filter(row=>row.status===status).length]));
  console.log(`SOURCE STATUS：生产 ${counts.production}，草稿 ${counts.draft}，缺失 ${counts.missing}，比例错误 ${counts['invalid-ratio']}，过小 ${counts['too-small']}，解码失败 ${counts['decode-error']}`);
  if(options.flags.has('verbose')){
    for(const row of rows.filter(item=>item.status!=='missing')) console.log(`${row.status.padEnd(13)} ${String(row.width).padStart(5)}×${String(row.height).padEnd(5)} ${row.moduleId}`);
  }
  if(counts['invalid-ratio']||counts['too-small']||counts['decode-error']) process.exitCode=2;
}

async function runNormalize(options){
  const assetRoot=resolveFromCwd(options.values['asset-root'],defaultAssetRoot);
  const tolerance=options.values.tolerance===undefined?0.005:Number(options.values.tolerance);
  const xAnchor=options.values['x-anchor']||'center';
  const yAnchor=options.values['y-anchor']||'center';
  const jobs=[];
  if(options.values.input){
    jobs.push({moduleId:path.basename(path.dirname(path.resolve(options.values.input))),input:path.resolve(options.values.input)});
  }else{
    const queuePath=resolveFromCwd(options.values.queue,path.join(assetRoot,'queue.json'));
    const queue=JSON.parse(await fs.readFile(queuePath,'utf8'));
    if(queue.schema!=='poemfight-inkscroll-queue/v1'||!Array.isArray(queue.entries)) throw new Error('无效长卷队列');
    for(const item of queue.entries){
      jobs.push({moduleId:item.moduleId,input:path.resolve(path.dirname(queuePath),...String(item.input||'').split('/'))});
    }
  }
  const sharp=await loadSharp();
  const counts={normalized:0,exact:0,missing:0,rejected:0};
  for(const job of jobs){
    if(!(await pathExists(job.input))){ counts.missing+=1; continue; }
    try{
      if(options.flags.has('dry-run')){
        const metadata=await sharp(job.input,{limitInputPixels:false}).metadata();
        const plan=normalizationPlan(metadata,{tolerance,xAnchor,yAnchor});
        if(plan.status==='rejected') throw new Error(plan.reason);
        if(plan.status==='exact') counts.exact+=1;
        else{
          counts.normalized+=1;
          console.log(`would-normalize ${metadata.width}×${metadata.height} → ${plan.targetWidth}×${plan.targetHeight} ${job.moduleId}`);
        }
      }else{
        const result=await normalizeSource({sourcePath:job.input,tolerance,xAnchor,yAnchor});
        if(!result.changed) counts.exact+=1;
        else{
          counts.normalized+=1;
          console.log(`normalized ${result.plan.width}×${result.plan.height} → ${result.plan.targetWidth}×${result.plan.targetHeight} ${job.moduleId} · backup=${path.basename(result.backupPath)}${result.backupCreated?'':'(kept)'}`);
        }
      }
    }catch(error){
      counts.rejected+=1;
      console.error(`rejected ${job.moduleId}: ${error.message}`);
    }
  }
  console.log(`NORMALIZE ${options.flags.has('dry-run')?'DRY-RUN':'PASS'}：处理 ${counts.normalized}，原本精确 ${counts.exact}，缺失 ${counts.missing}，拒绝 ${counts.rejected}`);
  if(counts.rejected) process.exitCode=2;
}

async function runBatch(options){
  const queueValue=options.values.queue;
  if(!queueValue) throw new Error('batch 必须提供 --queue');
  const queuePath=resolveFromCwd(queueValue);
  const queue=JSON.parse(await fs.readFile(queuePath,'utf8'));
  if(queue.schema!=='poemfight-inkscroll-queue/v1'||!Array.isArray(queue.entries)) throw new Error('无效长卷队列');
  const assetRoot=resolveFromCwd(options.values['asset-root'],defaultAssetRoot);
  const missing=[];
  const jobs=[];
  for(const item of queue.entries){
    const input=path.resolve(path.dirname(queuePath),...String(item.input||'').split('/'));
    if(!(await pathExists(input))){ missing.push(`${item.moduleId}: ${input}`); continue; }
    jobs.push({...item,input});
  }
  if(missing.length&&!options.flags.has('skip-missing')){
    throw new Error(`批处理前置检查发现 ${missing.length} 张母卷缺失；尚未写入任何资产：\n${missing.slice(0,12).join('\n')}${missing.length>12?'\n…':''}`);
  }
  let completed=0;
  for(const job of jobs){
    await ingestScroll({
      input:job.input,assetRoot,poet:job.poet,title:job.title,moduleId:job.moduleId,
      quality:options.flags.has('draft')?'draft':'production',replace:options.flags.has('replace'),
    });
    completed+=1;
    console.log(`[${completed}/${jobs.length}] ${job.moduleId}`);
  }
  console.log(`BATCH PASS：处理 ${completed} 首；缺失跳过 ${missing.length} 首；期望总数 ${EXPECTED.poems} 首。`);
}

async function runVerify(options){
  const assetRoot=resolveFromCwd(options.values['asset-root'],defaultAssetRoot);
  const result=await verifyManifest(assetRoot,{
    requireComplete:options.flags.has('complete'),
    requireProduction:options.flags.has('production'),
  });
  console.log(`VERIFY PASS：${result.checkedPoems} 首，${result.checkedCards} 个切片资产，衍生 WebP ${result.manifest.counts.derivedMiB} MiB。`);
  if(!options.flags.has('complete')) console.log('当前为增量校验；最终交付请追加 --complete --production。');
}

async function main(){
  const options=parse(process.argv.slice(2));
  if(options.command==='help'||options.flags.has('help')){ usage(); return; }
  if(options.command==='queue') return runQueue(options);
  if(options.command==='status') return runStatus(options);
  if(options.command==='normalize') return runNormalize(options);
  if(options.command==='ingest') return runIngest(options);
  if(options.command==='batch') return runBatch(options);
  if(options.command==='verify') return runVerify(options);
  usage();
  throw new Error(`未知命令：${options.command}`);
}

main().catch(error=>{
  console.error(`PIPELINE FAILED: ${error.stack||error.message}`);
  process.exitCode=1;
});
