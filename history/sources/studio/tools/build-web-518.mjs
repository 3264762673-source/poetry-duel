#!/usr/bin/env node
/*
 * Deterministic builder for web-5.18-original.
 *
 * The input is a hash-pinned 5.12 ruleset.  The only source transforms are
 * enumerated below: two independent storage keys, pre-game network namespace
 * / build-info validation, and HTML display/bootstrap wiring.  All other
 * runtime sources are byte copies of the frozen 5.12 files.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const THIS_FILE=fileURLToPath(import.meta.url);
export const ROOT_DIR=path.resolve(path.dirname(THIS_FILE),'..');
export const BASELINE_DIR=path.join(ROOT_DIR,'web-5.12');
export const ORIGINAL_DIR=path.join(ROOT_DIR,'web-5.18-original');
export const BALANCED_DIR=path.join(ROOT_DIR,'web-5.18-balanced');
export const SHARED_DIR=path.join(ROOT_DIR,'web-5.18-shared');
export const FIXTURE_PATH=path.join(SHARED_DIR,'tests','fixtures','web-5.12-game-data.json');
export const LOCK_PATH=path.join(SHARED_DIR,'tests','baseline-lock.json');
export const BALANCED_PROFILE_PATH=path.join(ROOT_DIR,'docs','design-5.18','02_analysis','supporting','5.18-balanced-profile.json');
export const BALANCED_FIXTURE_PATH=path.join(SHARED_DIR,'tests','fixtures','web-5.18-balanced-game-data.json');
export const BALANCED_LOCK_PATH=path.join(SHARED_DIR,'tests','balanced-lock.json');
export const BALANCED_PROFILE_PAYLOAD_SHA256='bb39bb575f8fdc9e0ee0a5422eaa90633be539fc1f2da5dc8a48181dba6faa52';

export const BASELINE_HASHES=Object.freeze({
  'game-data.js':'1A4649D9ABD32FC7797FF85C7FDCBEACC12D909DF8EFA64B29FCB3D8BDEEF043',
  'engine.js':'4521C0EC64589E2FA9EFEFDD75B8039DA183C87F3D0430F360E4F3117BADC367',
  'app.js':'AD78EB7E73671B7FC58CA0B7516FFD978F38CF801320AE61303B4FA0A45D7A55',
  'netcode.js':'3A253C80343A780C7BF82C984D5CB0D9300174B8FC70B0A036D03838187A2DE0',
  'guidance.js':'6634F7F4245FD1731E7E620FAC5EFBFD53867579FA7BA39839A0C94862B5A7DE',
  'vfx.js':'AA70CF0ED3B68A58B06B8A09BBEE95C757B0CD31CC6A6A2AE5CE3B076DA93839',
  'styles.css':'27D09965F26FE831EE4332F41DDD314BF858034D2640C5B494318BBB4EE534D8',
  'vfx.css':'7384BC040A4524BA81BA78FB71D272E23A9B1758164B74D20BE50496D74DCF32',
  'index.html':'D8A74A4BD847043393B17F8D16945E00B98210F79F2C232B071D75FD62AEE48E',
  'assets/art_v4/manifest.json':'10DFF5E011147896DD40BD42370339C48F85A7A4C32175390B99732C4B96DFA0',
  'assets/art_v4/manifest.js':'5AC4CF3D25A4484A55F6DF0707201FE62096808671253813123BF37EE21940B1',
  'web-5.17-shared/inkscroll-runtime-5.17.js':'32DA2B0D517866F180D8D47320D0AA66606B194D399DD7A1B1618DC01C097A4F'
});

export const ORIGINAL_STORAGE=Object.freeze({
  pool:'poemfight:5.18:original:pool:v1',
  build:'poemfight:5.18:original:build:v1',
  ui:'poemfight:5.18:original:ui:v1'
});

export const BALANCED_STORAGE=Object.freeze({
  pool:'poemfight:5.18:balanced:pool:v1',
  build:'poemfight:5.18:balanced:build:v1',
  ui:'poemfight:5.18:balanced:ui:v1'
});

export const HELLO_FIELDS=Object.freeze([
  'protocol','edition','mechanismHash','gameplayDataHash','configMode','activeConfigHash'
]);

export const PROTECTED_NET_FUNCTIONS=Object.freeze([
  'serStateForGuest','broadcastState','applyNetState','submitSide','submitPass',
  'maybeResolve','onlineResolve','applyGuestSubmit','applyGuestPass','startOnlineGame'
]);

export function sha256(value){
  return crypto.createHash('sha256').update(value).digest('hex').toUpperCase();
}

export function canonicalJson(value){
  if(value===null||typeof value!=='object') return JSON.stringify(value);
  if(Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  return `{${Object.keys(value).sort().map(key=>`${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
}

function profileTextCompare(left,right){ return left<right?-1:left>right?1:0; }

export function stableProfileJson(value){
  if(Array.isArray(value)) return `[${value.map(stableProfileJson).join(',')}]`;
  if(value&&typeof value==='object'){
    return `{${Object.keys(value).sort(profileTextCompare).map(key=>`${JSON.stringify(key)}:${stableProfileJson(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function requireCondition(condition,message){
  if(!condition) throw new Error(message);
}

const BALANCED_SYSTEM_TARGETS=new Set([
  'engine.js:MIN_POEMS',
  'engine.js:高适被动追加破军 value',
  'game-data.js:ARMOR_CAP',
  'game-data.js:HERO_POINTS',
  'game-data.js:POEM47_RULES.rules.minPoems',
  'game-data.js:STAT_META.drawPerTurn.max',
  'game-data.js:STAT_META.initHand.max',
  'game-data.js:STAT_META.maxPoems.min'
]);
const BALANCED_HERO_TARGET=/^POOLS\[\d+\]\.heroes\[\d+\]\.base\.(?:initHand|drawPerTurn|maxPoems|handCap)$/;
const BALANCED_POOL_TARGET=/^POOLS\[\d+\]\.poems\[\d+\]\.(?:cards\[\d+\]\.value|full\.ops\[\d+\]\.value|full\.resonanceOps\[\d+\]\.value)$/;

function assertSortedUniqueTargets(label,entries,expectedCount){
  requireCondition(Array.isArray(entries)&&entries.length===expectedCount,`${label} 数量不匹配（期望 ${expectedCount}）。`);
  const targets=entries.map(entry=>entry&&entry.target);
  requireCondition(targets.every(Boolean),`${label} 含空 target。`);
  requireCondition(new Set(targets).size===targets.length,`${label} target 不唯一。`);
  requireCondition(targets.every((target,index)=>index===0||targets[index-1]<=target),`${label} target 未稳定排序。`);
}

function assertFinitePositiveInteger(change,label){
  requireCondition(Number.isFinite(change.old)&&Number.isInteger(change.old)&&change.old>0,`${label} old 非正整数：${change.target}`);
  requireCondition(Number.isFinite(change.next)&&Number.isInteger(change.next)&&change.next>0,`${label} next 非正整数：${change.target}`);
  requireCondition(change.old!==change.next,`${label} 未实际改变：${change.target}`);
}

export function validateBalancedProfile(profile){
  requireCondition(profile&&typeof profile==='object','Balanced profile 缺失。');
  requireCondition(profile.schema==='godotpoemfight.balance-profile/v1','Balanced profile schema 不匹配。');
  requireCondition(profile.version==='5.18'&&profile.edition==='5.18-balanced','Balanced profile version/edition 不匹配。');
  requireCondition(profile.sourceHashes&&profile.source&&profile.shapeHash,'Balanced profile 缺少来源 hash 或 shape hash。');
  assertSortedUniqueTargets('systemChanges',profile.systemChanges,8);
  assertSortedUniqueTargets('heroChanges',profile.heroChanges,36);
  assertSortedUniqueTargets('poolNumericChanges',profile.poolNumericChanges,137);
  const allChanges=[...profile.systemChanges,...profile.heroChanges,...profile.poolNumericChanges];
  const allTargets=allChanges.map(change=>change.target);
  requireCondition(new Set(allTargets).size===181,'Balanced profile 全部 181 个 target 不唯一。');
  requireCondition(profile.selfCheck&&profile.selfCheck.uniqueTargets===true,'Balanced profile selfCheck.uniqueTargets 不为 true。');
  requireCondition(profile.selfCheck.counts&&profile.selfCheck.counts.systemChanges===8&&profile.selfCheck.counts.heroChanges===36&&profile.selfCheck.counts.poolNumericChanges===137&&profile.selfCheck.counts.totalChanges===181,'Balanced profile selfCheck 计数不匹配。');
  const {selfCheck,...payload}=profile;
  const payloadSha256=sha256(stableProfileJson(payload)).toLowerCase();
  requireCondition(selfCheck.payloadSha256===BALANCED_PROFILE_PAYLOAD_SHA256,`Balanced profile payload hash 非批准值：${selfCheck.payloadSha256}`);
  requireCondition(payloadSha256===BALANCED_PROFILE_PAYLOAD_SHA256,'Balanced profile canonical payload hash 不匹配。');
  for(const change of profile.systemChanges){
    assertFinitePositiveInteger(change,'systemChanges');
    requireCondition(BALANCED_SYSTEM_TARGETS.has(change.target),`systemChanges 非白名单 target：${change.target}`);
    requireCondition((change.file==='engine.js'||change.file==='game-data.js')&&typeof change.sourceNeedle==='string'&&change.expectedOccurrences===1,`systemChanges 源定位无效：${change.target}`);
  }
  for(const change of profile.heroChanges){
    assertFinitePositiveInteger(change,'heroChanges');
    requireCondition(BALANCED_HERO_TARGET.test(change.target),`heroChanges 非白名单 target：${change.target}`);
    requireCondition(change.heroId&&change.heroName&&change.poet,`heroChanges 缺少身份元数据：${change.target}`);
  }
  for(const change of profile.poolNumericChanges){
    assertFinitePositiveInteger(change,'poolNumericChanges');
    requireCondition(BALANCED_POOL_TARGET.test(change.target),`poolNumericChanges 非白名单 target：${change.target}`);
    requireCondition(change.poet&&change.poem,`poolNumericChanges 缺少诗歌元数据：${change.target}`);
  }
  const minPoems=profile.systemChanges.find(change=>change.target==='engine.js:MIN_POEMS');
  requireCondition(minPoems&&minPoems.old===2&&minPoems.next===4,'Balanced profile 不是固定 4 首。');
  requireCondition(profile.heroChanges.every(change=>!change.target.endsWith('.base.maxPoems')||change.next===4),'Balanced profile 含非 4 首英雄携诗上限。');
  return profile;
}

export function nonNumericShape(value){
  if(typeof value==='number') return '<number>';
  if(Array.isArray(value)) return value.map(nonNumericShape);
  if(value&&typeof value==='object') return Object.fromEntries(Object.keys(value).sort(profileTextCompare).map(key=>[key,nonNumericShape(value[key])]));
  return value;
}

export function nonNumericShapeHash(value){
  return sha256(JSON.stringify(nonNumericShape(value))).toLowerCase();
}

export function numericDiffs(before,after,pathName=''){
  if(typeof before==='number'&&typeof after==='number') return before===after?[]:[{target:pathName,old:before,next:after}];
  if(Array.isArray(before)&&Array.isArray(after)){
    requireCondition(before.length===after.length,`数组长度被改变：${pathName}`);
    return before.flatMap((value,index)=>numericDiffs(value,after[index],`${pathName}[${index}]`));
  }
  if(before&&after&&typeof before==='object'&&typeof after==='object'){
    const leftKeys=Object.keys(before).sort(profileTextCompare), rightKeys=Object.keys(after).sort(profileTextCompare);
    requireCondition(leftKeys.join('|')===rightKeys.join('|'),`字段集合被改变：${pathName}`);
    return leftKeys.flatMap(key=>numericDiffs(before[key],after[key],pathName?`${pathName}.${key}`:key));
  }
  requireCondition(before===after,`非数值内容被改变：${pathName}`);
  return [];
}

function parsePoolsTarget(target){
  requireCondition(target.startsWith('POOLS'),'overlay target 必须以 POOLS 开头：'+target);
  const segments=[];
  let cursor='POOLS'.length;
  while(cursor<target.length){
    if(target[cursor]==='['){
      const close=target.indexOf(']',cursor+1);
      requireCondition(close>cursor+1,/^\d+$/.test(target.slice(cursor+1,close)),'overlay 数组路径无效：'+target);
      segments.push(Number(target.slice(cursor+1,close)));
      cursor=close+1;
      continue;
    }
    requireCondition(target[cursor]==='.','overlay 字段路径无效：'+target);
    const match=/^[A-Za-z_$][A-Za-z0-9_$]*/.exec(target.slice(cursor+1));
    requireCondition(Boolean(match),'overlay 字段名无效：'+target);
    segments.push(match[0]);
    cursor+=1+match[0].length;
  }
  return segments;
}

function valueAt(value,segments,target){
  let current=value;
  for(const segment of segments){
    requireCondition(current!==null&&current!==undefined&&Object.prototype.hasOwnProperty.call(current,segment),`overlay target 不存在：${target}`);
    current=current[segment];
  }
  return current;
}

function setAt(value,segments,next,target){
  const parent=valueAt(value,segments.slice(0,-1),target);
  parent[segments.at(-1)]=next;
}

function assertTargetIdentity(pools,segments,change,group){
  const pool=pools[segments[0]];
  requireCondition(pool&&pool.poet===change.poet,`${group} poet 不匹配：${change.target}`);
  if(group==='heroChanges'){
    const hero=pool.heroes&&pool.heroes[segments[2]];
    requireCondition(hero&&hero.id===change.heroId&&hero.name===change.heroName,`heroChanges hero 不匹配：${change.target}`);
  }else{
    const poem=pool.poems&&pool.poems[segments[2]];
    requireCondition(poem&&poem.title===change.poem,`poolNumericChanges poem 不匹配：${change.target}`);
  }
}

export function applyBalancedProfileToPools(pools,profile){
  validateBalancedProfile(profile);
  const output=JSON.parse(JSON.stringify(pools));
  for(const [group,changes] of [['heroChanges',profile.heroChanges],['poolNumericChanges',profile.poolNumericChanges]]){
    for(const change of changes){
      const segments=parsePoolsTarget(change.target);
      assertTargetIdentity(output,segments,change,group);
      requireCondition(valueAt(output,segments,change.target)===change.old,`${group} old 值不匹配：${change.target}`);
      setAt(output,segments,change.next,change.target);
    }
  }
  return output;
}

export function assertBalancedProfileAgainstPools(profile,pools){
  validateBalancedProfile(profile);
  requireCondition(nonNumericShapeHash(pools)===profile.shapeHash,'冻结原典 POOLS shape hash 不匹配。');
  const balancedPools=applyBalancedProfileToPools(pools,profile);
  requireCondition(nonNumericShapeHash(balancedPools)===profile.shapeHash,'Balanced POOLS 改变了非数值 shape。');
  const expected=new Map([...profile.heroChanges,...profile.poolNumericChanges].map(change=>[change.target,change]));
  const actual=numericDiffs(pools,balancedPools,'POOLS');
  requireCondition(actual.length===expected.size,`Balanced POOLS 数值差异数量不匹配：${actual.length}/${expected.size}`);
  for(const change of actual){
    const approved=expected.get(change.target);
    requireCondition(Boolean(approved)&&approved.old===change.old&&approved.next===change.next,`Balanced POOLS 存在未批准数值差异：${change.target}`);
  }
  return balancedPools;
}

function locatePoolsLiteral(source){
  const marker='const POOLS =';
  const markerIndex=source.indexOf(marker);
  requireCondition(markerIndex>=0,'无法定位 POOLS 常量。');
  let start=markerIndex+marker.length;
  while(/\s/.test(source[start])) start+=1;
  requireCondition(source[start]==='[','POOLS 不是数组字面量。');
  let depth=0, quote='', escaped=false;
  for(let index=start;index<source.length;index+=1){
    const char=source[index];
    if(quote){
      if(escaped) escaped=false;
      else if(char==='\\') escaped=true;
      else if(char===quote) quote='';
      continue;
    }
    if(char==='"'){ quote=char; continue; }
    if(char==='[') depth+=1;
    if(char===']'){
      depth-=1;
      if(depth===0) return {start,end:index+1,text:source.slice(start,index+1)};
    }
  }
  throw new Error('POOLS 数组字面量未闭合。');
}

function parseJsonAst(source,sourceOffset){
  let cursor=0;
  function skipWhitespace(){ while(/\s/.test(source[cursor])) cursor+=1; }
  function parseString(){
    const start=cursor;
    requireCondition(source[cursor]==='"','JSON string 预期。');
    cursor+=1;
    let escaped=false;
    while(cursor<source.length){
      const char=source[cursor++];
      if(escaped){ escaped=false; continue; }
      if(char==='\\'){ escaped=true; continue; }
      if(char==='"') break;
    }
    const end=cursor;
    return {type:'string',value:JSON.parse(source.slice(start,end)),start:sourceOffset+start,end:sourceOffset+end};
  }
  function parseValue(){
    skipWhitespace();
    const start=cursor, char=source[cursor];
    if(char==='"') return parseString();
    if(char==='['){
      cursor+=1;
      const items=[];
      skipWhitespace();
      if(source[cursor]===']'){ cursor+=1; return {type:'array',items,start:sourceOffset+start,end:sourceOffset+cursor}; }
      while(true){
        items.push(parseValue());
        skipWhitespace();
        if(source[cursor]===']'){ cursor+=1; break; }
        requireCondition(source[cursor]===',','JSON array 分隔符无效。');
        cursor+=1;
      }
      return {type:'array',items,start:sourceOffset+start,end:sourceOffset+cursor};
    }
    if(char==='{'){
      cursor+=1;
      const properties=new Map();
      skipWhitespace();
      if(source[cursor]==='}'){ cursor+=1; return {type:'object',properties,start:sourceOffset+start,end:sourceOffset+cursor}; }
      while(true){
        skipWhitespace();
        const key=parseString();
        skipWhitespace();
        requireCondition(source[cursor]===':','JSON object 冒号无效。');
        cursor+=1;
        const value=parseValue();
        requireCondition(!properties.has(key.value),'JSON object 有重复 key。');
        properties.set(key.value,value);
        skipWhitespace();
        if(source[cursor]==='}'){ cursor+=1; break; }
        requireCondition(source[cursor]===',','JSON object 分隔符无效。');
        cursor+=1;
      }
      return {type:'object',properties,start:sourceOffset+start,end:sourceOffset+cursor};
    }
    const number=/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(source.slice(cursor));
    if(number){
      cursor+=number[0].length;
      return {type:'number',value:Number(number[0]),start:sourceOffset+start,end:sourceOffset+cursor};
    }
    for(const [literal,value] of [['true',true],['false',false],['null',null]]){
      if(source.startsWith(literal,cursor)){
        cursor+=literal.length;
        return {type:literal,value,start:sourceOffset+start,end:sourceOffset+cursor};
      }
    }
    throw new Error('JSON value 无效。');
  }
  const root=parseValue();
  skipWhitespace();
  requireCondition(cursor===source.length,'JSON 字面量尾部有未解析内容。');
  return root;
}

function astAtPath(node,segments,target){
  let current=node;
  for(const segment of segments){
    if(typeof segment==='number'){
      requireCondition(current&&current.type==='array'&&current.items[segment],`overlay AST 数组路径不存在：${target}`);
      current=current.items[segment];
    }else{
      requireCondition(current&&current.type==='object'&&current.properties.has(segment),`overlay AST 字段路径不存在：${target}`);
      current=current.properties.get(segment);
    }
  }
  return current;
}

function applyBalancedPoolLiterals(source,profile){
  const literal=locatePoolsLiteral(source);
  const pools=JSON.parse(literal.text);
  const ast=parseJsonAst(literal.text,literal.start);
  const replacements=[];
  for(const [group,changes] of [['heroChanges',profile.heroChanges],['poolNumericChanges',profile.poolNumericChanges]]){
    for(const change of changes){
      const segments=parsePoolsTarget(change.target);
      assertTargetIdentity(pools,segments,change,group);
      requireCondition(valueAt(pools,segments,change.target)===change.old,`${group} source old 值不匹配：${change.target}`);
      const node=astAtPath(ast,segments,change.target);
      requireCondition(node.type==='number'&&node.value===change.old&&source.slice(node.start,node.end)===String(change.old),`${group} source literal 不匹配：${change.target}`);
      replacements.push({start:node.start,end:node.end,text:String(change.next),target:change.target});
    }
  }
  requireCondition(new Set(replacements.map(item=>item.start)).size===replacements.length,'Balanced overlay 试图覆盖同一数值字面量。');
  let output=source;
  for(const replacement of replacements.sort((left,right)=>right.start-left.start)){
    output=output.slice(0,replacement.start)+replacement.text+output.slice(replacement.end);
  }
  return output;
}

function countOf(source,needle){
  return source.split(needle).length-1;
}

function replaceExact(source,before,after,expected=1,label=before){
  const actual=countOf(source,before);
  if(actual!==expected) throw new Error(`冻结转换不匹配：${label} 预期 ${expected} 处，实际 ${actual} 处。`);
  return source.replaceAll(before,after);
}

export function transformOriginalGameData(source){
  return replaceExact(
    source,
    "const STORAGE_KEY='诗战4.7卡池v1';",
    `const STORAGE_KEY='${ORIGINAL_STORAGE.pool}';`,
    1,
    '5.12 卡池 localStorage 键'
  );
}

export function transformOriginalEngine(source){
  let output=replaceExact(
    source,
    "localStorage.getItem('诗战4.7构筑')",
    `localStorage.getItem('${ORIGINAL_STORAGE.build}')`,
    1,
    '5.12 构筑读取键'
  );
  output=replaceExact(
    output,
    "localStorage.setItem('诗战4.7构筑'",
    `localStorage.setItem('${ORIGINAL_STORAGE.build}'`,
    1,
    '5.12 构筑写入键'
  );
  return output;
}

function escapeRegExp(value){ return value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); }

function applySystemNumericChange(source,change){
  const numericPattern=new RegExp(`(?<![0-9])${escapeRegExp(String(change.old))}(?![0-9])`,'g');
  const matches=[...change.sourceNeedle.matchAll(numericPattern)];
  requireCondition(matches.length===1,`systemChanges sourceNeedle 未唯一承载 old 值：${change.target}`);
  const nextNeedle=change.sourceNeedle.slice(0,matches[0].index)+String(change.next)+change.sourceNeedle.slice(matches[0].index+String(change.old).length);
  return replaceExact(source,change.sourceNeedle,nextNeedle,change.expectedOccurrences,`Balanced ${change.target}`);
}

export function transformBalancedGameData(source,profile){
  validateBalancedProfile(profile);
  let output=applyBalancedPoolLiterals(source,profile);
  for(const change of profile.systemChanges.filter(change=>change.file==='game-data.js')) output=applySystemNumericChange(output,change);
  output=replaceExact(
    output,
    "const STORAGE_KEY='诗战4.7卡池v1';",
    `const STORAGE_KEY='${BALANCED_STORAGE.pool}';`,
    1,
    '5.18 Balanced 卡池 localStorage 键'
  );
  return output;
}

export function transformBalancedEngine(source,profile){
  validateBalancedProfile(profile);
  let output=source;
  for(const change of profile.systemChanges.filter(change=>change.file==='engine.js')) output=applySystemNumericChange(output,change);
  output=replaceExact(
    output,
    "localStorage.getItem('诗战4.7构筑')",
    `localStorage.getItem('${BALANCED_STORAGE.build}')`,
    1,
    '5.18 Balanced 构筑读取键'
  );
  output=replaceExact(
    output,
    "localStorage.setItem('诗战4.7构筑'",
    `localStorage.setItem('${BALANCED_STORAGE.build}'`,
    1,
    '5.18 Balanced 构筑写入键'
  );
  return output;
}

const NET_PRELUDE=`
const POEM518_ROOM_PREFIX='szy518o-';
const POEM518_HELLO_FIELDS=Object.freeze(${JSON.stringify(HELLO_FIELDS)});
const POEM518_BUILD_INFO=Object.freeze(
  (typeof globalThis!=='undefined'&&globalThis.POEM518_BUILD_INFO&&typeof globalThis.POEM518_BUILD_INFO==='object')
    ? globalThis.POEM518_BUILD_INFO
    : {}
);
function poem518HandshakeMismatch(remote){
  if(!remote||typeof remote!=='object') return '缺少 buildInfo';
  for(const field of POEM518_HELLO_FIELDS){
    if(remote[field]!==POEM518_BUILD_INFO[field]) return field+' 不一致';
  }
  return '';
}
function poem518RejectHandshake(reason){
  netStatus('<span class="warn">联机版本不匹配（'+reason+'），未开始对局。</span>');
  try{ if(NET.conn) NET.conn.close(); }catch(e){}
}
`;

export function transformOriginalNetcode(source){
  let output=replaceExact(
    source,
    'let onlineMyBuild=null;',
    `let onlineMyBuild=null;${NET_PRELUDE}`,
    1,
    '5.18 联机握手前置层'
  );
  output=replaceExact(
    output,
    "if(m.type==='hello'){ NET.foeBuild=m.build; netStatus('<b>对方已加入（'+(m.build.heroId||m.build.poet)+'）！</b>开始对战。'); startOnlineGame(); }",
    "if(m.type==='hello'){ const mismatch=poem518HandshakeMismatch(m.buildInfo); if(mismatch){ poem518RejectHandshake(mismatch); return; } NET.foeBuild=m.build; netStatus('<b>对方已加入（'+(m.build.heroId||m.build.poet)+'）！</b>开始对战。'); startOnlineGame(); }",
    1,
    '5.18 房主 hello 守卫'
  );
  output=replaceExact(
    output,
    "else { netStatus('<b>已连上房主！</b>发送我的卡组…'); NET.send({type:'hello',build:onlineMyBuild}); }",
    "else { netStatus('<b>已连上房主！</b>发送我的卡组…'); NET.send({type:'hello',build:onlineMyBuild,buildInfo:POEM518_BUILD_INFO}); }",
    1,
    '5.18 访客 hello buildInfo'
  );
  output=replaceExact(output,"new Peer('szy-'+code)","new Peer(POEM518_ROOM_PREFIX+code)",1,'5.18 房主房间前缀');
  output=replaceExact(output,"connect('szy-'+code,{reliable:true})","connect(POEM518_ROOM_PREFIX+code,{reliable:true})",1,'5.18 访客房间前缀');
  return output;
}

const BALANCED_NET_PRELUDE=`
const POEM518_ROOM_PREFIX='szy518b-';
const POEM518_HELLO_FIELDS=Object.freeze(${JSON.stringify(HELLO_FIELDS)});
const POEM518_BUILD_INFO=Object.freeze(
  (typeof globalThis!=='undefined'&&globalThis.POEM518_BUILD_INFO&&typeof globalThis.POEM518_BUILD_INFO==='object')
    ? globalThis.POEM518_BUILD_INFO
    : {}
);
function poem518HandshakeMismatch(remote){
  if(!remote||typeof remote!=='object') return '缺少 buildInfo';
  for(const field of POEM518_HELLO_FIELDS){
    if(remote[field]!==POEM518_BUILD_INFO[field]) return field+' 不一致';
  }
  return '';
}
function poem518RejectHandshake(reason){
  netStatus('<span class="warn">联机版本不匹配（'+reason+'），未开始对局。</span>');
  try{ if(NET.conn) NET.conn.close(); }catch(e){}
}
`;

export function transformBalancedNetcode(source){
  let output=replaceExact(
    source,
    'let onlineMyBuild=null;',
    `let onlineMyBuild=null;${BALANCED_NET_PRELUDE}`,
    1,
    '5.18 Balanced 联机握手前置层'
  );
  output=replaceExact(
    output,
    "if(m.type==='hello'){ NET.foeBuild=m.build; netStatus('<b>对方已加入（'+(m.build.heroId||m.build.poet)+'）！</b>开始对战。'); startOnlineGame(); }",
    "if(m.type==='hello'){ const mismatch=poem518HandshakeMismatch(m.buildInfo); if(mismatch){ poem518RejectHandshake(mismatch); return; } NET.foeBuild=m.build; netStatus('<b>对方已加入（'+(m.build.heroId||m.build.poet)+'）！</b>开始对战。'); startOnlineGame(); }",
    1,
    '5.18 Balanced 房主 hello 守卫'
  );
  output=replaceExact(
    output,
    "else { netStatus('<b>已连上房主！</b>发送我的卡组…'); NET.send({type:'hello',build:onlineMyBuild}); }",
    "else { netStatus('<b>已连上房主！</b>发送我的卡组…'); NET.send({type:'hello',build:onlineMyBuild,buildInfo:POEM518_BUILD_INFO}); }",
    1,
    '5.18 Balanced 访客 hello buildInfo'
  );
  output=replaceExact(output,"new Peer('szy-'+code)","new Peer(POEM518_ROOM_PREFIX+code)",1,'5.18 Balanced 房主房间前缀');
  output=replaceExact(output,"connect('szy-'+code,{reliable:true})","connect(POEM518_ROOM_PREFIX+code,{reliable:true})",1,'5.18 Balanced 访客房间前缀');
  return output;
}

export function transformOriginalIndex(source){
  let output=replaceExact(source,'<html lang="zh-CN">','<html lang="zh-CN" data-poem-edition="original">',1,'5.18 edition 标记');
  output=replaceExact(output,
    '<meta name="description" content="诗战4.7规则视觉重制版：完整保留4.7卡池、构筑、结算与联机，仅升级PC界面、网页Shader、动效和音效表现。" />',
    '<meta name="description" content="诗战 5.18 原典版：完整保留 4.7 卡池、构筑、结算与联机机制，仅接入 5.17 长卷卡图与版本隔离。" />',
    1,'5.18 页面说明');
  output=replaceExact(output,'<title>诗战 5.12 · 千秋诗宴｜4.7视觉重制</title>','<title>诗战 5.18 Original · 千秋诗宴｜4.7原典规则</title>',1,'5.18 页面标题');
  output=replaceExact(output,'  <link rel="stylesheet" href="vfx.css" />','  <link rel="stylesheet" href="vfx.css" />\n  <link rel="stylesheet" href="../web-5.18-shared/edition-5.18.css" />',1,'5.18 显示 CSS');
  output=replaceExact(output,
    '<small>4.7 RULESET / 5.12 REMASTER</small></span></div><span class="editionTag">视觉重制</span>',
    '<small>4.7 ORIGINAL RULESET / 5.18 ART EDITION</small></span></div><span class="editionTag">原典规则</span>',
    1,'5.18 导航版本章');
  output=replaceExact(output,'四 · 七 原 典 规 则　｜　五 · 一 二 视 觉 重 制','四 · 七 原 典 规 则　｜　五 · 一 八 长 卷 卡 图',1,'5.18 首页版本章');
  output=replaceExact(output,
    '  <script src="game-data.js"></script>',
    '  <script src="build-info.js"></script>\n  <script src="game-data.js"></script>\n  <script src="../assets/art_v4/manifest.js"></script>\n  <script src="../web-5.17-shared/inkscroll-runtime-5.17.js"></script>\n  <script src="../web-5.18-shared/inkscroll-512-verse-adapter.js"></script>',
    1,'5.18 build / 卡图运行顺序');
  return output;
}

export function transformBalancedIndex(source){
  let output=replaceExact(source,'<html lang="zh-CN">','<html lang="zh-CN" data-poem-edition="balanced">',1,'5.18 Balanced edition 标记');
  output=replaceExact(output,
    '<meta name="description" content="诗战4.7规则视觉重制版：完整保留4.7卡池、构筑、结算与联机，仅升级PC界面、网页Shader、动效和音效表现。" />',
    '<meta name="description" content="诗战 5.18 衡制版：完整保留 4.7 机制与结算顺序，仅编译已批准的 181 项纯数值 profile、长卷卡图与版本隔离。" />',
    1,'5.18 Balanced 页面说明');
  output=replaceExact(output,'<title>诗战 5.12 · 千秋诗宴｜4.7视觉重制</title>','<title>诗战 5.18 Balanced · 千秋诗宴｜冻结机制·数值衡制</title>',1,'5.18 Balanced 页面标题');
  output=replaceExact(output,'  <link rel="stylesheet" href="vfx.css" />','  <link rel="stylesheet" href="vfx.css" />\n  <link rel="stylesheet" href="../web-5.18-shared/edition-5.18.css" />',1,'5.18 Balanced 显示 CSS');
  output=replaceExact(output,
    '<small>4.7 RULESET / 5.12 REMASTER</small></span></div><span class="editionTag">视觉重制</span>',
    '<small>4.7 MECHANISM LOCK / 5.18-B NUMERIC PROFILE</small></span></div><span class="editionTag">衡制规则</span>',
    1,'5.18 Balanced 导航版本章');
  output=replaceExact(output,'四 · 七 原 典 规 则　｜　五 · 一 二 视 觉 重 制','四 · 七 机 制 冻 结　｜　五 · 一 八 衡 制 数 值',1,'5.18 Balanced 首页版本章');
  output=replaceExact(output,
    '  <script src="game-data.js"></script>',
    '  <script src="build-info.js"></script>\n  <script src="game-data.js"></script>\n  <script src="../assets/art_v4/manifest.js"></script>\n  <script src="../web-5.17-shared/inkscroll-runtime-5.17.js"></script>\n  <script src="../web-5.18-shared/inkscroll-512-verse-adapter.js"></script>',
    1,'5.18 Balanced build / 卡图运行顺序');
  return output;
}

function browserDataFromSource(source, filename='game-data.js'){
  const storage=new Map();
  const context=vm.createContext({
    console,
    localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,String(value)),removeItem:key=>storage.delete(key)},
    document:{querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>({style:{},dataset:{}}),head:{appendChild:()=>{}}}
  });
  context.window=context;
  context.globalThis=context;
  context.addEventListener=()=>{};
  context.dispatchEvent=()=>true;
  vm.runInContext(source,context,{filename});
  if(!context.POEM47_DATA) throw new Error('无法从冻结 5.12 game-data.js 读取 POEM47_DATA。');
  return JSON.parse(JSON.stringify(context.POEM47_DATA));
}

function mechanismHash(){
  return sha256(canonicalJson({
    schema:'poemfight-5.18-mechanism-lock/v1',
    gameData:BASELINE_HASHES['game-data.js'],
    engine:BASELINE_HASHES['engine.js'],
    netcode:BASELINE_HASHES['netcode.js'],
    app:BASELINE_HASHES['app.js'],
    guidance:BASELINE_HASHES['guidance.js']
  }));
}

export function makeOriginalBuildInfo(data){
  const gameplayDataHash=sha256(canonicalJson(data.pools));
  return Object.freeze({
    schema:'poemfight-build-info/v1',
    buildId:'web-5.18-original',
    edition:'original',
    protocol:'poemfight-peer/4.7-hostauth-5.18-r1',
    mechanismHash:mechanismHash(),
    gameplayDataHash,
    configMode:'official',
    activeConfigHash:gameplayDataHash,
    artManifestHash:BASELINE_HASHES['assets/art_v4/manifest.json'],
    storage:Object.freeze({...ORIGINAL_STORAGE}),
    roomPrefix:'szy518o-'
  });
}

export async function loadBalancedProfile(){
  const profile=JSON.parse(await readText(BALANCED_PROFILE_PATH));
  validateBalancedProfile(profile);
  const expectedSourceHashes={
    gameDataSha256:BASELINE_HASHES['game-data.js'],
    engineSha256:BASELINE_HASHES['engine.js'],
    appSha256:BASELINE_HASHES['app.js'],
    readmeSha256:sha256(await readText(path.join(BASELINE_DIR,'README.md')))
  };
  for(const [key,expected] of Object.entries(expectedSourceHashes)){
    requireCondition(String(profile.sourceHashes[key]||'').toUpperCase()===expected,`Balanced profile source hash 不匹配：${key}`);
  }
  const diffPath=path.join(path.dirname(BALANCED_PROFILE_PATH),profile.source.diffFile);
  requireCondition(sha256(await readText(diffPath)).toLowerCase()===profile.source.diffSha256,'Balanced profile source diff hash 不匹配。');
  return profile;
}

export function makeBalancedBuildInfo(data,profile){
  validateBalancedProfile(profile);
  const gameplayDataHash=sha256(canonicalJson(data.pools));
  return Object.freeze({
    schema:'poemfight-build-info/v1',
    buildId:'web-5.18-balanced',
    edition:'balanced',
    protocol:'poemfight-peer/4.7-hostauth-5.18-r1',
    mechanismHash:mechanismHash(),
    gameplayDataHash,
    configMode:'official',
    activeConfigHash:gameplayDataHash,
    profilePayloadSha256:profile.selfCheck.payloadSha256,
    profileShapeHash:profile.shapeHash,
    numericChangeCount:181,
    artManifestHash:BASELINE_HASHES['assets/art_v4/manifest.json'],
    storage:Object.freeze({...BALANCED_STORAGE}),
    roomPrefix:'szy518b-'
  });
}

export function buildInfoScript(info){
  return `/* Generated by tools/build-web-518.mjs; do not hand-edit. */\n(function installPoem518BuildInfo(root){\n  'use strict';\n  root.POEM518_BUILD_INFO=Object.freeze(${JSON.stringify(info,null,2)});\n})(globalThis);\n`;
}

function extractFunction(source,name){
  const start=source.indexOf(`function ${name}(`);
  if(start<0) throw new Error(`缺少函数：${name}`);
  const open=source.indexOf('{',start);
  let depth=0, quote='', escaped=false, lineComment=false, blockComment=false;
  for(let index=open;index<source.length;index+=1){
    const char=source[index], next=source[index+1];
    if(lineComment){ if(char==='\n') lineComment=false; continue; }
    if(blockComment){ if(char==='*'&&next==='/'){ blockComment=false; index+=1; } continue; }
    if(quote){
      if(escaped) escaped=false;
      else if(char==='\\') escaped=true;
      else if(char===quote) quote='';
      continue;
    }
    if(char==='/'&&next==='/'){ lineComment=true; index+=1; continue; }
    if(char==='/'&&next==='*'){ blockComment=true; index+=1; continue; }
    if(char==='\''||char==='"'||char==='`'){ quote=char; continue; }
    if(char==='{') depth+=1;
    if(char==='}'){
      depth-=1;
      if(depth===0) return source.slice(start,index+1);
    }
  }
  throw new Error(`函数未闭合：${name}`);
}

function makeBaselineLock(data, fixtureContent){
  const info=makeOriginalBuildInfo(data);
  const netcodeSourcePath=path.join(BASELINE_DIR,'netcode.js');
  const generatedOutputHashes={
    'game-data.js':sha256(transformOriginalGameData(requireText(path.join(BASELINE_DIR,'game-data.js')))),
    'engine.js':sha256(transformOriginalEngine(requireText(path.join(BASELINE_DIR,'engine.js')))),
    'netcode.js':sha256(transformOriginalNetcode(requireText(path.join(BASELINE_DIR,'netcode.js')))),
    'index.html':sha256(transformOriginalIndex(requireText(path.join(BASELINE_DIR,'index.html')))),
    'build-info.js':sha256(buildInfoScript(info)),
    'build-info.json':sha256(`${JSON.stringify(info,null,2)}\n`),
    'app.js':BASELINE_HASHES['app.js'],
    'guidance.js':BASELINE_HASHES['guidance.js'],
    'vfx.js':BASELINE_HASHES['vfx.js'],
    'styles.css':BASELINE_HASHES['styles.css'],
    'vfx.css':BASELINE_HASHES['vfx.css']
  };
  return {
    schema:'poemfight-5.18-original-baseline-lock/v1',
    edition:'original',
    sourceHashes:BASELINE_HASHES,
    fixture:{
      path:'web-5.18-shared/tests/fixtures/web-5.12-game-data.json',
      sha256:sha256(fixtureContent),
      gameplayDataHash:info.gameplayDataHash,
      counts:data.counts
    },
    buildInfo:{
      mechanismHash:info.mechanismHash,
      gameplayDataHash:info.gameplayDataHash,
      activeConfigHash:info.activeConfigHash,
      protocol:info.protocol
    },
    storage:ORIGINAL_STORAGE,
    approvedNumericPaths:[],
    generatedOutputHashes,
    approvedTransforms:{
      'game-data.js':['STORAGE_KEY: poemfight:5.18:original:pool:v1'],
      'engine.js':['build getItem/setItem: poemfight:5.18:original:build:v1'],
      'netcode.js':['pre-game buildInfo comparison only','szy518o- room namespace only'],
      'index.html':['version display/build-info/art bootstrap only']
    },
    protectedNetFunctionHashes:Object.fromEntries(
      PROTECTED_NET_FUNCTIONS.map(name=>[name,sha256(extractFunction(requireText(netcodeSourcePath),name))])
    )
  };
}

async function readText(file){ return fs.readFile(file,'utf8'); }
function requireText(file){
  // This helper is used only after the asynchronous baseline hash check has ensured the file exists.
  // Keeping extraction local makes the lock's protected-function hashes explicit and reproducible.
  const bytes=requireTextCache.get(file);
  if(bytes===undefined) throw new Error(`内部错误：未缓存 ${file}`);
  return bytes;
}
const requireTextCache=new Map();

async function verifyBaseline(){
  for(const [relative,expected] of Object.entries(BASELINE_HASHES)){
    const absolute=relative.includes('/')?path.join(ROOT_DIR,relative):path.join(BASELINE_DIR,relative);
    const source=await readText(absolute);
    requireTextCache.set(absolute,source);
    const actual=sha256(source);
    if(actual!==expected) throw new Error(`冻结母本哈希不匹配：${relative}\n期望 ${expected}\n实际 ${actual}`);
  }
}

async function writeArtifact(absolute,content){
  await fs.mkdir(path.dirname(absolute),{recursive:true});
  await fs.writeFile(absolute,content,'utf8');
}

async function ensureFixture(data, bootstrap){
  const fixtureContent=`${JSON.stringify(data,null,2)}\n`;
  const expectedLock=makeBaselineLock(data,fixtureContent);
  if(bootstrap){
    await writeArtifact(FIXTURE_PATH,fixtureContent);
    await writeArtifact(LOCK_PATH,`${JSON.stringify(expectedLock,null,2)}\n`);
    return {fixtureContent,lock:expectedLock};
  }
  let fixtureContentOnDisk, lock;
  try{
    fixtureContentOnDisk=await readText(FIXTURE_PATH);
    lock=JSON.parse(await readText(LOCK_PATH));
  }catch(error){
    throw new Error('缺少冻结 fixture / 母本锁。首次运行请使用：node tools/build-web-518.mjs --bootstrap-fixture');
  }
  if(sha256(fixtureContentOnDisk)!==expectedLock.fixture.sha256) throw new Error('5.12 fixture 哈希不匹配；拒绝以漂移数据构建。');
  if(canonicalJson(JSON.parse(fixtureContentOnDisk))!==canonicalJson(data)) throw new Error('5.12 fixture 内容不等于冻结母本。');
  if(canonicalJson(lock)!==canonicalJson(expectedLock)) throw new Error('母本锁文件与冻结来源不一致；拒绝继续构建。');
  return {fixtureContent:fixtureContentOnDisk,lock};
}

async function copyBaselineTo(targetDir,relative){
  await writeArtifact(path.join(targetDir,relative),await readText(path.join(BASELINE_DIR,relative)));
}

async function copyBaseline(relative){ return copyBaselineTo(ORIGINAL_DIR,relative); }

export async function buildOriginal({bootstrapFixture=false}={}){
  await verifyBaseline();
  const baselineGameData=await readText(path.join(BASELINE_DIR,'game-data.js'));
  const data=browserDataFromSource(baselineGameData,path.join(BASELINE_DIR,'game-data.js'));
  const {lock}=await ensureFixture(data,bootstrapFixture);
  const info=makeOriginalBuildInfo(data);

  await writeArtifact(path.join(ORIGINAL_DIR,'game-data.js'),transformOriginalGameData(baselineGameData));
  await writeArtifact(path.join(ORIGINAL_DIR,'engine.js'),transformOriginalEngine(await readText(path.join(BASELINE_DIR,'engine.js'))));
  await writeArtifact(path.join(ORIGINAL_DIR,'netcode.js'),transformOriginalNetcode(await readText(path.join(BASELINE_DIR,'netcode.js'))));
  await writeArtifact(path.join(ORIGINAL_DIR,'index.html'),transformOriginalIndex(await readText(path.join(BASELINE_DIR,'index.html'))));
  await writeArtifact(path.join(ORIGINAL_DIR,'build-info.js'),buildInfoScript(info));
  await writeArtifact(path.join(ORIGINAL_DIR,'build-info.json'),`${JSON.stringify(info,null,2)}\n`);

  for(const relative of ['app.js','guidance.js','vfx.js','styles.css','vfx.css']) await copyBaseline(relative);
  for(const relative of ['tests/test-helpers.mjs','tests/rules-parity.test.mjs','tests/guidance.test.mjs']) await copyBaseline(relative);

  return Object.freeze({
    edition:'original',
    output:ORIGINAL_DIR,
    fixture:FIXTURE_PATH,
    lock:LOCK_PATH,
    buildInfo:info,
    baselineHashes:BASELINE_HASHES,
    protectedNetFunctionHashes:lock.protectedNetFunctionHashes
  });
}

function makeBalancedLock({profile,originalFixtureContent,balancedFixtureContent,balancedData,info,sources}){
  const baselineNetcodePath=path.join(BASELINE_DIR,'netcode.js');
  const generatedOutputHashes={
    'game-data.js':sha256(sources.gameData),
    'engine.js':sha256(sources.engine),
    'netcode.js':sha256(sources.netcode),
    'index.html':sha256(sources.index),
    'build-info.js':sha256(sources.buildInfo),
    'build-info.json':sha256(sources.buildInfoJson),
    'app.js':BASELINE_HASHES['app.js'],
    'guidance.js':BASELINE_HASHES['guidance.js'],
    'vfx.js':BASELINE_HASHES['vfx.js'],
    'styles.css':BASELINE_HASHES['styles.css'],
    'vfx.css':BASELINE_HASHES['vfx.css']
  };
  const numericTargets=[...profile.systemChanges,...profile.heroChanges,...profile.poolNumericChanges].map(change=>change.target);
  return {
    schema:'poemfight-5.18-balanced-lock/v1',
    edition:'balanced',
    sourceHashes:BASELINE_HASHES,
    profile:{
      path:path.relative(ROOT_DIR,BALANCED_PROFILE_PATH).replaceAll('\\','/'),
      payloadSha256:profile.selfCheck.payloadSha256,
      shapeHash:profile.shapeHash,
      sourceDiffSha256:profile.source.diffSha256,
      counts:profile.selfCheck.counts,
      numericTargetListSha256:sha256(stableProfileJson(numericTargets))
    },
    originalFixture:{
      path:path.relative(ROOT_DIR,FIXTURE_PATH).replaceAll('\\','/'),
      sha256:sha256(originalFixtureContent)
    },
    balancedFixture:{
      path:path.relative(ROOT_DIR,BALANCED_FIXTURE_PATH).replaceAll('\\','/'),
      sha256:sha256(balancedFixtureContent),
      gameplayDataHash:info.gameplayDataHash,
      nonNumericPoolsShapeHash:nonNumericShapeHash(balancedData.pools),
      counts:balancedData.counts
    },
    buildInfo:{
      mechanismHash:info.mechanismHash,
      gameplayDataHash:info.gameplayDataHash,
      activeConfigHash:info.activeConfigHash,
      protocol:info.protocol,
      profilePayloadSha256:info.profilePayloadSha256
    },
    storage:BALANCED_STORAGE,
    generatedOutputHashes,
    approvedNumericPaths:numericTargets,
    protectedNetFunctionHashes:Object.fromEntries(
      PROTECTED_NET_FUNCTIONS.map(name=>[name,sha256(extractFunction(requireText(baselineNetcodePath),name))])
    )
  };
}

async function ensureBalancedFixtureAndLock({profile,originalFixtureContent,balancedFixtureContent,balancedData,info,sources,bootstrapBalancedLock}){
  const expectedLock=makeBalancedLock({profile,originalFixtureContent,balancedFixtureContent,balancedData,info,sources});
  if(bootstrapBalancedLock){
    await writeArtifact(BALANCED_FIXTURE_PATH,balancedFixtureContent);
    await writeArtifact(BALANCED_LOCK_PATH,`${JSON.stringify(expectedLock,null,2)}\n`);
    return expectedLock;
  }
  let fixtureContentOnDisk, lock;
  try{
    fixtureContentOnDisk=await readText(BALANCED_FIXTURE_PATH);
    lock=JSON.parse(await readText(BALANCED_LOCK_PATH));
  }catch(error){
    throw new Error('缺少 Balanced fixture / 锁。首次运行请使用：node tools/build-web-518.mjs --edition=balanced --bootstrap-balanced-lock');
  }
  if(sha256(fixtureContentOnDisk)!==expectedLock.balancedFixture.sha256) throw new Error('Balanced fixture hash 不匹配；拒绝以漂移数据构建。');
  if(canonicalJson(JSON.parse(fixtureContentOnDisk))!==canonicalJson(balancedData)) throw new Error('Balanced fixture 内容不等于冻结 Original fixture + profile。');
  if(canonicalJson(lock)!==canonicalJson(expectedLock)) throw new Error('Balanced 锁与冻结 profile / 源码不一致；拒绝继续构建。');
  return lock;
}

export async function buildBalanced({bootstrapFixture=false,bootstrapBalancedLock=false}={}){
  await verifyBaseline();
  const baselineGameData=await readText(path.join(BASELINE_DIR,'game-data.js'));
  const baselineEngine=await readText(path.join(BASELINE_DIR,'engine.js'));
  const baselineNetcode=await readText(path.join(BASELINE_DIR,'netcode.js'));
  const baselineIndex=await readText(path.join(BASELINE_DIR,'index.html'));
  const baselineData=browserDataFromSource(baselineGameData,path.join(BASELINE_DIR,'game-data.js'));
  const {fixtureContent:originalFixtureContent}=await ensureFixture(baselineData,bootstrapFixture);
  const originalFixture=JSON.parse(originalFixtureContent);
  const profile=await loadBalancedProfile();
  const expectedBalancedPools=assertBalancedProfileAgainstPools(profile,originalFixture.pools);

  const sources={
    gameData:transformBalancedGameData(baselineGameData,profile),
    engine:transformBalancedEngine(baselineEngine,profile),
    netcode:transformBalancedNetcode(baselineNetcode),
    index:transformBalancedIndex(baselineIndex)
  };
  const balancedData=browserDataFromSource(sources.gameData,path.join(BALANCED_DIR,'game-data.js'));
  requireCondition(canonicalJson(balancedData.pools)===canonicalJson(expectedBalancedPools),'Balanced game-data.js 未精确编译冻结 profile。');
  requireCondition(nonNumericShapeHash(balancedData.pools)===profile.shapeHash,'Balanced game-data.js 改变了 POOLS 非数值结构。');
  const info=makeBalancedBuildInfo(balancedData,profile);
  sources.buildInfo=buildInfoScript(info);
  sources.buildInfoJson=`${JSON.stringify(info,null,2)}\n`;
  const balancedFixtureContent=`${JSON.stringify(balancedData,null,2)}\n`;
  const lock=await ensureBalancedFixtureAndLock({profile,originalFixtureContent,balancedFixtureContent,balancedData,info,sources,bootstrapBalancedLock});

  await writeArtifact(path.join(BALANCED_DIR,'game-data.js'),sources.gameData);
  await writeArtifact(path.join(BALANCED_DIR,'engine.js'),sources.engine);
  await writeArtifact(path.join(BALANCED_DIR,'netcode.js'),sources.netcode);
  await writeArtifact(path.join(BALANCED_DIR,'index.html'),sources.index);
  await writeArtifact(path.join(BALANCED_DIR,'build-info.js'),sources.buildInfo);
  await writeArtifact(path.join(BALANCED_DIR,'build-info.json'),sources.buildInfoJson);
  for(const relative of ['app.js','guidance.js','vfx.js','styles.css','vfx.css']) await copyBaselineTo(BALANCED_DIR,relative);
  for(const relative of ['tests/test-helpers.mjs','tests/guidance.test.mjs']) await copyBaselineTo(BALANCED_DIR,relative);

  return Object.freeze({
    edition:'balanced',
    output:BALANCED_DIR,
    fixture:BALANCED_FIXTURE_PATH,
    lock:BALANCED_LOCK_PATH,
    profile:profile.selfCheck.payloadSha256,
    numericChangeCount:181,
    buildInfo:info,
    baselineHashes:BASELINE_HASHES,
    protectedNetFunctionHashes:lock.protectedNetFunctionHashes
  });
}

async function main(){
  const args=process.argv.slice(2);
  const allowed=new Set(['--bootstrap-fixture','--bootstrap-balanced-lock']);
  let edition='all';
  const unknown=[];
  for(const arg of args){
    if(arg.startsWith('--edition=')) edition=arg.slice('--edition='.length);
    else if(!allowed.has(arg)) unknown.push(arg);
  }
  if(unknown.length) throw new Error(`不支持的参数：${unknown.join(', ')}`);
  if(!['original','balanced','all'].includes(edition)) throw new Error(`--edition 只能是 original、balanced 或 all：${edition}`);
  const bootstrapFixture=args.includes('--bootstrap-fixture');
  if(edition==='original'||edition==='all'){
    const result=await buildOriginal({bootstrapFixture});
    console.log(`5.18 Original deterministic build complete: ${path.relative(ROOT_DIR,result.output)}`);
    console.log(`fixture: ${path.relative(ROOT_DIR,result.fixture)} (${result.buildInfo.gameplayDataHash})`);
    console.log(`mechanism lock: ${result.buildInfo.mechanismHash}`);
  }
  if(edition==='balanced'||edition==='all'){
    const result=await buildBalanced({bootstrapFixture,bootstrapBalancedLock:args.includes('--bootstrap-balanced-lock')});
    console.log(`5.18 Balanced deterministic build complete: ${path.relative(ROOT_DIR,result.output)}`);
    console.log(`profile: ${result.profile} (${result.numericChangeCount} approved numeric changes)`);
    console.log(`fixture: ${path.relative(ROOT_DIR,result.fixture)} (${result.buildInfo.gameplayDataHash})`);
  }
}

if(path.resolve(process.argv[1]||'')===THIS_FILE){
  main().catch(error=>{
    console.error(`build-web-518 failed: ${error.message}`);
    process.exitCode=1;
  });
}
