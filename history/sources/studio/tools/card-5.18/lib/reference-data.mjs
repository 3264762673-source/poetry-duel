import {EFFECT_ORDER,EFFECT_TEXT} from './source-data.mjs';

const POETS=['李白','杜甫','王维','白居易','贾岛','高适'];

function profileRule(profile,modeled,key,fallback){
  const value=modeled.rules?.[key];
  return Number.isFinite(value)?value:fallback;
}

export function buildReferenceModels({profile,modeled,cards,ui}){
  const chainCap=profileRule(profile,modeled,'chainCap',4);
  const armorCap=profileRule(profile,modeled,'armorCap',15);
  const minPoems=profileRule(profile,modeled,'minPoems',2);
  const maxPoems=profileRule(profile,modeled,'maxPoems',4);
  const heroPoints=profileRule(profile,modeled,'heroPoints',3);
  const lightArmor=profileRule(profile,modeled,'lightArmorPerMissingPoem',4);
  const common={profile:{id:profile.id,name:profile.versionName,versionCode:profile.versionCode},draft:true};
  const references=[];
  references.push({...common,id:'REF-01-FLOW',title:'回合与成诗流程',kicker:'一轮先看合法连携，再看结算顺序',blocks:[
    {heading:'① 准备',lines:['按英雄的回抽数抽牌；达到手牌上限时停止。']},
    {heading:'② 选牌与连携',lines:[`选 1—${chainCap} 张；前一张“接色”包含后一张“本色”即合法，可跨诗。`]},
    {heading:'③ 打出与句效',lines:['合法链按显示顺序打出并进入墓地；逐张结算各自句效。']},
    {heading:'④ 整诗爆发',lines:['同诗四句一次打出：句效照常 → 诗人绝艺 → 整诗全部操作 → 符合时共鸣。','同一首诗的整诗绝技每局只触发一次。']},
    {heading:'⑤ 伤害与胜负',lines:[`攻击先扣护甲（上限 ${armorCap}）→ 牌库 → 手牌；牌库与手牌同时为 0 时败北。`]},
  ]});
  references.push({...common,id:'REF-02-EFFECTS',title:'八关键词边界',kicker:'关键词与5.12 FX_META逐字一致',blocks:EFFECT_ORDER.map(type=>({
    heading:`${EFFECT_TEXT[type].label} X`,icon:`effect:${type}`,
    lines:[EFFECT_TEXT[type].action('X'),EFFECT_TEXT[type].reminder],
  }))});
  references.push({...common,id:'REF-03-WUXING',title:'五行接色图例',kicker:'读法：前一张接色 → 后一张本色',blocks:Object.keys(ui.wuxing).map(color=>({
    heading:`${color} · ${ui.wuxing[color].shape}`,icon:`wuxing:${color}`,
    lines:[`本色写“${color}”，同时使用固定颜色与轮廓。`,`接色含“${color}”时，下一张${color}牌可接；“接：止”不能续接。`],
  }))});
  for(let index=0;index<POETS.length;index+=1){
    const poet=POETS[index];
    const representative=cards.find(card=>card.poet===poet);
    const pool=modeled.pools.find(item=>item.poet===poet);
    if(!pool||pool.heroes.length!==3) throw new Error(`${poet} 必须有3个英雄形态`);
    references.push({...common,id:`REF-${String(index+4).padStart(2,'0')}-POET-${index+1}`,title:`诗人绝艺 · ${poet}`,kicker:'引擎级被动；触发数值随版本清单',blocks:[
      {heading:representative.passive.name,lines:[representative.passive.text]},
      ...pool.heroes.map(hero=>({heading:hero.name,lines:[`起手 ${hero.base.initHand}　回抽 ${hero.base.drawPerTurn}　携诗 ${hero.base.maxPoems}　手限 ${hero.base.handCap}`]})),
      {heading:'版本锁',lines:[`${profile.versionCode} · ${profile.id==='original'?'5.12 原数值':'仅批准数字覆盖'} · 以正面卡号为准。`]},
    ]});
  }
  const balanceLock=profile.id==='balanced'
    ?`181 项纯数值覆盖；批准哈希 ${profile.approvedLock.payloadSha256.slice(0,12)}…`
    :'零数值覆盖；5.12 源数值原样。';
  references.push({...common,id:'REF-10-VERSION',title:'版本与勘误索引',kicker:'实体牌以版本章 + 唯一卡号定位',blocks:[
    {heading:`${profile.versionName} · ${profile.versionCode}`,lines:[balanceLock]},
    {heading:'本版关键常量',lines:[`连携上限 ${chainCap}；护甲上限 ${armorCap}；携诗 ${minPoems}—${maxPoems}；英雄加点 ${heroPoints}。`,`少于 4 首时每少一首开局护甲 +${lightArmor}（若本版构筑允许）。`]},
    {heading:'勘误定位',lines:['提交或查询勘误时同时记录：版本号、正面卡号、诗人、诗题、句序。','manifest.json 的源哈希与成品哈希用于确认批次；不同版本不要混用。']},
    {heading:'样张门禁',lines:['当前连续母卷为草稿源放大衍生，所有卡必须保留 DRAFT / 样张；生产源门禁通过前不得移除。']},
  ]});
  if(references.length!==10) throw new Error(`参考卡必须恰好10张，实际 ${references.length}`);
  return references;
}
