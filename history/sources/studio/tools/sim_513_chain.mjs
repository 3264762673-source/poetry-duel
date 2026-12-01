import { loadBrowserData } from "../web-5.13/tests/test-helpers.mjs";

const { data } = loadBrowserData();

function shuffled(items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function deckFromPoems(poems) {
  return poems.flatMap((poem) => poem.cards.map((card, index) => ({
    color: card.color,
    accept: [...new Set([
      ...(index < poem.cards.length - 1 ? [poem.cards[index + 1].color] : []),
      ...(card.extraAccept || []),
    ])],
  })));
}

function longest(cards, cap = 4) {
  let best = 0;
  function dfs(last, rest, length) {
    best = Math.max(best, length);
    if (length >= cap) return;
    rest.forEach((card, index) => {
      if (!last || last.accept.includes(card.color)) {
        dfs(card, [...rest.slice(0, index), ...rest.slice(index + 1)], length + 1);
      }
    });
  }
  dfs(null, cards, 0);
  return best;
}

for (const handSize of [5, 6, 7, 8, 9]) {
  const counts = [0, 0, 0, 0, 0];
  for (let sample = 0; sample < 20000; sample += 1) {
    const pool = data.pools[Math.floor(Math.random() * data.pools.length)];
    const poems = shuffled(pool.poems).slice(0, 4);
    const hand = shuffled(deckFromPoems(poems)).slice(0, handSize);
    counts[longest(hand)] += 1;
  }
  console.log(handSize, counts.map((count) => (count / 200).toFixed(1) + "%").join(" / "));
}
