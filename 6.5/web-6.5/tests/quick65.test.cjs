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
    render: noop, Sfx: {draw: noop}, NET: {on:false},
  });
  ctx.window = ctx;
  for (const name of ['flashHit','slashFX','floatFX','shieldFX','shredFX','drawFX',
    'pierceFX','mendFX','seekFX','chainFX','pasFX','poemCinematic','burstFX','resoFX','showEndOverlay']) {
    ctx[name] = noop;
  }
  for (const name of ['build-info','card-profile-635','forms-64','poetry-profile',
    'phase-clock','game-data','deck-presets','engine','verse-boons']) {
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

test('each of the 18 forms resolves its own skill exactly once and only on its trigger', () => game()(() => {
  // A dot separates cards from different poems. Positive and negative plays share one lab deck.
  const examples={
    青莲剑侠:['attack','defense'],翰林谪仙:['draw draw','draw.draw'],捉月狂客:['draw draw draw draw','draw draw draw'],
    裘马少年:['defense','defense defense'],困守长安:['defense','attack'],草堂诗圣:['draw','draw draw'],
    少年及第:['draw:1','draw:2'],亦官亦隐:['attack defense','attack draw'],辋川居士:['draw draw','draw.draw'],
    长安居易:['draw.draw draw','draw.draw'],江州司马:['draw.draw','draw draw'],醉吟先生:['draw','defense'],
    云房无本:['defense','defense defense'],推敲行者:['attack seek','attack draw'],长江主簿:['draw:4','draw:2'],
    梁宋浪游:['draw attack','draw'],蓟门从军:['attack draw','attack'],渤海县侯:['defense','defense'],
  };
  assert.equal(new Set(Object.values(Poetry65.skills).map(s=>s.name)).size,18);
  for(const [poet,cfg] of Object.entries(config))for(const form of cfg.heroes){
    const skill=Poetry65.skills[form.id], scenarios=examples[form.id];
    for(const [i,pattern] of scenarios.entries()){
      const seat=()=>newPlayer(poet,poet,null,{...DEF_STATS,...form.base},form.id);
      const p=seat(), e=seat();
      state={player:p,enemy:e,round:1,netlog:[]};
      p.armor=2;p.grave.push(...p.deck.splice(-3));
      const template=p.deck[0];
      const cards=pattern.split('.').flatMap((group,g)=>group.split(' ').map((token,index)=>{
        const [type,line]=token.split(':');
        return {...template,id:uid(),poem:'实验'+g,lineNo:line?Number(line):index+1,maxLine:4,
          type,value:1,color:'木',accept:['木'],fullOps:[],resonanceTag:null};
      }));
      e.played=Array(i===0?3:2).fill(template);
      if(skill.type==='seek'){
        const anchor=cards.find(c=>c.type===skill.anchor)||cards[0];
        p.deck.slice(0,3).forEach(c=>{c.poem=anchor.poem});
      }
      p.hand=cards.slice();
      playCards(p,cards);
      resolveCards(p,e,cards);
      const receipts=state.netlog.filter(line=>line.includes('〖'+skill.name+'〗'));
      assert.equal(receipts.length,i===0?1:0,form.id+' '+pattern);
      if(i===0&&form.id==='裘马少年'){assert.equal(p.armor,2);assert.equal(e.grave.length,3)}
      if(i===0&&form.id==='翰林谪仙'){assert.ok(p.hand.some(c=>c.id===cards[0].id));assert.ok(!p.grave.some(c=>c.id===cards[0].id))}
      if(i===0&&form.id==='醉吟先生'){assert.equal(p.armor,1);assert.equal(p.hand.length,3)}
    }
  }
}));

test('a boon waits between settlement and normal draw, ignores passes and stale confirmations', () => game()(() => {
  const seat=()=>newPlayer('席','李白',null,{...DEF_STATS},'青莲剑侠');
  const p=seat(),e=seat();
  state={player:p,enemy:e,round:1,netlog:[],turn:'enemy'};
  VerseBoons.enable(state);
  roundResolve();assert.equal(state.round,2);assert.equal(state.boon.round,0);
  p.grave.push(...p.deck.splice(-4));
  const reserve=p.hand.length;
  const card=p.hand[0];card.type='defense';card.value=2;card.poem='实验';
  playCards(p,[card]);
  Math.random=()=>0.25;
  roundResolve();
  assert.equal(state.round,2);assert.equal(p.armor,2);assert.equal(p.hand.length,reserve-1);
  assert.equal(state.boon.pending,'archive');assert.equal(state.boon.owner,'host');
  const choice={key:'archive',round:2,match:state.boon.match,ids:p.grave.slice(0,3).map(c=>c.id)};
  assert.equal(VerseBoons.confirmArchive(state,'guest',choice),false);
  assert.equal(VerseBoons.confirmArchive(state,'host',{...choice,ids:[]}),false);
  assert.equal(VerseBoons.confirmArchive(state,'host',choice),true);
  assert.equal(state.round,3);assert.equal(p.hand.length,reserve-1+p.stats.drawPerTurn);
  assert.equal(VerseBoons.confirmArchive(state,'host',choice),false);
  Math.random=()=>0.65;
  playCards(e,[e.hand[0]]);
  roundResolve();assert.equal(state.boon.last.owner,'guest');assert.equal(state.boon.last.key,'guard');
  assert.equal(state.boon.last.round,3);assert.equal(state.round,4);
  const drawLog=state.netlog.findIndex(s=>s.includes('第4轮</b>'));
  const boonLog=state.netlog.findIndex(s=>s.includes('砚石为屏'));
  assert.ok(drawLog>=0&&boonLog>drawLog);
}));
