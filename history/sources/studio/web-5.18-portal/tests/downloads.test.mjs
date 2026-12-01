import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const portal = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(portal, 'portal-data.js'), 'utf8'), sandbox);
const downloads = sandbox.window.PORTAL_DATA.expectedDownloads;
const expected = [
  '../deliverables/5.18/poemfight-5.18-website.zip',
  '../deliverables/5.18/poemfight-5.18-all-card-images.zip',
  '../deliverables/5.18/poemfight-5.18-complete-delivery.zip',
  '../outputs/print-5.18/original/poemfight-5.18-original-fronts-a3.pdf',
  '../outputs/print-5.18/original/poemfight-5.18-original-backs-a3.pdf',
  '../outputs/print-5.18/balanced/poemfight-5.18-balanced-fronts-a3.pdf',
  '../outputs/print-5.18/balanced/poemfight-5.18-balanced-backs-a3.pdf'
];

assert.deepEqual(Array.from(downloads, item => item.relativePath), expected, 'download manifest must list all expected delivery ZIPs and four print PDFs');
for (const item of downloads) assert.equal(item.exists, fs.existsSync(path.resolve(portal, item.relativePath)), `${item.relativePath}: generated state must be truthful`);

const app = fs.readFileSync(path.join(portal, 'portal.js'), 'utf8');
const index = fs.readFileSync(path.join(portal, 'index.html'), 'utf8');
assert.match(app, /D\.expectedDownloads\.forEach/, 'download view must render the build data');
assert.match(app, /item\.exists/, 'missing files must not be presented as links');
assert.doesNotMatch(index, /尚未在此门户登记/, 'static fallback must be final delivery guidance, not a placeholder');
console.log('expected download manifest and truthful availability status passed');
