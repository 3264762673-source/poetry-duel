// 诗战4.0 引擎模拟测试：DOM桩 + AI自对弈循环赛（增强指标版）
// 用法: node sim_C.js [局数=1200] [--poems] [--matrix]   —— 卡池直接读 pools_4.json，改数值无需重建HTML
const fs = require('fs');

const html = fs.readFileSync('C:\\Users\\Pa\\Desktop\\游概作业版本\\2.0\\诗战4.7·千秋诗宴.html', 'utf8');
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const main = blocks[blocks.length - 1];

function makeEl() {
  const el = {
    style: { setProperty(){}, },
    classList: { add(){}, remove(){}, toggle(){}, contains: () => false },
    dataset: {},
    innerHTML: '', textContent: '', value: '', disabled: false, offsetWidth: 0,
    appendChild(){}, remove(){}, insertBefore(){}, animate(){ return {}; },
    addEventListener(){}, cloneNode(){ return makeEl(); },
    getBoundingClientRect(){ return { left: 0, top: 0, width: 0, height: 0 }; },
    querySelector(){ return makeEl(); }, querySelectorAll(){ return []; },
    click(){},
    getContext(){ return new Proxy({}, { get: (t, k) => (k === 'globalAlpha' ? 1 : () => {}), set: () => true }); },
  };
  return el;
}
const elCache = new Map();
function getEl(key) { if (!elCache.has(key)) elCache.set(key, makeEl()); return elCache.get(key); }
const documentStub = {
  hidden: true,
  querySelector: s => getEl('q:' + s),
  querySelectorAll: () => [],
  createElement: () => makeEl(),
  getElementById: id => getEl('id:' + id),
  body: makeEl(),
  write(){},
};
const localStorageStub = { _m:{}, getItem(k){ return this._m[k] ?? null; }, setItem(k,v){ this._m[k]=v; }, removeItem(k){ delete this._m[k]; } };

const sandboxGlobals = `
const document = __document;
const localStorage = __localStorage;
const window = globalThis;
window.scrollTo = () => {};
const innerWidth = 1280, innerHeight = 800;
const requestAnimationFrame = () => 0;
const addEventListener = () => {};
const confirm = () => true;
const alert = () => {};
const setTimeout = (fn) => { try { fn(); } catch(e){ __errs.push('setTimeout:'+e.message); } return 0; };
const clearTimeout = () => {};
`;

const driver = `
;globalThis.__api = { run: (games) => {
  if (globalThis.__poolsOverride) { config = normalizeConfig(poolsToConfig(globalThis.__poolsOverride)); }
  const poets = Object.keys(config);
  const stats = {}; poets.forEach(p => stats[p] = { win:0, lose:0, draw:0, fulls:0, resos:0, games:0, rounds:0, gWithFull:0, firstFullRound:0, firstFullN:0 });
  const poemStats = {}; poets.forEach(p => { poemStats[p]={}; config[p].poems.forEach(pm=>poemStats[p][pm.title]={picked:0,fulls:0}); });
  const cellStats = {}; poets.forEach(function(p){ cellStats[p]={}; heroesFor(p).forEach(function(h){ cellStats[p][h.name]={auto:{w:0,g:0},rand:{w:0,g:0}}; }); });
  function randAlloc(st){
    const s2={...st};
    const maxs={initHand:7,drawPerTurn:4,maxPoems:4,handCap:9};
    const axes=['initHand','drawPerTurn','maxPoems','handCap'];
    for(let i2=0;i2<3;i2++){ const kk=axes[Math.floor(Math.random()*axes.length)]; if(s2[kk]<maxs[kk]) s2[kk]+=1; }
    return s2;
  }
  const errors = [];
  function chooseFor(side){
    const savedP = state.player, savedE = state.enemy;
    let ch;
    if (side === state.player) { state.player = savedE; state.enemy = savedP; }
    try { ch = enemyChoose(); }
    catch(e){ errors.push('choose:' + e.message); ch = [side.hand[0]].filter(Boolean); }
    finally { state.player = savedP; state.enemy = savedE; }
    return ch;
  }
  function countReso(){
    return (state.netlog||[]).filter(l => l.includes('共鸣·') && l.startsWith('<b>✦')).length;
  }
  const matrix = {}; poets.forEach(a => { matrix[a] = {}; poets.forEach(b => { if(a!==b) matrix[a][b] = {w:0,l:0,d:0,t:0}; }); });
  const pairs = [];
  for (const a of poets) for (const b of poets) if (a !== b) pairs.push([a, b]);
  const perPair = Math.max(1, Math.floor(games / pairs.length));
  const schedule = [];
  for (const [a, b] of pairs) for (let k = 0; k < perPair; k++) schedule.push([a, b, k]);
  for (let g = 0; g < schedule.length; g++) {
    const [pPoet, ePoet, k] = schedule[g];
    try {
      const ph = heroesFor(pPoet)[g % 3] || heroesFor(pPoet)[0];
      const eh = heroesFor(ePoet)[(g+1) % 3] || heroesFor(ePoet)[0];
      const pStats = randAlloc({ ...DEF_STATS, ...(ph ? ph.base : {}) });
      const eStats = randAlloc({ ...DEF_STATS, ...(eh ? eh.base : {}) });
      function randPick(poet, n){
        const all=config[poet].poems.map(pm=>pm.title);
        for(let i=all.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [all[i],all[j]]=[all[j],all[i]]; }
        return all.slice(0,n);
      }
      const useRand = (k % 2 === 1);   // 交替：偶数场用一键成军，奇数场用随机卡组（覆盖全部诗）
      const pTitles = useRand ? randPick(pPoet, pStats.maxPoems) : autoPick(pPoet, pStats.maxPoems, pStats);
      const eTitles = useRand ? randPick(ePoet, eStats.maxPoems) : autoPick(ePoet, eStats.maxPoems, eStats);
      pTitles.forEach(t=>{ if(poemStats[pPoet][t]) poemStats[pPoet][t].picked++; });
      eTitles.forEach(t=>{ if(poemStats[ePoet][t]) poemStats[ePoet][t].picked++; });
      state = { player: newPlayer('我方', pPoet, pTitles, pStats, ph && ph.id),
                enemy:  newPlayer('对方', ePoet, eTitles, eStats, eh && eh.id),
                round: 1, turn: 'player', selected: [], over: false, result: '', outcome: '', netlog: [] };
      draw(state.player, pStats.initHand); draw(state.enemy, eStats.initHand);
      let guard = 0;
      let pFirstFull = 0, eFirstFull = 0;
      while (!state.over && guard++ < 300) {
        const pc = chooseFor(state.player);
        if (pc && pc.length) playCards(state.player, pc); else state.player.played = [];
        if (checkEnd()) break;
        const ec = chooseFor(state.enemy);
        if (ec && ec.length) playCards(state.enemy, ec); else state.enemy.played = [];
        resolveCards(state.player, state.enemy, state.player.played);
        resolveCards(state.enemy, state.player, state.enemy.played);
        if (!pFirstFull && (state.player.fullDone||[]).length) pFirstFull = state.round;
        if (!eFirstFull && (state.enemy.fullDone||[]).length) eFirstFull = state.round;
        state.player.played = []; state.enemy.played = [];
        if (checkEnd()) break;
        state.round++;
        draw(state.player, state.player.stats.drawPerTurn);
        draw(state.enemy, state.enemy.stats.drawPerTurn);
        if (checkEnd()) break;
      }
      if (guard >= 300 && !state.over) {
        matrix[pPoet][ePoet].t++;
        let dump = '超时: ' + pPoet + ' vs ' + ePoet;
        if (!globalThis.__dumped) {
          globalThis.__dumped = true;
          const side = function(s2){ return ' 甲' + s2.armor + ' 库' + s2.deck.length + '[' + s2.deck.slice(0,6).map(function(c){return c.type[0]+c.value;}).join(',') + '...] 手' + s2.hand.length + '[' + s2.hand.map(function(c){return c.poem.slice(0,2)+c.lineNo+c.type[0]+c.value;}).join(',') + '] 墓' + s2.grave.length; };
          dump += '\\n  P(' + pPoet + '):' + side(state.player) + '\\n  E(' + ePoet + '):' + side(state.enemy) + '\\n  log: ' + (state.netlog||[]).slice(0,6).map(function(l){return l.replace(/<[^>]+>/g,'');}).join(' | ');
        }
        errors.push(dump); continue;
      }
      const sp = stats[pPoet], se = stats[ePoet];
      sp.games++; se.games++; sp.rounds += state.round; se.rounds += state.round;
      const pf=(state.player.fullDone||[]), ef=(state.enemy.fullDone||[]);
      sp.fulls += pf.length; se.fulls += ef.length;
      if (pf.length) { sp.gWithFull++; sp.firstFullRound += pFirstFull; sp.firstFullN++; }
      if (ef.length) { se.gWithFull++; se.firstFullRound += eFirstFull; se.firstFullN++; }
      pf.forEach(x=>{ if(poemStats[pPoet][x.title]) poemStats[pPoet][x.title].fulls++; });
      ef.forEach(x=>{ if(poemStats[ePoet][x.title]) poemStats[ePoet][x.title].fulls++; });
      sp.resos += countReso();
      if (state.outcome === 'win') { sp.win++; se.lose++; matrix[pPoet][ePoet].w++; }
      else if (state.outcome === 'lose') { sp.lose++; se.win++; matrix[pPoet][ePoet].l++; }
      else { sp.draw++; se.draw++; matrix[pPoet][ePoet].d++; }
      const md = useRand?'rand':'auto';
      const pc2 = ph&&cellStats[pPoet][ph.name], ec2 = eh&&cellStats[ePoet][eh.name];
      if(pc2){ pc2[md].g++; if(state.outcome==='win') pc2[md].w++; }
      if(ec2){ ec2[md].g++; if(state.outcome==='lose') ec2[md].w++; }
    } catch(e) {
      errors.push(pPoet + ' vs ' + ePoet + ': ' + e.message + ' @ ' + (e.stack||'').split('\\n')[1]);
    }
  }
  return { stats, matrix, poemStats, cellStats, errors: errors.slice(0, 20), errorCount: errors.length };
}};
`;

const src = sandboxGlobals + main + driver;
const __errs = [];
const fn = new Function('__document', '__localStorage', '__errs', src);
globalThis.__poolsOverride = JSON.parse(fs.readFileSync(__dirname + '/pools_4.json', 'utf8'));
fn(documentStub, localStorageStub, __errs);

const N = Number(process.argv[2] || 1200);
const t0 = Date.now();
const out = globalThis.__api.run(N);
console.log(`=== ${N}局循环赛 (${((Date.now()-t0)/1000).toFixed(1)}s) · 引擎错误 ${out.errorCount} · 页面错误 ${__errs.length} ===`);
out.errors.forEach(e => console.log('  !', e));
const rows = Object.entries(out.stats).map(([p, s]) => {
  const wr = s.games ? (100 * s.win / s.games) : 0;
  const avgR = s.games ? (s.rounds / s.games) : 0;
  const comboP = s.games ? (100 * s.gWithFull / s.games) : 0;
  const ffr = s.firstFullN ? (s.firstFullRound / s.firstFullN) : 0;
  return { p, wr, avgR, comboP, ffr, fulls: s.games? s.fulls/s.games : 0, resos: s.resos, draw: s.draw };
});
/* 人类局长模型：开局20s + 每轮38s(决策+动画) + 每次整诗过场3s×双方 + 结算12s */
const estMin = r => (20 + r.avgR*38 + r.fulls*2*3 + 12)/60;
console.log('诗人\t胜率%\t整诗率%\t首整诗轮\t场均整诗\t平均轮数\t预计局长\t共鸣\t平局');
rows.forEach(r => console.log(`${r.p}\t${r.wr.toFixed(1)}\t${r.comboP.toFixed(1)}\t${r.ffr.toFixed(2)}\t${r.fulls.toFixed(2)}\t${r.avgR.toFixed(1)}\t${estMin(r).toFixed(1)}min\t${r.resos}\t${r.draw}`));
const wrs = rows.map(r=>r.wr);
console.log(`胜率带宽: ${Math.min(...wrs).toFixed(1)} ~ ${Math.max(...wrs).toFixed(1)}  (Δ${(Math.max(...wrs)-Math.min(...wrs)).toFixed(1)})  目标Δ≤15`);
console.log(`整诗率最低: ${Math.min(...rows.map(r=>r.comboP)).toFixed(1)}%  目标>40%`);
console.log(`平均轮数带: ${Math.min(...rows.map(r=>r.avgR)).toFixed(1)} ~ ${Math.max(...rows.map(r=>r.avgR)).toFixed(1)}  （5min目标≈6.5~8轮）`);
console.log(`预计局长带: ${Math.min(...rows.map(estMin)).toFixed(1)} ~ ${Math.max(...rows.map(estMin)).toFixed(1)} 分钟  目标≈5`);
/* ===== 构筑空间报告 ===== */
{
  const allCells=[], bestAuto=[];
  console.log('\n=== 构筑空间（形态: 一键成军% / 随机卡组%，含随机加点） ===');
  for(const p of Object.keys(out.cellStats)){
    const parts=[]; let best=-1;
    for(const [f,c] of Object.entries(out.cellStats[p])){
      const wa=c.auto.g?100*c.auto.w/c.auto.g:0, wr=c.rand.g?100*c.rand.w/c.rand.g:0;
      parts.push(`${f} ${wa.toFixed(1)}/${wr.toFixed(1)}`);
      allCells.push({p,f,m:'auto',w:wa},{p,f,m:'rand',w:wr});
      if(wa>best) best=wa;
    }
    bestAuto.push({p,w:best});
    console.log(`${p}  ${parts.join('  |  ')}`);
  }
  const ws=allCells.map(c=>c.w);
  const lo=allCells.reduce((a,c)=>c.w<a.w?c:a), hi=allCells.reduce((a,c)=>c.w>a.w?c:a);
  console.log(`任意构筑带宽(36格): ${Math.min(...ws).toFixed(1)} ~ ${Math.max(...ws).toFixed(1)} (Δ${(Math.max(...ws)-Math.min(...ws)).toFixed(1)})  目标Δ≤30`);
  console.log(`  最弱: ${lo.p}·${lo.f}·${lo.m}  最强: ${hi.p}·${hi.f}·${hi.m}`);
  const bw=bestAuto.map(b=>b.w);
  console.log(`正确选择带宽(各诗人最优形态·成军): ${Math.min(...bw).toFixed(1)} ~ ${Math.max(...bw).toFixed(1)} (Δ${(Math.max(...bw)-Math.min(...bw)).toFixed(1)})  目标Δ≤10`);
}
if (process.argv.includes('--poems')) {
  console.log('\n=== 每首诗: 入选场次/场均整诗(入选时) ===');
  for (const p of Object.keys(out.poemStats)) {
    const line = Object.entries(out.poemStats[p]).map(([t, s]) => `${t}:${s.picked}/${s.picked?(s.fulls/s.picked).toFixed(2):'—'}`).join('  ');
    console.log(p + '  ' + line);
  }
}
if (process.argv.includes('--matrix')) {
  const poets = Object.keys(out.stats);
  console.log('\n=== 对阵矩阵（行方先手胜率%） ===');
  console.log('\t' + poets.join('\t'));
  for (const a of poets) {
    console.log(a + '\t' + poets.map(b => a===b?'—':(()=>{const m=out.matrix[a][b],n=m.w+m.l+m.d;return n?(100*m.w/n).toFixed(0):'?';})()).join('\t'));
  }
}
