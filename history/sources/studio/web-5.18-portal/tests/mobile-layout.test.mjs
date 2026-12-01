import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const portal = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(portal, 'portal.css'), 'utf8');

// Guard the known 390px overflow sources without hiding horizontal overflow globally.
assert.doesNotMatch(css, /body\s*\{[^}]*overflow-x\s*:\s*hidden/i, 'layout must not conceal overflow at the body');
assert.match(css, /\.top\{[^}]*flex-wrap:wrap/, 'mobile header must wrap instead of pushing navigation off-screen');
assert.match(css, /\.top nav\{[^}]*width:100%[^}]*min-width:0/, 'mobile navigation must become its own shrinkable row');
assert.match(css, /\.filters\{[^}]*grid-template-columns:minmax\(0,1fr\)/, 'filters must collapse to one shrinkable column');
assert.match(css, /\.filters label,\.filters select,\.filters input\{[^}]*min-width:0/, 'filter controls must allow intrinsic widths to shrink');
assert.match(css, /\.change>\*\{[^}]*overflow-wrap:anywhere/, 'comparison rows must wrap long targets');
assert.match(css, /\.provenance,.download-placeholder\{[^}]*overflow-wrap:anywhere/, 'hash and path text must wrap');
assert.match(css, /\.scroll-preview\{max-width:100%/, 'scroll images must stay within the viewport');

console.log('mobile layout static guards passed');
