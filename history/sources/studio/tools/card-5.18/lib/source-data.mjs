import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';

export const PROFILE_SCHEMA='poemfight-card-profile/v1';
export const EFFECT_ORDER=Object.freeze(['attack','defense','draw','pierce','mend','seek','chainatk','shred']);
export const CARD_ROLES=Object.freeze(['起','承','转','合']);
export const POET_CODES=Object.freeze({'李白':'LB','杜甫':'DF','王维':'WV','白居易':'BJY','贾岛':'JD','高适':'GS'});
export const EFFECT_TEXT=Object.freeze({
  attack:Object.freeze({label:'攻击',action:value=>`造成 ${value} 点伤害`,reminder:'先甲 → 牌库 → 手牌'}),
  defense:Object.freeze({label:'护甲',action:value=>`获得 ${value} 点护甲`,reminder:'不超过护甲上限；杜甫绝艺先加值'}),
  draw:Object.freeze({label:'抽',action:value=>`抽 ${value} 张`,reminder:'手牌满时停止'}),
  pierce:Object.freeze({label:'破军',action:value=>`削减对方牌库 ${value} 张`,reminder:'无视护甲；不伤手牌'}),
  mend:Object.freeze({label:'归卷',action:value=>`将己方最早的 ${value} 张墓牌置于牌库底`,reminder:'不含本次刚打出的牌'}),
  seek:Object.freeze({label:'寻句',action:value=>`从己方牌库寻找本诗牌，至多 ${value} 张加入手牌`,reminder:'按牌库顺序；手牌满时停止；贾岛绝艺先加值'}),
  chainatk:Object.freeze({label:'势',action:value=>`造成“本次连携张数 × ${value}”点伤害`,reminder:'伤害仍按先甲 → 牌库 → 手牌'}),
  shred:Object.freeze({label:'裂甲',action:value=>`令对方失去 ${value} 点护甲`,reminder:'只减护甲；不足则减至 0'}),
});

const DATA_PATH_RULES=Object.freeze([
  /^\/pools\/\d+\/heroes\/\d+\/base\/(?:initHand|drawPerTurn|maxPoems|handCap)$/,
  /^\/pools\/\d+\/poems\/\d+\/cards\/\d+\/value$/,
  /^\/pools\/\d+\/poems\/\d+\/full\/ops\/\d+\/value$/,
  /^\/pools\/\d+\/poems\/\d+\/full\/resonanceOps\/\d+\/value$/,
  /^\/rules\/(?:armorCap|minPoems|heroPoints|lightArmorPerMissingPoem)$/,
  /^\/rules\/statMeta\/(?:initHand|drawPerTurn|maxPoems)\/(?:min|max)$/,
  /^\/rules\/passives\/高适\/pierceValue$/,
]);

export function sha256Buffer(value){ return crypto.createHash('sha256').update(value).digest('hex'); }
export async function sha256File(filename){ return sha256Buffer(await fs.readFile(filename)); }
export function jsonClone(value){ return JSON.parse(JSON.stringify(value)); }

function browserContext(){
  const storage=new Map();
  const context=vm.createContext({
    console,
    setTimeout,clearTimeout,setInterval,clearInterval,
    localStorage:{
      getItem:key=>storage.has(key)?storage.get(key):null,
      setItem:(key,value)=>storage.set(key,String(value)),
      removeItem:key=>storage.delete(key),
    },
    document:{
      querySelector:()=>null,querySelectorAll:()=>[],
      createElement:()=>({style:{},dataset:{},appendChild(){}}),
      head:{appendChild(){}},
    },
  });
  context.window=context;
  context.globalThis=context;
  context.addEventListener=()=>{};
  context.dispatchEvent=()=>true;
  return context;
}

export async function loadAuthoritativeData(gameDataPath){
  const source=await fs.readFile(gameDataPath,'utf8');
  const context=browserContext();
  vm.runInContext(source,context,{filename:gameDataPath});
  const exposed=context.POEM47_DATA||context.POEM512_DATA;
  if(!exposed) throw new Error('web-5.12/game-data.js 未导出 POEM47_DATA');
  const data=jsonClone(exposed);
  const rules=jsonClone(context.POEM47_RULES||context.POEM512_RULE_LOCK||{});
  if(data.counts?.poets!==6||data.counts?.poems!==72||data.counts?.cards!==288){
    throw new Error(`5.12 数据规模异常：${JSON.stringify(data.counts)}`);
  }
  return {data,rules,sourceSha256:sha256Buffer(source)};
}

export async function loadProfile(profilePath){
  const profile=JSON.parse(await fs.readFile(profilePath,'utf8'));
  if(profile.schema!==PROFILE_SCHEMA) throw new Error(`profile schema 错误：${profile.schema}`);
  if(!['original','balanced'].includes(profile.id)) throw new Error('profile.id 仅支持 original / balanced');
  for(const key of ['versionName','versionCode','cardPrefix']){
    if(typeof profile[key]!=='string'||!profile[key].trim()) throw new Error(`profile.${key} 缺失`);
  }
  if(!Array.isArray(profile.overrides)) throw new Error('profile.overrides 必须为数组');
  if(profile.id==='original'&&profile.overrides.length) throw new Error('original profile 不允许任何数值覆盖');
  if(profile.id==='balanced'){
    if(profile.overrides.length!==181||profile.approvedLock?.counts?.totalChanges!==181) throw new Error('balanced profile 必须锁定181项批准覆盖');
    if(profile.approvedLock?.payloadSha256!=='bb39bb575f8fdc9e0ee0a5422eaa90633be539fc1f2da5dc8a48181dba6faa52') throw new Error('balanced profile 批准 payloadSha256 不匹配');
    if(new Set(profile.overrides.map(item=>item.target)).size!==181) throw new Error('balanced profile target 不唯一');
  }
  return profile;
}

function decodePointer(pointer){
  if(typeof pointer!=='string'||!pointer.startsWith('/')) throw new Error(`非法 JSON Pointer：${pointer}`);
  return pointer.slice(1).split('/').map(part=>part.replace(/~1/g,'/').replace(/~0/g,'~'));
}

function setNumericPointer(root,pointer,value){
  if(!DATA_PATH_RULES.some(rule=>rule.test(pointer))) throw new Error(`数值路径不在 5.18 白名单：${pointer}`);
  if(!Number.isSafeInteger(value)) throw new Error(`数值覆盖必须为安全整数：${pointer}`);
  const parts=decodePointer(pointer);
  let cursor=root;
  for(let index=0;index<parts.length-1;index+=1){
    const key=/^\d+$/.test(parts[index])?Number(parts[index]):parts[index];
    if(cursor==null||!(key in cursor)) throw new Error(`数值路径不存在：${pointer}`);
    cursor=cursor[key];
  }
  const final=/^\d+$/.test(parts.at(-1))?Number(parts.at(-1)):parts.at(-1);
  if(cursor==null||!(final in cursor)) throw new Error(`数值叶子不存在：${pointer}`);
  if(typeof cursor[final]!=='number') throw new Error(`白名单路径不是数值叶子：${pointer}`);
  cursor[final]=value;
}

function getNumericPointer(root,pointer){
  if(!DATA_PATH_RULES.some(rule=>rule.test(pointer))) throw new Error(`数值路径不在 5.18 白名单：${pointer}`);
  const parts=decodePointer(pointer);
  let cursor=root;
  for(const part of parts){
    const key=/^\d+$/.test(part)?Number(part):part;
    if(cursor==null||!(key in cursor)) throw new Error(`数值路径不存在：${pointer}`);
    cursor=cursor[key];
  }
  if(typeof cursor!=='number') throw new Error(`白名单路径不是数值叶子：${pointer}`);
  return cursor;
}

export function applyProfile(authoritative,profile){
  const modeled={
    pools:jsonClone(authoritative.data.pools),
    rules:{
      ...jsonClone(authoritative.rules),
      statMeta:Object.fromEntries((authoritative.data.stats?.allocation||[]).map(item=>[item.key,{min:item.min,max:item.max}])),
      passives:{'高适':{pierceValue:2}},
    },
  };
  const baseline=jsonClone(modeled);
  const mappedValues=new Map();
  for(const override of profile.overrides){
    if(!override||typeof override.path!=='string') throw new Error('profile override 缺少 path');
    if(!Number.isSafeInteger(override.old)) throw new Error(`profile override 缺少纯整数 old：${override.target||override.path}`);
    const actualOld=getNumericPointer(baseline,override.path);
    if(actualOld!==override.old) throw new Error(`profile old 值不匹配：${override.target||override.path}，期望 ${override.old}，实际 ${actualOld}`);
    if(mappedValues.has(override.path)&&mappedValues.get(override.path)!==override.value) throw new Error(`同一白名单路径出现冲突覆盖：${override.path}`);
    mappedValues.set(override.path,override.value);
    setNumericPointer(modeled,override.path,override.value);
  }
  return modeled;
}

export async function loadArtManifest(manifestPath){
  const bytes=await fs.readFile(manifestPath);
  const manifest=JSON.parse(bytes);
  if(manifest.schema!=='poemfight-inkscroll-manifest/v1') throw new Error(`art_v4 manifest schema 错误：${manifest.schema}`);
  if(manifest.counts?.readyPoems!==72||manifest.counts?.printCards!==288) throw new Error('art_v4 未达 72 诗 / 288 大切片的样卡门槛');
  return {manifest,manifestSha256:sha256Buffer(bytes)};
}

function unique(values){ return [...new Set(values)]; }
function opModel(op){
  const meta=EFFECT_TEXT[op.type];
  if(!meta||!Number.isFinite(op.value)) throw new Error(`非法操作：${JSON.stringify(op)}`);
  return {type:op.type,label:meta.label,value:op.value,text:`${meta.label}${op.value}`};
}

function replaceGaoPassive(desc,value){
  return String(desc).replace(/(追加破军)\s*\d+/,`$1${value}`);
}

export function buildCardModels({authoritative,modeled,profile,artManifest,projectRoot}){
  const manifestById=new Map(artManifest.poems.map(entry=>[entry.moduleId,entry]));
  const cards=[];
  const seenIds=new Set();
  for(let poetIndex=0;poetIndex<modeled.pools.length;poetIndex+=1){
    const pool=modeled.pools[poetIndex];
    const originalPool=authoritative.data.pools[poetIndex];
    if(!POET_CODES[pool.poet]) throw new Error(`缺少诗人稳定编码：${pool.poet}`);
    for(let poemIndex=0;poemIndex<pool.poems.length;poemIndex+=1){
      const poem=pool.poems[poemIndex];
      const originalPoem=originalPool.poems[poemIndex];
      const moduleId=`${pool.poet}|${poem.title}`;
      const art=manifestById.get(moduleId);
      if(!art||art.status!=='ready'||!art.master||art.cards?.print?.length!==4){
        throw new Error(`art_v4 manifest 缺少完整母卷/四切片：${moduleId}`);
      }
      if(poem.cards.length!==4) throw new Error(`诗不是 4 句：${moduleId}`);
      for(let lineIndex=0;lineIndex<4;lineIndex+=1){
        const line=poem.cards[lineIndex];
        const originalLine=originalPoem.cards[lineIndex];
        const next=lineIndex<3?[poem.cards[lineIndex+1].color]:[];
        const accept=unique([...next,...(line.extraAccept||[])]);
        const effectMeta=EFFECT_TEXT[line.type];
        if(!effectMeta) throw new Error(`未知效果 ${line.type}：${moduleId}`);
        const cardId=`${profile.cardPrefix}-${POET_CODES[pool.poet]}-${String(poemIndex+1).padStart(2,'0')}-${String(lineIndex+1).padStart(2,'0')}`;
        if(seenIds.has(cardId)) throw new Error(`重复卡号：${cardId}`);
        seenIds.add(cardId);
        const passive=authoritative.data.poetPassive[pool.poet];
        const passiveText=pool.poet==='高适'
          ?replaceGaoPassive(passive.desc,modeled.rules.passives['高适'].pierceValue)
          :passive.desc;
        const masterPath=path.resolve(projectRoot,'assets/art_v4',...art.master.path.split('/'));
        const printDescriptor=art.cards.print[lineIndex];
        const printArtPath=path.resolve(projectRoot,'assets/art_v4',...printDescriptor.path.split('/'));
        cards.push({
          schema:'poemfight-card-render-model/v1',
          profile:{id:profile.id,name:profile.versionName,versionCode:profile.versionCode},
          cardId,moduleId,poet:pool.poet,poetIndex,poem:poem.title,poemIndex,
          lineNo:lineIndex+1,maxLine:4,role:CARD_ROLES[lineIndex],verse:line.verse,
          color:line.color,accept,extraAccept:[...(line.extraAccept||[])],tags:[...(poem.tags||[])],
          effect:{
            type:line.type,label:effectMeta.label,value:line.value,keyword:`${effectMeta.label} ${line.value}`,
            action:effectMeta.action(line.value),reminder:effectMeta.reminder,
          },
          full:{name:poem.full.name,ops:(poem.full.ops||[]).map(opModel)},
          resonance:poem.full.resonanceTag?{
            tag:poem.full.resonanceTag,ops:(poem.full.resonanceOps||[]).map(opModel),
          }:null,
          passive:{name:passive.name,text:passiveText},
          art:{
            qualityTier:art.qualityTier,productionReady:Boolean(art.productionReady),
            masterPath,masterRelative:art.master.path,masterSha256:art.master.sha256,
            printArtPath,printArtRelative:printDescriptor.path,printArtSha256:printDescriptor.sha256,
            sourceSha256:art.source?.sha256||art.provenance?.sourceAssetSha256||null,
            masterWidth:art.master.width,masterHeight:art.master.height,
          },
          sourceLock:{
            verse:originalLine.verse,color:originalLine.color,type:originalLine.type,
            extraAccept:[...(originalLine.extraAccept||[])],
          },
        });
      }
    }
  }
  if(cards.length!==288) throw new Error(`渲染模型应为 288 张，实际 ${cards.length}`);
  const modelIds=new Set(cards.map(card=>card.moduleId));
  if(modelIds.size!==72) throw new Error(`渲染模型应为 72 首，实际 ${modelIds.size}`);
  return cards;
}

export function densityScore(card){
  return card.verse.length+card.poem.length+card.poet.length+
    card.accept.length*2+card.full.name.length+card.full.ops.length*4+
    (card.resonance?card.resonance.tag.length+card.resonance.ops.length*4:0)+
    card.passive.name.length;
}

function reasonsFor(card,metrics){
  const reasons=[];
  if(card.moduleId===metrics.stitchModule) reasons.push('四卡复拼组');
  if(card.cardId===metrics.longestVerse.cardId) reasons.push('最长诗句');
  if(card.poem===metrics.longestTitle) reasons.push('最长诗题');
  if(card.cardId===metrics.highestDensity.cardId) reasons.push('信息密度最高');
  reasons.push(`效果·${card.effect.label}`,`诗人·${card.poet}`,`接色·${card.accept.length}`);
  return reasons;
}

export function selectRepresentativeCards(allCards,{minimum=12}={}){
  const byModule=new Map();
  for(const card of allCards){
    if(!byModule.has(card.moduleId)) byModule.set(card.moduleId,[]);
    byModule.get(card.moduleId).push(card);
  }
  const maxAccept=Math.max(...allCards.map(card=>card.accept.length));
  const maxAcceptCard=allCards.filter(card=>card.accept.length===maxAccept).sort((a,b)=>densityScore(b)-densityScore(a))[0];
  const stitchModule=maxAcceptCard.moduleId;
  const longestVerse=[...allCards].sort((a,b)=>b.verse.length-a.verse.length||densityScore(b)-densityScore(a))[0];
  const longestTitle=[...new Set(allCards.map(card=>card.poem))].sort((a,b)=>b.length-a.length)[0];
  const highestDensity=[...allCards].sort((a,b)=>densityScore(b)-densityScore(a))[0];
  const metrics={stitchModule,longestVerse,longestTitle,highestDensity};
  const selected=new Map();
  const add=(card,reason)=>{
    if(!selected.has(card.cardId)) selected.set(card.cardId,{card,reasons:new Set()});
    selected.get(card.cardId).reasons.add(reason);
  };
  for(const card of byModule.get(stitchModule)) add(card,'四卡复拼组');
  add(longestVerse,'最长诗句');
  add(highestDensity,'信息密度最高');
  const titleCandidate=allCards.filter(card=>card.poem===longestTitle).sort((a,b)=>densityScore(b)-densityScore(a))[0];
  add(titleCandidate,'最长诗题');

  const requirements={
    effects:new Set(EFFECT_ORDER),
    poets:new Set(Object.keys(POET_CODES)),
    accepts:new Set([0,1,2,4]),
  };
  const cover=card=>{
    requirements.effects.delete(card.effect.type);
    requirements.poets.delete(card.poet);
    requirements.accepts.delete(card.accept.length);
  };
  for(const {card} of selected.values()) cover(card);
  const uncoveredCount=()=>requirements.effects.size+requirements.poets.size+requirements.accepts.size;
  while(uncoveredCount()>0){
    const candidates=allCards.filter(card=>!selected.has(card.cardId));
    const scored=candidates.map(card=>{
      let gain=0;
      if(requirements.effects.has(card.effect.type)) gain+=8;
      if(requirements.poets.has(card.poet)) gain+=6;
      if(requirements.accepts.has(card.accept.length)) gain+=5;
      return {card,gain,density:densityScore(card)};
    }).filter(item=>item.gain>0).sort((a,b)=>b.gain-a.gain||b.density-a.density);
    if(!scored.length) break;
    add(scored[0].card,'边界覆盖');
    cover(scored[0].card);
  }
  for(const card of [...allCards].sort((a,b)=>densityScore(b)-densityScore(a))){
    if(selected.size>=minimum) break;
    add(card,'高密度补样');
  }
  if(uncoveredCount()) throw new Error(`代表样卡未覆盖所有要求：${JSON.stringify({effects:[...requirements.effects],poets:[...requirements.poets],accepts:[...requirements.accepts]})}`);
  return {
    cards:[...selected.values()].map(({card,reasons})=>({...card,selectionReasons:[...new Set([...reasons,...reasonsFor(card,metrics)])]})),
    stitchModule,
    metrics:{
      longestVerse:{cardId:longestVerse.cardId,poet:longestVerse.poet,poem:longestVerse.poem,lineNo:longestVerse.lineNo,length:longestVerse.verse.length},
      longestTitle:{title:longestTitle,length:longestTitle.length},
      highestDensity:{cardId:highestDensity.cardId,score:densityScore(highestDensity)},
      maxAccept,
    },
  };
}
