(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const home = byId('page-home');
  const stage = home.querySelector('.spring-stage');
  const hostKey = 'poemfight:spring:host';
  const flowerKey = 'poemfight:spring:flowers';
  const verses = {'李白':'举杯邀明月，对影成三人。','杜甫':'随风潜入夜，润物细无声。','王维':'明月松间照，清泉石上流。','白居易':'晚来天欲雪，能饮一杯无？','贾岛':'松下问童子，言师采药去。','高适':'莫愁前路无知己，天下谁人不识君。'};
  function read(key, fallback) {
    try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
  }
  function drawHost() {
    const saved = read(hostKey,'李白');
    const poet = Object.hasOwn(verses,saved) ? saved : '李白';
    const dressed = equippedPoetStyles()[poet] === 'spring';
    stage.dataset.guest = 'true';
    stage.dataset.host = poet;
    const frame = home.querySelector('.spring-host-painting');
    frame.hidden = false;
    const portrait = byId('springHostArt');
    const source = poetArtwork(poet,dressed?'spring':'original','showcase');
    portrait.dataset.cut = 'illustrated';
    portrait.dataset.poet = poet;
    if (portrait.getAttribute('src') !== source) portrait.src = source;
    portrait.alt = poet + ' · ' + (dressed?'春庭礼服':hallForm(poet)||heroesFor(poet)[0]?.name||'原装');
    const plate = byId('springHostName');
    plate.querySelector('strong').textContent = poet;
    plate.querySelector('span').textContent = verses[poet];
    plate.setAttribute('aria-label',poet+'，前往诗人居所');
    byId('hallQuick').querySelector('span').textContent = state && !state.over ? '返回对局' : '现场构筑';
    byId('hallQuickMeta').textContent = state && !state.over ? '继续未结束的诗局' : '临席选四首诗，迎战对手';
    window.dispatchEvent(new Event('tang:hostdraw'));
  }
  window.addEventListener('spring:hostchange',drawHost);
  window.addEventListener('spring:render',drawHost);
  window.addEventListener('storage',event=>{if([hostKey,hallFormsKey,'poemfight:spring:outfits'].includes(event.key))drawHost()});
  drawHost();
  byId('springBacks').onclick = ()=>window.PoemCardBacks.open();
  const prefs=byId('springPreferences'), toggle=byId('springFlowers');
  toggle.checked=read(flowerKey,'on')==='on';
  function flowers() {stage.dataset.flowers = toggle.checked ? 'on':'off'}
  flowers();
  toggle.onchange=()=>{flowers(); try{localStorage.setItem(flowerKey,stage.dataset.flowers)}catch{}};
  byId('springSettings').onclick=()=>prefs.showModal();
  prefs.querySelector('.sp-close').onclick=()=>prefs.close();
  byId('springFull').onclick=()=>byId('fullscreenToggle').click();
  prefs.addEventListener('click',e=>{if(e.target!==prefs)return;const r=prefs.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)prefs.close()});

  // The meter counts settled local image decodes. The existing table owns mesh loading.
  const load = byId('springLoad'), progress = byId('springProgress'), status = byId('springLoadingStatus');
  const exitButton=byId('springLoadExit');
  let generation=0, mode=null;
  function closeLoad() {
    generation++;
    mode=null;
    if (load.open) load.close();
  }
  function exitLoad() {
    const preview=mode==='preview';
    closeLoad();
    if(preview){prefs.showModal();byId('springViewArt').focus()}
    else Pages.show('home');
  }
  exitButton.onclick=exitLoad;
  load.addEventListener('cancel',e=>{e.preventDefault();exitLoad()});
  async function decodeLocal(url) {
    const img = new Image();
    img.src=url;
    await img.decode();
  }
  async function prepare(snapshot, preview=false) {
    const ticket=++generation;
    mode=preview?'preview':'battle';
    const urls = new Set(['art/spring-loading.webp']);
    if(snapshot){
      for(const side of [snapshot.player,snapshot.enemy]) {
        urls.add(heroArt(side.poet,side.hero));
        urls.add(PoemCardBacks.urlFor(side.poet));
      }
      for(const card of snapshot.player.hand){
        const info=PoemTableBridge.cardInfo(card);
        if(info?.art)urls.add(info.art);
      }
    }
    progress.max=urls.size; progress.value=0;
    status.textContent=preview?'正在打开画卷':'正在准备牌面 · 0%';
    exitButton.textContent=preview?'返回设置':'返回大厅';
    if(!load.open)load.showModal();
    let done=0, failed=0;
    await Promise.all(Array.from(urls,async url=>{
      try {await decodeLocal(url)} catch {failed++}
      if(ticket!==generation)return;
      progress.value=++done;
      status.textContent='正在准备牌面 · '+Math.round(done*100/urls.size)+'%';
    }));
    if(ticket!==generation)return;
    if(preview){
      status.textContent=failed?'画卷未能读取，请重新打开':'长安茶肆 · 画卷已就绪';
      return;
    }
    if (failed) toast('部分图片暂未就绪，可在对局中查看牌名与详情');
    // Wait for the actual destination to be visible before removing the loading screen.
    if(!byId('page-battle').classList.contains('show')){
      await new Promise(resolve=>{
        const observer=new MutationObserver(()=>{
          if(byId('page-battle').classList.contains('show')||ticket!==generation){observer.disconnect();resolve()}
        });
        observer.observe(document.body,{attributes:true,subtree:true,attributeFilter:['class']});
      });
    }
    if(ticket===generation)closeLoad();
  }
  byId('springViewArt').onclick=()=>{prefs.close();prepare(null,true)};
  const switchPage = Pages.show;
  Pages.show=function(id){
    if(id!=='battle' && mode==='battle')closeLoad();
    const result=switchPage.call(this,id);
    if(id==='battle' && !state?.lesson && !load.open && !byId('page-battle').classList.contains('show')){
      const snapshot=PoemTableBridge.getPublicState();
      if(snapshot)prepare(snapshot);
    }
    return result;
  };

  // Late-added pages share the original router's accessibility state.
  for(const page of document.querySelectorAll('.page')){
    const sync=()=>page.setAttribute('aria-hidden',String(!page.classList.contains('show')));
    new MutationObserver(sync).observe(page,{attributes:true,attributeFilter:['class']});
    sync();
  }
})();
