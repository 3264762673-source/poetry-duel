#!/usr/bin/env node
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  DELIVERY_BUDGET,ENCODING_PROFILES,PRODUCTION_DIMENSIONS,ingestScroll,isExactScrollRatio,loadSharp,
} from './inkscroll-lib.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const projectRoot=path.resolve(here,'../..');

function parse(argv){
  const values={};
  const flags=new Set();
  for(let index=0;index<argv.length;index+=1){
    const token=argv[index];
    if(!token.startsWith('--')) throw new Error(`无法识别参数：${token}`);
    const name=token.slice(2);
    const next=argv[index+1];
    if(next&&!next.startsWith('--')){ values[name]=next; index+=1; }
    else flags.add(name);
  }
  return {values,flags};
}

async function collectSources(directory,output=[]){
  let entries=[];
  try{ entries=await fs.readdir(directory,{withFileTypes:true}); }
  catch(error){ if(error.code==='ENOENT') return output; throw error; }
  for(const entry of entries){
    const target=path.join(directory,entry.name);
    if(entry.isDirectory()) await collectSources(target,output);
    else if(entry.isFile()&&entry.name==='source.png') output.push(target);
  }
  return output;
}

async function defaultInput(){
  const sharp=await loadSharp();
  const sources=await collectSources(path.join(projectRoot,'assets','art_v4','poems'));
  for(const source of sources){
    const metadata=await sharp(source,{limitInputPixels:false}).metadata();
    if(isExactScrollRatio(metadata.width,metadata.height)&&metadata.width>=1300&&metadata.height>=450) return source;
  }
  throw new Error('没有找到已归一化且精确 26:9 的 source.png；请先运行 pipeline normalize');
}

function byteGroups(entry){
  const sum=items=>items.reduce((total,item)=>total+item.bytes,0);
  return {
    master:entry.master.bytes,
    printCards:sum(entry.cards.print),
    runtime:entry.runtime.bytes,
    webCards:sum(entry.cards.web),
    total:entry.delivery.bytes,
  };
}

function miB(bytes){ return Number((bytes/1024/1024).toFixed(2)); }

async function main(){
  const options=parse(process.argv.slice(2));
  const input=path.resolve(options.values.input||await defaultInput());
  const temporary=await fs.mkdtemp(path.join(os.tmpdir(),'poemfight-517-encoding-benchmark-'));
  const started=Date.now();
  try{
    const entry=await ingestScroll({
      input,assetRoot:path.join(temporary,'assets'),poet:'基准',title:'编码基准',moduleId:'benchmark|encoding',
      quality:'draft',dimensions:PRODUCTION_DIMENSIONS,updateManifest:false,
    });
    const bytes=byteGroups(entry);
    const report={
      input,sourceDimensions:`${entry.source.width}x${entry.source.height}`,
      outputDimensions:PRODUCTION_DIMENSIONS,encodingProfiles:ENCODING_PROFILES,
      bytes,miB:Object.fromEntries(Object.entries(bytes).map(([key,value])=>[key,miB(value)])),
      target:{minMiB:DELIVERY_BUDGET.targetMinBytes/1024/1024,maxMiB:DELIVERY_BUDGET.targetMaxBytes/1024/1024,withinTargetMax:entry.delivery.withinTargetMax},
      checks:{print:entry.seamChecks.print.metrics,web:entry.seamChecks.web.metrics},
      elapsedSeconds:Number(((Date.now()-started)/1000).toFixed(1)),
    };
    if(options.flags.has('json')) console.log(JSON.stringify(report,null,2));
    else{
      console.log(`ENCODING BENCHMARK PASS · ${path.relative(projectRoot,input)}`);
      console.log(`master ${report.miB.master} MiB · print cards ${report.miB.printCards} MiB · runtime ${report.miB.runtime} MiB · web cards ${report.miB.webCards} MiB`);
      console.log(`derived total ${report.miB.total} MiB · target 15–25 MiB · ${report.target.withinTargetMax?'PASS':'OVER TARGET'}`);
      console.log(`print RMSE ${report.checks.print.rmse}, boundary ${report.checks.print.boundaryRmse}, P99 ${report.checks.print.p99ChannelDiff}, max ${report.checks.print.maxChannelDiff}`);
      console.log(`web   RMSE ${report.checks.web.rmse}, boundary ${report.checks.web.boundaryRmse}, P99 ${report.checks.web.p99ChannelDiff}, max ${report.checks.web.maxChannelDiff}`);
      console.log(`elapsed ${report.elapsedSeconds}s`);
    }
  }finally{
    const resolved=path.resolve(temporary);
    if(!resolved.startsWith(path.resolve(os.tmpdir())+path.sep)||!path.basename(resolved).startsWith('poemfight-517-encoding-benchmark-')){
      throw new Error(`拒绝清理非基准目录：${resolved}`);
    }
    await fs.rm(resolved,{recursive:true,force:true,maxRetries:8,retryDelay:150});
  }
}

main().catch(error=>{
  console.error(`BENCHMARK FAILED: ${error.stack||error.message}`);
  process.exitCode=1;
});
