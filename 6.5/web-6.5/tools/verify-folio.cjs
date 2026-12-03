const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TABLE_URL || 'http://127.0.0.1:8075/web-6.5/';
const shots = process.env.TABLE_SHOTS_DIR || path.resolve(__dirname, '../../试玩');

async function verify(browser, width, height) {
  const page = await browser.newPage({viewport:{width,height}, reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status()+' '+r.url()); });
  const ui = id => page.locator('#'+id);
  const capture = label => page.screenshot({path:path.join(shots,label+'-'+width+'.png')});
  await page.goto(base);
  await ui('hallQuick').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.locator('#springHostArt').evaluate(img=>img.decode());
  assert.equal(await ui('springHostArt').getAttribute('src'),'art/poet-forms/li-bai-1-teahouse.webp');
  assert(await page.evaluate(()=>POOLS.every(pool=>pool.heroes.every((form,index)=>
    (poetArtwork(pool.poet,'original','showcase',form.id)!==poetArtwork(pool.poet,'original','full',form.id))===(pool.poet==='李白'&&index===0) &&
    poetArtwork(pool.poet,'spring','showcase',form.id)===poetArtwork(pool.poet,'spring','full',form.id)
  ))));
  const invite=await ui('lessonInvite').boundingBox(),purse=await page.locator('.spring-stats').boundingBox();
  assert(invite.y>=purse.y+purse.height || invite.x>=purse.x+purse.width);
  await capture('分层大厅');
  assert.equal(await ui('homeSolo').isVisible(),false);
  await ui('hallModesOpen').click();
  assert(await ui('hallModes').evaluate(el=>el.matches(':modal')));
  await page.locator('#hallModes img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
  await capture('玩法抽屉');
  await page.keyboard.press('Escape');
  assert(await ui('hallModesOpen').evaluate(el=>el===document.activeElement));
  await ui('hallModesOpen').click();
  await ui('boonEntry').click();
  assert(await ui('boonIntro').evaluate(el=>el.matches(':modal')));
  assert(!await ui('hallModes').isVisible());
  await page.locator('#boonIntro .boon-close').click();
  await ui('hallModesOpen').click();await ui('homeSolo').click();
  await page.locator('#page-hero.show').waitFor();
  await ui('currentFormArt').evaluate(img=>img.decode());
  await ui('rosterOpen').click();
  await page.locator('#poetGrid img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
  await page.locator('#poetGrid [data-poet="杜甫"]').click();
  await ui('currentFormArt').evaluate(img=>img.decode());
  assert(!await ui('poetRoster').isVisible());
  assert.equal(await ui('folioPoet').textContent(),'杜甫');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await capture('诗人特写');
  await page.evaluate(()=>PoemTableBridge.quickStart());
  await page.waitForFunction(()=>!document.getElementById('springLoad').open && document.querySelector('#tableHandFan .fan-card'));
  await ui('deskToolsOpen').click();
  assert(await ui('deskTools').evaluate(el=>el.matches(':modal')));
  await ui('tableLogButton').click();await ui('tableJournal').waitFor();
  await ui('journalClose').click();
  if (!await ui('poemGoals').isVisible()) await page.locator('.yy-goal-toggle').click();
  const goals = page.locator('#poemGoalsBody details');
  assert.equal(await goals.count(),4);
  assert.equal(await page.locator('#poemGoalsBody details[open]').count(),1);
  const closed = page.locator('#poemGoalsBody details:not([open])').first();
  const title = await closed.getAttribute('data-title');
  await closed.locator('summary').click();
  assert.equal(await page.locator('#poemGoalsBody details[open]').getAttribute('data-title'),title);
  await page.close();assert.deepEqual(errors,[]);
  console.log(width+' × '+height+' · 模式切换、名册、牌桌工具及逐首成篇目标通过');
}
(async()=>{
  fs.mkdirSync(shots,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {await verify(browser,1280,800);await verify(browser,390,844);}
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
