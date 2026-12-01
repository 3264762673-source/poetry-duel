/* 诗战 5.17 · 可替换美术运行层
   优先级：用户自定义 > art_v4 默认 > 5.16 回退；不进入规则、联机或对局状态。 */
(function initPoem517ArtRuntime(global){
  'use strict';

  const theme=global.POEM517_THEME||global.POEM516_THEME||{id:'gufeng',name:'墨卷古风',portraitBase:'../assets/art_v2/portraits/'};
  const originalScroll=typeof global.poemScrollArt==='function'?global.poemScrollArt.bind(global):()=>'';
  const originalPortrait=typeof global.heroArtGen==='function'?global.heroArtGen.bind(global):()=>'';
  const DB_NAME='poemfight-art-5.17';
  const STORE_NAME='assets';
  const DB_VERSION=1;
  const MAX_ASSET_BYTES=32*1024*1024;
  const memory=new Map();
  const objectUrls=new Map();
  let db=null;
  let persistent=true;

  document.documentElement.dataset.artTheme=theme.id;
  if(document.body) document.body.dataset.artTheme=theme.id;
  if(theme.keyArt) document.documentElement.style.setProperty('--theme-keyart',`url("${theme.keyArt}")`);
  const themeSwitcher=document.getElementById('themeSwitcher517');
  if(themeSwitcher){
    themeSwitcher.value=theme.id;
    themeSwitcher.addEventListener('change',event=>{
      const target={gufeng:'../web-5.17-gufeng/index.html',male:'../web-5.17-male/index.html',female:'../web-5.17-female/index.html'}[event.target.value];
      if(target) global.location.href=target;
    });
  }

  function poemModuleId(poet,title){
    try{
      const pc=typeof config!=='undefined'&&config&&config[poet];
      const poem=pc&&Array.isArray(pc.poems)?pc.poems.find(item=>item&&item.title===title):null;
      return String((poem&&poem.moduleId)||`${poet}|${title}`);
    }catch(error){ return `${poet}|${title}`; }
  }

  function assetId(kind,poet,titleOrModule){
    const stable=kind==='portrait'?String(poet):String(titleOrModule||poemModuleId(poet,''));
    return `${theme.id}|${kind}|${stable}`;
  }

  function releaseUrl(id){
    const url=objectUrls.get(id);
    if(url){ URL.revokeObjectURL(url); objectUrls.delete(id); }
  }

  function cacheRecord(record){
    if(!record||!record.id||!(record.blob instanceof Blob)) return;
    releaseUrl(record.id);
    const url=URL.createObjectURL(record.blob);
    objectUrls.set(record.id,url);
    memory.set(record.id,{...record,url});
  }

  function uncache(id){ releaseUrl(id); memory.delete(id); }

  function openDb(){
    return new Promise((resolve,reject)=>{
      if(!('indexedDB' in global)){ reject(new Error('IndexedDB unavailable')); return; }
      const request=indexedDB.open(DB_NAME,DB_VERSION);
      request.onupgradeneeded=()=>{
        const next=request.result;
        if(!next.objectStoreNames.contains(STORE_NAME)){
          const store=next.createObjectStore(STORE_NAME,{keyPath:'id'});
          store.createIndex('by_theme','themeId',{unique:false});
          store.createIndex('by_poem',['themeId','poet','moduleId'],{unique:false});
        }
      };
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error||new Error('IndexedDB open failed'));
    });
  }

  function tx(mode,callback){
    return new Promise((resolve,reject)=>{
      if(!db){ reject(new Error('IndexedDB unavailable')); return; }
      const transaction=db.transaction(STORE_NAME,mode);
      const store=transaction.objectStore(STORE_NAME);
      let result;
      try{ result=callback(store); }catch(error){ reject(error); return; }
      transaction.oncomplete=()=>resolve(result);
      transaction.onerror=()=>reject(transaction.error||new Error('IndexedDB transaction failed'));
      transaction.onabort=()=>reject(transaction.error||new Error('IndexedDB transaction aborted'));
    });
  }

  async function loadTheme(){
    if(!db) return;
    const records=await new Promise((resolve,reject)=>{
      const transaction=db.transaction(STORE_NAME,'readonly');
      const index=transaction.objectStore(STORE_NAME).index('by_theme');
      const request=index.getAll(theme.id);
      request.onsuccess=()=>resolve(request.result||[]);
      request.onerror=()=>reject(request.error||new Error('IndexedDB read failed'));
    });
    records.forEach(cacheRecord);
  }

  function notify(detail={}){
    global.dispatchEvent(new CustomEvent('poem517:art-change',{detail:{themeId:theme.id,...detail}}));
  }

  async function digest(blob){
    try{
      if(!global.crypto||!crypto.subtle) return '';
      const buffer=await blob.arrayBuffer();
      const hash=await crypto.subtle.digest('SHA-256',buffer);
      return Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
    }catch(error){ return ''; }
  }

  async function put({kind,poet,title,moduleId,blob,width=0,height=0,filename=''}){
    if(!['portrait','scroll'].includes(kind)) throw new Error('不支持的美术类型');
    if(!(blob instanceof Blob)||!/^image\/(png|jpeg|webp)$/.test(blob.type)) throw new Error('仅支持 PNG、JPEG、WebP');
    if(blob.size>MAX_ASSET_BYTES) throw new Error('单个图片不可超过 32 MiB');
    const stableModule=kind==='scroll'?String(moduleId||poemModuleId(poet,title)):'';
    const id=assetId(kind,poet,stableModule);
    const record={
      id,themeId:theme.id,kind,poet:String(poet||''),poem:String(title||''),moduleId:stableModule,
      blob,mime:blob.type,width:Number(width)||0,height:Number(height)||0,filename:String(filename||''),
      updatedAt:new Date().toISOString(),sha256:await digest(blob)
    };
    cacheRecord(record);
    if(db){
      try{ await tx('readwrite',store=>store.put(record)); }
      catch(error){
        if(error&&error.name==='QuotaExceededError') throw new Error('浏览器美术存储空间不足，请先导出并清理旧图');
        throw error;
      }
    }
    notify({action:'put',kind,poet,title,moduleId:stableModule});
    return record;
  }

  async function remove({kind,poet,title,moduleId}){
    const stable=kind==='scroll'?String(moduleId||poemModuleId(poet,title)):'';
    const id=assetId(kind,poet,stable);
    uncache(id);
    if(db) await tx('readwrite',store=>store.delete(id));
    notify({action:'remove',kind,poet,title,moduleId:stable});
  }

  async function reset(scope={kind:'theme'}){
    const records=listRecords().filter(record=>{
      if(scope.kind==='theme') return true;
      if(scope.kind==='poet') return record.poet===scope.poet;
      if(scope.kind==='portrait') return record.kind==='portrait'&&record.poet===scope.poet;
      if(scope.kind==='scroll') return record.kind==='scroll'&&record.moduleId===String(scope.moduleId||poemModuleId(scope.poet,scope.title));
      return false;
    });
    for(const record of records){
      uncache(record.id);
      if(db) await tx('readwrite',store=>store.delete(record.id));
    }
    notify({action:'reset',scope});
    return records.length;
  }

  function listRecords(){
    return Array.from(memory.values()).map(({url,...record})=>record).filter(record=>record.themeId===theme.id);
  }

  function blobToDataUrl(blob){
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(String(reader.result||''));
      reader.onerror=()=>reject(reader.error||new Error('读取图片失败'));
      reader.readAsDataURL(blob);
    });
  }

  function dataUrlToBlob(dataUrl){
    const match=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl||''));
    if(!match) throw new Error('主题包含无效图片');
    const binary=atob(match[2]);
    const bytes=new Uint8Array(binary.length);
    for(let index=0;index<binary.length;index+=1) bytes[index]=binary.charCodeAt(index);
    return new Blob([bytes],{type:match[1]});
  }

  async function exportPack(){
    const assets=[];
    for(const record of listRecords()){
      const {blob,...meta}=record;
      assets.push({...meta,dataUrl:await blobToDataUrl(blob)});
    }
    return {
      schema:'poemfight-art-pack-1',version:'5.17',themeId:theme.id,themeName:theme.name,
      exportedAt:new Date().toISOString(),assets
    };
  }

  async function importPack(pack){
    if(!pack||pack.schema!=='poemfight-art-pack-1'||!Array.isArray(pack.assets)) throw new Error('不是诗战美术主题包');
    if(pack.assets.length>400) throw new Error('主题包图片数量异常');
    let imported=0,totalBytes=0;
    for(const item of pack.assets){
      if(!item||!['portrait','scroll'].includes(item.kind)) throw new Error('主题包美术类型无效');
      const blob=dataUrlToBlob(item.dataUrl);
      totalBytes+=blob.size;
      if(totalBytes>200*1024*1024) throw new Error('主题包解码后不可超过 200 MiB');
      await put({
        kind:item.kind,poet:item.poet,title:item.poem,moduleId:item.moduleId,blob,
        width:item.width,height:item.height,filename:item.filename||'imported'
      });
      imported+=1;
    }
    notify({action:'import',count:imported});
    return imported;
  }

  function resolvePortrait(poet){
    const stored=memory.get(assetId('portrait',poet,''));
    if(stored) return stored.url;
    if(theme.portraits&&theme.portraits[poet]) return theme.portraits[poet];
    if(theme.portraitBase) return theme.portraitBase+encodeURIComponent(poet)+'.webp';
    return originalPortrait(poet);
  }

  function resolveScroll(poet,title){
    const moduleId=poemModuleId(poet,title);
    const stored=memory.get(assetId('scroll',poet,moduleId));
    if(stored) return stored.url;
    return originalScroll(poet,title);
  }

  global.poemScrollArt=resolveScroll;
  global.heroArtGen=resolvePortrait;

  const ready=(async()=>{
    try{ db=await openDb(); await loadTheme(); }
    catch(error){ persistent=false; console.warn('[诗战5.17] 卡图持久化不可用，改为仅本次会话保存。',error); }
    notify({action:'ready',persistent});
    return {persistent,count:listRecords().length};
  })();

  global.POEM517_ART=Object.freeze({
    theme,ready,put,remove,reset,listRecords,exportPack,importPack,
    resolvePortrait,resolveScroll,poemModuleId,
    get persistent(){ return persistent; },
    limits:Object.freeze({assetBytes:MAX_ASSET_BYTES,packBytes:200*1024*1024})
  });

  global.addEventListener('beforeunload',()=>objectUrls.forEach(url=>URL.revokeObjectURL(url)),{once:true});
})(globalThis);
