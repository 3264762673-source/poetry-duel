const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function game() {
  const noop = () => {};
  const sink = {};
  const ctx = vm.createContext({
    console, structuredClone, assert, localStorage: {getItem: () => null},
    document: {querySelector: () => sink}, setTimeout: fn => fn(),
    render: noop, Sfx: {draw: noop},
  });
  ctx.window = ctx;
  for (const name of ['flashHit','slashFX','floatFX','shieldFX','shredFX','drawFX',
    'pierceFX','mendFX','seekFX','chainFX','pasFX','poemCinematic','burstFX','resoFX','showEndOverlay']) {
    ctx[name] = noop;
  }
  for (const name of ['build-info','card-profile-635','forms-64','poetry-profile',
    'phase-clock','game-data','deck-presets','engine']) {
    const source = fs.readFileSync(path.join(__dirname, '..', name + '.js'), 'utf8');
    vm.runInContext(source, ctx, {filename: name + '.js'});
  }
  return fn => vm.runInContext('(' + fn.toString() + ')()', ctx);
}

test('all official poems, forms and recommended decks use the live 6.5 values', () => game()(() => {
  let poems = 0, forms = 0, presets = 0;
  for (const [poet, pool] of Object.entries(config)) {
    for (const poem of pool.poems) {
      poems++;
      const rule = Poetry65.poems[poet][poem.title];
      assert.ok(['攻','守','转'].includes(rule.role) && ['前','中','后'].includes(rule.phase));
      assert.equal(poem.lines.length, 4);
      assert.deepEqual(poem.lines.map(({type,value}) => ({type,value})), rule.lines);
      assert.deepEqual(poem.full.ops, rule.fullOps);
    }
    for (const hero of pool.heroes) {
      forms++;
      assert.equal(hero.base.initHand, Poetry65.heroes[hero.id].stats.initHand);
      for (const preset of POEM63_PRESETS[hero.id]) {
        presets++;
        assert.equal(new Set(preset.titles).size, 4);
        assert.equal(makeDeck(poet, preset.titles).length, 16);
      }
    }
  }
  assert.equal(poems,72);
  assert.equal(forms,18);
  assert.equal(presets,36);
}));

test('each draft can fill four different poems with legal offers after any previous choice', () => game()(() => {
  for (const [poet, data] of Object.entries(Poetry65.poems)) {
    const titles = Object.keys(data);
    function inspect(picks) {
      if (picks.length === 4) return;
      const offers = Poetry65Clock.offers(titles,poet,picks);
      const remaining = titles.filter(t => !picks.includes(t));
      assert.equal(new Set(offers).size,3);
      assert.equal(new Set(offers.map(t => data[t].role)).size,new Set(remaining.map(t => data[t].role)).size);
      for (const offer of offers) {
        assert.ok(!picks.includes(offer));
        inspect([...picks,offer]);
      }
    }
    inspect([]);
  }
}));

test('phase bonus applies once to each seat, refreshes next round and respects armor cap', () => game()(() => {
  const poet = '李白';
  const titles = ['静夜思','望庐山瀑布','将进酒·节选','早发白帝城'];
  const seat = () => newPlayer(poet,poet,titles,{...DEF_STATS},'青莲剑侠');
  const p = seat(), e = seat();
  state = {player:p,enemy:e,round:1};
  const lines = makeDeck(poet,['静夜思']);
  resolveCards(p,e,[lines[0]]);
  assert.equal(p.armor,3);
  resolveCards(p,e,[lines[2]]);
  assert.equal(p.phaseHits,1);
  assert.equal(p.armor,5);
  resolveCards(e,p,[lines[0]]);
  assert.equal(e.phaseHits,1);
  state.round = 2;
  p.armor = ARMOR_CAP;
  resolveCards(p,e,[lines[0]]);
  assert.equal(p.armor,ARMOR_CAP);
  assert.equal(p.phaseHits,2);
  state.round = 3;
  resolveCards(p,e,[lines[0]]);
  assert.equal(p.phaseHits,2);
  resolveCards(p,e,[makeDeck(poet,['望庐山瀑布'])[0]]);
  assert.equal(p.phaseHistory['中'],1);
  for (const round of [5,9]) assert.equal(Poetry65Clock.phase(round),'后');
}));

test('a final recycling verse resolves before either seat is declared exhausted', () => game()(() => {
  const poet = '李白', titles = ['静夜思','客中行','望庐山瀑布','独坐敬亭山'];
  const seat = () => newPlayer(poet,poet,titles,{...DEF_STATS},'青莲剑侠');
  const p = seat(), e = seat();
  const recycled = p.deck.find(c => c.poem === '静夜思' && c.type === 'mend');
  p.grave = p.deck.filter(c => c !== recycled);
  p.deck = []; p.hand = [recycled];
  state = {player:p,enemy:e,round:3,turn:'player',selected:[],over:false};
  playCards(p,[recycled]);
  assert.equal(p.deck.length+p.hand.length,0);
  enemyTurn();
  assert.equal(state.over,false);
  assert.equal(state.round,4);
  assert.ok(p.deck.length+p.hand.length>0);
}));
