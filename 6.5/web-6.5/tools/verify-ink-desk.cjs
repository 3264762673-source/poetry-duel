const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TABLE_URL||'http://127.0.0.1:8075/web-6.5/';
const out=process.env.TABLE_SHOTS_DIR||path.resolve(__dirname,'../../试玩');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await p.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
  await p.goto(base);await p.evaluate(()=>PoemTableBridge.quickStart());
  await p.waitForFunction(()=>PoemTable.view().modelLoaded&&PoemTable.view().desk?.enemy.lamp>1&&!document.getElementById('springLoad').open);
  await p.locator('#page-battle.show .fan-card').first().waitFor();
  await p.waitForTimeout(900);await p.screenshot({path:path.join(out,'新牌桌.png')});
  await p.evaluate(()=>{
    for(const [seat,n] of [[state.player,8],[state.enemy,4]]){
      const cards=[...seat.hand,...seat.deck];seat.hand=cards.slice(0,1);seat.deck=cards.slice(1,n);seat.grave.push(...cards.slice(n));
    }render();
  });
  await p.waitForFunction(()=>{const d=PoemTable.view().desk;return d.player.fissures===4&&d.enemy.fissures===8&&d.enemy.lamp<.1});
  await p.waitForTimeout(450);await p.screenshot({path:path.join(out,'残血裂桌.png')});
  await p.evaluate(()=>{
    const a=state.player,e=state.enemy;const cards=[...a.hand,...a.deck,...a.grave],idx=cards.findIndex(c=>c.type==='attack');
    a.hand=cards.splice(idx,1);a.deck=cards;a.grave=[];
    const left=[...e.hand,...e.deck,...e.grave];e.hand=[];e.deck=left.splice(0,1);e.grave=left;e.armor=0;render();
  });
  await p.waitForFunction(()=>PoemTable.view().desk.player.fissures===0&&PoemTable.view().desk.enemy.fissures===8);
  await p.locator('#tableHandFan .fan-card').click();await p.locator('#tablePlay').click();
  await p.locator('#endOverlay.win.show').waitFor();
  assert.equal(await p.locator('.victory-figure').getAttribute('src'),'art/poet-forms/li-bai-1-teahouse.webp');
  await p.waitForFunction(()=>document.querySelector('.victory-figure').naturalWidth>0&&document.querySelector('.victory-script').naturalWidth>0);
  await p.waitForTimeout(850);await p.screenshot({path:path.join(out,'胜利题字.png')});
  await p.setViewportSize({width:390,height:844});
  for(const id of ['endClose','endRestart']){
    const r=await p.locator('#'+id).boundingBox();assert(r.x>=0&&r.x+r.width<=390&&r.y+r.height<=844);
  }
  await p.screenshot({path:path.join(out,'胜利题字-390.png')});
  await p.setViewportSize({width:1440,height:900});
  await p.locator('#endClose').click();assert(!await p.locator('#endOverlay').isVisible());
  await p.evaluate(()=>PoemTableBridge.quickStart());
  await p.waitForFunction(()=>PoemTable.view().desk.enemy.fissures===0&&PoemTable.view().desk.player.fissures===0);
  await p.locator('#deskToolsOpen').click();await p.locator('#table2D').click();await p.waitForFunction(()=>!document.body.classList.contains('table-enabled'));
  await p.locator('#hand .card').first().click();assert(await p.locator('#hand .card.selected').count());
  await p.locator('#deskToolsOpen').click();await p.locator('#table2D').click();
  assert.deepEqual(errors,[]);
  console.log('Desktop GLB, shader, independent 50%/25% damage, recovered seat, lethal turn, victory, new game, and 2D selection passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
