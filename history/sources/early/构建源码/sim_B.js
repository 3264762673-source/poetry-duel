// 诗战3.0 引擎模拟测试：DOM桩 + AI自对弈循环赛
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync('C:\\Users\\Pa\\Desktop\\游概作业版本\\2.0\\诗战3.0·千秋诗宴·联机版.html', 'utf8');
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const main = blocks[blocks.length - 1]; // 主脚本

// ---------- DOM 桩 ----------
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

// ---------- 模拟驱动（与主脚本同作用域） ----------
const driver = `
;globalThis.__api = { run: (games) => {
  const poets = Object.keys(config);
  const stats = {}; poets.forEach(p => stats[p] = { win:0, lose:0, draw:0, fulls:0, resos:0, games:0, rounds:0 });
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
  function countReso(p){
    // 统计本局触发过共鸣的次数：通过netlog中的共鸣行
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
      const pStats = { ...DEF_STATS, ...(ph ? ph.base : {}) };
      const eStats = { ...DEF_STATS, ...(eh ? eh.base : {}) };
      state = { player: newPlayer('我方', pPoet, autoPick(pPoet, pStats.maxPoems), pStats, ph && ph.id),
                enemy:  newPlayer('对方', ePoet, autoPick(ePoet, eStats.maxPoems), eStats, eh && eh.id),
                round: 1, turn: 'player', selected: [], over: false, result: '', outcome: '', netlog: [] };
      draw(state.player, pStats.initHand); draw(state.enemy, eStats.initHand);
      let guard = 0;
      while (!state.over && guard++ < 300) {
        const pc = chooseFor(state.player);
        if (pc && pc.length) playCards(state.player, pc); else state.player.played = [];
        if (checkEnd()) break;
        const ec = chooseFor(state.enemy);
        if (ec && ec.length) playCards(state.enemy, ec); else state.enemy.played = [];
        resolveCards(state.player, state.enemy, state.player.played);
        resolveCards(state.enemy, state.player, state.enemy.played);
        state.player.played = []; state.enemy.played = [];
        if (checkEnd()) break;
        state.round++;
        draw(state.player, state.player.stats.drawPerTurn);
        draw(state.enemy, state.enemy.stats.drawPerTurn);
        if (checkEnd()) break;
      }
      if (guard >= 300 && !state.over) { matrix[pPoet][ePoet].t++; errors.push('超时: ' + pPoet + ' vs ' + ePoet); continue; }
      const sp = stats[pPoet], se = stats[ePoet];
      sp.games++; se.games++; sp.rounds += state.round; se.rounds += state.round;
      sp.fulls += (state.player.fullDone||[]).length; se.fulls += (state.enemy.fullDone||[]).length;
      const resos = countReso();
      sp.resos += resos;
      if (state.outcome === 'win') { sp.win++; se.lose++; matrix[pPoet][ePoet].w++; }
      else if (state.outcome === 'lose') { sp.lose++; se.win++; matrix[pPoet][ePoet].l++; }
      else { sp.draw++; se.draw++; matrix[pPoet][ePoet].d++; }
    } catch(e) {
      errors.push(pPoet + ' vs ' + ePoet + ': ' + e.message + ' @ ' + (e.stack||'').split('\\n')[1]);
    }
  }
  return { stats, matrix, errors: errors.slice(0, 20), errorCount: errors.length };
}};
`;

const src = sandboxGlobals + main + driver;
const __errs = [];
const fn = new Function('__document', '__localStorage', '__errs', src);
fn(documentStub, localStorageStub, __errs);

const t0 = Date.now();
const out = globalThis.__api.run(1200);
console.log('=== 1200局循环赛结果 (' + ((Date.now()-t0)/1000).toFixed(1) + 's) ===');
console.log('引擎错误数:', out.errorCount, '页面级错误:', __errs.length);
out.errors.forEach(e => console.log('  !', e));
__errs.slice(0,5).forEach(e => console.log('  ~', e));
const rows = Object.entries(out.stats).map(([p, s]) => {
  const wr = s.games ? (100 * s.win / s.games).toFixed(1) : '—';
  const avgR = s.games ? (s.rounds / s.games).toFixed(1) : '—';
  const avgF = s.games ? (s.fulls / s.games).toFixed(2) : '—';
  return `${p}\t场次${s.games}\t胜率${wr}%\t平局${s.draw}\t平均轮数${avgR}\t场均整诗${avgF}\t共鸣触发${s.resos}`;
});
console.log(rows.join('\n'));
// 对阵矩阵：行=先手方，列=对手；数字=行方胜率%
const poets = Object.keys(out.stats);
console.log('\n=== 对阵矩阵（行方先手胜率%，t=拖局） ===');
console.log('\t' + poets.join('\t'));
for (const a of poets) {
  const cells = poets.map(b => {
    if (a === b) return '—';
    const m = out.matrix[a][b], n = m.w + m.l + m.d;
    return n ? (100 * m.w / n).toFixed(0) + (m.t ? `(t${m.t})` : '') : '?';
  });
  console.log(a + '\t' + cells.join('\t'));
}
