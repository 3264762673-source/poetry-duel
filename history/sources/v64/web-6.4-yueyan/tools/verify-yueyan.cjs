const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'C:/Users/32647/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const app = process.argv[2] || 'http://127.0.0.1:8070/web-6.4-yueyan/';
const out = path.resolve(__dirname, '../verification');
const assert = require('node:assert/strict');
const url = new URL(app);
if (!['localhost','127.0.0.1'].includes(url.hostname)) throw Error('Pass a loopback preview URL');
const result={desktop:{},mobile:{},errors:[],failedResources:[]};
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce',locale:'zh-CN'});
 const page=await context.newPage();page.setDefaultTimeout(20000);
 page.on('pageerror',e=>result.errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)result.failedResources.push([r.status(),decodeURI(r.url())])});
 const capture=async name=>page.screenshot({path:path.join(out,name+'.png'),animations:'disabled',timeout:60000});
 async function route(id) {
   if(['codex','forge','guide'].includes(id)){
     await page.locator('#navMore summary').click();await page.locator('#navMore [data-page="'+id+'"]').click();
   }else if(id==='online'){
     await route('home');await page.locator('#homeOnline').click();
   }else await page.locator(id==='home'?'#navHome':'#navResume').click();
   await page.waitForSelector('#page-'+id+'.show');
   await page.waitForTimeout(360);
 }
 try{
  await page.goto(app,{waitUntil:'load'});
  await page.waitForSelector('#page-home.show .spring-mode');
  await page.waitForTimeout(800);
  result.desktop.gold=Number(await page.locator('#page-home [data-balance=gold]').innerText());assert.equal(result.desktop.gold,360);
  await capture('大厅');
  await page.locator('#homeSolo').click();await page.waitForSelector('#page-hero.show');
  await page.locator('#poetGrid [data-poet="贾岛"]').click();
  await page.waitForSelector('#page-hero.show');
  result.desktop.selectedPoet=await page.locator('#poetGrid .sel .pcName').innerText();assert.equal(result.desktop.selectedPoet,'贾岛');
  await capture('诗人');
  await page.locator('#heroToDeck').click();await page.waitForSelector('#page-deck.show');
  await page.locator('[data-preset-id]').first().click();
  result.desktop.picked=await page.locator('#deckPoemGrid .picked').count();assert.equal(result.desktop.picked,6);
  await capture('构筑');
  for(const id of ['codex','forge','guide','online']) await route(id);
  await route('home');await page.locator('#springBacks').click();
  await page.locator('[data-cb-poet="李白"]').click();await page.locator('[data-cb-family="b"]').click();
  await page.locator('#cb-magnify').click();await page.locator('#cardBackDetail img').evaluate(i=>i.decode());await page.keyboard.press('Escape');
  result.desktop.cardback=await page.evaluate(()=>PoemCardBacks.familyFor('李白'));assert.equal(result.desktop.cardback,'b');
  await capture('卡背');await page.keyboard.press('Escape');
  await page.locator('#hallQuick').click();
  await page.waitForSelector('#page-battle.show .fan-card');
  await page.waitForFunction(()=>PoemTableBridge.getPublicState()?.canAct);
  await page.selectOption('#tableQuality','low');const fan=page.locator('.fan-card');await fan.first().click();await page.waitForFunction(()=>PoemTableBridge.getPublicState().selected.length===1);
  await page.locator('#tableInspectSelected').click();await page.waitForSelector('#tableInspector:not([hidden])');await page.keyboard.press('Escape');
  await page.locator('#tableClear').click();assert.equal(await page.evaluate(()=>PoemTableBridge.getPublicState().selected.length),0);
  await fan.first().click();
  await page.mouse.move(15,80);
  await page.waitForTimeout(500);
  const selection=await page.evaluate(()=>PoemTableBridge.getPublicState().selected);
  const marker=await page.addStyleTag({content:'#tableExperience .fan-card[aria-pressed="true"] .fan-order{visibility:hidden!important}'});
  await capture('选牌对照A');await marker.evaluate(el=>el.remove());
  await capture('选牌对照B');
  result.desktop.comparison={selected:selection,round:await page.evaluate(()=>PoemTableBridge.getPublicState().round),viewport:[1440,900]};
  assert.deepEqual(await page.evaluate(()=>PoemTableBridge.getPublicState().selected),selection);
  result.desktop.privateHand=await page.evaluate(()=>PoemTableBridge.getPublicState().enemy.hand.every(c=>c.hidden&&!c.verse&&!c.id));assert(result.desktop.privateHand);
  const before=await page.evaluate(()=>PoemTableBridge.getPublicState().round);
  await page.locator('#tablePlay').click();
  await page.waitForFunction(n=>PoemTableBridge.getPublicState()?.round>n||state.over,before,{timeout:35000});
  await page.locator('#tableLogButton').click();await page.waitForSelector('#tableJournal:not([hidden])');await page.keyboard.press('Escape');
  await capture('牌桌');result.desktop.playAdvanced=true;
  await page.locator('#table2D').click();await page.waitForSelector('#legacyBattle',{state:'visible'});await capture('二维牌桌');
  await route('home');await page.setViewportSize({width:390,height:844});await page.waitForTimeout(450);
  result.mobile.homeWidth=await page.evaluate(()=>document.documentElement.scrollWidth);assert(result.mobile.homeWidth<=390);await capture('手机大厅');
  await page.locator('#homeSolo').click();await page.waitForSelector('#page-hero.show');await page.locator('#poetGrid [data-poet="王维"]').click();await page.waitForSelector('#page-hero.show');await capture('手机选将');
  await route('battle');await page.waitForTimeout(700);
  const restore=page.locator('#table2D');if(await restore.isVisible() && (await restore.innerText()).includes('三维')) await restore.click(); await page.waitForSelector('.fan-card');
  await page.waitForTimeout(700);await capture('手机牌桌');
  result.mobile.battleWidth=await page.evaluate(()=>document.documentElement.scrollWidth);assert(result.mobile.battleWidth<=390);
  await page.setViewportSize({width:1440,height:900});
  let turns=0;
  while (!(await page.evaluate(()=>state.over)) && turns < 40) {
    const n = await page.evaluate(()=>state.round);
    await page.evaluate(()=>{
      const choices=longestColorChain(PoemTableBridge.getPublicState().player.hand);
      for (const c of choices) document.querySelector('.fan-card[data-card-id="'+CSS.escape(c.id)+'"]').click();
      document.getElementById(choices.length?'tablePlay':'tablePass').click();
    });
    await page.waitForFunction(n=>state.over || (state.round>n && PoemTableBridge.canAct()),n,{timeout:35000});
    turns++;
  }
  await page.waitForSelector('#endOverlay.show');
  result.desktop.outcome=await page.locator('#endTitle').innerText();
  result.desktop.finalRound=await page.evaluate(()=>state.round);
  await page.waitForTimeout(1700);await capture('结算');
  await page.locator('#endRestart').click();await page.waitForSelector('#page-deck.show');
  result.desktop.rematchBuild=true;
 }catch(e){result.failure=e.stack;await capture('操作中断');process.exitCode=1}
 finally{fs.writeFileSync(path.join(out,'交互检查.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));await browser.close()}
 if(result.errors.length||result.failedResources.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
