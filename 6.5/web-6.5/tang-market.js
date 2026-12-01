(() => {
  'use strict';
  const shop = document.getElementById('tangGoods');
  const plate = document.getElementById('springHostName');
  const confirmBox = document.getElementById('tangBuy');
  const confirm = document.getElementById('tangBuyConfirm');
  const shopStatus = document.getElementById('tangShopStatus');
  const starting = {gold:360, ink:6};
  const coins = {gold:'金币', ink:'墨宝'};
  const catalog = [
    {id:'default',name:'素笺',cost:0},
    {id:'bamboo',name:'竹影笺',currency:'gold',cost:120,mark:'竹',theme:'王维 · 竹里馆',art:'../assets/art_v4/poems/王维/竹里馆/runtime.webp'},
    {id:'cloud',name:'朝霞笺',currency:'gold',cost:180,mark:'霞',theme:'李白 · 早发白帝城',art:'../assets/art_v4/poems/李白/早发白帝城/runtime.webp'},
    {id:'palace',name:'金阙笺',currency:'ink',cost:4,mark:'阙',theme:'长安 · 宫阙朝晖',art:'art/changan-court.webp'}
  ];
  const prefix='poemfight:tang:stationery:';
  const activeKey=prefix+'equipped';
  let pending=null;
  function read(key){try{return localStorage.getItem(key)}catch{return null}}
  function write(key,value){try{localStorage.setItem(key,value);return true}catch{return false}}
  const owns=item=>item.id==='default'||read(prefix+item.id)==='owned';
  function equipped(){return catalog.find(item=>item.id===read(activeKey)&&owns(item))||catalog[0]}
  function balance(currency){
    return starting[currency]-catalog.filter(item=>item.currency===currency&&owns(item)).reduce((sum,item)=>sum+item.cost,0);
  }
  function node(tag,cls,value){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(value!==undefined)el.textContent=value;
    return el;
  }
  const collection=node('dialog','spring-popup tang-collection');
  collection.setAttribute('aria-labelledby','tangCollectionTitle');
  const head=node('div'), title=node('h2','','我的名笺'), close=node('button','sp-close','×');
  title.id='tangCollectionTitle';close.setAttribute('aria-label','关闭名笺');
  close.onclick=()=>collection.close();head.append(title,close);
  const shelf=node('div','tang-shelf');
  const collectionStatus=node('p');collectionStatus.setAttribute('role','status');
  collection.append(head,shelf,collectionStatus);document.body.append(collection);
  function apply(item,status){
    if(!owns(item))return;
    status.textContent=write(activeKey,item.id)?'已换上「'+item.name+'」。':'浏览器未能保存，请重试。';
    paint();
  }
  function buy(item){
    if(owns(item)||balance(item.currency)<item.cost)return;
    pending=item;
    document.getElementById('tangBuyTitle').textContent='购买'+item.name;
    document.getElementById('tangBuyText').textContent='花费 '+item.cost+' '+coins[item.currency]+'，购后余 '+(balance(item.currency)-item.cost)+' '+coins[item.currency]+'。名笺将收入书房。';
    confirmBox.showModal();document.getElementById('tangBuyCancel').focus();
  }
  document.getElementById('tangBuyCancel').onclick=()=>confirmBox.close();
  confirmBox.addEventListener('close',()=>{const previous=pending;pending=null;if(previous)shop.querySelector('[data-good="'+previous.id+'"] button')?.focus()});
  confirm.onclick=()=>{
    const item=pending;
    if(!item)return;
    if(owns(item))shopStatus.textContent='这张名笺已在书房。';
    else if(balance(item.currency)<item.cost)shopStatus.textContent='余额不足。';
    else shopStatus.textContent=write(prefix+item.id,'owned')?'已购入「'+item.name+'」，可立即使用或在书房更换。':'浏览器未能保存，请重试。';
    confirmBox.close();paint();
  };
  function paint(){
    const active=equipped();
    plate.dataset.paper=active.id;
    for(const el of document.querySelectorAll('[data-balance]'))el.textContent=balance(el.dataset.balance);
    const cards=[];
    for(const item of catalog.slice(1)){
      const card=node('article','tang-good');card.dataset.good=item.id;
      const art=node('div','tang-good-art');art.style.backgroundImage='url("'+item.art+'")';
      art.append(node('i','tang-stamp',item.mark));
      const detail=node('div','tang-good-detail'), price=node('small','tang-price',item.cost+' '+coins[item.currency]);
      price.dataset.currency=item.currency;
      const action=node('button','tang-shop-button');
      if(active===item){action.textContent='使用中';action.disabled=true}
      else if(owns(item)){action.textContent='使用名笺';action.onclick=()=>apply(item,shopStatus)}
      else {action.textContent=balance(item.currency)>=item.cost?'购买':'余额不足';action.disabled=balance(item.currency)<item.cost;action.onclick=()=>buy(item)}
      detail.append(node('p','tang-good-theme',item.theme),node('h3','',item.name),price,action);
      card.append(art,detail);cards.push(card);
    }
    shop.replaceChildren(...cards);
    const shelfButtons=catalog.filter(owns).map(item=>{
      const b=node('button','tang-shelf-item',item.name+(active===item?'　·　使用中':'　·　使用'));
      b.dataset.paper=item.id;b.disabled=active===item;b.onclick=()=>apply(item,collectionStatus);return b;
    });
    shelf.replaceChildren(...shelfButtons);
  }
  window.addEventListener('tang:stationery',()=>{collectionStatus.textContent='';paint();collection.showModal()});
  window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith(prefix))paint()});
  window.addEventListener('spring:render',paint);
  const market=document.getElementById('page-market');
  new MutationObserver(()=>{if(market.classList.contains('show')){shopStatus.textContent='';paint();market.querySelector('.sr-return').focus({preventScroll:true})}}).observe(market,{attributes:true,attributeFilter:['class']});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&market.classList.contains('show')&&!document.querySelector('dialog[open]'))Pages.show('home');
  });
  paint();
})();
