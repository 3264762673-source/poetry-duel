/* Hall portrait placement. Offsets are fractions of the stage dimensions, in percent. */
(() => {
  "use strict";
  const stage = document.querySelector("#page-home .spring-stage");
  const openButton = document.getElementById("tangAdjust");
  if (!stage || !openButton) return;
  const storageKey = "poemfight:tang:portrait-layout:v1";
  const defaults = Object.freeze({x:0, y:0, scale:1});
  const poets = ["李白","杜甫","王维","白居易","贾岛","高适"];
  function clamp(value, low, high, fallback) {
    return Number.isFinite(value) ? Math.max(low, Math.min(high, value)) : fallback;
  }
  function normalized(input) {
    return {
      x: Math.round(clamp(input?.x,-34,34,0)),
      y: Math.round(clamp(input?.y,-26,26,0)),
      scale: Math.round(clamp(input?.scale,.6,1.55,1)*100)/100
    };
  }
  function stored() {
    let source;
    try { source = JSON.parse(localStorage.getItem(storageKey)); } catch {}
    return Object.fromEntries(poets.filter(name=>source?.[name])
      .map(name=>[name,normalized(source[name])]));
  }
  function host() {
    return poets.includes(stage.dataset.host) ? stage.dataset.host : "李白";
  }
  function apply(layout) {
    stage.style.setProperty("--tang-offset-x",layout.x+"%");
    stage.style.setProperty("--tang-offset-y",layout.y+"%");
    stage.style.setProperty("--tang-image-scale",String(layout.scale));
  }

  const dialog = document.createElement("dialog");
  dialog.id = "tangPortraitEditor";
  dialog.setAttribute("aria-labelledby","tangEditorTitle");
  dialog.innerHTML = `
    <div tabindex="0" role="group" id="tangDragSurface" aria-label="移动大厅立绘" aria-describedby="tangDragHint"></div>
    <form id="tangPortraitPanel">
      <header><h2 id="tangEditorTitle">调整立绘</h2><span id="tangEditorPoet"></span></header>
      <p id="tangDragHint">拖动画面移动诗人。方向键微调，＋和－缩放。</p>
      <label for="tangOffsetX">横向位置 <input id="tangOffsetX" type="range" min="-34" max="34" step="1"><output for="tangOffsetX"></output></label>
      <label for="tangOffsetY">纵向位置 <input id="tangOffsetY" type="range" min="-26" max="26" step="1"><output for="tangOffsetY"></output></label>
      <label for="tangScale">人物大小 <input id="tangScale" type="range" min="60" max="155" step="1"><output for="tangScale"></output></label>
      <footer><button type="button" id="tangReset">重置</button><button type="button" id="tangCancel">取消</button><button type="submit" id="tangSave">保存</button></footer>
      <p role="status" id="tangEditorStatus"></p>
    </form>`;
  document.body.append(dialog);
  const byId = id=>document.getElementById(id);
  openButton.setAttribute("aria-controls",dialog.id);
  openButton.setAttribute("aria-haspopup","dialog");
  const surface=byId("tangDragSurface");
  const inputs={x:byId("tangOffsetX"),y:byId("tangOffsetY"),scale:byId("tangScale")};
  let editing=null, draft=null, drag=null;

  function present(layout) {
    draft=normalized(layout);
    apply(draft);
    for(const [key,input] of Object.entries(inputs)) {
      const percent=key==="scale"?Math.round(draft.scale*100):draft[key];
      input.value=String(percent);
      input.nextElementSibling.value=percent+"%";
      input.setAttribute("aria-valuetext",percent+"%");
    }
  }
  function restore() { apply(stored()[host()]||defaults); }
  function close() {
    if(!dialog.open)return;
    editing=null;draft=null;drag=null;
    delete surface.dataset.dragging;
    delete stage.dataset.portraitEditing;
    dialog.close();
    restore();
    if(openButton.getClientRects().length)openButton.focus({preventScroll:true});
  }
  openButton.addEventListener("click",()=>{
    if(dialog.open)return;
    editing=host();
    byId("tangEditorPoet").textContent=editing;
    byId("tangEditorStatus").textContent="";
    present(stored()[editing]||defaults);
    stage.dataset.portraitEditing="true";
    dialog.showModal();
    surface.focus({preventScroll:true});
  });
  for(const [key,input] of Object.entries(inputs))input.addEventListener("input",()=>{
    present({...draft,[key]:Number(input.value)/(key==="scale"?100:1)});
  });
  byId("tangReset").onclick=()=>present(defaults);
  byId("tangCancel").onclick=close;
  byId("tangPortraitPanel").onsubmit=event=>{
    event.preventDefault();
    if(!editing||host()!==editing){close();return}
    try {
      const layouts=stored();
      layouts[editing]=draft;
      localStorage.setItem(storageKey,JSON.stringify(layouts));
    } catch {
      byId("tangEditorStatus").textContent="浏览器未允许保存位置。";
      return;
    }
    close();
  };
  dialog.addEventListener("cancel",event=>{event.preventDefault();close()});
  dialog.addEventListener("keydown",event=>event.stopPropagation());
  surface.addEventListener("keydown",event=>{
    const step=event.shiftKey?5:1;
    const updates={
      ArrowLeft:{x:draft.x-step},ArrowRight:{x:draft.x+step},
      ArrowUp:{y:draft.y-step},ArrowDown:{y:draft.y+step},
      "+":{scale:draft.scale+.05},"=":{scale:draft.scale+.05},"-":{scale:draft.scale-.05}
    };
    if(!Object.hasOwn(updates,event.key))return;
    event.preventDefault();
    present({...draft,...updates[event.key]});
  });
  surface.addEventListener("pointerdown",event=>{
    if(!editing||drag||event.button!==0)return;
    const rect=stage.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    surface.focus({preventScroll:true});
    drag={id:event.pointerId,startX:event.clientX,startY:event.clientY,
          x:draft.x,y:draft.y,width:rect.width,height:rect.height};
    surface.setPointerCapture(event.pointerId);
    surface.dataset.dragging="true";
    event.preventDefault();
  });
  surface.addEventListener("pointermove",event=>{
    if(!drag||drag.id!==event.pointerId)return;
    present({...draft,x:drag.x+100*(event.clientX-drag.startX)/drag.width,
                     y:drag.y+100*(event.clientY-drag.startY)/drag.height});
  });
  function release(event) {
    if(!drag||event.pointerId!==drag.id)return;
    drag=null;delete surface.dataset.dragging;
  }
  for(const type of ["pointerup","pointercancel","lostpointercapture"])surface.addEventListener(type,release);
  window.addEventListener("tang:hostdraw",()=>{
    if(editing && host()!==editing)close();
    if(!editing)restore();
  });
  window.addEventListener("storage",event=>{
    if(!editing && (!event.key||event.key===storageKey))restore();
  });
  new MutationObserver(()=>{
    if(dialog.open&&!stage.closest(".page").classList.contains("show"))close();
  }).observe(stage.closest(".page"),{attributes:true,attributeFilter:["class"]});
  restore();
})();
