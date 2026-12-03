/* Paint resolved results in the receiving seat's half of the table. */
(() => {
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const colors={hit:'#ffad75',block:'#a9e8d9',break:'#e6c584'};
  let match,receiptRound=0,selected=[],frame=0;
  const layers=new Map();
  function surface(parent){
    if(!layers.has(parent)){
      const layer=document.createElement('canvas');layer.className='seat-strokes';layer.setAttribute('aria-hidden','true');
      parent.append(layer);layers.set(parent,layer);
    }
    return layers.get(parent);
  }
  function brush(ctx,x,y,r,t,sign){
    const travel=Math.min(1,t/.42);
    const streak=ctx.createLinearGradient(-r*1.1,0,r*.8,0);
    streak.addColorStop(0,'rgba(255,177,119,0)');streak.addColorStop(.71,'#ef946b');streak.addColorStop(1,'#fff4cd');
    ctx.save();ctx.translate(x-r*(1-travel)*1.4,y+sign*r*(1-travel)*.8);ctx.rotate(-sign*.43);
    ctx.fillStyle=streak;
    for(let j=0;j<5;j++){
      const h=(j-2)*r*.06;
      ctx.beginPath();ctx.moveTo(-r*(1+j*.12),h);ctx.quadraticCurveTo(r*.10,h-r*.045,r*(.82-j*.06),h-r*.018);ctx.quadraticCurveTo(r*.15,h+r*.04,-r*(1+j*.12),h);ctx.fill();
    }
    ctx.restore();
    if(t>.28){
      const k=(t-.28)/.72;ctx.strokeStyle='#f8cd98';ctx.lineWidth=Math.max(1,r*.018);
      for(let i=0;i<8;i++){const a=.4+i*2.4,rad=r*(.22+.57*k);
        ctx.beginPath();ctx.moveTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad*.65);
        ctx.lineTo(x+Math.cos(a)*(rad+r*.13),y+Math.sin(a)*(rad+r*.13)*.65);ctx.stroke();}
    }
  }
  function shield(ctx,x,y,r,t,kind){
    const k=Math.min(1,t*4),rad=r*(.62+.34*k);ctx.save();ctx.translate(x,y);ctx.scale(1,.67);
    ctx.strokeStyle=colors[kind];ctx.lineWidth=Math.max(2,r*.045);
    ctx.beginPath();ctx.arc(0,0,rad,-Math.PI*.85,Math.PI*(-.85+1.7*k));ctx.stroke();
    ctx.lineWidth=Math.max(1,r*.022);ctx.beginPath();ctx.arc(0,0,rad*1.15,Math.PI*(.1-k*.85),Math.PI*.9);ctx.stroke();
    ctx.scale(1,1.49);ctx.beginPath();ctx.moveTo(-r*.20,-r*.2);ctx.lineTo(0,-r*.27);ctx.lineTo(r*.20,-r*.2);
    ctx.quadraticCurveTo(r*.20,r*.08,0,r*.21);ctx.quadraticCurveTo(-r*.20,r*.08,-r*.20,-r*.2);ctx.closePath();ctx.stroke();ctx.restore();
  }
  function splitArmor(ctx,x,y,r,t){
    const gap=r*(.03+.29*t);
    ctx.strokeStyle=colors.break;ctx.lineWidth=Math.max(2,r*.047);
    for(const dir of [-1,1]){
      ctx.save();ctx.translate(x+dir*gap,y+t*r*.13);ctx.rotate(dir*t*.32);
      ctx.beginPath();ctx.moveTo(0,-r*.48);ctx.lineTo(dir*r*.42,-r*.29);
      ctx.quadraticCurveTo(dir*r*.43,r*.16,0,r*.43);
      ctx.lineTo(dir*r*.10,r*.13);ctx.lineTo(-dir*r*.035,-r*.02);
      ctx.lineTo(dir*r*.10,-r*.18);ctx.stroke();ctx.restore();
    }
  }
  function accents(events){
    const stage=document.getElementById(document.body.classList.contains('table-enabled')||state.lesson?'tableStage':'arena');
    if(!stage?.isConnected||!stage.clientWidth||!stage.clientHeight)return;
    const canvas=surface(stage),ctx=canvas.getContext('2d');if(!ctx)return;
    const w=stage.clientWidth,h=stage.clientHeight,dpr=Math.min(devicePixelRatio,1.5);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.scale(dpr,dpr);
    canvas.dataset.seats=events.map(e=>e.seat+'-'+e.kind).join(' ');
    const duration=reduced.matches?390:540;const start=performance.now();
    const tick=now=>{
      const t=Math.max(0,Math.min(1,(now-start)/duration));ctx.clearRect(0,0,w,h);
      if(t===1){delete canvas.dataset.seats;frame=0;return}
      for(const {seat,kind} of events){
        const sign=seat==='player'?1:-1,x=w*.5,y=h*(sign>0?.71:.29),r=Math.max(18,Math.min(w*.18,h*.22,102));
        ctx.globalAlpha=reduced.matches?.75:Math.min(1,(1-t)*2.1);
        if(kind==='hit')brush(ctx,x,y,r,reduced.matches?.47:t,sign);
        else if(kind==='break')splitArmor(ctx,x,y,r,reduced.matches?.65:t);
        else shield(ctx,x,y,r,reduced.matches?.7:t,kind);
      }
      frame=requestAnimationFrame(tick);
    };
    cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);
  }
  PoemTableBridge.subscribe(()=>{
    if(!state)return;
    if(match!==state&&!NET.on){match=state;receiptRound=0;selected=[]}
    if(!state.lastClash)receiptRound=0;
    const newly=state.selected?.filter(id=>!selected.includes(id))||[];selected=[...state.selected||[]];
    if(newly.length&&!reduced.matches)requestAnimationFrame(()=>{
      for(const id of newly){
        const art=document.querySelector('#tableHandFan [data-card-id="'+CSS.escape(id)+'"].selected .fan-effect');
        art?.animate([{boxShadow:'inset 0 0 0 2px #fff1bb',filter:'brightness(1.22)'},{boxShadow:'inset 0 0 0 0 transparent',filter:'brightness(1)'}],{duration:240,easing:'ease-out'});
      }
    });
    const receipt=state.lastClash;if(!receipt||receipt.round===receiptRound)return;
    receiptRound=receipt.round;
    const events=[];
    for(const seat of ['player','enemy']){
      const key=NET.on&&!NET.host?(seat==='player'?'enemy':'player'):seat;
      const hit=receipt[key],kind=hit.lost?'hit':hit.broken?'break':(hit.blocked||hit.gained)?'block':null;
      if(!kind)continue;
      events.push({seat,kind});
      const chip=document.querySelector('[data-lesson-seat="'+seat+'"]')||document.getElementById(seat+'Portrait')?.closest('.sideStrip');
      chip?.animate([{boxShadow:'inset 0 0 0 3px '+colors[kind]},{boxShadow:'inset 0 0 0 1px transparent'}],{duration:reduced.matches?360:590,easing:'ease-out'});
    }
    if(events.length)accents(events);
  });
})();
