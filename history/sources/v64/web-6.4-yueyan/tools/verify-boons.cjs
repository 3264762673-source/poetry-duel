const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/32647/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const url=process.env.TABLE_URL||'http://127.0.0.1:8070/web-6.4-yueyan/';
const output=path.resolve(__dirname,'../verification/spring');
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
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[];
  async function page(){
    const p=await browser.newPage({viewport:{width:1040,height:893},reducedMotion:'reduce'});
    p.setDefaultTimeout(16000);p.on('pageerror',e=>errors.push(e.message));
    await p.goto(url);await p.locator('#boonEntry').click();return p;
  }
  async function choose(p){
    await p.waitForSelector('#boonDraft[open]');
    assert.equal(await p.locator('#boonOffers button').count(),3);
    await p.locator('#boonOffers button:not([data-key=archive])').first().click();await p.locator('#boonAccept').click();
    await p.waitForSelector('#boonDraft[open]',{state:'hidden'});
  }
  try{
    const solo=await page();await solo.locator('#boonSolo').click();await solo.waitForSelector('#boonDraft[open]');
    await solo.locator('#boonInspect').click();await solo.locator('#boonSeat').click();
    await solo.locator('#boonOffers button').first().click();
    await solo.screenshot({path:path.join(output,'诗签对弈.png')});
    await solo.setViewportSize({width:390,height:844});
    assert(await solo.locator('#boonAccept').isVisible());await choose(solo);
    await solo.evaluate(()=>PoemTableBridge.pass());
    await solo.waitForFunction(()=>state.round===2&&state.boon.last?.owner==='guest');
    assert(await solo.evaluate(()=>PoemTableBridge.canAct()));await solo.close();
    const host=await page(), guest=await page();
    for(const p of [host,guest]){await p.locator('#boonFriend').click();await p.waitForSelector('#page-online.show')}
    await guest.evaluate(()=>{build.heroId=heroesFor(build.poet)[1].id;saveBuild()});
    await host.evaluate(prepareChannel,true);await guest.evaluate(prepareChannel,false);
    const offer=await host.evaluate(description,'offer');await guest.evaluate(s=>testPeer.setRemoteDescription(s),offer);
    const answer=await guest.evaluate(description,'answer');await host.evaluate(s=>testPeer.setRemoteDescription(s),answer);
    await host.waitForSelector('#boonDraft[open]');await guest.waitForFunction(()=>state?.boon?.round===1);
    for(const [p,own,other] of [[host,1,2],[guest,2,1]]){
      for(const [side,form] of [['player',own],['enemy',other]]){
        const face='li-bai-'+form+'-face.webp';
        await p.waitForFunction(([side,face])=>document.getElementById(side+'HudPortrait').getAttribute('src')?.endsWith(face),[side,face]);
        assert((await p.locator('#'+side+'Portrait').evaluate(el=>el.style.backgroundImage)).includes(face));
      }
    }
    assert.equal(await guest.locator('#boonDraft[open]').count(),0);
    await choose(host);await guest.waitForFunction(()=>PoemTableBridge.canAct());
    await Promise.all([host,guest].map(p=>p.evaluate(()=>PoemTableBridge.pass())));
    await guest.waitForSelector('#boonDraft[open]');assert.equal(await host.locator('#boonDraft[open]').count(),0);
    await choose(guest);await host.waitForFunction(()=>state.boon.last?.round===2);
    const receipt=p=>p.evaluate(()=>({...state.boon.last}));
    assert.deepEqual(await receipt(host),await receipt(guest));assert.equal((await receipt(host)).owner,'guest');
    await Promise.all([host,guest].map(p=>p.evaluate(()=>PoemTableBridge.pass())));
    await host.waitForSelector('#boonDraft[open]');assert.equal(await host.evaluate(()=>state.boon.round),3);
    assert.deepEqual(errors,[]);console.log('Solo rounds 1–2; two WebRTC players, host → guest → host in rounds 1–3; matching receipts.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
