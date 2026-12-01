import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const WEB=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const ROOT=path.dirname(WEB);
const SOURCE=path.join(ROOT,'web-5.18-balanced');
const read=name=>fs.readFileSync(path.join(SOURCE,name),'utf8');
const write=(name,text)=>fs.writeFileSync(path.join(WEB,name),text,'utf8');
const sha=text=>crypto.createHash('sha256').update(text).digest('hex');
const swap=(text,old,next)=>{
  if(!text.includes(old)) throw new Error(`Missing source text: ${old}`);
  return text.replaceAll(old,next);
};
fs.mkdirSync(WEB,{recursive:true});
for(const name of ['styles.css','vfx.css','vfx.js','guidance.js']) write(name,read(name));

let engine=read('engine.js');
engine=swap(engine,'poemfight:5.18:balanced:build:v1','poemfight:5.20last:gufeng:build:v1');
write('engine.js',engine);

let data=read('game-data.js');
data=swap(data,'poemfight:5.18:balanced:pool:v1','poemfight:5.20last:gufeng:pool:v1');
data=swap(data,'追加破军2。','追加破军1。');
write('game-data.js',data);

let app=read('app.js');
app=swap(app,'function heroArt(poet){ return heroArtGen(poet); }',`function heroArt(poet){
  return ['李白','杜甫','王维','白居易','贾岛','高适'].includes(poet)
    ? '../assets/art_v3/portraits/gufeng/'+encodeURIComponent(poet)+'.webp'
    : heroArtGen(poet);
}`);
app=swap(app,'追加破军2。','追加破军1。');
app=swap(app,'（上限15）','（上限12）');
app=swap(app,'上限15点。','上限12点。');
app=swap(app,'手牌达到上限（默认7张）后','手牌达到当前形态上限（7—9张）后');
write('app.js',app);

let net=read('netcode.js');
net=swap(net,'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js','vendor/peerjs-1.5.4.min.js');
net=swap(net,'szy518b-','szy520last-');
net=swap(net,'POEM518','POEM520');
write('netcode.js',net);

const info=JSON.parse(read('build-info.json'));
Object.assign(info,{
  buildId:'web-5.20last',edition:'5.20last-gufeng',
  protocol:'poemfight-peer/5.12-hostauth-5.20last-r1',
  displayVersion:'5.20last',rulesSource:'web-5.12',
  numericSource:'web-5.18-balanced',
  numericProfileSource:'docs/design-5.18/02_analysis/supporting/5.18-balanced-profile.json',
  artworkSource:{portraits:'assets/art_v3/portraits/gufeng',cards:'assets/art_v4'},
  storage:{pool:'poemfight:5.20last:gufeng:pool:v1',build:'poemfight:5.20last:gufeng:build:v1',ui:'poemfight:5.20last:gufeng:ui:v1'},
  roomPrefix:'szy520last-',
  displayCorrections:['高适绝艺文案：破军 1','护甲上限文案：12','固定四首 / 16 张；自由加点 1；三形态回抽 2']
});
write('build-info.json',JSON.stringify(info,null,2)+'\n');
write('build-info.js','/* 5.20last: frozen 5.12 mechanism and approved 5.18 numeric profile. */\n(function(root){\n  root.POEM520_BUILD_INFO=Object.freeze('+JSON.stringify(info,null,2)+');\n})(globalThis);\n');

let html=read('index.html');
html=swap(html,'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js','vendor/peerjs-1.5.4.min.js');
html=swap(html,'../web-5.18-shared/edition-5.18.css','edition.css');
html=swap(html,'5.18','5.20last');
// The card resolver is intentionally the unchanged, read-only upstream adapter.
html=swap(html,'../web-5.20last-shared/inkscroll-512-verse-adapter.js','../web-5.18-shared/inkscroll-512-verse-adapter.js');
html=swap(html,'诗战 5.20last Balanced · 千秋诗宴｜冻结机制·数值衡制','诗战 5.20last · 古风典藏｜5.12规则 · 平衡数值');
html=swap(html,'完整保留 4.7 机制与结算顺序','采用 5.12 规则与结算顺序');
html=swap(html,'4.7 MECHANISM LOCK / 5.20last-B NUMERIC PROFILE','5.20last / 5.12 RULES / BALANCED VALUES');
html=swap(html,'四 · 七 机 制 冻 结　｜　五 · 一 八 衡 制 数 值','5.20last · 古风典藏　｜　5.12 规则 · 平衡数值');
html=swap(html,'<span class="editionTag">衡制规则</span>','<span class="editionTag">5.20last</span>');
html=swap(html,'<b>牌库即生命</b>，多带更耐打；英雄决定携带上限。','<b>牌库即生命</b>。本版固定携带四首诗，共16张牌。');
html=swap(html,'<b>手牌上限默认7张</b>','<b>手牌上限由形态与加点决定（7—9张）</b>');
html=swap(html,'<b>护甲上限15点</b>','<b>护甲上限12点</b>');
html=swap(html,'追加破军2。','追加破军1。');
html=swap(html,'每位诗人有<b>青年 / 中年 / 晚年三个人生形态</b>：青年才思泉涌（回抽3）却手浅诗少；晚年博识厚重（手上限9、携诗4）却才思迟缓（回抽1）。再用<b>3点</b>在四项属性上自由加点，走出你自己的打法。','每位诗人有<b>青年 / 中年 / 晚年三个人生形态</b>：基础起手分别为5 / 4 / 4张，手牌上限为7 / 8 / 9张；每回合均抽2张。本版固定携带<b>四首诗，共16张</b>，并有<b>1点</b>可在尚未达到上限的属性上自由分配。');
write('index.html',html);
let css=fs.readFileSync(path.join(ROOT,'web-5.18-shared/edition-5.18.css'),'utf8');
css=css.replaceAll('4.7 MECHANISM LOCK  //  5.18-B NUMERIC PROFILE','5.20last  //  5.12 RULES + BALANCED VALUES').replaceAll('05.18-B','5.20last').replaceAll('BALANCED PROFILE / 5.20last','古风典藏 / 5.20last');
write('edition.css',css);
write('source-provenance.json',JSON.stringify({version:'5.20last',baseline:'web-5.18-balanced',profilePayloadSha256:info.profilePayloadSha256,sourceHashes:Object.fromEntries(['game-data.js','engine.js','app.js','netcode.js','index.html'].map(name=>[name,sha(read(name))])),changes:['仅版本与存储/联机隔离','六位诗人古风立绘 URL 桥','高适/护甲/英雄与卡组说明文本修正','本地固定 PeerJS 1.5.4']},null,2)+'\n');
console.log('Built web-5.20last from unchanged web-5.18-balanced sources.');
