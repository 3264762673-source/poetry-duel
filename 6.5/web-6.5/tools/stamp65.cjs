// Hash the same versioned inputs on any host, independently of checkout line endings.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
const hash=files=>crypto.createHash('sha256').update(files.map(f=>f+'\0'+read(f)).join('\0')).digest('hex');
const info=JSON.parse(read('build-info.json'));
info.mechanismHash=hash(['engine.js','netcode.js','verse-boons.js','phase-clock.js']);
info.gameplayDataHash=hash(['game-data.js','card-profile-635.js','forms-64.js','poetry-profile.js']);
info.activeConfigHash=info.gameplayDataHash;
info.numericSource='6.5-poem-and-hero-profile';
info.numericProfileSource='poetry-profile.js';
info.profilePayloadSha256=crypto.createHash('sha256').update(read('poetry-profile.js')).digest('hex');
info.rulesSource='6.4 原牌桌 + 6.5 应时与快构';
info.displayCorrections=['72 首诗逐首意图与阶段','每席每轮一次应时','四轮三选一组成十六句'];
for(const key of ['numericChangeCount','effectEntryChangeCount','profileShapeHash','profileBeforeSha256'])delete info[key];
const data=JSON.stringify(info,null,2);
fs.writeFileSync(path.join(root,'build-info.json'),data+'\n');
fs.writeFileSync(path.join(root,'build-info.js'),'globalThis.POEM520_BUILD_INFO=Object.freeze('+data+');\n');
