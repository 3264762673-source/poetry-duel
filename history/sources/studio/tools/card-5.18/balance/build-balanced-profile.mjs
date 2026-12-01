#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const toolRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const projectRoot=path.resolve(toolRoot,'../..');
const approvedPath=path.join(projectRoot,'docs','design-5.18','02_analysis','supporting','5.18-balanced-profile.json');
const outputPath=path.join(toolRoot,'profiles','balanced.json');
const expectedPayload='bb39bb575f8fdc9e0ee0a5422eaa90633be539fc1f2da5dc8a48181dba6faa52';
const expectedCounts=Object.freeze({systemChanges:8,heroChanges:36,poolNumericChanges:137,totalChanges:181});

function compare(a,b){ return a<b?-1:a>b?1:0; }
function stableJson(value){
  if(Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if(value&&typeof value==='object') return `{${Object.keys(value).sort(compare).map(key=>`${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
function sha256(value){ return crypto.createHash('sha256').update(value).digest('hex'); }
function assert(condition,message){ if(!condition) throw new Error(message); }

function poolTargetToPointer(target){
  assert(/^POOLS\[\d+\](?:\.[A-Za-z][A-Za-z0-9]*|\[\d+\])+$/.test(target),`无法映射 POOLS target：${target}`);
  return `/${target.replace(/^POOLS/,'pools').replace(/\[(\d+)\]/g,'/$1').replace(/\./g,'/')}`;
}

const systemPointers=Object.freeze({
  'engine.js:MIN_POEMS':'/rules/minPoems',
  'engine.js:高适被动追加破军 value':'/rules/passives/高适/pierceValue',
  'game-data.js:ARMOR_CAP':'/rules/armorCap',
  'game-data.js:HERO_POINTS':'/rules/heroPoints',
  'game-data.js:POEM47_RULES.rules.minPoems':'/rules/minPoems',
  'game-data.js:STAT_META.drawPerTurn.max':'/rules/statMeta/drawPerTurn/max',
  'game-data.js:STAT_META.initHand.max':'/rules/statMeta/initHand/max',
  'game-data.js:STAT_META.maxPoems.min':'/rules/statMeta/maxPoems/min',
});

async function sourceHashes(){
  const names={gameDataSha256:'game-data.js',engineSha256:'engine.js',appSha256:'app.js',readmeSha256:'README.md'};
  const result={};
  for(const [key,name] of Object.entries(names)) result[key]=sha256(await fs.readFile(path.join(projectRoot,'web-5.12',name)));
  return result;
}

async function build(){
  const approvedBytes=await fs.readFile(approvedPath);
  const approved=JSON.parse(approvedBytes);
  const {selfCheck,...payload}=approved;
  assert(approved.schema==='godotpoemfight.balance-profile/v1'&&approved.edition==='5.18-balanced','批准包 schema/edition 错误');
  assert(selfCheck?.payloadSha256===expectedPayload&&sha256(stableJson(payload))===expectedPayload,'批准包 payloadSha256 错误');
  for(const [key,value] of Object.entries(expectedCounts)) assert(selfCheck.counts?.[key]===value,`批准包计数错误：${key}`);
  const actualSources=await sourceHashes();
  for(const [key,value] of Object.entries(approved.sourceHashes)) assert(actualSources[key]===value,`5.12 源哈希漂移：${key}`);
  const groups=[['systemChanges',approved.systemChanges],['heroChanges',approved.heroChanges],['poolNumericChanges',approved.poolNumericChanges]];
  const overrides=[];
  for(const [group,entries] of groups){
    for(const entry of entries){
      assert(Number.isSafeInteger(entry.old)&&Number.isSafeInteger(entry.next),`非纯整数覆盖：${entry.target}`);
      const pointer=group==='systemChanges'?systemPointers[entry.target]:poolTargetToPointer(entry.target);
      assert(pointer,`未映射 system target：${entry.target}`);
      overrides.push({target:entry.target,group,path:pointer,old:entry.old,value:entry.next});
    }
  }
  assert(overrides.length===181&&new Set(overrides.map(item=>item.target)).size===181,'转换后必须是181个唯一target');
  const profile={
    schema:'poemfight-card-profile/v1',id:'balanced',versionName:'衡制',versionCode:'5.18-B',cardPrefix:'P518B',
    description:'严格应用已批准 5.18-balanced 的181项纯数值覆盖；诗文、颜色、类型、接色与操作顺序冻结为5.12。',
    approvedLock:{
      sourcePath:'docs/design-5.18/02_analysis/supporting/5.18-balanced-profile.json',
      sourceFileSha256:sha256(approvedBytes),payloadSha256:expectedPayload,shapeHash:approved.shapeHash,
      sourceHashes:actualSources,counts:expectedCounts,
      overridePayloadSha256:sha256(stableJson(overrides)),
    },
    overrides,
  };
  return profile;
}

const profile=await build();
const serialized=`${JSON.stringify(profile,null,2)}\n`;
if(process.argv.includes('--check')){
  const existing=await fs.readFile(outputPath,'utf8');
  assert(existing===serialized,'tools/card-5.18/profiles/balanced.json 未由批准包同步生成');
  console.log(JSON.stringify({valid:true,changes:profile.overrides.length,payloadSha256:profile.approvedLock.payloadSha256,overridePayloadSha256:profile.approvedLock.overridePayloadSha256},null,2));
}else{
  await fs.mkdir(path.dirname(outputPath),{recursive:true});
  const temporary=`${outputPath}.tmp-${process.pid}`;
  await fs.writeFile(temporary,serialized,'utf8');
  await fs.rename(temporary,outputPath);
  console.log(`已锁定 ${profile.overrides.length} 项衡制纯数值覆盖 → ${outputPath}`);
}
