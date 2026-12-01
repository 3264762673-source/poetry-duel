#!/usr/bin/env node
/**
 * Read-only final acceptance gate for the Poemfight 5.18 release.
 *
 * It deliberately does not call any renderer, PDF builder, ZIP builder, web
 * test, or browser.  It only inspects existing files and emits its reports in
 * this tool directory.  A failed check still writes the two reports and exits
 * non-zero, so it is suitable for a release pipeline's last read-only step.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import zlib from 'node:zlib';

const TOOL_ROOT=path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PROJECT=path.resolve(TOOL_ROOT,'../..');
const REPORT_DIR=path.join(TOOL_ROOT,'reports');
const EDITIONS=['original','balanced'];
const EXPECTED={cards:288,reference:10,trim:[2080,2880],bleed:[2272,3072],web:[650,900],a3Mm:[297,420],slots:12};

function parseArgs(argv){
  const args={projectRoot:DEFAULT_PROJECT,reportDir:REPORT_DIR,help:false};
  for(let i=0;i<argv.length;i+=1){
    const arg=argv[i];
    if(arg==='--project-root') args.projectRoot=path.resolve(argv[++i]);
    else if(arg==='--report-dir') args.reportDir=path.resolve(argv[++i]);
    else if(arg==='--help'||arg==='-h') args.help=true;
    else throw new Error(`未知参数：${arg}`);
  }
  return args;
}

function usage(){
  return `诗战 5.18 只读总验收\n\n  node tools/release-5.18/release-qa.mjs [--project-root <目录>] [--report-dir <目录>]\n\n它不会生成/渲染/打包，也不会执行网页测试；只做文件、元数据、静态语法、PDF 布局和 ZIP 清单验收。`;
}

function sha256(bytes){ return crypto.createHash('sha256').update(bytes).digest('hex'); }
function posix(relative){ return relative.split(path.sep).join('/'); }
function isObject(value){ return value!==null&&typeof value==='object'&&!Array.isArray(value); }
function safeZipPath(name){
  return typeof name==='string'&&name.length>0&&!name.includes('\\')&&!name.startsWith('/')&&!/^[A-Za-z]:/.test(name)&&!name.split('/').includes('..');
}
function pngSize(bytes){
  if(bytes.length<24||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.toString('ascii',12,16)!=='IHDR') throw new Error('not a PNG');
  return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
}
function webpSize(bytes){
  if(bytes.length<30||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP') throw new Error('not a WebP');
  const tag=bytes.toString('ascii',12,16);
  if(tag==='VP8X') return [1+bytes.readUIntLE(24,3),1+bytes.readUIntLE(27,3)];
  if(tag==='VP8L'){
    const value=bytes.readUInt32LE(21);
    return [(value&0x3fff)+1,((value>>14)&0x3fff)+1];
  }
  if(tag==='VP8 '){
    if(bytes[23]!==0x9d||bytes[24]!==0x01||bytes[25]!==0x2a) throw new Error('unrecognised VP8 frame');
    return [bytes.readUInt16LE(26)&0x3fff,bytes.readUInt16LE(28)&0x3fff];
  }
  throw new Error(`unsupported WebP chunk ${tag}`);
}
function equalPair(actual,expected){ return Array.isArray(actual)&&actual.length===2&&actual[0]===expected[0]&&actual[1]===expected[1]; }
async function exists(filename){ try{ await fs.access(filename); return true; }catch{ return false; } }
async function readJson(filename){ return JSON.parse(await fs.readFile(filename,'utf8')); }
async function walk(root,filter=()=>true){
  const result=[];
  async function visit(current){
    let children;
    try{ children=await fs.readdir(current,{withFileTypes:true}); }catch(error){ if(error.code==='ENOENT') return; throw error; }
    for(const child of children){
      const item=path.join(current,child.name);
      if(child.isDirectory()) await visit(item);
      else if(child.isFile()&&filter(item)) result.push(item);
    }
  }
  await visit(root); return result.sort((a,b)=>a.localeCompare(b));
}
function makeGate(){
  const checks=[];
  function check(id,label,fn){ checks.push({id,label,fn}); }
  async function run(context){
    const results=[];
    for(const entry of checks){
      const started=Date.now();
      try{
        const detail=await entry.fn(context);
        results.push({id:entry.id,label:entry.label,status:'pass',durationMs:Date.now()-started,detail:detail??null});
      }catch(error){
        results.push({id:entry.id,label:entry.label,status:'fail',durationMs:Date.now()-started,error:error.stack||error.message||String(error)});
      }
    }
    return results;
  }
  return {check,run};
}
function requireFile(filename,label){
  return exists(filename).then(found=>{ if(!found) throw new Error(`${label}缺失：${filename}`); return filename; });
}
function unique(values){ return new Set(values).size===values.length; }
function sample(items,count=3){ if(items.length<=count) return items; return [...items.slice(0,Math.ceil(count/2)),...items.slice(-Math.floor(count/2))]; }

function staticNodeCheck(filename){
  const node=process.execPath;
  const result=spawnSync(node,['--check',filename],{encoding:'utf8'});
  if(result.status!==0) throw new Error(`node --check 失败：${filename}\n${result.stderr||result.stdout}`);
}

const EFFECT_DISPLAY=Object.freeze({
  attack:{label:'攻击',action:value=>`造成 ${value} 点伤害`,reminder:'先甲 → 牌库 → 手牌'},
  defense:{label:'护甲',action:value=>`获得 ${value} 点护甲`,reminder:'不超过护甲上限；杜甫绝艺先加值'},
  draw:{label:'抽',action:value=>`抽 ${value} 张`,reminder:'手牌满时停止'},
  pierce:{label:'破军',action:value=>`削减对方牌库 ${value} 张`,reminder:'无视护甲；不伤手牌'},
  mend:{label:'归卷',action:value=>`将己方最早的 ${value} 张墓牌置于牌库底`,reminder:'不含本次刚打出的牌'},
  seek:{label:'寻句',action:value=>`从己方牌库寻找本诗牌，至多 ${value} 张加入手牌`,reminder:'按牌库顺序；手牌满时停止；贾岛绝艺先加值'},
  chainatk:{label:'势',action:value=>`造成“本次连携张数 × ${value}”点伤害`,reminder:'伤害仍按先甲 → 牌库 → 手牌'},
  shred:{label:'裂甲',action:value=>`令对方失去 ${value} 点护甲`,reminder:'只减护甲；不足则减至 0'},
});
function cardKey(card){ return `${card.poet}|${card.poem}|${card.lineNo}`; }
function semanticOp(op){ return {type:op?.type,label:op?.label,value:op?.value}; }
function normalizedPassive(card){
  const passive=card.passive||{};
  return {
    name:passive.name,
    text:card.poet==='高适'?String(passive.text||'').replace(/(追加破军)\s*\d+/,'$1#'):passive.text,
  };
}
function logicalCard(card){
  return {
    moduleId:card.moduleId,poet:card.poet,poem:card.poem,poemIndex:card.poemIndex,
    lineNo:card.lineNo,maxLine:card.maxLine,role:card.role,verse:card.verse,color:card.color,
    accept:card.accept,extraAccept:card.extraAccept,tags:card.tags,
    effect:{type:card.effect?.type,label:card.effect?.label,value:card.effect?.value,reminder:card.effect?.reminder},
    full:{name:card.full?.name,ops:(card.full?.ops||[]).map(semanticOp)},
    resonance:card.resonance?{tag:card.resonance.tag,ops:(card.resonance.ops||[]).map(semanticOp)}:null,
    passive:normalizedPassive(card),
  };
}
function validateDerivedDisplay(card,edition,gaoPierce){
  const errors=[]; const effect=card.effect||{}; const meta=EFFECT_DISPLAY[effect.type];
  if(!meta) errors.push(`${card.cardId} 未知句效 ${effect.type}`);
  else {
    if(effect.label!==meta.label) errors.push(`${card.cardId} 句效标签不是 ${meta.label}`);
    if(effect.keyword!==`${meta.label} ${effect.value}`) errors.push(`${card.cardId} effect.keyword 未由 value 正确派生`);
    if(effect.action!==meta.action(effect.value)) errors.push(`${card.cardId} effect.action 未由 value 正确派生`);
    if(effect.reminder!==meta.reminder) errors.push(`${card.cardId} effect.reminder 漂移`);
  }
  for(const [group,ops] of [['full',card.full?.ops||[]],['resonance',card.resonance?.ops||[]]]){
    for(const [index,op] of ops.entries()) if(op.text!==`${op.label}${op.value}`) errors.push(`${card.cardId} ${group}.ops.${index}.text 未由 value 正确派生`);
  }
  if(card.poet==='高适'){
    const found=/(?:追加破军)\s*(\d+)/.exec(String(card.passive?.text||''));
    if(!found||Number(found[1])!==gaoPierce) errors.push(`${card.cardId} ${edition} 高适绝艺应显示破军${gaoPierce}`);
  }
  return errors;
}
function deepDiff(left,right,at='',out=[]){
  if(typeof left!==typeof right||Array.isArray(left)!==Array.isArray(right)||left===null||right===null){
    if(left!==right) out.push({path:at,old:left,next:right});
    return out;
  }
  if(typeof left!=='object') { if(left!==right) out.push({path:at,old:left,next:right}); return out; }
  const keys=new Set([...Object.keys(left),...Object.keys(right)]);
  for(const key of [...keys].sort()) deepDiff(left[key],right[key],at?`${at}.${key}`:key,out);
  return out;
}
function allowedNumericChanges(profile){
  const allowed=new Map();
  for(const entry of profile.poolNumericChanges||[]){
    const base=`${entry.poet}|${entry.poem}`;
    let match=/\.cards\[(\d+)\]\.value$/.exec(entry.target||'');
    if(match) allowed.set(`${base}|${Number(match[1])+1}|effect.value`,entry);
    match=/\.full\.ops\[(\d+)\]\.value$/.exec(entry.target||'');
    if(match) allowed.set(`${base}|*|full.ops.${Number(match[1])}.value`,entry);
    match=/\.full\.resonanceOps\[(\d+)\]\.value$/.exec(entry.target||'');
    if(match) allowed.set(`${base}|*|resonance.ops.${Number(match[1])}.value`,entry);
  }
  return allowed;
}
function verifyLogicalDifference(original,balanced,profile){
  const byKey=new Map(original.map(card=>[cardKey(card),card]));
  if(byKey.size!==original.length) throw new Error('Original 逻辑卡定位键不唯一');
  const allowed=allowedNumericChanges(profile);
  const seen=new Set(); const errors=[]; let numeric=0;
  const gaoChange=(profile.systemChanges||[]).filter(entry=>String(entry.target||'').includes('高适')&&entry.old===2&&entry.next===1);
  if(gaoChange.length!==1) errors.push('批准 profile 未唯一声明高适绝艺 2→1');
  for(const card of original) errors.push(...validateDerivedDisplay(card,'original',2));
  for(const card of balanced){
    const key=cardKey(card); const source=byKey.get(key);
    if(!source){ errors.push(`B 存在 O 没有的逻辑卡：${key}`); continue; }
    seen.add(key); errors.push(...validateDerivedDisplay(card,'balanced',1));
    for(const change of deepDiff(logicalCard(source),logicalCard(card))){
      if(typeof change.old!=='number'||typeof change.next!=='number') { errors.push(`${card.moduleId} 非数值字段变更 ${change.path}`); continue; }
      const prefix=`${card.poet}|${card.poem}|`;
      const permitted=allowed.get(`${prefix}${card.lineNo}|${change.path}`)||allowed.get(`${prefix}*|${change.path}`);
      if(!permitted||permitted.old!==change.old||permitted.next!==change.next) errors.push(`${card.moduleId} 非白名单数值 ${change.path}: ${change.old}→${change.next}`);
      else { numeric+=1; seen.add(`used:${permitted.target}`); }
    }
  }
  for(const card of original) if(!seen.has(cardKey(card))) errors.push(`O 卡在 B 中缺失：${cardKey(card)}`);
  const unused=[...allowed.values()].filter(entry=>!seen.has(`used:${entry.target}`));
  if(unused.length) errors.push(`白名单数值未被 B 卡面消费：${unused.map(entry=>entry.target).join('；')}`);
  if(errors.length) throw new Error(errors.slice(0,30).join('\n')+(errors.length>30?`\n…另有 ${errors.length-30} 项` : ''));
  return {numericChanges:numeric,whitelistedPoolChanges:allowed.size};
}

function snapshotModel(snapshot){
  if(!snapshot||typeof snapshot!=='object'||!snapshot.rules||!Array.isArray(snapshot.heroes)) throw new Error('production manifest 缺少 source.modeledSnapshot rules/heroes');
  const heroes={};
  for(const group of snapshot.heroes){
    if(!group?.poet||!Array.isArray(group.heroes)) throw new Error('modeledSnapshot.heroes 结构错误');
    heroes[group.poet]={};
    for(const hero of group.heroes){
      if(!hero?.id||!hero.base) throw new Error(`modeledSnapshot ${group.poet} 英雄结构错误`);
      if(heroes[group.poet][hero.id]) throw new Error(`modeledSnapshot 重复英雄 ${group.poet}/${hero.id}`);
      heroes[group.poet][hero.id]={name:hero.name,base:hero.base};
    }
  }
  return {rules:snapshot.rules,heroes};
}
function expectedSnapshotChanges(profile){
  const allowed=new Map();
  const add=(path,entry)=>{
    const prior=allowed.get(path);
    if(prior&&(prior.old!==entry.old||prior.next!==entry.next)) throw new Error(`批准 profile 对快照路径有冲突：${path}`);
    allowed.set(path,entry);
  };
  for(const entry of profile.systemChanges||[]){
    const target=String(entry.target||''); let path=null;
    if(target.includes('MIN_POEMS')||target.includes('rules.minPoems')) path='rules.minPoems';
    else if(target.includes('ARMOR_CAP')) path='rules.armorCap';
    else if(target.includes('HERO_POINTS')) path='rules.heroPoints';
    else if(target.includes('高适')) path='rules.passives.高适.pierceValue';
    else {
      const match=/STAT_META\.([^.]+)\.([^.]+)$/.exec(target);
      if(match) path=`rules.statMeta.${match[1]}.${match[2]}`;
    }
    if(!path) throw new Error(`无法映射 systemChanges 到 modeledSnapshot：${target}`);
    add(path,entry);
  }
  for(const entry of profile.heroChanges||[]){
    const match=/\.base\.([^.]+)$/.exec(String(entry.target||''));
    if(!match||!entry.poet||!entry.heroId) throw new Error(`无法映射 heroChanges 到 modeledSnapshot：${entry.target}`);
    add(`heroes.${entry.poet}.${entry.heroId}.base.${match[1]}`,entry);
  }
  return allowed;
}
function verifyModeledSnapshots(originalManifest,balancedManifest,profile){
  const original=snapshotModel(originalManifest.source?.modeledSnapshot);
  const balanced=snapshotModel(balancedManifest.source?.modeledSnapshot);
  const allowed=expectedSnapshotChanges(profile); const used=new Set(); const errors=[];
  for(const change of deepDiff(original,balanced)){
    const entry=allowed.get(change.path);
    if(typeof change.old!=='number'||typeof change.next!=='number') errors.push(`modeledSnapshot 非数值变化 ${change.path}`);
    else if(!entry||entry.old!==change.old||entry.next!==change.next) errors.push(`modeledSnapshot 非白名单数值 ${change.path}: ${change.old}→${change.next}`);
    else used.add(change.path);
  }
  const unused=[...allowed.keys()].filter(path=>!used.has(path));
  if(unused.length) errors.push(`modeledSnapshot 未消费批准系统/英雄变化：${unused.join('；')}`);
  const approved=balancedManifest.source?.profile?.approvedLock||balancedManifest.profile?.approvedLock;
  if(approved?.payloadSha256!=='bb39bb575f8fdc9e0ee0a5422eaa90633be539fc1f2da5dc8a48181dba6faa52') errors.push('B manifest approvedLock.payloadSha256 不匹配');
  if(approved?.shapeHash!==profile.shapeHash) errors.push('B manifest approvedLock.shapeHash 不匹配');
  if(approved?.counts?.totalChanges!==181) errors.push('B manifest approvedLock 未锁定 181 项');
  if(errors.length) throw new Error(errors.slice(0,30).join('\n')+(errors.length>30?`\n…另有 ${errors.length-30} 项` : ''));
  return {uniqueSystemHeroChanges:allowed.size,systemChanges:profile.systemChanges?.length||0,heroChanges:profile.heroChanges?.length||0};
}

async function cardInventory(root,edition){
  const manifestPath=path.join(root,'manifest.json');
  await requireFile(manifestPath,`${edition} 卡图 manifest`);
  const manifest=await readJson(manifestPath);
  const cards=manifest.cards;
  if(!Array.isArray(cards)||cards.length!==EXPECTED.cards) throw new Error(`${edition} manifest.cards 必须为 ${EXPECTED.cards}，实际 ${Array.isArray(cards)?cards.length:'非数组'}`);
  const ids=cards.map(card=>card.cardId);
  if(ids.some(id=>typeof id!=='string'||!id)) throw new Error(`${edition} manifest 含空 cardId`);
  if(!unique(ids)) throw new Error(`${edition} manifest cardId 不唯一`);
  const prefix=edition==='original'?'P518O-':'P518B-';
  if(ids.some(id=>!id.startsWith(prefix))) throw new Error(`${edition} cardId 前缀不一致（应为 ${prefix}）`);
  const expectedPoets=['李白','杜甫','王维','白居易','贾岛','高适'];
  const poets=[...new Set(cards.map(card=>card.poet))].sort();
  if(JSON.stringify(poets)!==JSON.stringify([...expectedPoets].sort())) throw new Error(`${edition} 诗人集合错误：${poets.join('、')}`);
  if(cards.some(card=>card.poet==='李清照'||card.poet==='苏轼')) throw new Error(`${edition} 仍含已移除的宋代诗人`);
  const modules=new Map();
  for(const card of cards){
    const key=`${card.poet}|${card.poem}`;
    if(!modules.has(key)) modules.set(key,[]);
    modules.get(key).push(card);
  }
  if(modules.size!==72) throw new Error(`${edition} 必须恰好为 72 首诗，实际 ${modules.size}`);
  for(const [moduleId,moduleCards] of modules){
    const lines=moduleCards.map(card=>card.lineNo).sort((a,b)=>a-b);
    if(moduleCards.length!==4||lines.join(',')!=='1,2,3,4') throw new Error(`${edition} ${moduleId} 不是完整 1—4 句`);
  }
  const dirs={trim:path.join(root,'card-fronts','print-32px-mm'),bleed:path.join(root,'card-fronts','bleed-3mm'),web:path.join(root,'card-fronts','web')};
  const specs=[['trim',dirs.trim,'.png',EXPECTED.trim,pngSize],['bleed',dirs.bleed,'.png',EXPECTED.bleed,pngSize],['web',dirs.web,'.webp',EXPECTED.web,webpSize]];
  const fileSets={};
  for(const [kind,directory,extension,size,reader] of specs){
    if(!await exists(directory)) throw new Error(`${edition} 缺少 ${kind} 目录：${directory}`);
    const files=await walk(directory,file=>path.extname(file).toLowerCase()===extension);
    if(files.length!==EXPECTED.cards) throw new Error(`${edition} ${kind} 数量必须为 ${EXPECTED.cards}，实际 ${files.length}`);
    const bases=files.map(file=>path.basename(file,path.extname(file)));
    if(!unique(bases)) throw new Error(`${edition} ${kind} 文件名 cardId 不唯一`);
    const missing=ids.filter(id=>!bases.includes(id));
    const extra=bases.filter(id=>!ids.includes(id));
    if(missing.length||extra.length) throw new Error(`${edition} ${kind} 与 manifest cardId 不一致；缺 ${missing.slice(0,5).join(',')}；多 ${extra.slice(0,5).join(',')}`);
    for(const filename of sample(files)){
      const actual=reader(await fs.readFile(filename));
      if(!equalPair(actual,size)) throw new Error(`${edition} ${kind} 尺寸错误 ${filename}：${actual.join('x')}（应为 ${size.join('x')}）`);
    }
    fileSets[kind]=files;
  }
  for(const card of cards){
    const qa=card.render?.textQa;
    if(!Array.isArray(qa)||!qa.some(item=>item.field==='draftSeal'&&String(item.text).includes('DRAFT')&&String(item.text).includes('样张'))) throw new Error(`${edition} ${card.cardId} 缺少 DRAFT / 样张 manifest 文字标记`);
  }
  const referenceDir=path.join(root,'reference-cards');
  const references=await walk(referenceDir,file=>path.extname(file).toLowerCase()==='.png');
  if(references.length!==EXPECTED.reference) throw new Error(`${edition} 参考卡必须恰好 ${EXPECTED.reference} 张，实际 ${references.length}：${referenceDir}`);
  for(const filename of references){ if(!equalPair(pngSize(await fs.readFile(filename)),EXPECTED.bleed)) throw new Error(`${edition} 参考卡尺寸错误：${filename}`); }
  const backFiles=(await walk(root,file=>path.extname(file).toLowerCase()==='.png'&&/back/i.test(path.basename(file)))).filter(file=>!file.startsWith(referenceDir));
  if(backFiles.length!==1) throw new Error(`${edition} 卡背必须恰好 1 张（文件名应含 back），实际 ${backFiles.length}`);
  if(!equalPair(pngSize(await fs.readFile(backFiles[0])),EXPECTED.bleed)) throw new Error(`${edition} 卡背尺寸错误：${backFiles[0]}`);
  const cleanRoot=path.join(root,'clean-art');
  const clean=await walk(cleanRoot,file=>path.extname(file).toLowerCase()==='.webp');
  const masters=clean.filter(file=>path.basename(file).toLowerCase()==='master.webp');
  const slices=clean.filter(file=>/^0[1-4]\.webp$/i.test(path.basename(file)));
  if(clean.length!==360||masters.length!==72||slices.length!==288) throw new Error(`${edition} clean-art 必须为 72 master + 288 四切片，实际 ${masters.length} + ${slices.length}（总 ${clean.length}）`);
  for(const filename of masters){ if(!equalPair(webpSize(await fs.readFile(filename)),[8320,2880])) throw new Error(`${edition} clean-art 母卷尺寸错误：${filename}`); }
  for(const filename of slices){ if(!equalPair(webpSize(await fs.readFile(filename)),EXPECTED.trim)) throw new Error(`${edition} clean-art 四切片尺寸错误：${filename}`); }
  return {root,manifest,cards,ids,files:fileSets,references,back:backFiles[0],cleanArt:{masters:masters.length,slices:slices.length}};
}

function pythonPdfInspect(pdf){
  const script="import json,sys\nfrom pypdf import PdfReader\nr=PdfReader(sys.argv[1])\nprint(json.dumps({'pages':len(r.pages),'boxes':[[float(p.mediabox.width),float(p.mediabox.height)] for p in r.pages]}))";
  const candidates=process.env.PYTHON?[process.env.PYTHON,'python','py']:['python','py'];
  for(const candidate of candidates){
    const args=candidate==='py'?['-3','-c',script,pdf]:['-c',script,pdf];
    const result=spawnSync(candidate,args,{encoding:'utf8'});
    if(result.status===0) return JSON.parse(result.stdout);
  }
  throw new Error('无法以 pypdf 只读检查 PDF；请设置 PYTHON 为包含 pypdf 的解释器。');
}
async function printInventory(project,edition){
  const root=path.join(project,'outputs','print-5.18',edition);
  const layoutPath=path.join(root,`poemfight-5.18-${edition}-print-layout.json`);
  await requireFile(layoutPath,`${edition} 印刷 layout`);
  const layout=await readJson(layoutPath);
  if(layout.schema!=='poemfight-print-5.18-layout/v1'||layout.edition!==edition) throw new Error(`${edition} layout schema/edition 错误`);
  const paper=layout.paper||{}, grid=layout.grid||{}, duplex=layout.duplex||{}, outputs=layout.outputs||{};
  if(paper.widthMm!==EXPECTED.a3Mm[0]||paper.heightMm!==EXPECTED.a3Mm[1]) throw new Error(`${edition} layout 不是 A3 竖向`);
  if(grid.columns!==3||grid.rows!==4||grid.slotsPerPage!==EXPECTED.slots||grid.bleedMm?.join(',')!=='71,96'||grid.trimMm?.join(',')!=='65,90') throw new Error(`${edition} layout 网格/尺寸错误`);
  if(duplex.flip!=='long-edge'||JSON.stringify(duplex.backColumnOrder)!==JSON.stringify([2,1,0])||JSON.stringify(duplex.backRowOrder)!==JSON.stringify([0,1,2,3])) throw new Error(`${edition} layout 双面设置错误`);
  const fronts=layout.source?.fronts;
  const cardCount=Array.isArray(fronts)?fronts.filter(item=>item.role==='card').length:0;
  if(cardCount!==EXPECTED.cards||fronts.length!==EXPECTED.cards+EXPECTED.reference) throw new Error(`${edition} layout 卡面/参考卡数量错误：${cardCount}/${fronts?.length}`);
  const pages=Math.ceil(fronts.length/EXPECTED.slots);
  if(outputs.frontPages!==pages||outputs.backPages!==pages||outputs.placedImagesPerFace!==fronts.length) throw new Error(`${edition} layout 页数声明错误`);
  const expectedNames=[path.join(root,`poemfight-5.18-${edition}-fronts-a3.pdf`),path.join(root,`poemfight-5.18-${edition}-backs-a3.pdf`)];
  if(outputs.frontPdf&&path.resolve(outputs.frontPdf)!==path.resolve(expectedNames[0])) throw new Error(`${edition} 正面 PDF layout 路径错误`);
  if(outputs.backPdf&&path.resolve(outputs.backPdf)!==path.resolve(expectedNames[1])) throw new Error(`${edition} 背面 PDF layout 路径错误`);
  for(const filename of expectedNames){
    await requireFile(filename,`${edition} PDF`);
    const info=pythonPdfInspect(filename);
    if(info.pages!==pages) throw new Error(`${edition} PDF 页数错误：${filename} (${info.pages}，应为 ${pages})`);
    if(info.boxes.some(box=>Math.abs(box[0]-841.8898)>.6||Math.abs(box[1]-1190.551)>.6)) throw new Error(`${edition} PDF 含非 A3 竖向页：${filename}`);
  }
  return {root,pages,pdf:expectedNames,layoutPath};
}

function number64(value,label){
  if(value>BigInt(Number.MAX_SAFE_INTEGER)) throw new Error(`ZIP ${label} 超出 JavaScript 安全整数范围`);
  return Number(value);
}
function zip64Extra(extra,{size,compressed,offset}){
  let cursor=0;
  while(cursor+4<=extra.length){
    const tag=extra.readUInt16LE(cursor),length=extra.readUInt16LE(cursor+2); cursor+=4;
    if(cursor+length>extra.length) throw new Error('ZIP extra field 损坏');
    if(tag===1){
      let at=cursor;
      const take=()=>{ if(at+8>cursor+length) throw new Error('ZIP64 extra field 不完整'); const value=number64(extra.readBigUInt64LE(at),'offset/size'); at+=8; return value; };
      if(size===0xffffffff) size=take();
      if(compressed===0xffffffff) compressed=take();
      if(offset===0xffffffff) offset=take();
      return {size,compressed,offset};
    }
    cursor+=length;
  }
  if(size===0xffffffff||compressed===0xffffffff||offset===0xffffffff) throw new Error('ZIP64 条目缺少必要 extra field');
  return {size,compressed,offset};
}
async function readAt(handle,length,position){
  const buffer=Buffer.alloc(length); const {bytesRead}=await handle.read(buffer,0,length,position);
  if(bytesRead!==length) throw new Error('ZIP 读取截断'); return buffer;
}
async function zipEntries(filename){
  // Read only the EOCD and central directory. This supports multi-GB ZIP64
  // delivery packages without loading image payloads into memory.
  const handle=await fs.open(filename,'r');
  try{
    const stat=await handle.stat(); const tailLength=Math.min(Number(stat.size),0x10016); const tailStart=Number(stat.size)-tailLength;
    const tail=await readAt(handle,tailLength,tailStart); const signature=Buffer.from([0x50,0x4b,0x05,0x06]); const end=tail.lastIndexOf(signature);
    if(end<0) throw new Error('不支持或损坏的 ZIP（未找到 EOCD）');
    let count=tail.readUInt16LE(end+10),directorySize=tail.readUInt32LE(end+12),directoryOffset=tail.readUInt32LE(end+16);
    if(count===0xffff||directorySize===0xffffffff||directoryOffset===0xffffffff){
      const locatorAt=tailStart+end-20; const locator=await readAt(handle,20,locatorAt);
      if(locator.readUInt32LE(0)!==0x07064b50) throw new Error('ZIP64 缺少 EOCD locator');
      const zip64At=number64(locator.readBigUInt64LE(8),'ZIP64 EOCD'); const record=await readAt(handle,56,zip64At);
      if(record.readUInt32LE(0)!==0x06064b50) throw new Error('ZIP64 EOCD 损坏');
      count=number64(record.readBigUInt64LE(32),'entry count'); directorySize=number64(record.readBigUInt64LE(40),'central directory size'); directoryOffset=number64(record.readBigUInt64LE(48),'central directory offset');
    }
    const directory=await readAt(handle,directorySize,directoryOffset); let cursor=0; const entries=[];
    for(let i=0;i<count;i+=1){
      if(cursor+46>directory.length||directory.readUInt32LE(cursor)!==0x02014b50) throw new Error('ZIP 中央目录损坏');
      let compressed=directory.readUInt32LE(cursor+20),size=directory.readUInt32LE(cursor+24),offset=directory.readUInt32LE(cursor+42);
      const method=directory.readUInt16LE(cursor+10),nameLen=directory.readUInt16LE(cursor+28),extraLen=directory.readUInt16LE(cursor+30),commentLen=directory.readUInt16LE(cursor+32);
      const next=cursor+46+nameLen+extraLen+commentLen; if(next>directory.length) throw new Error('ZIP 中央目录条目截断');
      const name=directory.toString('utf8',cursor+46,cursor+46+nameLen);
      ({size,compressed,offset}=zip64Extra(directory.subarray(cursor+46+nameLen,cursor+46+nameLen+extraLen),{size,compressed,offset}));
      entries.push({name,method,compressed,size,offset}); cursor=next;
    }
    return {handle,entries,bytes:Number(stat.size)};
  }catch(error){ await handle.close(); throw error; }
}
async function readZipEntry(handle,entry){
  const offset=entry.offset; const header=await readAt(handle,30,offset);
  if(header.readUInt32LE(0)!==0x04034b50) throw new Error(`ZIP local header 错误：${entry.name}`);
  const nameLen=header.readUInt16LE(26),extraLen=header.readUInt16LE(28);
  if(entry.compressed>16*1024**2) throw new Error(`拒绝为抽检读入超过 16 MiB 的 ZIP 条目：${entry.name}`);
  const payload=await readAt(handle,entry.compressed,offset+30+nameLen+extraLen);
  if(entry.method===0) return payload;
  if(entry.method===8) return zlib.inflateRawSync(payload);
  throw new Error(`不支持的 ZIP 压缩方法 ${entry.method}：${entry.name}`);
}
async function zipInventory(project){
  const zipRoot=path.join(project,'deliverables','5.18');
  const needed=[
    ['website','poemfight-5.18-website.zip'],
    ['all-card-images','poemfight-5.18-all-card-images.zip'],
    ['complete-delivery','poemfight-5.18-complete-delivery.zip'],
  ];
  const result=[];
  for(const [kind,name] of needed){
    const filename=path.join(zipRoot,name); await requireFile(filename,`${kind} ZIP`);
    const archive=await zipEntries(filename); const {handle,entries,bytes}=archive;
    try{
      const names=entries.map(item=>item.name);
      if(!unique(names)) throw new Error(`${name} 含重复归档路径`);
      if(names.some(item=>!safeZipPath(item))) throw new Error(`${name} 含不安全路径`);
      if(entries.some(item=>item.size>32*1024**3||(item.compressed>0&&item.size/item.compressed>5000))) throw new Error(`${name} 含可疑 ZIP bomb 条目`);
      const byName=new Map(entries.map(item=>[item.name,item]));
      for(const meta of ['DELIVERY_MANIFEST.json','SHA256SUMS']) if(!byName.has(meta)) throw new Error(`${name} 缺少 ${meta}`);
      const manifest=JSON.parse((await readZipEntry(handle,byName.get('DELIVERY_MANIFEST.json'))).toString('utf8'));
      if(manifest.schema!=='poemfight-delivery-5.18/v2'||manifest.kind!==kind||manifest.zip64!==true||!Array.isArray(manifest.files)||!manifest.files.length) throw new Error(`${name} DELIVERY_MANIFEST 格式错误`);
      const declared=new Map(manifest.files.map(item=>[item.path,item]));
      if(!unique(manifest.files.map(item=>item.path))||[...declared.keys()].some(item=>!byName.has(item))) throw new Error(`${name} DELIVERY_MANIFEST 与 ZIP 文件列表不一致`);
      const sums=(await readZipEntry(handle,byName.get('SHA256SUMS'))).toString('utf8').trim().split(/\r?\n/).filter(Boolean).map(line=>{const match=/^([a-f0-9]{64})  (.+)$/.exec(line); if(!match) throw new Error(`${name} SHA256SUMS 行格式错误`); return [match[2],match[1]];});
      if(sums.length!==manifest.files.length||sums.some(([entry,digest])=>declared.get(entry)?.sha256!==digest)) throw new Error(`${name} SHA256SUMS 与 DELIVERY_MANIFEST 不一致`);
      const sampleRecords=manifest.files.filter(record=>record.bytes<=16*1024**2).slice(0,2).concat(manifest.files.filter(record=>record.bytes<=16*1024**2).slice(-2));
      if(sampleRecords.length<2) throw new Error(`${name} 缺少可安全 SHA-256 抽检的小型条目`);
      for(const record of sampleRecords){ const entry=byName.get(record.path); const content=await readZipEntry(handle,entry); if(content.length!==record.bytes||sha256(content)!==record.sha256) throw new Error(`${name} 抽检 SHA-256 失败：${record.path}`); }
      const mustHave=kind==='website'
      ?['web-5.18-portal/index.html','web-5.18-original/index.html','web-5.18-balanced/index.html','web-5.18-shared/edition-5.18.css','assets/art_v4/manifest.json']
      :kind==='all-card-images'
        ?['cards-5.18-original/manifest.json','cards-5.18-balanced/manifest.json']
        :['web-5.18-portal/index.html','web-5.18-original/index.html','web-5.18-balanced/index.html','cards-5.18-original/manifest.json','cards-5.18-balanced/manifest.json','outputs/print-5.18/original/poemfight-5.18-original-fronts-a3.pdf','outputs/print-5.18/original/poemfight-5.18-original-backs-a3.pdf','outputs/print-5.18/balanced/poemfight-5.18-balanced-fronts-a3.pdf','outputs/print-5.18/balanced/poemfight-5.18-balanced-backs-a3.pdf'];
      for(const required of mustHave) if(!byName.has(required)) throw new Error(`${name} 缺少必需交付文件：${required}`);
      if(kind==='website'){
        const artWeb=names.filter(item=>/^assets\/art_v4\/poems\/.*\/web\/.*\.webp$/i.test(item));
        if(artWeb.length!==EXPECTED.cards) throw new Error(`${name} 网页图应为 ${EXPECTED.cards}，实际 ${artWeb.length}`);
        const runtimeScrolls=names.filter(item=>/^assets\/art_v4\/poems\/.*\/runtime\.webp$/i.test(item));
        if(runtimeScrolls.length!==72) throw new Error(`${name} 连续长卷 runtime.webp 应为 72，实际 ${runtimeScrolls.length}`);
      }
      result.push({kind,filename,entries:entries.length,bytes});
    }finally{ await handle.close(); }
  }
  return result;
}

async function writeReports(reportDir,report){
  await fs.mkdir(reportDir,{recursive:true});
  const jsonPath=path.join(reportDir,'release-report.json'); const mdPath=path.join(reportDir,'release-report.md');
  await fs.writeFile(jsonPath,`${JSON.stringify(report,null,2)}\n`,'utf8');
  const lines=[`# 诗战 5.18 总验收报告`,``,`- 时间：${report.generatedAt}` ,`- 项目：\`${report.projectRoot}\``,`- 结果：${report.passed?'PASS':'FAIL'}（${report.passedChecks}/${report.checks.length}）`,``, `| 验收项 | 结果 |`, `| --- | --- |`];
  for(const item of report.checks) lines.push(`| ${item.label} | ${item.status==='pass'?'PASS':'FAIL'} |`);
  const failures=report.checks.filter(item=>item.status==='fail');
  if(failures.length){ lines.push('', '## 失败详情', ''); for(const item of failures) lines.push(`### ${item.label}`, '', '```text', item.error, '```', ''); }
  lines.push('## 说明','','- 本工具不生成卡图、不渲染 PDF、不打包 ZIP，也不运行网页游戏测试。','- 图像仅读取文件头/manifest；ZIP 仅读取目录、清单并做少量 SHA-256 抽检。','');
  await fs.writeFile(mdPath,lines.join('\n'),'utf8'); return {jsonPath,mdPath};
}

async function main(){
  const args=parseArgs(process.argv.slice(2)); if(args.help){ console.log(usage()); return; }
  const project=path.resolve(args.projectRoot); const gate=makeGate(); const context={project,cardRoots:{},cards:{},prints:{}};
  gate.check('project-root','项目根目录存在',async()=>{ const stat=await fs.stat(project); if(!stat.isDirectory()) throw new Error(`不是目录：${project}`); return project; });
  gate.check('web-static','两版网页关键文件与既有测试可静态调用',async()=>{
    const required={
      'web-5.18-original':['index.html','app.js','engine.js','game-data.js','build-info.js'],
      'web-5.18-balanced':['index.html','app.js','engine.js','game-data.js','build-info.js'],
      'web-5.18-portal':['index.html','portal-data.js','portal.js','portal.css','tests/portal-edition.test.mjs','tests/downloads.test.mjs','tests/mobile-layout.test.mjs'],
      'web-5.18-shared':['edition-5.18.css','inkscroll-512-verse-adapter.js','tests/run-original-518.mjs','tests/run-balanced-518.mjs'],
    };
    const syntax=[];
    for(const [directory,files] of Object.entries(required)) for(const filename of files){ const target=path.join(project,directory,filename); await requireFile(target,`${directory}/${filename}`); if(target.endsWith('.js')||target.endsWith('.mjs')) { staticNodeCheck(target); syntax.push(posix(path.relative(project,target))); } }
    return {staticSyntaxChecked:syntax.length,testCommands:['node web-5.18-shared/tests/run-original-518.mjs','node web-5.18-shared/tests/run-balanced-518.mjs','node web-5.18-portal/tests/portal-edition.test.mjs','node web-5.18-portal/tests/downloads.test.mjs','node web-5.18-portal/tests/mobile-layout.test.mjs']};
  });
  for(const edition of EDITIONS) gate.check(`cards-${edition}`,`${edition==='original'?'原典':'衡制'}全卡、参考卡与卡背`,async()=>{
    const root=path.join(project,`cards-5.18-${edition}`); const inventory=await cardInventory(root,edition); context.cardRoots[edition]=root; context.cards[edition]=inventory;
    return {cards:inventory.cards.length,reference:inventory.references.length,back:path.relative(project,inventory.back),cleanArt:inventory.cleanArt};
  });
  gate.check('cards-cross-edition','O/B 同源字段，B 仅白名单数值',async()=>{
    const original=context.cards.original||await cardInventory(path.join(project,'cards-5.18-original'),'original');
    const balanced=context.cards.balanced||await cardInventory(path.join(project,'cards-5.18-balanced'),'balanced');
    const profile=await readJson(path.join(project,'docs','design-5.18','02_analysis','supporting','5.18-balanced-profile.json'));
    return {
      cards:verifyLogicalDifference(original.cards,balanced.cards,profile),
      modeledSnapshot:verifyModeledSnapshots(original.manifest,balanced.manifest,profile),
    };
  });
  for(const edition of EDITIONS) gate.check(`print-${edition}`,`${edition==='original'?'原典':'衡制'}两份 A3 PDF 与 layout`,async()=>{ const inventory=await printInventory(project,edition); context.prints[edition]=inventory; return {pages:inventory.pages,pdf:inventory.pdf.map(item=>path.relative(project,item))}; });
  gate.check('zip-delivery','三份 ZIP、manifest/SHA、安全路径与交付闭包',async()=>zipInventory(project));
  const checks=await gate.run(context); const passed=checks.every(item=>item.status==='pass');
  const report={schema:'poemfight-release-qa-5.18/v1',generatedAt:new Date().toISOString(),projectRoot:project,readOnly:true,passed,passedChecks:checks.filter(item=>item.status==='pass').length,checks};
  const outputs=await writeReports(args.reportDir,report); console.log(`${passed?'PASS':'FAIL'} 诗战 5.18 总验收：${report.passedChecks}/${checks.length}`); console.log(outputs.jsonPath); console.log(outputs.mdPath);
  if(!passed) process.exitCode=1;
}

main().catch(async error=>{ console.error(`[release-5.18] ${error.stack||error.message}`); process.exitCode=2; });
