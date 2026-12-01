const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const hud=side=>`<aside class="table-hud ${side}"><img id="${side}HudPortrait" alt=""><div><span class="hud-side">${side==='player'?'我方':'对方'} · <span id="${side}HudPoet">待入席</span></span><h2 id="${side}HudName">千秋诗宴</h2><div class="hud-vital"><b id="${side}HudLife">16</b><span>文心</span><i>护甲 <strong id="${side}HudArmor">0</strong></i></div><div class="health-track"><i id="${side}HudHealth"></i></div><p>诗囊 <b id="${side}HudDeck">16</b>　手牌 <b id="${side}HudHand">0</b>　墓地 <b id="${side}HudGrave">0</b></p><small id="${side}HudPassive"></small></div></aside>`;
const markup=`
  <div id="tableExperience">
    <header class="table-top"><div><span class="table-seal">宴</span><b>曲水诗宴</b><span class="table-edition">6.3</span></div><div class="table-view-tools"><button id="tableView">正俯视角</button><button id="tableResetView">复位</button><label>画质 <select id="tableQuality"><option value="high">精致</option><option value="low">流畅</option></select></label><button id="table2D">二维视图</button><button id="tableHelp" aria-label="操作说明">？</button></div></header>
    <div id="tableStage"><canvas id="tableCanvas" aria-label="三维诗宴牌桌。左键选择手牌，右键查看详情。"></canvas>
      ${hud('enemy')}${hud('player')}
      <div class="table-round"><span>第 <b id="tableRound">01</b> 回合</span><strong id="tableTurn">待君入席</strong></div>
      <div id="tableWelcome"><span>千秋诗宴 · 立体对局</span><h1>以诗会友，落句成章</h1><p>四首诗，十六句。以五行连携吟成绝技。</p><button id="tableQuickStart">入席对弈</button><small>沿用已保存的构筑；首次入席使用李白诗组。</small></div>
      <div class="table-caption"><span id="tableStatus" role="status">正在加载牌桌…</span><span id="tableHover">右键详阅 · 滚轮缩放 · 空白处拖动视角</span></div>
    </div>
    <footer class="table-controls"><div class="table-selection"><span>连携 <b id="tableSelected">0 / 4</b></span><p id="tableCombo">点击手牌选入连携，右键查看卡牌</p></div><div class="table-actions"><button id="tableSort">理牌</button><button id="tableInspectSelected">详阅 <kbd>I</kbd></button><button id="tableLogButton">战报</button><button id="tableClear" disabled>清空</button><button id="tablePass" disabled>不出牌</button><button id="tablePlay" class="table-primary" disabled>落句 · 出牌</button></div></footer>
    <aside id="tableInspector" hidden aria-label="卡牌详情"><header><span>诗句详阅</span><button id="inspectClose" aria-label="关闭卡牌详情">×</button></header><h2 id="inspectTitle"></h2><p id="inspectMeta"></p><button id="inspectCard" aria-label="打开卡面大图"></button><h3 id="inspectVerse"></h3><div class="inspect-buttons"><button id="inspectLarge">卡面大图 ↗</button><button id="inspectArt">查看原画</button></div><p id="inspectTags"></p><div id="inspectDetails"></div></aside>
    <aside id="tableJournal" hidden><header><h2>诗宴战报</h2><button id="journalClose" aria-label="关闭战报">×</button></header><h3>已成之诗</h3><div id="tablePoems"></div><h3>对局记录</h3><div id="tableLog"></div></aside>
    <aside id="tableHelpPanel" hidden><h2>席间须知</h2><p>左键点击手牌选择，最多四句；再次点击取消。系统依五行自动排链。</p><p>右键点击公开卡牌，查看句效、整诗绝技和意境共鸣。点击详情卡面可放大；触屏长按详阅。</p><p>点击墓地查看已公开卡牌。对方手牌与诗囊只显示卡背。</p><p>滚轮缩放牌桌，拖动空白处调整视角；「复位」恢复镜头。Esc 关闭详情。</p><p>文心 = 诗囊 + 手牌。上下各四席为本轮吟咏区，出牌沿用现有结算规则。</p></aside>
  </div>
`;
const dialogs=`<dialog id="largeDialog" class="table-dialog"><header><h2 id="largeTitle">卡牌大图</h2><button id="largeClose" aria-label="关闭大图">×</button></header><div id="largeImageArea"></div><footer><span id="largeStatus" role="status"></span><div><button id="largeZoomOut" aria-label="缩小">−</button><button id="largeZoomReset"><span id="imageZoomValue">100%</span></button><button id="largeZoomIn" aria-label="放大">＋</button></div></footer></dialog><dialog id="graveDialog" class="table-dialog"><header><h2 id="graveDialogTitle">墓地</h2><button id="graveClose" aria-label="关闭墓地">×</button></header><div id="graveCards"></div></dialog>`;
let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
if(!html.includes('id="tableExperience"'))html=html.replace('<div class="battleGrid">',markup+'<div class="battleGrid" id="legacyBattle">').replace('</body>',dialogs+'\n</body>').replace('</head>','<link rel="stylesheet" href="table3d.css">\n</head>').replace('<script src="vfx.js"></script>','<script src="vfx.js"></script>\n  <script src="table-bridge.js"></script>\n  <script src="table3d.bundle.js"></script>');
html=html.replace(/<title>.*?<\/title>/,'<title>诗战 6.3 · 曲水诗宴 · 3D 牌桌</title>');
fs.writeFileSync(path.join(root,'index.html'),html);
