const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TABLE_URL||'http://127.0.0.1:8075/web-6.5/';
const shots=process.env.TABLE_SHOTS_DIR||path.resolve(__dirname,'../../试玩');
fs.mkdirSync(shots,{recursive:true});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  async function newGamePage(options){
    const page=await browser.newPage(options);
    if(process.env.TABLE_LOCAL_ONLY==='1'){
      const localOrigin=new URL(base).origin;
      await page.route(/^https?:\/\//,route=>new URL(route.request().url()).origin===localOrigin?route.continue():route.abort());
    }
    return page;
  }
  try{
    const roster=await newGamePage({viewport:{width:877,height:881},reducedMotion:'reduce'});
    await roster.goto(base);await roster.locator('.spring-dock [data-page=hero]').click();
    const poets=roster.locator('#poetGrid [data-poet]');
    await poets.first().waitFor({state:'attached'});assert.equal(await poets.count(),6);
    const drawer=roster.locator('#formStats'),toggle=roster.locator('#formStatsToggle');
    assert.equal(await drawer.isVisible(),false);
    await toggle.click();
    const skillNames=new Set();
    for(const poet of await poets.evaluateAll(els=>els.map(e=>e.dataset.poet))){
      await roster.locator('#rosterOpen').click();
      await roster.locator('#poetGrid [data-poet="'+poet+'"]').click();
      const forms=roster.locator('#heroForms [data-hero]');
      assert.equal(await forms.count(),3);
      for(let i=0;i<3;i++){
        await forms.nth(i).click();
        const selected=roster.locator('#heroForms [aria-pressed=true]');
        const form=await selected.getAttribute('data-hero');
        const rule=await roster.evaluate(id=>Poetry65.skills[id].desc,form);
        assert.equal(await roster.locator('#currentSkillRule').innerText(),rule);
        const facePath=await selected.locator('img').getAttribute('src');
        assert.match(facePath,/^art\/poet-forms\/[a-z-]+-[123]-face\.webp$/);
        const portrait=roster.locator('#currentFormArt');
        await portrait.evaluate(img=>img.decode());
        assert.equal(await portrait.getAttribute('src'),facePath.replace('-face.webp','.webp'));
        assert.equal(await selected.locator('.hcBase').count(),0);
        assert.equal(await roster.locator('#formStatsName').textContent(),poet+' · '+form);
        const values=await roster.evaluate(()=>STAT_META.map(m=>String(heroStats()[m.key])));
        assert.deepEqual(await drawer.locator('dd').evaluateAll(els=>els.map(el=>el.firstChild.textContent)),values);
        await selected.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
        skillNames.add(await roster.locator('#currentSkillName').textContent());
      }
    }
    assert.equal(skillNames.size,18);
    await roster.keyboard.press('Escape');assert.equal(await drawer.isVisible(),false);
    await roster.locator('#rosterOpen').click();
    await roster.locator('#poetGrid [data-poet="杜甫"]').click();
    await roster.locator('#heroForms').scrollIntoViewIfNeeded();
    await roster.locator('#heroForms img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
    await roster.screenshot({path:path.join(shots,'诗人形态技能.png')});
    await toggle.click();
    const trayBounds=await roster.locator('#heroForms').boundingBox();
    const drawerBounds=await drawer.boundingBox();
    assert(drawerBounds.x>=trayBounds.x+trayBounds.width-1);
    await roster.screenshot({path:path.join(shots,'形态数值侧栏.png')});
    await drawer.getByRole('button',{name:'关闭数值栏'}).click();
    await roster.setViewportSize({width:390,height:844});
    const last=roster.locator('#heroForms [data-hero]').last();
    await last.click();await toggle.click();assert(await drawer.evaluate(el=>el.matches(':modal')));
    assert.equal(await drawer.locator('#formStatsName').textContent(),'杜甫 · 草堂诗圣');
    await drawer.getByRole('button',{name:'关闭数值栏'}).click();
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert(await roster.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await roster.locator('#heroToDeck').click();
    await roster.locator('#page-deck.show').waitFor();
    assert.equal(await roster.evaluate(()=>build.heroId),'草堂诗圣');await roster.close();
    if(process.argv.includes('--forms-only')){
      console.log('Verified 18 distinct form skills, linked stats, desktop and mobile drawers, and deck selection.');
      return;
    }
    for(const [w,h] of [[1280,800],[390,844]]){
      const p=await newGamePage({viewport:{width:w,height:h},reducedMotion:'reduce'}),errors=[];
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
    const room=await newGamePage();await room.goto(base);
    await room.locator('#hallModesOpen').click();await room.locator('#homeOnline').click();await room.locator('#qRoomDraft').click();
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
