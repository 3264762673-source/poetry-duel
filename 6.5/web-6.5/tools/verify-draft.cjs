const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TABLE_URL||'http://127.0.0.1:8075/web-6.5/';
const shots=path.resolve(__dirname,'../../试玩');
fs.mkdirSync(shots,{recursive:true});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    const roster=await browser.newPage({viewport:{width:877,height:881},reducedMotion:'reduce'});
    await roster.goto(base);await roster.locator('.spring-dock [data-page=hero]').click();
    const poets=roster.locator('#poetGrid [data-poet]');
    await poets.first().waitFor();assert.equal(await poets.count(),6);
    const skillNames=new Set();
    for(const poet of await poets.evaluateAll(els=>els.map(e=>e.dataset.poet))){
      await roster.locator('#poetGrid [data-poet="'+poet+'"]').click();
      const forms=roster.locator('#heroForms [data-hero]');
      assert.equal(await forms.count(),3);
      for(let i=0;i<3;i++){
        await forms.nth(i).click();
        const selected=roster.locator('#heroForms [aria-pressed=true]');
        const form=await selected.getAttribute('data-hero');
        const rule=await roster.evaluate(id=>Poetry65.skills[id].desc,form);
        assert((await selected.innerText()).includes(rule));
        skillNames.add(await selected.locator('.form-skill-name').textContent());
      }
    }
    assert.equal(skillNames.size,18);
    await roster.locator('#poetGrid [data-poet="杜甫"]').click();
    await roster.locator('#heroForms').scrollIntoViewIfNeeded();
    await roster.screenshot({path:path.join(shots,'诗人形态技能.png')});await roster.close();
    for(const [w,h] of [[1280,800],[390,844]]){
      const p=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'}),errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
      p.setDefaultTimeout(15000);await p.goto(base);
      const ready=id=>p.locator('#page-'+id+'.show').waitFor();
      await p.locator('#hallQuick').click();await ready('draft');
      await p.selectOption('#qPoet','杜甫');await p.selectOption('#qForm','困守长安');
      await p.locator('#qOffers img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
      assert.equal(await p.locator('.q-card').count(),3);
      const options=()=>p.locator('.q-card strong').allTextContents();
      const before=await options();
      await p.locator('.q-card').first().click();await p.locator('#qUndo').click();assert.deepEqual(await options(),before);
      await p.screenshot({path:path.join(shots,'现场构筑-'+w+'.png')});
      const foe=await p.locator('#qFoe').innerText();
      for(let i=0;i<4;i++)await p.locator('.q-card').nth(i%3).click();
      const picks=await p.locator('#qTray b').allTextContents();
      assert.equal(new Set(picks).size,4);await p.locator('#qLaunch').click();await ready('battle');
      await p.waitForFunction(()=>!document.getElementById('springLoad').open);
      assert(await p.evaluate(()=>state.quickDraft&&state.player.initialLife===16&&state.enemy.initialLife===16));
      assert(foe.includes(await p.evaluate(()=>state.enemy.hero)));
      assert.deepEqual((await p.locator('#verseBank button b').allTextContents()).sort(),picks.sort());
      const slot=p.locator('#verseBank button:enabled').first();
      await slot.click();assert(await p.evaluate(()=>analyzeSelection().ok&&state.selected.length>0));
      await p.screenshot({path:path.join(shots,'对局诗匣-'+w+'.png')});
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await p.locator('#tablePlay').click();await p.waitForFunction(()=>state.round>=2||state.over);
      await p.close();assert.deepEqual(errors,[]);
    }
    const room=await browser.newPage();await room.goto(base);
    await room.locator('#homeOnline').click();await room.locator('#qRoomDraft').click();
    for(let i=0;i<4;i++)await room.locator('.q-card').first().click();
    await room.locator('#qLaunch').click();await room.locator('#page-online.show').waitFor();
    assert(await room.evaluate(()=>validCurrentBuild()&&pickedTitles().length===4&&!state));
    await room.evaluate(()=>{
      config['李白'].poems=config['李白'].poems.slice(0,2);
      config['杜甫'].poems[0].title='工坊改题';
      config['杜甫'].poems[1].lines.pop();
      build.poet='李白';
    });
    await room.locator('#qRoomDraft').click();
    assert.equal(await room.locator('#qPoet option[value="李白"]').count(),0);
    await room.selectOption('#qPoet','杜甫');
    for(let i=0;i<4;i++){
      const offered=await room.locator('.q-card strong').allTextContents();
      assert(offered.every(t=>!['春望','登高','工坊改题'].includes(t)));
      await room.locator('.q-card').first().click();
    }
    await room.locator('#qLaunch').click();await room.locator('#page-online.show').waitFor();
    assert(await room.evaluate(()=>validCurrentBuild()&&makeDeck(build.poet,pickedTitles()).length===16));
    console.log('Desktop and mobile drafts, undo, four unique poems, opponent reveal, legal combat selection and room loadout passed.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
