/* Poet deck cosmetics. Only public poet identity and counts enter this module. */
(function(root){
  'use strict';
  const poets={'李白':'li-bai','杜甫':'du-fu','王维':'wang-wei','白居易':'bai-ju-yi','贾岛':'jia-dao','高适':'gao-shi'};
  const families={a:{name:'金石藏器',description:'深色底 · 金玉浮雕 · 器物主形'},b:{name:'丹青诗境',description:'丹青山水 · 雾气留白 · 上下呼应'},c:{name:'唐锦华章',description:'织锦纹样 · 花窗构图 · 繁丽细节'}};
  const storageKey='poemfight:6.4:card-backs:v3';
  let choices={},focused='李白',rotation=false,revision=0;
  function normalize(value){const clean={};for(const poet of Object.keys(poets))clean[poet]=Object.hasOwn(families,value?.[poet])?value[poet]:'a';return clean}
  try{choices=normalize(JSON.parse(localStorage.getItem(storageKey)||'{}'))}catch{choices=normalize({})}
  const familyFor=poet=>choices[poet]||'a';
  const urlFor=(poet,family=familyFor(poet))=>`card-backs/${poets[poet]||poets['李白']}-${Object.hasOwn(families,family)?family:'a'}.webp`;
  function notify(){revision++;root.dispatchEvent(new CustomEvent('poem:cardbacks-change',{detail:{choices:{...choices},revision}}));renderPreview();renderBattle()}
  function save(){try{localStorage.setItem(storageKey,JSON.stringify(choices));return true}catch{return false}}
  function select(poet,family){if(!Object.hasOwn(poets,poet)||!Object.hasOwn(families,family))return false;choices[poet]=family;const saved=save();notify();status.textContent=`${poet}已应用 ${family.toUpperCase()} · ${families[family].name}。`+(saved?'已记住选择。':'本次生效；浏览器未允许保存。');return true}

  const dialog=document.createElement('dialog');dialog.id='cardBackDialog';dialog.setAttribute('aria-labelledby','cb-title');
  dialog.innerHTML=`<header class="cb-header"><div><small>诗人藏品 / 十八案</small><h2 id="cb-title">换一面，入诗境</h2></div><button type="button" id="cb-close" aria-label="关闭卡背选择">×</button></header>
    <div class="cb-content"><div class="cb-poets" role="group" aria-label="选择诗人"></div>
    <div class="cb-layout"><section class="cb-preview" aria-label="卡背效果预览"><div class="cb-stage"><img id="cb-large" alt=""><div class="cb-fan" aria-hidden="true">${[0,1,2,3,4].map(i=>`<img alt="" style="--i:${i}">`).join('')}</div></div><div class="cb-preview-tools"><span id="cb-preview-name"></span><button type="button" id="cb-rotate">旋转查看</button></div><p>上方查看细节，下方模拟叠放手牌。</p></section>
    <section class="cb-choices"><h3><span id="cb-poet-name"></span>的三套卡背</h3><p class="cb-note">选择即应用到该诗人的牌库和未公开手牌。</p><div class="cb-options"></div><p id="cb-status" role="status" aria-live="polite"></p><p class="cb-note">这里只调整你看到的外观；联机双方各自保存选择。</p><div class="cb-actions"><button type="button" id="cb-apply-all">六位诗人统一此风格</button><button type="button" id="cb-return">收起查看牌桌</button></div></section></div></div>`;
  document.body.appendChild(dialog);
  const detail=document.createElement('dialog');detail.id='cardBackDetail';detail.setAttribute('aria-label','卡背放大图');detail.innerHTML='<header><span id="cb-detail-title"></span><button type="button" id="cb-detail-rotate">旋转 180°</button><button type="button" id="cb-detail-close">关闭大图</button></header><img alt="">';document.body.appendChild(detail);
  const magnify=document.createElement('button');magnify.type='button';magnify.id='cb-magnify';magnify.textContent='放大卡背';dialog.querySelector('.cb-actions').prepend(magnify);
  magnify.onclick=()=>{detail.querySelector('img').src=urlFor(focused);detail.querySelector('img').alt=`${focused} ${families[familyFor(focused)].name}卡背`;detail.querySelector('img').style.transform='';detail.querySelector('span').textContent=`${focused} · ${families[familyFor(focused)].name}`;detail.showModal()};
  detail.querySelector('#cb-detail-close').onclick=()=>detail.close();detail.querySelector('#cb-detail-rotate').onclick=()=>{const img=detail.querySelector('img');img.style.transform=img.style.transform?'':'rotate(180deg)'};detail.addEventListener('keydown',e=>e.stopPropagation());
  const q=selector=>dialog.querySelector(selector),status=q('#cb-status');
  q('.cb-poets').innerHTML=Object.keys(poets).map(p=>`<button type="button" data-cb-poet="${p}" aria-pressed="false">${p}</button>`).join('');
  q('.cb-options').innerHTML=Object.entries(families).map(([id,f])=>`<button type="button" class="cb-option" data-cb-family="${id}" aria-pressed="false"><img alt=""><strong>${id.toUpperCase()} · ${f.name}</strong><small>${f.description}</small><span class="cb-selected-label">选择此案</span></button>`).join('');
  function setImage(img,url,alt){if(img.getAttribute('src')!==url)img.src=url;if(alt)img.alt=alt}
  function renderPreview(){if(!dialog.open)return;const family=familyFor(focused),src=urlFor(focused);q('#cb-poet-name').textContent=focused;q('#cb-preview-name').textContent=`${focused} · ${families[family].name}`;setImage(q('#cb-large'),src,`${focused} ${families[family].name}卡背放大图`);q('#cb-large').style.transform=rotation?'rotate(180deg)':'';q('#cb-rotate').setAttribute('aria-pressed',String(rotation));q('.cb-fan').querySelectorAll('img').forEach(img=>setImage(img,src));q('.cb-poets').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cbPoet===focused)));q('.cb-options').querySelectorAll('button').forEach(b=>{const f=b.dataset.cbFamily,active=f===family;b.setAttribute('aria-pressed',String(active));setImage(b.querySelector('img'),urlFor(focused,f),`${focused} ${families[f].name}`);b.querySelector('.cb-selected-label').textContent=active?'已应用 ✓':'选择此案'})}
  function currentPoet(){return root.PoemTableBridge?.getPublicState()?.player.poet||(typeof build!=='undefined'&&build.poet)||'李白'}
  function open(poet=currentPoet()){focused=Object.hasOwn(poets,poet)?poet:'李白';rotation=false;status.textContent='当前选择已应用，可随时切换。';if(!dialog.open)dialog.showModal();renderPreview()}
  q('.cb-poets').onclick=e=>{const b=e.target.closest('[data-cb-poet]');if(!b)return;focused=b.dataset.cbPoet;rotation=false;status.textContent='';renderPreview()};
  q('.cb-options').onclick=e=>{const b=e.target.closest('[data-cb-family]');if(b)select(focused,b.dataset.cbFamily)};
  q('#cb-close').onclick=q('#cb-return').onclick=()=>dialog.close();
  q('#cb-rotate').onclick=()=>{rotation=!rotation;renderPreview()};
  q('#cb-apply-all').onclick=()=>{const family=familyFor(focused);for(const poet of Object.keys(poets))choices[poet]=family;const saved=save();notify();status.textContent=`六位诗人均已应用「${families[family].name}」。`+(saved?'已记住选择。':'本次生效；浏览器未允许保存。')};
  dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  dialog.addEventListener('error',e=>{if(e.target.tagName==='IMG')status.textContent='卡背图片加载失败，请确认 card-backs 文件夹完整后刷新。'},true);
  root.addEventListener('storage',e=>{if(e.key!==storageKey)return;try{choices=normalize(JSON.parse(e.newValue||'{}'));notify()}catch{}});

  function button(id,label,parent,before){const el=document.createElement('button');el.type='button';el.id=id;el.textContent=label;el.setAttribute('aria-haspopup','dialog');el.onclick=()=>open();parent.insertBefore(el,before||null);return el}
  const nav=document.getElementById('nav');button('cardBackOpen','卡背',nav,nav.querySelector('.spacer')).className='navBtn';
  button('tableCardBacks','切换卡背',document.querySelector('.table-view-tools'));
  button('deckCardBacks','选择卡背',document.querySelector('.deckTop>div:last-child')).className='secondary';
  const battle=document.createElement('div');battle.id='cardBackBattlePreview';battle.innerHTML=`<button type="button" class="cb-deck" data-side="player"><img alt="我方卡背"><span></span></button><div class="cb-enemy-fan"><span>对方手牌</span><div aria-label="对方未公开手牌"></div></div><button type="button" class="cb-deck" data-side="enemy"><img alt="对方卡背"><span></span></button>`;
  document.getElementById('arena').insertBefore(battle,document.querySelector('#arena .zones'));
  battle.querySelectorAll('.cb-deck').forEach(b=>b.onclick=()=>{const s=root.PoemTableBridge?.getPublicState();if(s)open(s[b.dataset.side].poet)});
  function renderBattle(){const s=root.PoemTableBridge?.getPublicState();battle.hidden=!s;if(!s)return;for(const side of ['player','enemy']){const el=battle.querySelector(`[data-side="${side}"]`),p=s[side];setImage(el.querySelector('img'),urlFor(p.poet),`${p.poet}的牌库卡背`);el.querySelector('span').textContent=`${side==='player'?'我方':'对方'} · ${p.poet} · 诗囊 ${p.deckCount}`;el.setAttribute('aria-label',`${p.poet}牌库，剩余${p.deckCount}张，点击切换卡背`)}const row=battle.querySelector('.cb-enemy-fan>div');const key=s.enemy.poet+familyFor(s.enemy.poet)+s.enemy.handCount;if(row.dataset.key!==key){row.dataset.key=key;row.replaceChildren();for(let i=0;i<s.enemy.handCount;i++){const img=document.createElement('img');img.src=urlFor(s.enemy.poet);img.alt='未公开卡牌';row.appendChild(img)}}battle.querySelector('.cb-enemy-fan>span').textContent=`对方手牌 · ${s.enemy.handCount} 张`}
  root.PoemCardBacks=Object.freeze({open,select,familyFor,urlFor,get choices(){return {...choices}},get revision(){return revision}});
  root.PoemTableBridge?.subscribe(renderBattle);renderBattle();
})(globalThis);
