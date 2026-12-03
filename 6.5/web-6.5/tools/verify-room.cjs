const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const url=process.env.TABLE_URL||'http://127.0.0.1:8075/web-6.5/';
const output=process.env.TABLE_SHOTS_DIR||path.resolve(__dirname,'../../试玩');
// PeerJS normally exchanges these descriptions via its public signalling server.
// Here two real, local RTC data channels carry the same game messages between isolated browsers.
async function prepareChannel(host){
  NET.host=host;NET.roomMode=document.getElementById('roomMode').value;onlineMyBuild=currentBuild();
  const pc=window.testPeer=new RTCPeerConnection({iceServers:[]});
  function attach(channel){
    const connection={
      get open(){return channel.readyState==='open'},
      send(message){channel.send(JSON.stringify(message))},close(){channel.close()},
      on(name,fn){channel.addEventListener(name==='data'?'message':name,e=>name==='data'?fn(JSON.parse(e.data)):fn(e))}
    };
    NET.conn=connection;setupConn(connection);
  }
  if(host)attach(pc.createDataChannel('poems'));else pc.ondatachannel=e=>attach(e.channel);
}
async function description(kind){
  const pc=window.testPeer;
  await pc.setLocalDescription(kind==='offer'?await pc.createOffer():await pc.createAnswer());
  if(pc.iceGatheringState!=='complete')await new Promise(resolve=>pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete')resolve()}));
  return pc.localDescription.toJSON();
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[];
  async function page(){
    const p=await browser.newPage({viewport:{width:1040,height:893},reducedMotion:'reduce'});
    p.setDefaultTimeout(16000);p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url);await p.locator('#hallModesOpen').click();await p.locator('#boonEntry').click();return p;
  }
  // Force one of the five uniform outcomes while keeping card shuffles and the rest of the match intact.
  function archiveFixture(){
    for(const seat of [state.player,state.enemy])seat.grave.push(...seat.deck.splice(-4));
    // A random first-turn AI burst can end the match before this recovery scenario.
    if(!NET.on)state.enemy.deck.push(...state.enemy.hand.splice(1));
    const trigger=VerseBoons.trigger;
    VerseBoons.trigger=game=>{
      const random=Math.random;
      Math.random=()=>0.25;
      try{return trigger(game)}finally{Math.random=random}
    };
    render();
  }
  async function single(p){
    await p.evaluate(()=>{PoemTableBridge.select(state.player.hand[0].id);PoemTableBridge.play()});
  }
  async function choose(p){
    await p.waitForSelector('#boonDraft[open]');
    assert.equal(await p.locator('#boonDraftTitle').textContent(),'辑佚归卷');
    assert(await p.locator('#boonAccept').isDisabled());
    for(let i=0;i<3;i++)await p.locator('#boonTargets button').nth(i).click();
    await p.locator('#boonAccept').click();
    await p.waitForSelector('#boonDraft[open]',{state:'hidden'});
  }
  try{
    const solo=await page();await solo.locator('#boonSolo').click();
    await solo.waitForFunction(()=>state?.boon&&PoemTableBridge.canAct()&&document.querySelector('#page-battle.show')&&!document.getElementById('springLoad').open);
    assert.equal(await solo.locator('#boonDraft[open]').count(),0);
    await solo.evaluate(archiveFixture);await single(solo);await solo.waitForSelector('#boonDraft[open]');
    assert.equal(await solo.evaluate(()=>state.round),1);
    await solo.locator('#boonInspect').click();await solo.locator('#boonSeat').click();
    await solo.screenshot({path:path.join(output,'诗签对弈.png')});
    await solo.setViewportSize({width:390,height:844});await choose(solo);
    await solo.waitForFunction(()=>state.round===2&&state.boon.last?.owner==='host');
    await solo.evaluate(()=>PoemTableBridge.pass());await solo.waitForFunction(()=>state.round===3||state.over);
    if(!await solo.evaluate(()=>state.over))assert.equal(await solo.evaluate(()=>state.boon.last.owner),'guest');
    await solo.close();
    const host=await page(), guest=await page();
    for(const p of [host,guest]){await p.locator('#boonFriend').click();await p.waitForSelector('#page-online.show')}
    await guest.evaluate(()=>{build.heroId=heroesFor(build.poet)[1].id;saveBuild()});
    await host.evaluate(prepareChannel,true);await guest.evaluate(prepareChannel,false);
    const offer=await host.evaluate(description,'offer');await guest.evaluate(s=>testPeer.setRemoteDescription(s),offer);
    const answer=await guest.evaluate(description,'answer');await host.evaluate(s=>testPeer.setRemoteDescription(s),answer);
    await Promise.all([host,guest].map(p=>p.waitForFunction(()=>state?.boon?.round===0)));
    await host.evaluate(archiveFixture);
    for(const [p,own,other] of [[host,1,2],[guest,2,1]]){
      for(const [side,form] of [['player',own],['enemy',other]]){
        const face='art/folio-edition/avatars/li-bai-'+form+'.webp';
        await p.waitForFunction(([side,face])=>document.getElementById(side+'HudPortrait').getAttribute('src')?.endsWith(face),[side,face]);
        assert((await p.locator('#'+side+'Portrait').evaluate(el=>el.style.backgroundImage)).includes(face));
      }
    }
    assert.equal(await guest.locator('#boonDraft[open]').count(),0);
    assert(await guest.evaluate(()=>!state.enemy.titles && state.player.titles.length===4));
    await Promise.all([host,guest].map(p=>p.evaluate(()=>PoemTableBridge.pass())));
    await guest.waitForFunction(()=>state.round===2&&state.boon.last===null);
    await Promise.all([single(host),guest.evaluate(()=>PoemTableBridge.pass())]);
    await host.waitForSelector('#boonDraft[open]');
    assert.equal(await host.evaluate(()=>state.round),2);
    await guest.waitForFunction(()=>state.boon.pending==='archive'&&!PoemTableBridge.canAct());
    assert.equal(await guest.locator('#boonDraft[open]').count(),0);
    await choose(host);await guest.waitForFunction(()=>state.round===3&&state.boon.last?.owner==='host');
    await Promise.all([host.evaluate(()=>PoemTableBridge.pass()),single(guest)]);
    await guest.waitForSelector('#boonDraft[open]');
    assert.equal(await guest.evaluate(()=>state.round),3);
    await choose(guest);
    await Promise.all([host,guest].map(p=>p.waitForFunction(()=>state.round===4&&state.boon.last?.owner==='guest')));
    const receipt=p=>p.evaluate(()=>({...state.boon.last}));
    assert.deepEqual(await receipt(host),await receipt(guest));
    assert.deepEqual(errors,[]);
    console.log('First deal and empty exchange skipped; both WebRTC seats recovered cards before drawing; matching receipts.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
