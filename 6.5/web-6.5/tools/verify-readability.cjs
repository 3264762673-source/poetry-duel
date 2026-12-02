const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TABLE_URL||'http://127.0.0.1:8075/web-6.5/';
const shots=process.env.TABLE_SHOTS_DIR||path.resolve(__dirname,'../../试玩');
const baseline=process.argv.includes('--baseline');
fs.mkdirSync(shots,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const [width,height] of [[1440,900],[390,844]]){
   const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base);await page.evaluate(()=>{
     PoemTableBridge.prepareQuickBuild();
     startSoloGame('',{own:currentBuild(),opponent:{poet:'杜甫',heroId:'困守长安',titles:['春望','登高','望岳','绝句']}});
     for(const seat of [state.player,state.enemy]){
       const cards=[...seat.deck,...seat.hand].sort((a,b)=>a.poem.localeCompare(b.poem,'zh-CN')||a.lineNo-b.lineNo);
       const take=(type)=>cards.splice(cards.findIndex(c=>c.type===type),1)[0];
       seat.hand=seat===state.player?[take('attack'),take('defense'),take('draw'),take('mend'),take('attack')]:[take('defense')];
       seat.deck=cards;
     }
     state.enemy.armor=1;render();
   });
   await page.waitForFunction(()=>!document.getElementById('springLoad').open);
   const card=page.locator('#tableHandFan .fan-card').first();
   await card.waitFor();await page.mouse.move(0,0);
   const initial=await card.boundingBox();
   await card.click();await page.mouse.move(0,0);
   await page.waitForTimeout(230);
   const picked=await card.boundingBox();
   if(!baseline){
     assert(picked.y<initial.y-8,'selected card must stay raised');
     assert(Math.abs(initial.height-picked.height)<2,'card height must stay constant');
     assert(Number(await card.evaluate(el=>getComputedStyle(el).opacity))<1);
     assert(await card.locator('.fan-effect').evaluate(el=>getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)'));
   }
   await page.screenshot({path:path.join(shots,'选牌-'+width+'.png')});
   const btn=page.locator('#tablePlay');await btn.click();
   if(!baseline){
     const row=page.locator('#clashReceipt');await row.waitFor();const copy=await row.innerText();
     assert(copy.includes('格挡')&&copy.includes('护甲 +'),copy);
     await page.screenshot({path:path.join(shots,'攻防结算-'+width+'.png')});
   }
   await page.waitForFunction(()=>state.round===2);
   if(!baseline){
     await page.locator('#navMore summary').click();await page.locator('#navMore [data-page=codex]').click();
     await page.locator('#codexGrid button').first().waitFor();
     let count=0;
     for(const poet of await page.locator('#codexTabs button').allTextContents()){
       await page.locator('#codexTabs').getByRole('button',{name:poet,exact:true}).click();
       const titles=await page.locator('#codexGrid button').allTextContents();
       for(const title of titles){
         const entry=page.locator('#codexGrid').getByRole('button',{name:title,exact:true});
         await entry.click();assert.equal(await page.locator('#codexEntry h3').innerText(),title);
         assert.equal(await page.locator('.archive-lines li').count(),4);
         assert(await entry.locator('span').evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1));
         count++;
       }
     }
     assert.equal(count,72);
     await page.locator('#codexTabs').getByRole('button',{name:'杜甫'}).click();
     await page.locator('#codexGrid').getByRole('button',{name:'茅屋为秋风所破歌·节选'}).click();
     if(width>700)await page.evaluate(()=>scrollTo(0,0));
     await page.screenshot({path:path.join(shots,'诗篇图鉴-'+width+'.png')});
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   await page.close();assert.deepEqual(errors,[]);console.log(width+' x '+height+' passed');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
