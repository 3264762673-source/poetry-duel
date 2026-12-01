/* Shared by the game and the simulation. Each seat can earn one accent per round. */
globalThis.Poetry65Clock=Object.freeze({
  offers(deck,poet,picks){
    const remaining=deck.filter(t=>!picks.includes(t));
    const titles=['攻','守','转'].map(r=>remaining.find(t=>Poetry65.poems[poet][t].role===r)).filter(Boolean);
    return [...titles,...remaining.filter(t=>!titles.includes(t))].slice(0,3);
  },
  phase(round){return round<=2?'前':round<=4?'中':'后'},
  effect:{攻:'attack',守:'defense',转:'draw'},
  label:{攻:'攻击',守:'防御',转:'运转'},
  bonus:{攻:'攻击 1',守:'护甲 1',转:'抽 1 张'},
  match(card,round){return Poetry65.poems[card.poet]?.[card.poem]?.phase===this.phase(round)}
});
