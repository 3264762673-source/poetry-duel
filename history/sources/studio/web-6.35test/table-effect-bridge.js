/* Observe completed engine operations. Visual feedback never changes rule state. */
(() => {
  const emit = detail => window.dispatchEvent(new CustomEvent('poem63:effect', {detail}));
  const side = actor => actor === state?.player ? 'player' : 'enemy';
  const apply = applyOp;
  applyOp = function(actor, target, op, ctx) {
    const result = apply.apply(this, arguments);
    if (document.body.classList.contains('table-enabled')) emit({
      kind: op.type, actor: side(actor), target: side(target), result,
      title: ctx?.card?.poem || (ctx?.big ? '整诗绝技' : '诗人绝艺'),
      verse: ctx?.card?.verse || '', color: ctx?.card?.color || '金', big: !!ctx?.big
    });
    return result;
  };
  const resolve = resolveCards;
  resolveCards = function(actor, target, cards) {
    if (document.body.classList.contains('table-enabled') && analyzeCards(cards).ok)
      emit({kind:'play', actor:side(actor), target:side(target), title:'落句成章', result:cards.length+' 句入席', color:cards[0]?.color||'金'});
    return resolve.apply(this, arguments);
  };
  const resonance = resoFX;
  resoFX = function(actor, name) {
    if (document.body.classList.contains('table-enabled')) emit({kind:'resonance',actor:side(actor),target:side(actor),title:name,result:'意境共鸣触发',color:'金',big:true});
    return resonance.apply(this,arguments);
  };
})();
