// Usage: node tools/balance65.cjs [--baseline PATH_TO_64_WEB] [--seeds 16] [--seed-start 16] [--out RESULT.json]
// The baseline is optional. Neither run requires a browser, npm packages or network access.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {parseArgs} = require('node:util');

const {values: args} = parseArgs({options: {
  baseline:{type:'string'}, current:{type:'string'}, out:{type:'string'},
  seeds:{type:'string',default:'16'},'seed-start':{type:'string',default:'16'}
}});
const reps = Number(args.seeds);
assert(Number.isSafeInteger(reps) && reps > 0 && reps <= 128, '种子数范围为1至128');
const startSeed=Number(args['seed-start']);
assert(Number.isSafeInteger(startSeed)&&startSeed>=0&&startSeed<1000000,'种子起点超出范围');
const current = path.resolve(args.current || path.join(__dirname,'..'));
const defaultReport=args.baseline?'数值验证.json':'数值验证-当前.json';
const resultFile = path.resolve(args.out || path.join(__dirname,'..','..',defaultReport));

// Evaluated in the same classic-script environment as the game. Only timers, storage,
// rendering and animation are replaced. The match, AI and round resolution are real.
function installHarness() {
  let rng = 1;
  Math.random = () => {
    rng = (Math.imul(rng,1664525) + 1013904223) >>> 0;
    return rng / 4294967296;
  };
  const roster = Object.entries(config).flatMap(([poet, cfg]) => cfg.heroes.map(h => ({
    id:h.id, poet, stats:{...h.base}, presets:POEM63_PRESETS[h.id].map(p=>[...p.titles])
  })));
  function drawStartingSeat(form, titles, seed) {
    const actual = heroesFor(form.poet).find(h=>h.id===form.id);
    if(titles.length<4 || titles.length>actual.base.maxPoems || new Set(titles).size!==titles.length) {
      throw Error('非法构筑 '+form.id+' '+titles.join('/'));
    }
    rng = seed >>> 0;
    const seat = newPlayer(form.id, form.poet, titles, {...DEF_STATS,...actual.base}, form.id);
    if(seat.deck.length!==titles.length*4) throw Error('未知诗题 '+titles.join('/'));
    return seat;
  }
  function choosePlayerSide() {
    const {player,enemy} = state;
    try {
      state.enemy=player; state.player=enemy;
      return enemyChoose();
    } finally {state.enemy=enemy; state.player=player}
  }
  // Observe both seats inside their original version's round and depletion rules.
  let trace;
  const play = playCards;
  playCards = (actor,cards) => {
    if(cards.length && !analyzeCards(cards).ok) throw Error('AI选择不合法');
    trace.actionCount[actor===trace.sideA?0:1]+=cards.length;
    return play(actor,cards);
  };
  const resolve = resolveCards;
  resolveCards = (actor,target,cards) => {
    const phase=state.round<=2?'前':state.round<=4?'中':'后';
    if(cards.length)trace.exposure[phase]++;
    return resolve(actor,target,cards);
  };
  function simulate(a, b, lists, seeds, swap) {
    state = null;
    const sideA = drawStartingSeat(a,lists[0],seeds[0]);
    const sideB = drawStartingSeat(b,lists[1],seeds[1]);
    state={player:swap?sideB:sideA, enemy:swap?sideA:sideB, round:1, turn:'player',
      selected:[], over:false, result:'', outcome:'', netlog:[]};
    for(const p of [state.player,state.enemy]) draw(p,p.stats.initHand);
    const exposure={'前':0,'中':0,'后':0};
    const actionCount=[0,0];
    trace={sideA,exposure,actionCount};
    const cap=40;
    let rounds=0;
    while(!state.over && state.round<=cap) {
      rounds=state.round;
      playCards(state.player,choosePlayerSide());
      enemyTurn(); // Synchronous test timers run the engine through its entire turn.
    }
    trace=null;
    for(const side of [sideA,sideB]){
      const cards=[...side.deck,...side.hand,...side.grave];
      if(cards.length!==side.initialLife || new Set(cards.map(card=>card.id)).size!==cards.length)
        throw Error('卡牌守恒失败：'+side.hero);
    }
    const winner=!state.over?'limit':state.outcome==='draw'?'draw':
      (state.outcome==='win')!==swap?'A':'B';
    return {winner, rounds, exposure, actionCount, full:[sideA.fullDone.length,sideB.fullDone.length],
      triggers:[sideA.phaseHistory||{},sideB.phaseHistory||{}]};
  }
  function setHeroStats(forms) {
    for(const form of forms)Object.assign(heroesFor(form.poet).find(h=>h.id===form.id).base,form.stats);
  }
  function quickDeck(form,seed) {
    rng=seed>>>0;
    const tags=Poetry65.poems[form.poet],plan=Poetry65.heroes[form.id];
    const pool=Object.keys(tags), picks=[];
    for(let turn=0;turn<4;turn++){
      const order=shuffle([...pool]);
      const offer=Poetry65Clock.offers(order,form.poet,picks);
      const preference=turn%2===0?'role':'phase';
      const pick=order.find(t=>offer.includes(t)&&tags[t][preference]===plan[preference]) ||
        order.find(t=>offer.includes(t));
      if(!pick||picks.includes(pick)) throw Error('无效快构候选 '+form.id);
      picks.push(pick);
    }
    return picks;
  }
  return {roster,simulate,setHeroStats,quickDeck};
}

function loadGame(dir) {
  const sink={get innerHTML(){return ''},set innerHTML(value){}};
  const noop=()=>{};
  const context=vm.createContext({console,structuredClone,window:null,document:{querySelector:()=>sink},
    setTimeout:fn=>fn(),render:noop,Sfx:{draw:noop},localStorage:{getItem:()=>null}});
  context.window=context;
  for(const key of ['flashHit','slashFX','floatFX','shieldFX','shredFX','drawFX','pierceFX',
    'mendFX','seekFX','chainFX','pasFX','poemCinematic','burstFX','resoFX','showEndOverlay']) context[key]=noop;
  const scripts=['build-info.js','card-profile-635.js','forms-64.js','poetry-profile.js','phase-clock.js',
    'game-data.js','deck-presets.js','engine.js'];
  const hash=createHash('sha256');
  for(const file of scripts) {
    if(['poetry-profile.js','phase-clock.js'].includes(file) && !fs.existsSync(path.join(dir,file))) continue;
    const source=fs.readFileSync(path.join(dir,file),'utf8');
    hash.update(file).update(source.replace(/\r\n/g,'\n'));
    vm.runInContext(source,context,{filename:file});
  }
  const api=vm.runInContext('('+installHarness.toString()+')()',context);
  return {api,hash:hash.digest('hex'), roles:context.Poetry65?.heroes, phased:Boolean(context.Poetry65Clock)};
}

function empty() {
  return {games:0,wins:0,draws:0,losses:0,limit:0,turns:{},full:0,fullGames:0,
    phaseHits:{'前':0,'中':0,'后':0},phasePlays:{'前':0,'中':0,'后':0},played:0};
}
function sample(stats, outcome, duel, side) {
  stats.games++;
  stats[outcome]++;
  stats.turns[duel.rounds]=(stats.turns[duel.rounds]||0)+1;
  const seats=side===null?[0,1]:[side];
  let poems=0;
  for(const i of seats) {
    poems+=duel.full[i];
    stats.played+=duel.actionCount[i];
    for(const phase of ['前','中','后']) stats.phaseHits[phase]+=duel.triggers[i][phase]||0;
  }
  if(side===null) for(const phase of ['前','中','后'])stats.phasePlays[phase]+=duel.exposure[phase];
  stats.full+=poems;
  if(poems)stats.fullGames++;
}
const round4=n=>Math.round(n*10000)/10000;
function statsView(s) {
  assert.equal(s.wins+s.losses+s.draws+s.limit,s.games);
  const dist=Object.entries(s.turns).map(([t,n])=>[Number(t),n]).sort((a,b)=>a[0]-b[0]);
  function at(p){let sum=0;for(const [r,n] of dist){sum+=n;if(sum>=Math.ceil(s.games*p))return r}}
  const resolved=s.games-s.limit;
  return {games:s.games,wins:s.wins,draws:s.draws,losses:s.losses,limit:s.limit,
    score:resolved?round4((s.wins+.5*s.draws)/resolved):null,
    meanRounds:round4(dist.reduce((sum,[r,n])=>sum+r*n,0)/s.games),p10:at(.1),median:at(.5),p90:at(.9),max:at(1),
    over12:dist.filter(([r])=>r>12).reduce((sum,[,n])=>sum+n,0),played:s.played,
    completePoems:s.full, gamesWithComplete:s.fullGames,phaseHits:s.phaseHits};
}
const formatMap=map=>Object.fromEntries(Object.entries(map).map(([k,v])=>[k,statsView(v)]));
function trial(game, forms, roles, quickSource) {
  const all=empty(), byForm={}, byRole={}, byPair={};
  let longest=null;
  for(let a=0;a<forms.length;a++)for(let b=a+1;b<forms.length;b++) {
    const left=forms[a], right=forms[b];
    const cell=byPair[left.id+' / '+right.id]=empty();
    for(let k=startSeed;k<startSeed+reps;k++) {
      const pairSeed=(20261202+Math.imul(65599,a+1)+Math.imul(104729,b+1)+Math.imul(2654435761,k+1))>>>0;
      const seeds=[pairSeed,(pairSeed^0x9e3779b9)>>>0];
      const lists=quickSource?[left,right].map((h,i)=>quickSource.quickDeck(h,(seeds[i]^0x85ebca6b)>>>0)):
        [left.presets[(k+b)%left.presets.length],right.presets[(k+a)%right.presets.length]];
      for(const swap of [false,true]) {
        const duel=game.api.simulate(left,right,lists,seeds,swap);
        const sideOutcome=side=>duel.winner==='limit'?'limit':duel.winner==='draw'?'draws':duel.winner===side?'wins':'losses';
        sample(all,sideOutcome(swap?'B':'A'),duel,null);
        sample(cell,sideOutcome('A'),duel,0);
        for(const [index,h] of [left,right].entries()) {
          const outcome=sideOutcome(index?'B':'A');
          sample(byForm[h.id]||=empty(),outcome,duel,index);
          const role=roles?.[h.id]?.role;
          if(role) sample(byRole[role]||=empty(),outcome,duel,index);
        }
        if(!longest || duel.rounds>longest.rounds)longest={rounds:duel.rounds,forms:[left.id,right.id],lists,seeds,swap,winner:duel.winner};
      }
    }
  }
  if(game.phased) assert(Object.values(all.phaseHits).every(n=>n>0),'阶段奖励未实际触发');
  return {sourceSha256:game.hash,firstSeat:statsView(all), phaseEligiblePlaysByWindow:all.phasePlays,
    roundsHistogram:all.turns,forms:formatMap(byForm),roles:formatMap(byRole),pairs:formatMap(byPair),longest};
}
const now = loadGame(current);
const before = args.baseline?loadGame(path.resolve(args.baseline)):null;
const forms=(before||now).api.roster;
assert.equal(forms.length,18);
const report = {
  methodology:{
    sample:'18形态全组合，每对两种座次。每次换边保留每个角色自己的牌序和预设。两版使用同一批随机种子、原生出牌AI（替双方选择）及各版本真实引擎。包含同诗人不同形态配对。同局双方的行为彼此相关，各次模拟不代表独立真人样本。',seedsPerPair:reps,seedStart:startSeed,
    deck:'current/baseline各自轮换本版本的两个形态预设。sameLegacyDecks用6.4预设运行6.5，originalHeroStats另外恢复6.4面板。quick4双方逐选使用6.5正式候选函数，每选独立洗12首，奇数选优先形态方向、偶数选优先形态阶段，平局按洗牌次序，四首16句。quick4Baseline以完全相同快构卡组和牌序换回6.4引擎做反事实对照。',
    score:'胜=1、和=0.5、负=0；到40轮未结算单列limit，不进入得分分母。firstSeat 为先结算方，pairs 为键名左方。角色和方向为逐座计数；全局按每局计数。',
    phase:'前1–2轮、中3–4轮、后5轮起。phaseHits为引擎记录的触发次数；phaseEligiblePlaysByWindow为该阶段实际有出牌并进入结算的座次，包含所出诗句不合阶段的情况。',
    settlement:'两个版本分别从各自的单机 enemyTurn 进入对手行动和整轮结算。6.4 在对手行动前另判一次牌库耗尽，6.5 允许双方已提交的末张牌均结算后判定。',
    limits:'结果为固定AI表现。未测真人胜率、操作时长或随机诗签。'},
  current:trial(now,now.api.roster,now.roles)
};
if(now.phased) report.quick4=trial(now,forms,now.roles,now.api);
if(before){
  report.baseline=trial(before,forms,now.roles);
  report.sameLegacyDecks=trial(now,forms,now.roles);
  now.api.setHeroStats(before.api.roster);
  report.originalHeroStats=trial(now,forms,now.roles);
  now.api.setHeroStats(now.api.roster);
  if(now.phased) report.quick4Baseline=trial(before,forms,now.roles,now.api);
}
fs.mkdirSync(path.dirname(resultFile),{recursive:true});
fs.writeFileSync(resultFile,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({file:resultFile,current:report.current.firstSeat,baseline:report.baseline?.firstSeat}));
