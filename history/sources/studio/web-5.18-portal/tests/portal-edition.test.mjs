import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const portal = path.resolve(here, '..');
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(portal, 'portal-data.js'), 'utf8'), sandbox);
const data = sandbox.window.PORTAL_DATA;
const poetCodes = { 李白: 'LB', 杜甫: 'DF', 王维: 'WV', 白居易: 'BJY', 贾岛: 'JD', 高适: 'GS' };
const physicalCardId = card => `P518${card.edition}-${poetCodes[card.poet]}-${String(card.poemIndex + 1).padStart(2, '0')}-${String(card.line).padStart(2, '0')}`;

// This is the exact edition-keyed lookup contract used by portal.js.
const poemForCard = card => (card.edition === 'B' ? data.balanced : data.original)
  .poems.find(poem => poem.poet === card.poet && poem.title === card.poem);

function assertEditionRoundTrip(edition, card) {
  const poem = poemForCard(card);
  assert.ok(poem, `${edition}: selected card must resolve to a poem`);
  assert.equal(card.edition, edition, `${edition}: selected card carries its edition`);
  assert.ok(poem.cards.every(item => item.edition === edition), `${edition}: detail card group cannot cross editions`);
  assert.ok(poem.cards.every(item => item.id.startsWith(`P518${edition}-`)), `${edition}: detail IDs keep the matching prefix`);
  assert.equal(poem.cards[card.line - 1].id, card.id, `${edition}: clicked card remains in its own detail group`);
}

for (const edition of ['O', 'B']) {
  const cards = edition === 'B' ? data.balanced.cards : data.original.cards;
  assert.equal(cards.length, 288, `${edition}: full card count`);
  assert.equal(new Set(cards.map(card => card.id)).size, 288, `${edition}: every card ID is unique`);
  for (const card of cards) assert.equal(card.id, physicalCardId(card), `${edition}: portal ID matches the physical-card view-model formula`);
}

const originalCard = data.original.cards.find(card => card.poet === '贾岛' && card.type === 'seek');
const balancedFilteredCard = data.balanced.cards.find(card => card.poet === '贾岛' && card.type === 'seek');
assertEditionRoundTrip('O', originalCard);
assertEditionRoundTrip('B', balancedFilteredCard);

const app = fs.readFileSync(path.join(portal, 'portal.js'), 'utf8');
assert.match(app, /const poemForCard=c=>ed\[c\.edition\]/, 'detail lookup must key from the clicked card edition');
assert.match(app, /x\.onclick=\(\)=>open\(c\)/, 'atlas click must pass the clicked record rather than poem text only');
assert.match(app, /edition-stamp/, 'each detail card must carry a visible edition stamp');

console.log('portal edition routing: O→O and B→B passed');
