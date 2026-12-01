/* 诗战 5.17 · 美术工坊。图片只存独立 IndexedDB，不进入卡池或联机数据。 */
(function initPoem517ArtEditor(global){
  'use strict';
  const api=global.POEM517_ART;
  if(!api) return;

  const $=(selector,root=document)=>root.querySelector(selector);
  const escapeHtml=value=>String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
  let poet='';
  let title='';
  let busy=false;

  function configData(){
    try{ return typeof config!=='undefined'&&config?config:(global.POEM513_DATA&&global.POEM513_DATA.defaultConfig)||{}; }
    catch(error){ return (global.POEM513_DATA&&global.POEM513_DATA.defaultConfig)||{}; }
  }

  function poemsFor(name){ return (configData()[name]&&configData()[name].poems)||[]; }
  function currentPoem(){ return poemsFor(poet).find(item=>item.title===title)||poemsFor(poet)[0]||null; }
  function moduleId(){ const poem=currentPoem(); return String((poem&&poem.moduleId)||api.poemModuleId(poet,title)); }

  function shell(){
    const forgeLayout=$('#page-forge .forgeLayout');
    if(!forgeLayout||$('#artEditor516')) return $('#artEditor516');
    const section=document.createElement('section');
    section.id='artEditor516';
    section.className='artEditor516';
    section.innerHTML=`
      <header class="artEditorHead516">
        <div><span class="artKicker516">5.17 SCROLL ART // 5.15 RULES</span><h3>可编辑卡图 · ${escapeHtml(api.theme.name)}</h3></div>
        <span class="artThemeBadge516">${escapeHtml(api.theme.marketLabel||api.theme.name)}</span>
      </header>
      <p class="artEditorLead516">立绘与整诗长卷按当前主题独立保存。长卷会自动裁成四张 65×90 卡；也可上传四张卡或只替换一张，再自动重拼。</p>
      <div class="artSelectRow516">
        <label>诗人<select id="artPoet516"></select></label>
        <label>整诗<select id="artPoem516"></select></label>
        <span id="artStorage516" class="artStorage516">读取美术存储…</span>
      </div>
      <div class="artWorkbench516">
        <article class="artPortraitPane516">
          <div class="artPaneTitle516"><b>角色立绘</b><span>推荐 2048×3072</span></div>
          <div id="artPortraitPreview516" class="artPortraitPreview516" role="img" aria-label="当前诗人立绘"></div>
          <div class="artActions516">
            <label class="artUpload516">上传立绘<input id="artPortraitInput516" type="file" accept="image/png,image/jpeg,image/webp"></label>
            <button id="artPortraitReset516" class="secondary" type="button">恢复本主题默认</button>
          </div>
        </article>
        <article class="artScrollPane516">
          <div class="artPaneTitle516"><b>四卡长卷</b><span>印刷母版 8320×2880 · 26:9</span></div>
          <div id="artScrollPreview516" class="artScrollPreview516" aria-label="四张诗句卡拼接预览"></div>
          <div id="artQuality516" class="artQuality516"></div>
          <div class="artActions516 wrap">
            <label class="artUpload516">上传整卷<input id="artScrollInput516" type="file" accept="image/png,image/jpeg,image/webp"></label>
            <label class="artUpload516">上传四张卡<input id="artFourInput516" type="file" accept="image/png,image/jpeg,image/webp" multiple></label>
            <label class="artLinePick516">句位<select id="artLineIndex516"><option value="0">起 · 第一张</option><option value="1">承 · 第二张</option><option value="2">转 · 第三张</option><option value="3">合 · 第四张</option></select></label>
            <label class="artUpload516">替换该张<input id="artLineInput516" type="file" accept="image/png,image/jpeg,image/webp"></label>
            <button id="artScrollReset516" class="secondary" type="button">恢复本诗默认</button>
          </div>
        </article>
      </div>
      <div class="artPackTools516">
        <button id="artExport516" type="button">导出当前主题包</button>
        <label class="artUpload516 secondaryLabel">导入主题包<input id="artImport516" type="file" accept="application/json,.json"></label>
        <button id="artPoetReset516" class="secondary" type="button">重置该诗人图片</button>
        <button id="artThemeReset516" class="danger" type="button">重置本主题全部图片</button>
      </div>
      <div id="artStatus516" class="artStatus516" role="status" aria-live="polite">图片不会写入规则卡池，也不会发送给联机对手。</div>`;
    forgeLayout.parentNode.insertBefore(section,forgeLayout);
    bind(section);
    return section;
  }

  function populate(){
    const root=shell(); if(!root) return;
    const data=configData();
    const poets=Object.keys(data);
    if(!poets.includes(poet)) poet=poets[0]||'';
    const poems=poemsFor(poet);
    if(!poems.some(item=>item.title===title)) title=(poems[0]&&poems[0].title)||'';
    const poetSelect=$('#artPoet516',root);
    const poemSelect=$('#artPoem516',root);
    poetSelect.innerHTML=poets.map(name=>`<option ${name===poet?'selected':''}>${escapeHtml(name)}</option>`).join('');
    poemSelect.innerHTML=poems.map(item=>`<option ${item.title===title?'selected':''}>${escapeHtml(item.title)}</option>`).join('');
    preview();
  }

  function recordFor(kind){
    const stable=kind==='portrait'?poet:moduleId();
    return api.listRecords().find(item=>item.kind===kind&&(kind==='portrait'?item.poet===poet:item.moduleId===stable));
  }

  function preview(){
    const root=$('#artEditor516'); if(!root||!poet) return;
    const portrait=api.resolvePortrait(poet);
    const scroll=api.resolveScroll(poet,title);
    $('#artPortraitPreview516',root).style.backgroundImage=`url("${portrait}")`;
    $('#artScrollPreview516',root).innerHTML=[0,1,2,3].map(index=>`<i style="--slice:${index};background-image:url(&quot;${escapeHtml(scroll)}&quot;)"><b>${['起','承','转','合'][index]}</b></i>`).join('');
    const custom=recordFor('scroll');
    const quality=$('#artQuality516',root);
    if(!custom){ quality.innerHTML='<span class="default">主题默认长卷</span><em>上传后仅覆盖当前主题</em>'; }
    else{
      const print=custom.width>=8000&&custom.height>=2700;
      quality.innerHTML=`<span class="${print?'print':'web'}">${print?'印刷级':'Web级'} ${custom.width}×${custom.height}</span><em>${escapeHtml(custom.filename||'自定义图片')}</em>`;
    }
    updateStorage();
  }

  async function updateStorage(){
    const el=$('#artStorage516'); if(!el) return;
    let quota='';
    try{
      if(navigator.storage&&navigator.storage.estimate){
        const info=await navigator.storage.estimate();
        if(info.quota) quota=` · 已用 ${Math.round((info.usage||0)/1048576)} / ${Math.round(info.quota/1048576)} MiB`;
      }
    }catch(error){}
    el.textContent=`${api.persistent?'已持久保存':'仅本次会话'} · ${api.listRecords().length} 项${quota}`;
    el.classList.toggle('warn',!api.persistent);
  }

  function status(message,kind='ok'){
    const el=$('#artStatus516'); if(!el) return;
    el.textContent=message; el.dataset.kind=kind;
  }

  function repaintGame(){
    try{
      if(typeof renderHome==='function') renderHome();
      const active=document.querySelector('.page.active,.page.show');
      if(active&&active.id==='page-hero'&&typeof renderHeroPage==='function') renderHeroPage();
      if(active&&active.id==='page-codex'&&typeof renderCodex==='function') renderCodex();
      if(typeof state!=='undefined'&&state&&typeof render==='function') render();
    }catch(error){ console.warn('[诗战5.17] 美术刷新失败',error); }
  }

  async function decodeImage(blob){
    if(!blob||!/^image\/(png|jpeg|webp)$/.test(blob.type)) throw new Error('仅支持 PNG、JPEG、WebP；不接收 SVG');
    if(blob.size>api.limits.assetBytes) throw new Error('单图不可超过 32 MiB');
    if(global.createImageBitmap){
      const bitmap=await createImageBitmap(blob);
      if(!bitmap.width||!bitmap.height){ bitmap.close(); throw new Error('无法解码图片'); }
      return {source:bitmap,width:bitmap.width,height:bitmap.height,close:()=>bitmap.close()};
    }
    const url=URL.createObjectURL(blob);
    const image=await new Promise((resolve,reject)=>{
      const node=new Image(); node.onload=()=>resolve(node); node.onerror=()=>reject(new Error('无法解码图片')); node.src=url;
    });
    return {source:image,width:image.naturalWidth,height:image.naturalHeight,close:()=>URL.revokeObjectURL(url)};
  }

  async function decodeUrl(url){
    const response=await fetch(url);
    if(!response.ok) throw new Error('无法读取当前长卷');
    return decodeImage(await response.blob());
  }

  function drawCover(ctx,source,x,y,width,height){
    const sourceWidth=source.width||source.naturalWidth;
    const sourceHeight=source.height||source.naturalHeight;
    const scale=Math.max(width/sourceWidth,height/sourceHeight);
    const drawWidth=sourceWidth*scale,drawHeight=sourceHeight*scale;
    ctx.drawImage(source,x+(width-drawWidth)/2,y+(height-drawHeight)/2,drawWidth,drawHeight);
  }

  function canvasBlob(canvas,type='image/webp',quality=.94){
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('图片合成失败')),type,quality));
  }

  function validatePortrait(image){
    const ratio=image.width/image.height;
    if(image.width<640||image.height<900) throw new Error('立绘至少需要 640×900，推荐 2048×3072');
    if(ratio<.48||ratio>.86) throw new Error('立绘应为约 2:3 的竖图');
  }

  function validateScroll(image){
    const ratio=image.width/image.height;
    if(image.width<1300||image.height<430) throw new Error('长卷至少需要 1300×430，推荐 8320×2880');
    if(ratio<2.72||ratio>3.05) throw new Error('长卷须接近 26:9（宽高比约 2.889）');
  }

  function validateLine(image){
    const ratio=image.width/image.height;
    if(image.width<650||image.height<900) throw new Error('单卡至少需要 650×900，推荐 2080×2880');
    if(ratio<.62||ratio>.82) throw new Error('单卡须接近 65:90 竖卡比例');
  }

  async function withBusy(task){
    if(busy) return;
    busy=true; document.body.classList.add('artBusy516');
    try{ await task(); preview(); repaintGame(); }
    catch(error){ status(error&&error.message?error.message:'处理图片失败','error'); }
    finally{ busy=false; document.body.classList.remove('artBusy516'); }
  }

  async function uploadPortrait(file){
    const image=await decodeImage(file);
    try{ validatePortrait(image); await api.put({kind:'portrait',poet,blob:file,width:image.width,height:image.height,filename:file.name}); }
    finally{ image.close(); }
    status(`已替换 ${poet} 立绘 · ${image.width}×${image.height}`);
  }

  async function uploadScroll(file){
    const image=await decodeImage(file);
    try{ validateScroll(image); await api.put({kind:'scroll',poet,title,moduleId:moduleId(),blob:file,width:image.width,height:image.height,filename:file.name}); }
    finally{ image.close(); }
    status(`已替换《${title}》四卡长卷 · ${image.width}×${image.height}`);
  }

  async function composeFour(files){
    if(files.length!==4) throw new Error('请一次选择恰好四张卡图，顺序按文件名排列为起、承、转、合');
    const ordered=[...files].sort((a,b)=>a.name.localeCompare(b.name,'zh-CN',{numeric:true}));
    const images=[];
    try{
      for(const file of ordered){ const image=await decodeImage(file); validateLine(image); images.push(image); }
      const sliceWidth=images.every(image=>image.width>=2080&&image.height>=2800)?2080:1040;
      const height=Math.round(sliceWidth*90/65);
      const canvas=document.createElement('canvas'); canvas.width=sliceWidth*4; canvas.height=height;
      const ctx=canvas.getContext('2d',{alpha:false}); ctx.fillStyle='#111'; ctx.fillRect(0,0,canvas.width,canvas.height);
      images.forEach((image,index)=>drawCover(ctx,image.source,index*sliceWidth,0,sliceWidth,height));
      const blob=await canvasBlob(canvas);
      await api.put({kind:'scroll',poet,title,moduleId:moduleId(),blob,width:canvas.width,height:canvas.height,filename:`${title}-四卡重拼.webp`});
      status(`四张卡已按起承转合重拼 · ${canvas.width}×${canvas.height}`);
    }finally{ images.forEach(image=>image.close()); }
  }

  async function replaceLine(file,lineIndex){
    const incoming=await decodeImage(file);
    validateLine(incoming);
    let base;
    try{
      base=await decodeUrl(api.resolveScroll(poet,title));
      const sliceWidth=incoming.width>=2080&&incoming.height>=2800?2080:1040;
      const height=Math.round(sliceWidth*90/65);
      const canvas=document.createElement('canvas'); canvas.width=sliceWidth*4; canvas.height=height;
      const ctx=canvas.getContext('2d',{alpha:false});
      ctx.drawImage(base.source,0,0,canvas.width,canvas.height);
      drawCover(ctx,incoming.source,lineIndex*sliceWidth,0,sliceWidth,height);
      const blob=await canvasBlob(canvas);
      await api.put({kind:'scroll',poet,title,moduleId:moduleId(),blob,width:canvas.width,height:canvas.height,filename:`${title}-${['起','承','转','合'][lineIndex]}句替换.webp`});
      status(`已替换《${title}》${['起','承','转','合'][lineIndex]}句卡，并重新拼成长卷`);
    }finally{ incoming.close(); if(base) base.close(); }
  }

  function download(name,blob){
    const url=URL.createObjectURL(blob);
    const anchor=document.createElement('a'); anchor.href=url; anchor.download=name; document.body.appendChild(anchor); anchor.click(); anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1200);
  }

  function bind(root){
    $('#artPoet516',root).onchange=event=>{ poet=event.target.value; title=''; populate(); };
    $('#artPoem516',root).onchange=event=>{ title=event.target.value; preview(); };
    $('#artPortraitInput516',root).onchange=event=>{ const file=event.target.files&&event.target.files[0]; event.target.value=''; if(file) withBusy(()=>uploadPortrait(file)); };
    $('#artScrollInput516',root).onchange=event=>{ const file=event.target.files&&event.target.files[0]; event.target.value=''; if(file) withBusy(()=>uploadScroll(file)); };
    $('#artFourInput516',root).onchange=event=>{ const files=event.target.files?[...event.target.files]:[]; event.target.value=''; if(files.length) withBusy(()=>composeFour(files)); };
    $('#artLineInput516',root).onchange=event=>{ const file=event.target.files&&event.target.files[0]; const index=Number($('#artLineIndex516',root).value)||0; event.target.value=''; if(file) withBusy(()=>replaceLine(file,index)); };
    $('#artPortraitReset516',root).onclick=()=>withBusy(async()=>{ await api.remove({kind:'portrait',poet}); status(`已恢复 ${poet} 的本主题默认立绘`); });
    $('#artScrollReset516',root).onclick=()=>withBusy(async()=>{ await api.remove({kind:'scroll',poet,title,moduleId:moduleId()}); status(`已恢复《${title}》的本主题默认长卷`); });
    $('#artPoetReset516',root).onclick=()=>{
      if(!confirm(`重置 ${poet} 在“${api.theme.name}”中的全部自定义图片？`)) return;
      withBusy(async()=>{ const count=await api.reset({kind:'poet',poet}); status(`已重置 ${poet} 的 ${count} 项自定义图片`); });
    };
    $('#artThemeReset516',root).onclick=()=>{
      if(!confirm(`重置“${api.theme.name}”的全部自定义图片？请先导出需要保留的主题包。`)) return;
      withBusy(async()=>{ const count=await api.reset({kind:'theme'}); status(`已重置本主题 ${count} 项自定义图片`); });
    };
    $('#artExport516',root).onclick=()=>withBusy(async()=>{
      const pack=await api.exportPack();
      download(`诗战5.17-${api.theme.id}-美术主题包.json`,new Blob([JSON.stringify(pack,null,2)],{type:'application/json'}));
      status(`已导出 ${pack.assets.length} 项自定义图片；默认资产无需重复打包`);
    });
    $('#artImport516',root).onchange=event=>{
      const file=event.target.files&&event.target.files[0]; event.target.value=''; if(!file) return;
      withBusy(async()=>{
        if(file.size>280*1024*1024) throw new Error('主题包文件不可超过 280 MiB');
        const pack=JSON.parse(await file.text());
        const count=await api.importPack(pack);
        status(`已导入 ${count} 项图片到“${api.theme.name}”`);
      });
    };
  }

  global.addEventListener('poem517:art-change',()=>{ if($('#artEditor516')) preview(); });
  api.ready.then(result=>{
    shell(); populate(); repaintGame();
    status(result.persistent?'美术存储已就绪；所有覆盖按主题隔离。':'浏览器禁止持久存储；本次修改只在当前会话有效。',result.persistent?'ok':'error');
  });
})(globalThis);
