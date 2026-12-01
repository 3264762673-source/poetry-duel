(() => {
  const actions={deckSwap:'swap',deckAuto:'auto',deckBattle:'confirm',deckBattle2:'confirm',heroToDeck:'deck',springFull:'fullscreen',tableLogButton:'journal',guideStart:'duel',springViewArt:'moon'};
  for(const [id,glyph] of Object.entries(actions))document.getElementById(id).prepend(gameIcon(glyph));
  const elementKey = document.createElement('div');
  elementKey.className = 'elementKey';
  elementKey.setAttribute('aria-label','五行标记');
  for (const [name,glyph] of Object.entries(elementGlyphs)) {
    const label=document.createElement('span');
    label.append(gameIcon(glyph),document.createTextNode(name));
    elementKey.append(label);
  }
  document.querySelector('#page-guide .guideCard:nth-child(2) h3').after(elementKey);
  const quick = document.getElementById('hallQuick');
  quick.addEventListener('click', () => state&&!state.over?PoemTableBridge.quickStart():Quick65.open());

  // Roster, forms and poem picks are rebuilt by the 6.4 renderer after a choice.
  const groups = ['#poetGrid','#heroForms','#deckPoemGrid'];
  const selectors = '.poetCard,.heroCard,.poemPick';
  for (const id of groups) {
    const group = document.querySelector(id);
    let pendingFocus = null;
    const keyOf = item => item.dataset.poet || item.dataset.hero || item.dataset.title;
    function enhance() {
      group.querySelectorAll(selectors).forEach(item => {
        item.tabIndex = 0;
        item.setAttribute('role','button');
        item.setAttribute('aria-pressed',String(item.matches('.sel,.picked')));
        if (pendingFocus && keyOf(item) === pendingFocus) item.focus({preventScroll:true});
      });
      pendingFocus = null;
    }
    new MutationObserver(enhance).observe(group,{childList:true});
    enhance();
    group.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const item = event.target.closest(selectors);
      if (!item) return;
      event.preventDefault();
      pendingFocus = keyOf(item);
      item.click();
    });
  }
})();
