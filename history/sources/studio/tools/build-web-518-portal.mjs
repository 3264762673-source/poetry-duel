/** Build the local 5.18 delivery portal from the locked 5.12 pool and approved balance profile. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'web-5.12', 'game-data.js');
const profileFile = path.join(root, 'docs', 'design-5.18', '02_analysis', 'supporting', '5.18-balanced-profile.json');
const artFile = path.join(root, 'assets', 'art_v4', 'manifest.json');
const output = path.join(root, 'web-5.18-portal');
const read = file => fs.readFileSync(file, 'utf8');
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function extractArray(js, declaration) {
  const at = js.indexOf(declaration);
  if (at < 0) throw new Error(`Cannot find ${declaration}`);
  const start = js.indexOf('[', at);
  let depth = 0, quote = '', escape = false;
  for (let i = start; i < js.length; i++) {
    const c = js[i];
    if (quote) { if (escape) escape = false; else if (c === '\\') escape = true; else if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === '[') depth++;
    if (c === ']' && --depth === 0) return JSON.parse(js.slice(start, i + 1));
  }
  throw new Error(`Unclosed ${declaration}`);
}
function deepClone(v) { return JSON.parse(JSON.stringify(v)); }
function setPath(target, value, pools) {
  const parts = target.replace(/\[/g, '.').replace(/\]/g, '').split('.');
  let obj = { POOLS: pools };
  for (let i = 0; i < parts.length - 1; i++) obj = obj[parts[i]];
  obj[parts.at(-1)] = value;
}
function getPath(target, pools) {
  return target.replace(/\[/g, '.').replace(/\]/g, '').split('.').reduce((obj, key) => obj[key], { POOLS: pools });
}
function effect(type, value) {
  const names = { attack:'攻击', defense:'护甲', draw:'抽', pierce:'破军', mend:'归卷', seek:'寻句', chainatk:'势', shred:'裂甲' };
  return `${names[type] || type} ${value}`;
}
function effectOps(ops = []) { return ops.map(o => effect(o.type, o.value)).join('、'); }
const POET_CODES = { 李白: 'LB', 杜甫: 'DF', 王维: 'WV', 白居易: 'BJY', 贾岛: 'JD', 高适: 'GS' };
function cardId(edition, poet, poemIndex, lineIndex) {
  const poetCode = POET_CODES[poet];
  if (!poetCode) throw new Error(`Unknown poet code: ${poet}`);
  return `P518${edition}-${poetCode}-${String(poemIndex).padStart(2, '0')}-${String(lineIndex).padStart(2, '0')}`;
}

const originalPools = extractArray(read(source), 'const POOLS =');
const profile = JSON.parse(read(profileFile));
if (hash(source) !== profile.sourceHashes.gameDataSha256) throw new Error('The authoritative 5.12 game-data hash does not match the approved profile.');
const balancedPools = deepClone(originalPools);
for (const change of [...profile.heroChanges, ...profile.poolNumericChanges]) {
  if (getPath(change.target, balancedPools) !== change.old) throw new Error(`Profile old-value mismatch: ${change.target}`);
  setPath(change.target, change.next, balancedPools);
  if (getPath(change.target, balancedPools) !== change.next) throw new Error(`Profile write mismatch: ${change.target}`);
}
const artManifest = JSON.parse(read(artFile));
const artByPoem = new Map(artManifest.poems.map(p => [`${p.poet}|${p.title}`, p]));
function makeEdition(pools, code, title) {
  const cards = [], poems = [], heroes = [];
  pools.forEach((pool, poolIndex) => {
    pool.heroes.forEach(hero => heroes.push({ poet: pool.poet, identity: pool.identity, ...hero }));
    pool.poems.forEach((poem, poemIndex) => {
      const art = artByPoem.get(`${pool.poet}|${poem.title}`);
      const poemCards = poem.cards.map((card, lineIndex) => {
        const accept = lineIndex < poem.cards.length - 1 ? [poem.cards[lineIndex + 1].color] : [];
        for (const c of card.extraAccept || []) if (!accept.includes(c)) accept.push(c);
        const artPath = art?.cards?.web?.[lineIndex]?.path || null;
        const record = { id: cardId(code, pool.poet, poemIndex + 1, lineIndex + 1), edition: code, poet: pool.poet, poem: poem.title, poemIndex, line: lineIndex + 1, role: ['起','承','转','合'][lineIndex], verse: card.verse, color: card.color, type: card.type, value: card.value, effect: effect(card.type, card.value), accept, tags: poem.tags || [], full: poem.full, art: artPath ? `../assets/art_v4/${artPath}` : null, quality: art?.qualityTier || 'missing' };
        cards.push(record); return record;
      });
      poems.push({ poet: pool.poet, identity: pool.identity, title: poem.title, tags: poem.tags || [], full: poem.full, cards: poemCards, scroll: art?.runtime?.path ? `../assets/art_v4/${art.runtime.path}` : null, artState: art?.qualityTier || 'missing' });
    });
  });
  return { code, title, cards, poems, heroes };
}
const original = makeEdition(originalPools, 'O', '原典 · 5.18-O');
const balanced = makeEdition(balancedPools, 'B', '衡制 · 5.18-B');
const changes = [...profile.systemChanges, ...profile.heroChanges, ...profile.poolNumericChanges].map(c => ({ target:c.target, poet:c.poet || '系统', poem:c.poem || '', old:c.old, next:c.next }));
const portalData = {
  schema: 'poemfight.portal-5.18/v1', generatedFrom: { gameData: 'web-5.12/game-data.js', gameDataSha256: hash(source), profile: 'docs/design-5.18/02_analysis/supporting/5.18-balanced-profile.json', profileSha256: hash(profileFile), artManifest: 'assets/art_v4/manifest.json', artManifestSha256: hash(artFile) },
  counts: { poems: original.poems.length, cards: original.cards.length, artReady: artManifest.counts.readyPoems, artDraft: artManifest.poems.filter(p => p.qualityTier === 'draft').length, changeCount: changes.length },
  launch: { original: fs.existsSync(path.join(root, 'web-5.18-original', 'index.html')), balanced: fs.existsSync(path.join(root, 'web-5.18-balanced', 'index.html')) },
  expectedDownloads: [
    ['网站交付包', '../deliverables/5.18/poemfight-5.18-website.zip'],
    ['全卡图像包', '../deliverables/5.18/poemfight-5.18-all-card-images.zip'],
    ['完整交付包', '../deliverables/5.18/poemfight-5.18-complete-delivery.zip'],
    ['原典版正面 A3 PDF', '../outputs/print-5.18/original/poemfight-5.18-original-fronts-a3.pdf'],
    ['原典版背面 A3 PDF', '../outputs/print-5.18/original/poemfight-5.18-original-backs-a3.pdf'],
    ['衡制版正面 A3 PDF', '../outputs/print-5.18/balanced/poemfight-5.18-balanced-fronts-a3.pdf'],
    ['衡制版背面 A3 PDF', '../outputs/print-5.18/balanced/poemfight-5.18-balanced-backs-a3.pdf']
  ].map(([label, relativePath]) => ({ label, relativePath, exists: fs.existsSync(path.resolve(output, relativePath)) })),
  original, balanced, changes,
  docs: [
    ['业界卡牌 UI 与实体印刷参考', '../docs/design-5.18/01_references/业界卡牌UI与实体印刷参考.md'],
    ['数值审计与提案', '../docs/design-5.18/02_analysis/5.12数值审计与纯数值平衡提案.md'],
    ['迁移审计', '../docs/design-5.18/02_analysis/5.12到5.18迁移审计.md'],
    ['规则冻结', '../docs/design-5.18/03_rules/5.18机制冻结与纯数值修改Rules.md'],
    ['实体卡 UI / 印刷 Rules', '../docs/design-5.18/03_rules/5.18实体卡UI与印刷Rules.md'],
    ['制作结论', '../docs/design-5.18/04_conclusions/5.18设计与制作结论.md'],
    ['72 诗逐字段旧新表', '../docs/design-5.18/02_analysis/supporting/72诗逐字段旧新表.md'],
    ['交付验收记录', '../docs/design-5.18/05_delivery/5.18交付验收记录.md']]
};

const index = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="诗战 5.18 本地静态交付门户"><title>诗战 · 5.18 交付门户</title><link rel="stylesheet" href="portal.css"></head><body><header class="top"><a class="brand" href="#home">诗战 <b>5.18</b></a><nav><a href="#editions">版本</a><a href="#atlas">图鉴</a><a href="#compare">对比</a><a href="#scrolls">长卷</a><a href="#research">规则/研究</a><a href="#downloads">下载</a></nav></header><main><section id="home" class="hero"><p class="eyebrow">LOCAL DELIVERY PORTAL · DRAFT / 样张</p><h1>诗入牌阵，四句成卷。</h1><p>5.18 版本入口、完整卡池与可追溯的数值对照。所有卡面图像为草稿资产，供网页验证与审阅使用，尚非量产稿。</p><div id="edition-cta" class="edition-cta"></div></section><section id="editions"><div class="section-head"><p class="eyebrow">版本入口</p><h2>原典与衡制，始终分明</h2></div><div id="edition-cards" class="edition-cards"></div></section><section id="atlas"><div class="section-head"><p class="eyebrow">288 张卡 · 双版本数值视图</p><h2>卡牌图鉴</h2><p>五行以文字、固定轮廓与色彩并行标识；筛选或搜索后点击卡片可查看整诗与四段连续长卷。</p></div><div class="filters"><label>查看版本 <select id="edition-select"><option value="O">原典 5.18-O</option><option value="B">衡制 5.18-B</option></select></label><label>诗人 <select id="poet-select"><option value="">全部诗人</option></select></label><label>五行 <select id="color-select"><option value="">全部五行</option><option>金</option><option>木</option><option>水</option><option>火</option><option>土</option></select></label><label class="search">检索 <input id="search" placeholder="诗题、诗句、效果、标签…"></label></div><p id="result-count" class="result-count"></p><div id="atlas-grid" class="atlas-grid"></div></section><section id="compare"><div class="section-head"><p class="eyebrow">O / B</p><h2>数值变化对比</h2><p>只展示批准的纯数值覆盖；机制、诗文、五行与卡序保持不变。</p></div><div class="filters"><label>筛选诗人 <select id="change-poet"><option value="">全部</option></select></label><label class="search">搜索 <input id="change-search" placeholder="诗题或目标字段"></label></div><div id="change-summary" class="metrics"></div><div id="changes" class="change-list"></div></section><section id="scrolls"><div class="section-head"><p class="eyebrow">72 首 · 起承转合</p><h2>连续长卷</h2><p>点击任一诗，按 01 起 / 02 承 / 03 转 / 04 合审阅同一母卷的四段切片。</p></div><div class="filters"><label>诗人 <select id="scroll-poet"><option value="">全部诗人</option></select></label><label class="search">检索 <input id="scroll-search" placeholder="诗题或标签"></label></div><div id="scroll-list" class="scroll-list"></div></section><section id="research"><div class="section-head"><p class="eyebrow">可追溯资料</p><h2>规则、研究与平衡报告</h2></div><div id="doc-list" class="doc-list"></div><div id="provenance" class="provenance"></div></section><section id="downloads"><div class="section-head"><p class="eyebrow">DOWNLOADS</p><h2>下载区</h2></div><div class="download-placeholder"><b>交付包尚未在此门户登记。</b><span>原典版与衡制版将按独立目录提供；当前请通过版本入口启动网页对局。卡图均明确标识为 DRAFT / 样张，未宣称为印厂量产包。</span></div></section></main><dialog id="detail"><button class="close" aria-label="关闭">×</button><div id="detail-body"></div></dialog><footer>诗战 5.18 · 本地静态门户 · 数据由 5.12 权威卡池与已验证 5.18 衡制覆盖层生成</footer><script src="portal-data.js"></script><script src="portal.js"></script></body></html>`;

const css = `:root{--ink:#1d2630;--paper:#f6f0e4;--paper2:#ece2d0;--line:#cdbfa9;--blue:#294861;--red:#9f3828;--muted:#69727a;--gold:#a47827;--wood:#3e6a45;--water:#246b8a;--fire:#a63a26;--earth:#82613a}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:radial-gradient(circle at 18% 5%,#fff8ea,transparent 34rem),var(--paper);color:var(--ink);font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif}.top{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;padding:12px max(4vw,24px);background:#f6f0e4ed;border-bottom:1px solid var(--line);backdrop-filter:blur(8px)}.brand{color:var(--ink);font-size:19px;text-decoration:none;letter-spacing:.12em}.brand b{color:var(--red)}nav{display:flex;gap:18px;flex-wrap:wrap}nav a{color:var(--muted);text-decoration:none;font-size:13px}main{max-width:1300px;margin:auto;padding:0 24px 78px}.hero{padding:88px 0 68px;max-width:780px}.eyebrow{margin:0;color:var(--red);font-weight:800;font-size:11px;letter-spacing:.15em}.hero h1{font-family:STSong,"SimSun",serif;font-size:clamp(42px,7vw,78px);line-height:1.1;margin:12px 0 20px;letter-spacing:.04em}.hero>p:not(.eyebrow),.section-head>p{color:var(--muted);max-width:760px;font-size:16px}.edition-cta,.edition-cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:28px}.edition{border:1px solid var(--line);padding:20px;border-radius:9px;background:#fffaf0;text-decoration:none;color:var(--ink);display:block}.edition:hover{transform:translateY(-2px);box-shadow:0 6px 22px #3d2a1620}.edition.o{border-left:6px solid var(--blue)}.edition.b{border-left:6px solid var(--red)}.edition .badge{font-size:12px;font-weight:800}.edition strong{font-size:21px;display:block;margin:8px 0}.edition small{color:var(--muted)}section{padding:70px 0 0}.section-head h2{font-family:STSong,"SimSun",serif;font-size:34px;line-height:1.2;margin:7px 0}.filters{display:flex;flex-wrap:wrap;gap:12px;padding:14px;margin:24px 0 8px;background:#efe6d5;border:1px solid var(--line);border-radius:8px}.filters label{display:flex;align-items:center;gap:7px;font-size:12px;font-weight:700}.filters select,.filters input{border:1px solid #bfb09b;border-radius:5px;padding:7px;background:#fffdf8;color:var(--ink);font:inherit}.filters .search{flex:1;min-width:180px}.filters .search input{width:100%}.result-count{color:var(--muted);font-size:13px}.atlas-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:13px}.card{min-height:260px;position:relative;overflow:hidden;border-radius:8px;border:1px solid #c9b99f;background:#ddd;color:white;cursor:pointer;isolation:isolate}.card:hover{outline:3px solid #bfa067}.card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}.card:after{content:"";position:absolute;inset:0;background:linear-gradient(#1b1e2185,transparent 40%,#16130fe0);z-index:-1}.card .topline,.card .bottom{position:absolute;left:12px;right:12px}.card .topline{top:10px;display:flex;justify-content:space-between;font-size:12px;font-weight:800}.card .bottom{bottom:10px}.card .verse{font-family:STSong,"SimSun",serif;font-size:19px;line-height:1.35;text-shadow:0 1px 2px #000}.card .effect{font-weight:900;margin-top:7px}.tag,.wuxing{display:inline-flex;align-items:center;gap:4px;border-radius:99px;padding:2px 7px;background:#ffffffdf;color:#222;font-size:11px;font-weight:800}.wuxing[data-c="金"]{border:2px solid var(--gold)}.wuxing[data-c="木"]{border:2px solid var(--wood)}.wuxing[data-c="水"]{border:2px solid var(--water)}.wuxing[data-c="火"]{border:2px solid var(--fire)}.wuxing[data-c="土"]{border:2px solid var(--earth)}.no-art{position:absolute;inset:0;display:grid;place-items:center;background:repeating-linear-gradient(45deg,#cabda6,#cabda6 12px,#b8aa92 12px,#b8aa92 24px);color:#453b2c;font-weight:800}.metrics{display:flex;flex-wrap:wrap;gap:11px;margin:18px 0}.metric{padding:12px 17px;background:#fffaf0;border:1px solid var(--line);border-radius:7px}.metric b{font-size:20px;display:block}.change-list{display:grid;gap:7px}.change{display:grid;grid-template-columns:120px 1fr 80px 110px;gap:12px;align-items:center;border-bottom:1px solid var(--line);padding:10px 3px}.change .old{text-decoration:line-through;color:var(--muted)}.change .next{color:var(--red);font-weight:900}.scroll-list{display:grid;gap:13px}.scroll{border:1px solid var(--line);padding:15px;background:#fffaf0;border-radius:8px}.scroll h3{margin:0;font-family:STSong,"SimSun",serif;font-size:21px}.scroll p{margin:4px 0 10px;color:var(--muted);font-size:13px}.scroll button{border:1px solid var(--blue);background:#fff;color:var(--blue);border-radius:4px;padding:6px 10px;font-weight:700;cursor:pointer}.scroll-preview{width:100%;aspect-ratio:26/9;object-fit:cover;border-radius:5px;display:block;margin-top:10px}.doc-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}.doc-list a{padding:16px;border:1px solid var(--line);border-radius:8px;background:#fffaf0;color:var(--blue);text-decoration:none;font-weight:800}.provenance{margin-top:18px;border-left:4px solid var(--blue);padding:12px 15px;background:#e8edf0;font-size:13px;word-break:break-all}.download-placeholder{border:2px dashed #ad9a80;padding:28px;background:#fffaf0;display:grid;gap:7px}.download-placeholder span{color:var(--muted)}dialog{width:min(1100px,94vw);border:1px solid var(--line);border-radius:10px;background:var(--paper);padding:0;box-shadow:0 20px 80px #21190d77}dialog::backdrop{background:#21170b99}.close{float:right;margin:12px;border:0;background:var(--ink);color:#fff;width:32px;height:32px;border-radius:50%;font-size:22px;cursor:pointer}.detail-body{padding:28px}.detail-body h2{font-family:STSong,"SimSun",serif;margin:0}.detail-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:16px 0}.detail-grid .card{min-height:310px}.full-effect{padding:12px;border-left:4px solid var(--red);background:#eee4d5}.legend{display:flex;gap:6px;flex-wrap:wrap;margin:9px 0}footer{padding:35px 24px;text-align:center;color:var(--muted);font-size:12px;border-top:1px solid var(--line)}@media(max-width:650px){.top{align-items:flex-start;gap:12px}.top nav{gap:10px}.hero{padding:54px 0 40px}.edition-cta,.edition-cards{grid-template-columns:1fr}.atlas-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.card{min-height:235px}.card .verse{font-size:16px}.change{grid-template-columns:72px 1fr 44px 60px;font-size:12px;gap:6px}.detail-grid{display:flex;overflow-x:auto}.detail-grid .card{min-width:210px}.filters{display:grid;grid-template-columns:1fr 1fr}.filters .search{grid-column:1/-1}.section-head h2{font-size:30px}}`;

const responsiveCss = `${css}
.download-item{display:grid;grid-template-columns:minmax(130px,.65fr) minmax(0,2fr) auto;gap:10px;align-items:baseline;padding:8px 0;border-top:1px solid var(--line);font-size:13px}.download-item a{color:var(--blue);overflow-wrap:anywhere}.download-item code{overflow-wrap:anywhere}.download-item span{color:var(--muted);font-size:12px;white-space:nowrap}
/* 390px regression guard: each mobile surface must be allowed to shrink. */
@media (max-width:650px){
  .top{padding:10px 16px;flex-wrap:wrap;justify-content:flex-start}
  .top nav{width:100%;min-width:0;justify-content:space-between;gap:6px}
  main{padding-left:16px;padding-right:16px}
  .filters{grid-template-columns:minmax(0,1fr);padding:12px}
  .filters label,.filters select,.filters input{min-width:0;max-width:100%}
  .filters label{justify-content:space-between}
  .filters .search{width:100%;min-width:0}
  .change{grid-template-columns:minmax(0,72px) minmax(0,1fr) minmax(0,44px) minmax(0,60px)}
  .change>*{min-width:0;overflow-wrap:anywhere}
  .provenance,.download-placeholder{overflow-wrap:anywhere;word-break:break-word}
  .download-item{grid-template-columns:minmax(0,1fr);gap:2px}
  .scroll-preview{max-width:100%}
}`;

/* Legacy template retained only as a build-history note.
const app = `(()=>{const D=window.PORTAL_DATA,$=s=>document.querySelector(s),E=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e};const editions={O:D.original,B:D.balanced};const effect=(t,v)=>({attack:'攻击',defense:'护甲',draw:'抽',pierce:'破军',mend:'归卷',seek:'寻句',chainatk:'势',shred:'裂甲'}[t]||t)+' '+v;const effectOps=ops=>(ops||[]).map(o=>effect(o.type,o.value)).join('、');
function wuxing(c){const x=E('span','wuxing',c);x.dataset.c=c;return x}function card(c){const x=E('article','card');if(c.art){const im=new Image();im.src=c.art;im.alt=c.poet+'《'+c.poem+'》'+c.verse;im.loading='lazy';im.onerror=()=>{im.remove();x.prepend(E('div','no-art','图像缺失 · 使用文字回退'))};x.append(im)}else x.append(E('div','no-art','图像缺失 · 使用文字回退'));const top=E('div','topline');top.append(E('span','',c.id));top.append(wuxing(c.color));const bottom=E('div','bottom');bottom.append(E('div','',c.poet+' · '+c.poem+' · '+c.line+'/4 '+c.role));bottom.append(E('div','verse',c.verse));bottom.append(E('div','effect',c.effect));bottom.append(E('div','',c.accept.length?'接：'+c.accept.join(' / '):'接：止'));x.append(top,bottom);x.onclick=()=>detail(c.poet,c.poem);return x}
function detail(poet,title){const p=D.original.poems.find(x=>x.poet===poet&&x.title===title),b=D.balanced.poems.find(x=>x.poet===poet&&x.title===title);const body=$('#detail-body');body.replaceChildren();body.append(E('p','eyebrow','同一首诗 · 四段连续母卷 · DRAFT / 样张'),E('h2','',poet+'《'+title+'》'));const legend=E('div','legend');p.cards.forEach(c=>legend.append(wuxing(c.color)));body.append(legend);const scroll=p.scroll?Object.assign(new Image(),{src:p.scroll,alt:poet+'《'+title+'》连续长卷',className:'scroll-preview'}):E('div','no-art','长卷资源缺失 · 使用卡面文字回退');body.append(scroll);const grid=E('div','detail-grid');p.cards.forEach(c=>grid.append(card(c)));body.append(grid);const pf=E('div','full-effect');pf.append(E('b','',`整诗：${p.full.name}`),E('div','',effectOps(p.full.ops)));if(p.full.resonanceTag)pf.append(E('div','',`共鸣「${p.full.resonanceTag}」：${effectOps(p.full.resonanceOps)}`));body.append(pf);const diffs=p.cards.map((c,i)=>c.value!==b.cards[i].value?`${c.line}/4 ${c.effect} → ${b.cards[i].effect}`:null).filter(Boolean);if(diffs.length)body.append(E('p','', '衡制差异：'+diffs.join('；')));$('#detail').showModal()}
function editionBox(key,href,ready){const e=editions[key],a=E('a','edition '+key.toLowerCase());a.href=href;a.append(E('span','badge',e.title),E('strong','',key==='O'?'启动原典网页对局':'启动衡制网页对局'),E('small','',ready?'独立命名空间；同机制，不同批准数值。':'衡制目录由交付流程生成中；入口已预留。'));return a}$('#edition-cta').append(editionBox('O','../web-5.18-original/index.html',true),editionBox('B','../web-5.18-balanced/index.html',false));$('#edition-cards').append(editionBox('O','../web-5.18-original/index.html',true),editionBox('B','../web-5.18-balanced/index.html',false));
const poetNames=[...new Set(D.original.cards.map(c=>c.poet))];for(const id of ['poet-select','scroll-poet','change-poet']){const el=$('#'+id);poetNames.forEach(n=>el.append(new Option(n,n)))}
function atlas(){const e=editions[$('#edition-select').value],po=$('#poet-select').value,co=$('#color-select').value,q=$('#search').value.trim().toLowerCase();const cards=e.cards.filter(c=>(!po||c.poet===po)&&(!co||c.color===co)&&(!q||[c.poet,c.poem,c.verse,c.effect,...c.tags].join(' ').toLowerCase().includes(q)));$('#result-count').textContent=`显示 ${cards.length} / ${e.cards.length} 张 · 点击可查看整诗长卷与规则数据`;const box=$('#atlas-grid');box.replaceChildren(...cards.map(card))}['edition-select','poet-select','color-select','search'].forEach(id=>$('#'+id).addEventListener(id==='search'?'input':'change',atlas));atlas();
function changes(){const po=$('#change-poet').value,q=$('#change-search').value.trim().toLowerCase(),list=D.changes.filter(x=>(!po||x.poet===po)&&(!q||[x.target,x.poet,x.poem].join(' ').toLowerCase().includes(q)));const system=list.filter(x=>x.poet==='系统').length;const m=$('#change-summary');m.replaceChildren(...[['批准调整',list.length],['卡池数值',list.length-system],['系统参数',system]].map(([k,v])=>{const x=E('div','metric');x.append(E('span','',k),E('b','',v));return x}));const box=$('#changes');box.replaceChildren(...list.map(x=>{const r=E('div','change');r.append(E('b','',x.poet),E('span','',x.poem||x.target),E('span','old',x.old),E('span','next',x.next));return r}))}['change-poet','change-search'].forEach(id=>$('#'+id).addEventListener(id==='change'?'change':'input',changes));changes();
function scrolls(){const po=$('#scroll-poet').value,q=$('#scroll-search').value.trim().toLowerCase(),list=D.original.poems.filter(x=>(!po||x.poet===po)&&(!q||[x.title,x.poet,...x.tags].join(' ').toLowerCase().includes(q)));const box=$('#scroll-list');box.replaceChildren(...list.map(p=>{const x=E('article','scroll');x.append(E('h3','',p.poet+'《'+p.title+'》'),E('p','',`标签：${p.tags.join(' · ')||'—'}　整诗：${p.full.name} · ${effectOps(p.full.ops)}`));const b=E('button','', '展开四段长卷');b.onclick=()=>detail(p.poet,p.title);x.append(b);if(p.scroll){const im=new Image();im.src=p.scroll;im.loading='lazy';im.alt=p.poet+'《'+p.title+'》连续长卷';im.className='scroll-preview';im.onerror=()=>im.replaceWith(E('div','no-art','长卷图像缺失 · 使用文字回退'));x.append(im)}else x.append(E('div','no-art','长卷图像缺失 · 使用文字回退'));return x}))}['scroll-poet','scroll-search'].forEach(id=>$('#'+id).addEventListener(id==='scroll-search'?'input':'change',scrolls));scrolls();
const docs=$('#doc-list');D.docs.forEach(([n,h])=>{const a=E('a','',n);a.href=h;a.target='_blank';a.rel='noopener';docs.append(a)});$('#provenance').textContent=`数据源：${D.generatedFrom.gameData} · SHA-256 ${D.generatedFrom.gameDataSha256}；衡制覆盖：${D.generatedFrom.profile} · SHA-256 ${D.generatedFrom.profileSha256}；图像清单：${D.generatedFrom.artManifest}。共 ${D.counts.poems} 首 / ${D.counts.cards} 张；现有长卷图均为 DRAFT / 样张。`;$('#detail .close').onclick=()=>$('#detail').close();})();`;

*/
const app = [
  "(()=>{const D=window.PORTAL_DATA,$=s=>document.querySelector(s),E=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};const ed={O:D.original,B:D.balanced};const poemForCard=c=>ed[c.edition].poems.find(x=>x.poet===c.poet&&x.title===c.poem);const ef=(t,v)=>({attack:'攻击',defense:'护甲',draw:'抽',pierce:'破军',mend:'归卷',seek:'寻句',chainatk:'势',shred:'裂甲'}[t]||t)+' '+v;const ops=a=>(a||[]).map(x=>ef(x.type,x.value)).join('、');",
  "function wx(c){const e=E('span','wuxing',c);e.dataset.c=c;return e}function open(card){const p=poemForCard(card),body=$('#detail-body'),edition=card.edition==='B'?'衡制 · 5.18-B':'原典 · 5.18-O';body.replaceChildren(E('p','eyebrow',edition+' · 同一首诗 · 四段连续母卷 · DRAFT / 样张'),E('h2','',card.poet+'《'+card.poem+'》'));const im=p.scroll?Object.assign(new Image(),{src:p.scroll,alt:card.poet+'《'+card.poem+'》连续长卷',className:'scroll-preview'}):E('div','no-art','长卷图像缺失 · 使用文字回退');body.append(im);const g=E('div','detail-grid');p.cards.forEach(c=>g.append(make(c)));body.append(g);const f=E('div','full-effect');f.append(E('b','','整诗：'+p.full.name),E('div','',ops(p.full.ops)));if(p.full.resonanceTag)f.append(E('div','','共鸣「'+p.full.resonanceTag+'」：'+ops(p.full.resonanceOps)));body.append(f);$('#detail').showModal()}",
  "function make(c){const x=E('article','card');if(c.art){const im=new Image();im.src=c.art;im.alt=c.poet+'《'+c.poem+'》'+c.verse;im.loading='lazy';im.onerror=()=>{im.remove();x.prepend(E('div','no-art','图像缺失 · 使用文字回退'))};x.append(im)}else x.append(E('div','no-art','图像缺失 · 使用文字回退'));const a=E('div','topline'),z=E('div','bottom');a.append(E('span','edition-stamp',c.edition==='B'?'衡制 · 5.18-B':'原典 · 5.18-O'),E('span','',c.id),wx(c.color));z.append(E('div','',c.poet+' · '+c.poem+' · '+c.line+'/4 '+c.role),E('div','verse',c.verse),E('div','effect',c.effect),E('div','',c.accept.length?'接：'+c.accept.join(' / '):'接：止'));x.append(a,z);x.onclick=()=>open(c);return x}",
  "function edition(k,href,ready){const a=E('a','edition '+k.toLowerCase());a.href=href;a.append(E('span','badge',ed[k].title),E('strong','',ready?(k==='O'?'启动原典网页对局':'启动衡制网页对局'):'衡制入口暂不可启动'),E('small','',ready?'构建可启动：独立命名空间；同机制，不同批准数值。最终验收状态见交付验收记录。':'缺失：web-5.18-balanced/index.html 尚未生成。'));return a}$('#edition-cta').append(edition('O','../web-5.18-original/index.html',D.launch.original),edition('B','../web-5.18-balanced/index.html',D.launch.balanced));$('#edition-cards').append(edition('O','../web-5.18-original/index.html',D.launch.original),edition('B','../web-5.18-balanced/index.html',D.launch.balanced));",
  "const poets=[...new Set(D.original.cards.map(x=>x.poet))];['poet-select','scroll-poet','change-poet'].forEach(id=>poets.forEach(p=>$('#'+id).append(new Option(p,p))));function atlas(){const e=ed[$('#edition-select').value],p=$('#poet-select').value,c=$('#color-select').value,q=$('#search').value.trim().toLowerCase(),list=e.cards.filter(x=>(!p||x.poet===p)&&(!c||x.color===c)&&(!q||[x.poet,x.poem,x.verse,x.effect,...x.tags].join(' ').toLowerCase().includes(q)));$('#result-count').textContent='显示 '+list.length+' / '+e.cards.length+' 张 · 点击可查看整诗长卷与规则数据';$('#atlas-grid').replaceChildren(...list.map(make))}['edition-select','poet-select','color-select','search'].forEach(id=>$('#'+id).addEventListener(id==='search'?'input':'change',atlas));atlas();",
  "function change(){const p=$('#change-poet').value,q=$('#change-search').value.trim().toLowerCase(),list=D.changes.filter(x=>(!p||x.poet===p)&&(!q||[x.target,x.poet,x.poem].join(' ').toLowerCase().includes(q))),sys=list.filter(x=>x.poet==='系统').length,m=$('#change-summary');m.replaceChildren(...[['批准调整',list.length],['卡池数值',list.length-sys],['系统参数',sys]].map(a=>{const x=E('div','metric');x.append(E('span','',a[0]),E('b','',a[1]));return x}));$('#changes').replaceChildren(...list.map(x=>{const r=E('div','change');r.append(E('b','',x.poet),E('span','',x.poem||x.target),E('span','old',x.old),E('span','next',x.next));return r}))}['change-poet','change-search'].forEach(id=>$('#'+id).addEventListener(id==='change'?'change':'input',change));change();",
  "function scroll(){const p=$('#scroll-poet').value,q=$('#scroll-search').value.trim().toLowerCase(),list=D.original.poems.filter(x=>(!p||x.poet===p)&&(!q||[x.title,x.poet,...x.tags].join(' ').toLowerCase().includes(q)));$('#scroll-list').replaceChildren(...list.map(x=>{const r=E('article','scroll');r.append(E('h3','',x.poet+'《'+x.title+'》'),E('p','','标签：'+(x.tags.join(' · ')||'—')+'　整诗：'+x.full.name+' · '+ops(x.full.ops)));const b=E('button','','展开四段长卷');b.onclick=()=>open(x.cards[0]);r.append(b);if(x.scroll){const im=new Image();im.src=x.scroll;im.loading='lazy';im.alt=x.poet+'《'+x.title+'》连续长卷';im.className='scroll-preview';im.onerror=()=>im.replaceWith(E('div','no-art','长卷图像缺失 · 使用文字回退'));r.append(im)}else r.append(E('div','no-art','长卷图像缺失 · 使用文字回退'));return r}))}['scroll-poet','scroll-search'].forEach(id=>$('#'+id).addEventListener(id==='scroll-search'?'input':'change',scroll));scroll();",
  "const docs=$('#doc-list');D.docs.forEach(a=>{const x=E('a','',a[0]);x.href=a[1];x.target='_blank';x.rel='noopener';docs.append(x)});$('#provenance').textContent='数据源：'+D.generatedFrom.gameData+' · SHA-256 '+D.generatedFrom.gameDataSha256+'；衡制覆盖：'+D.generatedFrom.profile+' · SHA-256 '+D.generatedFrom.profileSha256+'；图像清单：'+D.generatedFrom.artManifest+'。共 '+D.counts.poems+' 首 / '+D.counts.cards+' 张；现有长卷图均为 DRAFT / 样张。';const dl=$('#downloads .download-placeholder');dl.replaceChildren(E('b','','最终交付目录（与门户同级，不在门户内复制）'),E('span','','以下为计划交付路径；仅在文件实际存在时提供可打开链接。'));D.expectedDownloads.forEach(item=>{const row=E('div','download-item');row.append(E('strong','',item.label));if(item.exists){const a=E('a','',item.relativePath);a.href=item.relativePath;row.append(a,E('span','', '已生成'))}else row.append(E('code','',item.relativePath),E('span','', '当前未生成'));dl.append(row)});$('#detail .close').onclick=()=>$('#detail').close();})();"
].join('\n');
const portalIndex = index
  .replace('交付包尚未在此门户登记。', '最终交付目录（与门户同级，不在门户内复制）')
  .replace('原典版与衡制版将按独立目录提供；当前请通过版本入口启动网页对局。卡图均明确标识为 DRAFT / 样张，未宣称为印厂量产包。', '页面加载后按构建清单列出 3 份 ZIP 与 4 份 A3 PDF；仅实际存在的文件提供链接，未生成项目会明确标注。');
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(output, 'index.html'), portalIndex);
fs.writeFileSync(path.join(output, 'portal.css'), responsiveCss);
fs.writeFileSync(path.join(output, 'portal.js'), app);
fs.writeFileSync(path.join(output, 'portal-data.js'), `window.PORTAL_DATA=${JSON.stringify(portalData)};\n`);
fs.writeFileSync(path.join(output, 'README.md'), `# 诗战 5.18 本地交付门户\n\n运行 \`node tools/build-web-518-portal.mjs\` 可从锁定 5.12 卡池、已验证 5.18 衡制配置与 art_v4 清单重建本目录。\n\n- 入口：\`index.html\`\n- 数据：\`portal-data.js\`（由构建脚本生成，不手录）\n- 图像使用工作区中的 \`../assets/art_v4/\`；未找到的资源在网页中显示文字回退。\n- 图像均为 \`DRAFT / 样张\`，不可视作印厂量产文件。\n`);
console.log(`Built ${output}: ${portalData.counts.poems} poems, ${portalData.counts.cards} cards, ${changes.length} approved changes.`);
