/* 诗战 5.17 · 连续长卷静态资产运行层。
   只接管图片 URL，不修改卡池、数值、胜负、联机或对局状态。 */
(function initPoem517InkScroll(global){
  'use strict';

  const manifest=global.POEM517_INKSCROLL_MANIFEST||{schema:'poemfight-inkscroll-manifest/v1',poems:[]};
  const options=global.POEM517_INKSCROLL_CONFIG||{};
  const originalScroll=typeof global.poemScrollArt==='function'?global.poemScrollArt.bind(global):()=>'';
  const expectedSchema='poemfight-inkscroll-manifest/v1';
  const valid=manifest&&manifest.schema===expectedSchema&&Array.isArray(manifest.poems);
  const basePath=String(options.assetBase||manifest.basePath||'../assets/art_v4/');
  const baseUrl=new URL(basePath,(global.document&&document.baseURI)||global.location.href).href;
  const byModule=new Map();
  const byPoem=new Map();

  function safeRelativePath(value){
    const text=String(value||'');
    if(!text||text.includes('\\')||text.startsWith('/')||text.startsWith('//')||/^[a-z][a-z0-9+.-]*:/i.test(text)) return '';
    const parts=text.split('/');
    if(parts.some(part=>!part||part==='.'||part==='..')) return '';
    if(!/\.webp$/i.test(text)) return '';
    return text;
  }

  function assetUrl(descriptor){
    const relative=safeRelativePath(descriptor&&descriptor.path);
    return relative?new URL(relative,baseUrl).href:'';
  }

  function validEntry(entry){
    return Boolean(entry&&entry.status==='ready'&&entry.moduleId&&entry.poet&&entry.title&&
      entry.runtime&&entry.runtime.width===2600&&entry.runtime.height===900&&safeRelativePath(entry.runtime.path)&&
      entry.cards&&Array.isArray(entry.cards.web)&&entry.cards.web.length===4&&
      entry.cards.web.every((card,index)=>card&&card.index===index+1&&card.width===650&&card.height===900&&safeRelativePath(card.path)));
  }

  if(valid){
    for(const entry of manifest.poems){
      if(!validEntry(entry)) continue;
      byModule.set(String(entry.moduleId),entry);
      byPoem.set(`${entry.poet}|${entry.title}`,entry);
    }
  }

  function poemModuleId(poet,title){
    try{
      const pc=typeof config!=='undefined'&&config&&config[poet];
      const poem=pc&&Array.isArray(pc.poems)?pc.poems.find(item=>item&&item.title===title):null;
      return String((poem&&poem.moduleId)||`${poet}|${title}`);
    }catch(error){ return `${poet}|${title}`; }
  }

  function entryFor(poet,title,moduleId){
    return byModule.get(String(moduleId||poemModuleId(poet,title)))||byPoem.get(`${poet}|${title}`)||null;
  }

  function resolveScroll(poet,title,moduleId){
    const entry=entryFor(poet,title,moduleId);
    const resolved=entry&&assetUrl(entry.runtime);
    return resolved||originalScroll(poet,title);
  }

  function resolveCard(poet,title,index,moduleId){
    const entry=entryFor(poet,title,moduleId);
    const cardIndex=Math.trunc(Number(index));
    if(!entry||cardIndex<0||cardIndex>3) return '';
    return assetUrl(entry.cards.web[cardIndex]);
  }

  function resolveCardByModule(moduleId,index){
    const entry=byModule.get(String(moduleId));
    return entry?resolveCard(entry.poet,entry.title,index,entry.moduleId):'';
  }

  function resolveCardOrScroll(poet,title,index,moduleId){
    const card=resolveCard(poet,title,index,moduleId);
    if(card) return Object.freeze({kind:'card',url:card,slice:0,backgroundSize:'cover',backgroundPosition:'center'});
    return Object.freeze({kind:'scroll',url:resolveScroll(poet,title,moduleId),slice:index,backgroundSize:'400% 100%',backgroundPosition:['0 center','33.333333% center','66.666667% center','100% center'][index]||'center'});
  }

  function listReady(){ return Array.from(byModule.values()); }
  function getByModuleId(moduleId){ return byModule.get(String(moduleId))||null; }

  global.poemScrollArt=resolveScroll;
  global.POEM517_INKSCROLL=Object.freeze({
    version:'5.17',schema:expectedSchema,manifestValid:valid,baseUrl,
    poemModuleId,entryFor,getByModuleId,listReady,resolveScroll,resolveCard,resolveCardByModule,resolveCardOrScroll,
    counts:Object.freeze({readyPoems:byModule.size,webCards:byModule.size*4}),
  });

  try{
    if(global.document&&document.documentElement) document.documentElement.dataset.inkscrollVersion='5.17';
    global.dispatchEvent(new CustomEvent('poem517:inkscroll-ready',{detail:{valid,readyPoems:byModule.size}}));
  }catch(error){}
})(globalThis);
