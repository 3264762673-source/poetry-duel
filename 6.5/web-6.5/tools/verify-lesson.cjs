const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=process.env.TABLE_URL||'http://127.0.0.1:8075/web-6.5/';
const out=process.env.TABLE_SHOTS_DIR||path.resolve(__dirname,'../../试玩');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const [width,height] of [[1280,800],[390,844]]){
   const p=await browser.newPage({viewport:{width,height},reducedMotion:width<700?'reduce':'no-preference'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);
   await p.goto(url);await p.locator('#page-home.show #homeGuide').click();
   await p.locator('#page-guide.show #guideStart').click();
   const lesson=p.frameLocator('#lessonWindow iframe');
   const button=(name)=>lesson.getByRole('button',{name,exact:true});
   async function snap(name){await p.screenshot({path:path.join(out,name+'-'+width+'.png')})}
   const seats=lesson.locator('#lessonSeats');
   await button('看看我的手牌').click();
   await lesson.locator('#tableStage').evaluate(stage=>{
     window.lessonStrokes=[];
     new MutationObserver(records=>{
       for(const record of records)if(record.target.dataset?.seats)window.lessonStrokes.push(record.target.dataset.seats);
     }).observe(stage,{subtree:true,attributes:true,attributeFilter:['data-seats']});
   });
   const card=(poem)=>lesson.locator('#tableHandFan .fan-card').filter({has:lesson.locator('.fan-name',{hasText:poem})});
   await lesson.locator('#page-battle.show .lesson-target').waitFor();
   await snap('新手首攻');
   await card('望庐山瀑布').click();await button('确认出牌').click();
   await button('试试防守').waitFor();
   assert(await lesson.locator('#tableStage').evaluate(()=>window.lessonStrokes.includes('enemy-hit')));
   assert.equal(await seats.locator('[data-lesson-seat=enemy] strong').first().textContent(),'3');
   await button('试试防守').click();await card('独坐敬亭山').click();
   assert((await lesson.locator('#lessonCorrection').textContent()).includes('护甲'));assert(await button('确认出牌').isDisabled());
   await card('赠汪伦').click();await card('赠汪伦').click();assert(await button('确认出牌').isDisabled());
   await card('赠汪伦').click();await button('确认出牌').click();
   await button('我自己试试').waitFor();assert((await lesson.locator('#lessonText').textContent()).includes('挡住 2 点攻击，受伤 0'));
   assert(await lesson.locator('#tableStage').evaluate(()=>window.lessonStrokes.includes('player-block')));
   assert.equal(await seats.locator('[data-lesson-seat=enemy] strong').first().textContent(),'2');
   await snap('新手格挡');await button('我自己试试').click();
   assert.equal(await lesson.locator('.lesson-target').count(),0);
   await card('独坐敬亭山').click();assert(await button('确认出牌').isDisabled());
   if(width<700){await button('给我提示').click();assert.equal(await lesson.locator('.lesson-target').count(),1)}
   await lesson.locator('#tableHandFan [data-effect=attack]').click();await button('确认出牌').click();
   await lesson.locator('#endOverlay.win.show').waitFor();assert.equal(await p.evaluate(()=>localStorage.getItem('poemfight:6.5:first-lesson')),'complete');
   assert.equal(await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('poemfight:spring:record:v1:')).length),0);
   await button('再练一次').click();await button('看看我的手牌').waitFor();await button('退出教学').click();
   await p.locator('#lessonWindow').waitFor({state:'hidden'});
   await p.evaluate(()=>PoemTableBridge.quickStart());await p.locator('#page-battle.show #tablePlay').waitFor();
   const old=await p.evaluate(()=>state.player.hand.map(c=>c.id));
   await p.evaluate(()=>Pages.show('guide'));await p.locator('#page-guide.show #guideStart').click();
   await button('看看我的手牌').click();await button('退出教学').click();await p.locator('#lessonWindow').waitFor({state:'hidden'});
   assert.deepEqual(await p.evaluate(()=>state.player.hand.map(c=>c.id)),old);
   assert.deepEqual(errors,[]);
   await p.close();console.log(width+'x'+height+': real win in three exchanges, guard, wrong choice, help, replay, exit and suspended match verified.');
  }
  const flat=await browser.newPage({viewport:{width:375,height:750},reducedMotion:'reduce'});
  await flat.addInitScript(()=>{
    const getContext=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind.startsWith('webgl')?null:getContext.call(this,kind,...args)};
  });
  await flat.goto(url+'?lesson=first');await flat.locator('body.table-failed #lessonNext').click();
  for(let n=0;n<3;n++){
    const card=n===2?flat.locator('#tableHandFan [data-effect=attack]'):flat.locator('.lesson-target');
    await card.click();await flat.locator('#tablePlay').click();
    if(n<2)await flat.getByRole('button',{name:n===0?'试试防守':'我自己试试'}).click();
  }
  await flat.locator('#lessonDuel').click();await flat.locator('#page-battle.show #hand .card').first().waitFor();
  assert.equal(await flat.evaluate(()=>Boolean(state.lesson)),false);
  console.log('No-WebGL lesson and entry into a normal match passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
