const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/32647/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const out=path.resolve(__dirname,'../verification/spring');
const address=process.env.TABLE_URL||'http://127.0.0.1:8070/web-6.4-yueyan/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:810},reducedMotion:'reduce',locale:'zh-CN'});
 page.setDefaultTimeout(16000);
 const result={pages:[],sizes:[],errors:[],failedResources:[]};
 page.on('pageerror',e=>result.errors.push(e.message));page.on('response',r=>{if(r.status()>=400)result.failedResources.push(r.url())});
 const ready=async key=>{await page.waitForSelector('#page-'+key+'.show');await page.waitForTimeout(360)};
 const shot=async name=>page.screenshot({path:path.join(out,name+'.png'),timeout:50000});
 const start=async()=>{await page.goto(address);await ready('home');await page.evaluate(async()=>{const i=new Image();i.src='art/changan-court.webp';await Promise.all([i.decode(),document.getElementById('springHostArt').decode()])})};
 function checkTargets(){
   return page.locator('#page-home.show button').evaluateAll(nodes=>nodes.filter(n=>n.getClientRects().length).map(n=>{
     const r=n.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
     return {label:n.getAttribute('aria-label')||n.innerText,ok:n.contains(hit),w:Math.round(r.width),h:Math.round(r.height),...(n.contains(hit)?{}:{x:r.x,y:r.y,hit:hit?.id||hit?.className||'outside'})};
   }));
 }
 try{
   await start();
   for(const [w,h] of [[1440,810],[1040,893],[844,390],[390,844]]){
     await page.setViewportSize({width:w,height:h});
     await page.waitForFunction(([width,height])=>outerWidth>0&&innerWidth===width&&innerHeight===height&&Math.abs(document.querySelector('.spring-stage').getBoundingClientRect().height-height)<2,[w,h]);
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     const controls=await checkTargets();assert(controls.every(c=>c.ok),JSON.stringify(controls.filter(c=>!c.ok)));
     const excess=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert(excess===0);
     result.sizes.push({w,h,controls:controls.length,targets:controls});await shot('大厅-'+w);
     if(w===1040){
       const mode=controls.find(c=>c.label.includes('单人对战'));assert(mode.w>=450&&mode.h>=100);
       assert(controls.filter(c=>['大厅设置','教学'].includes(c.label)).every(c=>c.w>=60&&c.h>=60));
       await page.locator('#tangAdjust').click();await page.locator('#tangScale').fill('115');await shot('调整立绘');
       await page.locator('#tangSave').click();await page.reload();await ready('home');await page.locator('#tangAdjust').click();
       assert.equal(await page.locator('#tangScale').inputValue(),'115');
       await page.locator('#tangReset').click();await page.locator('#tangSave').click();await page.locator('#tangPortraitEditor').waitFor({state:'hidden'});
     }
   }
   await page.setViewportSize({width:1306,height:900});
   await page.locator('#homeSolo').click();await ready('hero');
   for(const w of [390,1206]){
     await page.setViewportSize({width:w,height:844});
     assert.equal(await page.locator('#nav button:visible,#nav summary:visible').count(),2);
     assert.equal(await page.locator('#navLocation').innerText(),'选诗人');
     const more=page.locator('#navMore summary');
     await more.focus();await page.keyboard.press('Enter');
     const box=await page.locator('.nav-more-panel').boundingBox();
     assert(box.x>=0&&box.x+box.width<=w);
     await page.keyboard.press('Escape');assert.equal(await page.locator('#navMore[open]').count(),0);
     assert(await more.evaluate(el=>el===document.activeElement));
     await page.locator('#nav').screenshot({path:path.join(out,'简化导航-'+w+'.png')});
   }
   await page.setViewportSize({width:1306,height:900});
   const fullArt=new Set(),faceArt=new Set();
   for(const poet of await page.locator('#poetGrid .poetCard').all()){
     await poet.click();
     for(const card of await page.locator('#heroForms .heroCard').all()){
       await card.click();await page.locator('#formPosterArt').evaluate(img=>img.decode());
       const src=await page.locator('#formPosterArt').getAttribute('src');
       const face=await page.locator('#heroForms .sel img').evaluate(async img=>{await img.decode();return img.getAttribute('src')});
       assert.equal(face,src.replace('.webp','-face.webp'));fullArt.add(src);faceArt.add(face);
     }
   }
   assert.equal(fullArt.size,18);assert.equal(faceArt.size,18);result.heroForms=fullArt.size;
   await page.locator('#poetGrid [data-poet="杜甫"]').click();await page.locator('#heroForms [data-hero="困守长安"]').click();
   await page.locator('#formPosterArt').evaluate(img=>img.decode());await shot('杜甫-形态选将');
   await page.locator('#pinHallForm').click();await ready('home');await page.reload();await ready('home');
   assert.equal(await page.locator('#springHostArt').getAttribute('src'),'art/poet-forms/du-fu-2.webp');
   await page.locator('#homeSolo').click();await ready('hero');await page.locator('#heroToDeck').click();await ready('deck');
   assert.equal(await page.locator('#deckPoetFace').getAttribute('src'),'art/poet-forms/du-fu-2-face.webp');
   await page.locator('#deckSwap').click();await ready('hero');await page.locator('#poetGrid [data-poet="李白"]').click();
   await page.locator('#pinHallForm').click();await ready('home');
   await page.locator('.spring-dock [data-page=deck]').click();await ready('deck');
   await page.locator('#deckAuto').click();await page.locator('#deckPoetFace').evaluate(img=>img.decode());
   const deckIcons=page.locator('#page-deck .deckTop button .yy-icon');
   assert.equal(await deckIcons.count(),3);
   for(const img of await deckIcons.all())assert((await img.evaluate(el=>getComputedStyle(el).backgroundImage)).includes('/art/icons-v2/'));
   assert.equal(await page.locator('#deckPoemGrid .verse-sign').count(),48);
   await page.locator('#navMore summary').click();
   await page.locator('#sfxBtn').click();assert.equal(await page.locator('#sfxBtn').getAttribute('aria-pressed'),'false');
   await page.locator('#sfxBtn').click();await page.keyboard.press('Escape');await page.mouse.move(5,100);await shot('藏诗阁-图标');
   await page.locator('#nav .navBtn[data-page=home]').click();await ready('home');
   await page.locator('#homeOnline').click();await ready('online');await page.locator('#roomEditDeck').click();await ready('deck');
   await page.locator('#deckSwap').click();await ready('hero');await page.locator('#heroToDeck').click();await ready('deck');
   assert((await page.locator('#deckBattle').innerText()).includes('返回友人房'));
   await page.locator('#deckBattle').click();await ready('online');
   assert.equal(await page.evaluate(()=>state),null);
   for(const id of ['codex','forge','guide']){
     await page.locator('#navMore summary').click();await page.locator('#navMore [data-page='+id+']').click();await ready(id);
     assert.equal(await page.locator('#navMore[open]').count(),0);
   }
   await page.locator('#navHome').click();await ready('home');
   await page.setViewportSize({width:1440,height:810});
   for(const id of ['residence','warehouse','records']){
     if(id==='residence')await page.locator('#springHostName').click();
     else {await page.locator('#page-home .spring-dock [data-page="warehouse"]').click();if(id==='records'){await ready('warehouse');await page.locator('.tang-study-links').getByRole('button',{name:'牌谱',exact:true}).click()}}
     await ready(id);
     if(id==='records')await page.getByRole('button',{name:'示例诗谱',exact:true}).click();
     if(id==="warehouse")await page.locator(".sr-inventory-item img").evaluateAll(images=>Promise.all(images.slice(0,24).map(img=>img.decode())));
     if(id==='residence'){
       const roster=page.locator('#page-residence .sr-roster-item');
       for(let index=0;index<6;index++){
         await roster.nth(index).click();
         const src=await page.locator('#page-residence .sr-full-portrait').evaluate(async image=>{await image.decode();return image.getAttribute('src')});
         assert(src.startsWith('art/poet-forms/'));
       }
       await roster.first().click();
     }
     await shot(id);
     if(id==='residence'){
       await page.locator('.sr-tab').filter({hasText:'服饰'}).click();
       await page.getByRole('button',{name:/预览春庭礼服/}).click();
       await page.locator('#page-residence .sr-full-portrait').evaluate(i=>i.decode());await shot('costume');
       await page.getByRole('button',{name:'确认穿戴',exact:true}).click();
     }
     await page.locator('#page-'+id+' .sr-return').click();await ready('home');result.pages.push(id);
     if(id==='residence'){
       const host=page.locator('#springHostArt');
       assert.equal(await host.getAttribute('src'),'art/poet-forms/li-bai-spring.webp');
       assert(await host.isVisible());await page.reload();await ready('home');
       assert.equal(await host.getAttribute('src'),'art/poet-forms/li-bai-spring.webp');
       assert(await host.isVisible());result.costumePersists=true;
     }
   }
   for(const [button,id] of [['homeSolo','hero'],['homeOnline','online'],['homeGuide','guide']]){
     await page.locator('#'+button).click();await ready(id);await page.locator('#nav .navBtn[data-page=home]').click();await ready('home');result.pages.push(id);
   }
   for(const id of ['deck','hero']){
     await page.locator('.spring-dock [data-page="'+id+'"]').click();await ready(id);
     await page.locator('#nav .navBtn[data-page=home]').click();await ready('home');
   }
   await page.locator('.spring-dock [data-page=market]').click();await ready('market');await shot('市集');
   const gold=page.locator('#page-market [data-balance=gold]'), ink=page.locator('#page-market [data-balance=ink]');
   const bamboo=page.locator('[data-good=bamboo] button'), palace=page.locator('[data-good=palace] button');
   await bamboo.click();await page.locator('#tangBuyCancel').click();assert.equal(await gold.innerText(),'360');
   await bamboo.click();await page.locator('#tangBuyConfirm').click();assert.equal(await gold.innerText(),'240');
   await palace.click();await page.locator('#tangBuyConfirm').click();assert.equal(await ink.innerText(),'2');
   await palace.click();assert(await palace.isDisabled());await page.locator('#page-market .sr-return').click();await ready('home');
   assert.equal(await page.locator('#springHostName').getAttribute('data-paper'),'palace');
   await page.reload();await ready('home');assert.equal(await page.locator('#page-home [data-balance=ink]').innerText(),'2');
   await page.locator('.spring-dock [data-page=warehouse]').click();await ready('warehouse');
   await page.getByRole('button',{name:'我的名笺'}).click();await page.locator('.tang-shelf-item[data-paper=bamboo]').click();
   assert(await page.locator('.tang-shelf-item[data-paper=bamboo]').isDisabled());await page.keyboard.press('Escape');
   await page.getByRole('button',{name:'更换装扮'}).click();await ready('residence');assert.equal(await page.locator('.sr-tab[aria-pressed=true]').innerText(),'服饰');
   await page.locator('#page-residence .sr-return').click();await ready('home');result.marketAndStudy=true;
   await page.locator('#springBacks').click();await page.waitForSelector('#cardBackDialog[open]');await page.keyboard.press('Escape');
   await page.locator('#springSettings').click();await page.locator('#springFlowers').uncheck();
   await page.locator('#springViewArt').click();await page.waitForFunction(()=>document.querySelector('#springLoadingStatus').textContent.includes('已就绪'));await shot('载入画卷');await page.locator('#springLoadExit').click();
   await page.keyboard.press('Escape');await page.reload();await ready('home');
   assert.equal(await page.locator('.spring-stage').getAttribute('data-flowers'),'off');
   await page.evaluate(()=>{window.loadTrace=[];const meter=document.getElementById('springProgress');new MutationObserver(()=>window.loadTrace.push([meter.value,meter.max])).observe(meter,{attributes:true});});
   await page.locator('#hallQuick').click();await ready('battle');await page.waitForFunction(()=>!document.getElementById('springLoad').open);await page.waitForSelector('.fan-card');
   result.load=await page.evaluate(()=>window.loadTrace);assert(result.load.length);const [value,max]=result.load.at(-1);assert.equal(value,max);assert(max>=4);
   await page.selectOption('#tableQuality','low');
   await page.locator('.fan-card').first().click();assert.equal(await page.evaluate(()=>PoemTableBridge.getPublicState().selected.length),1);
   await page.goto(new URL('春庭交互案.html',address).href);await page.waitForSelector('.atlasMap button:nth-of-type(8)');
   for(const btn of await page.locator('#artStyles button').all()){
     await btn.click();await page.locator('.poet-lineup img').evaluateAll(imgs=>Promise.all(imgs.map(image=>image.decode())));
     await page.locator('.poet-lineup').screenshot({path:path.join(out,'形态画册-'+await btn.innerText()+'.png')});
   }
   for(const t of await page.locator('#viewTabs button').all()){
     await t.click();await page.locator('#shot').evaluate(i=>i.decode());
   }
   for(const t of await page.locator('.atlasMap button').all()){
     await t.click();assert.equal(await t.getAttribute('aria-pressed'),'true');
     assert((await page.locator('#uvTL').innerText()).split(',').length===4);
   }
   result.proposalAssets=await page.locator('.atlasMap button').count();
   result.battle=true;assert.deepEqual(result.errors,[]);assert.deepEqual(result.failedResources,[]);
 }catch(e){result.failure=e.message;await shot('检查中断').catch(()=>{});process.exitCode=1}
 finally{fs.writeFileSync(path.join(out,'网页验证.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
