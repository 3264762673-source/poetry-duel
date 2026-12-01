/* ================================================================
   诗画引擎 PoemArt · 诗战4.0
   —— 每一句诗一幅独一无二的程序化SVG卡图。
   —— 词表驱动：SCENES 表（逐句人工设计）+ autoScene 字符推断兜底。
   —— 同一引擎绘制：288张卡图 / 6幅诗人立绘 / 8幅页面背景 / 过场画。
   ================================================================ */
const SCENES = /*__SCENESJSON__*/{};

/* ---------- 随机与工具 ---------- */
function paHash(s){ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function paRng(seed){ let a=seed>>>0; return function(){ a|=0; a=(a+0x6D2B79F5)|0; let t=Math.imul(a^(a>>>15),1|a); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
function pMix(c1,c2,k){ // hex 颜色插值
  const p=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  const a=p(c1),b=p(c2);
  const q=v=>('0'+Math.round(v).toString(16)).slice(-2);
  return '#'+q(a[0]+(b[0]-a[0])*k)+q(a[1]+(b[1]-a[1])*k)+q(a[2]+(b[2]-a[2])*k);
}
function paNum(v){ return Math.round(v*10)/10; }

/* ---------- 调色：时辰 × 情绪 × 诗人 ---------- */
const PA_TIME={
  night:{sky:['#081020','#152642','#2c4866'], far:'#3a516f', mid:'#243550', near:'#0d1728', ink:'#081120',
         light:'#f5e8c6', cel:'#f6ecca', water:['#0d1a34','#2c506e'], hazek:0.55},
  dusk: {sky:['#1c1226','#542c3a','#b05a36'], far:'#6b4152', mid:'#432a3a', near:'#221623', ink:'#170e17',
         light:'#ffd9a0', cel:'#ffce78', water:['#2a1c30','#96543c'], hazek:0.5},
  dawn: {sky:['#1d2942','#535e82','#c08d97'], far:'#5f6488', mid:'#3d4466', near:'#222942', ink:'#151b2e',
         light:'#ffe7c2', cel:'#ffe2ae', water:['#222c48','#8a7190'], hazek:0.55},
  day:  {sky:['#7fa2bc','#a8c2c8','#ddddc6'], far:'#7695aa', mid:'#4c6f88', near:'#243e52', ink:'#152836',
         light:'#fff6dd', cel:'#f4ecd2', water:['#6f96aa','#b8cfcc'], hazek:0.62},
};
const PA_MOOD={
  quiet:{acc:'#d8ab5a', wash:null,      washOp:0},
  bold: {acc:'#d84a32', wash:'#c23b2e', washOp:0.05},
  sad:  {acc:'#8fa3c0', wash:'#3d4a66', washOp:0.06},
  joy:  {acc:'#e8b04a', wash:'#e8a04a', washOp:0.05},
  cold: {acc:'#a9c6d8', wash:'#39566e', washOp:0.07},
  zen:  {acc:'#9fc0a8', wash:'#6f9080', washOp:0.05},
  war:  {acc:'#d0543a', wash:'#7a2a1a', washOp:0.07},
};
const PA_POET={
  李白:  {wash:'#d8842a', op:0.040},
  杜甫:  {wash:'#4a5468', op:0.055},
  王维:  {wash:'#6e9a86', op:0.050},
  白居易:{wash:'#d09a4a', op:0.038},
  贾岛:  {wash:'#54748c', op:0.055},
  高适:  {wash:'#a06238', op:0.050},
};
const PA_WUXING={金:'#e8c058', 木:'#4ab070', 水:'#4a90c8', 火:'#d85a40', 土:'#b08050'};

/* ---------- 字符推断（工坊自制卡兜底） ---------- */
const PA_KW=[
  [/月|婵娟/,'moon'],[/霜/,'frost*'],[/雪/,'snow*'],[/星/,'stars'],[/银河|星河/,'milkyway'],
  [/夕|落日|残阳|斜阳/,'setsun'],[/日|昼|阳/,'sun'],[/云/,'cloudband'],[/霞/,'dawnglow'],
  [/瀑/,'waterfall'],[/江|河|川/,'river'],[/湖|潭/,'lake'],[/海|涛|浪/,'waves'],[/溪|涧|泉/,'stream'],[/莲|荷|萍/,'lotuspond'],
  [/峰|岳|巅/,'peaks'],[/山|岭/,'mountains'],[/崖|壁/,'cliff'],[/漠|沙/,'dunes'],
  [/城|郭/,'wallcity'],[/关|阙/,'gatetower'],[/烽|戍/,'watchtower'],[/塔/,'pagoda'],[/寺|庙/,'temple'],[/亭|榭/,'pavilion'],
  [/楼|台/,'pavilion'],[/茅|屋|庐/,'hut'],[/村|家|邻/,'village'],[/桥/,'bridge'],[/路|道|陌/,'road'],[/窗|户|帘|床/,'window'],
  [/松/,'pine'],[/竹|篁/,'bamboo'],[/柳/,'willow'],[/花|桃|李|梅|杏/,'blossom'],[/枫|红叶/,'redmaple'],
  [/草|原/,'grass'],[/苇|芦|蒹葭/,'reeds'],[/枯|寒枝|老树/,'baretree'],
  [/雁/,'geese'],[/鸦/,'crow'],[/鸥/,'gull'],[/鸟|莺|燕|鹤|鹂/,'bird'],[/马|骝|骑/,'horse'],
  [/僧|禅/,'monk'],[/军|兵|戈|征|战/,'soldier'],[/帆/,'sailboat'],[/舟|船|棹/,'boat'],
  [/酒|杯|樽|觞|醉|酌/,'wineset'],[/剑|刀|锋/,'sword'],[/琴|弦|琵琶/,'zither'],[/灯|烛/,'lantern'],[/钟/,'belltower'],[/旗|旌/,'banner'],
  [/雨/,'rain*'],[/风/,'wind*'],[/雾|烟|岚/,'mist*'],
];
function autoScene(verse){
  const m=[]; let w=null;
  for(const [re,tag] of PA_KW){
    if(re.test(verse)){
      if(tag.endsWith('*')){ if(!w) w=tag.slice(0,-1); }
      else if(!m.includes(tag)) m.push(tag);
      if(m.length>=4) break;
    }
  }
  const night=/月|夜|宿|眠|梦|烛|灯|星/.test(verse);
  const dusk=/暮|夕|晚|黄昏|斜阳|残阳/.test(verse);
  const dawn=/晓|晨|朝|旦/.test(verse);
  if(!m.length) m.push('mountains','figure');
  if(m.length===1) m.push(night?'figuresit':'figure');
  const sky=['moon','crescent','sun','setsun','stars','milkyway','cloudband','dawnglow'];
  if(night&&!m.some(x=>sky.includes(x))) m.unshift('moon');
  return {t:night?'night':dusk?'dusk':dawn?'dawn':'day', w, m:m.slice(0,4), fg:null,
          mood:/剑|军|战|鼓|杀/.test(verse)?'war':/雪|霜|寒|冷/.test(verse)?'cold':/酒|醉|歌|喜/.test(verse)?'joy':'quiet'};
}
function sceneOf(verse){
  const s=SCENES[verse];
  if(s&&Array.isArray(s.m)&&s.m.length) return s;
  return autoScene(verse||'');
}

/* ---------- 基础笔触 ---------- */
function ridge(rng,x0,x1,y,amp,n,jag){ // 山脊折线 → 闭合面
  let d=`M${x0},${y+amp*2}L${x0},${paNum(y-rng()*amp*0.5)}`;
  const step=(x1-x0)/n;
  for(let i=1;i<=n;i++){
    const px=x0+step*i, py=y-(rng()**(jag?0.7:1.4))*amp*(0.35+0.65*Math.sin(Math.PI*i/n));
    if(jag) d+=`L${paNum(px-step*(0.2+rng()*0.3))},${paNum(py)}`;
    else d+=`Q${paNum(px-step*0.5)},${paNum(y-rng()*amp)} ${paNum(px)},${paNum(py)}`;
  }
  d+=`L${x1},${y+amp*2}Z`;
  return d;
}
function paRoof(x,y,w,lift,fill){ // 中式翘檐
  return `<path d="M${paNum(x-w/2)},${y} C${paNum(x-w*0.28)},${paNum(y-lift*0.16)} ${paNum(x-w*0.12)},${paNum(y-lift*0.42)} ${x},${paNum(y-lift*0.5)} C${paNum(x+w*0.12)},${paNum(y-lift*0.42)} ${paNum(x+w*0.28)},${paNum(y-lift*0.16)} ${paNum(x+w/2)},${y} C${paNum(x+w*0.3)},${paNum(y-lift*0.06)} ${paNum(x-w*0.3)},${paNum(y-lift*0.06)} ${paNum(x-w/2)},${y} Z" fill="${fill}"/>`;
}
function paFigure(x,y,h,pose,ink,rng){
  // y=脚底基线；背影文人剪影，pose 变体
  const r=rng||paRng(paHash(pose+h));
  const w=h*0.40, hd=h*0.085, out=[];
  const head=(hx,hy,rr)=>`<circle cx="${paNum(hx)}" cy="${paNum(hy)}" r="${paNum(rr)}" fill="${ink}"/>`;
  const robe=(cx,fy,fh,sway)=>`<path d="M${paNum(cx-fh*0.19)},${fy} C${paNum(cx-fh*0.16+sway)},${paNum(fy-fh*0.4)} ${paNum(cx-fh*0.12)},${paNum(fy-fh*0.58)} ${paNum(cx-fh*0.07)},${paNum(fy-fh*0.7)} L${paNum(cx+fh*0.07)},${paNum(fy-fh*0.7)} C${paNum(cx+fh*0.12)},${paNum(fy-fh*0.58)} ${paNum(cx+fh*0.17+sway)},${paNum(fy-fh*0.4)} ${paNum(cx+fh*0.21)},${fy} Z" fill="${ink}"/>`;
  switch(pose){
    case 'figuresit':
      out.push(`<path d="M${paNum(x-w*0.55)},${y} Q${x},${paNum(y-h*0.9)} ${paNum(x+w*0.55)},${y} Z" fill="${ink}"/>`, head(x,y-h*0.78,hd*1.1));
      break;
    case 'figurestaff':
      out.push(robe(x,y,h,3), head(x-h*0.02,y-h*0.8,hd));
      out.push(`<path d="M${paNum(x+w*0.32)},${paNum(y+2)} L${paNum(x+w*0.42)},${paNum(y-h*0.62)}" stroke="${ink}" stroke-width="${paNum(h*0.025)}" stroke-linecap="round"/>`);
      out.push(`<path d="M${paNum(x+w*0.1)},${paNum(y-h*0.52)} L${paNum(x+w*0.4)},${paNum(y-h*0.58)}" stroke="${ink}" stroke-width="${paNum(h*0.05)}" stroke-linecap="round"/>`);
      break;
    case 'figuredrink':
      out.push(robe(x,y,h,-2), head(x+h*0.04,y-h*0.8,hd));
      out.push(`<path d="M${paNum(x+w*0.08)},${paNum(y-h*0.6)} Q${paNum(x+w*0.42)},${paNum(y-h*0.72)} ${paNum(x+w*0.5)},${paNum(y-h*0.86)}" stroke="${ink}" stroke-width="${paNum(h*0.05)}" fill="none" stroke-linecap="round"/>`);
      out.push(`<path d="M${paNum(x+w*0.42)},${paNum(y-h*0.86)} q${paNum(h*0.055)},${paNum(h*0.02)} ${paNum(h*0.11)},0 l${paNum(-h*0.014)},${paNum(h*0.05)} q${paNum(-h*0.04)},${paNum(h*0.02)} ${paNum(-h*0.08)},0 Z" fill="${ink}"/>`);
      break;
    case 'figurepair':
      out.push(robe(x-w*0.42,y,h*0.97,2), head(x-w*0.44,y-h*0.78,hd*0.97));
      out.push(robe(x+w*0.42,y-h*0.01,h*0.92,-2), head(x+w*0.44,y-h*0.75,hd*0.92));
      break;
    case 'monk':
      out.push(`<path d="M${paNum(x-w*0.3)},${y} C${paNum(x-w*0.26)},${paNum(y-h*0.5)} ${paNum(x-w*0.14)},${paNum(y-h*0.68)} ${x},${paNum(y-h*0.7)} C${paNum(x+w*0.14)},${paNum(y-h*0.68)} ${paNum(x+w*0.26)},${paNum(y-h*0.5)} ${paNum(x+w*0.3)},${y} Z" fill="${ink}"/>`, head(x,y-h*0.8,hd*1.05));
      break;
    case 'soldier':
      out.push(robe(x,y,h,0), head(x,y-h*0.8,hd));
      out.push(`<path d="M${paNum(x-hd*1.4)},${paNum(y-h*0.86)} L${paNum(x+hd*1.4)},${paNum(y-h*0.86)}" stroke="${ink}" stroke-width="${paNum(h*0.03)}"/>`); // 盔沿
      out.push(`<path d="M${paNum(x+w*0.34)},${paNum(y+2)} L${paNum(x+w*0.34)},${paNum(y-h*1.05)}" stroke="${ink}" stroke-width="${paNum(h*0.028)}"/>`);
      out.push(`<path d="M${paNum(x+w*0.34)},${paNum(y-h*1.05)} l${paNum(h*0.05)},${paNum(h*0.12)} l${paNum(-h*0.1)},0 Z" fill="${ink}"/>`); // 戟尖
      break;
    default: // figure 立姿
      out.push(robe(x,y,h,r()*4-2), head(x+(r()*2-1)*h*0.02,y-h*0.8,hd));
  }
  return out.join('');
}
function paHorse(x,y,s,ink,rider){ // y=蹄线 s=体长
  const h=s*0.62;
  let o=`<path d="M${paNum(x-s*0.42)},${paNum(y-h*0.52)} C${paNum(x-s*0.5)},${paNum(y-h*0.8)} ${paNum(x-s*0.34)},${paNum(y-h*0.92)} ${paNum(x-s*0.3)},${paNum(y-h*1.02)} L${paNum(x-s*0.24)},${paNum(y-h*1.28)} L${paNum(x-s*0.16)},${paNum(y-h*1.02)} C${paNum(x-s*0.05)},${paNum(y-h*0.88)} ${paNum(x+s*0.22)},${paNum(y-h*0.86)} ${paNum(x+s*0.36)},${paNum(y-h*0.7)} C${paNum(x+s*0.5)},${paNum(y-h*0.52)} ${paNum(x+s*0.46)},${paNum(y-h*0.3)} ${paNum(x+s*0.4)},${paNum(y-h*0.28)} L${paNum(x+s*0.34)},${y} L${paNum(x+s*0.26)},${paNum(y-h*0.3)} L${paNum(x+s*0.1)},${paNum(y-h*0.32)} L${paNum(x+s*0.05)},${y} L${paNum(x-s*0.05)},${paNum(y-h*0.3)} L${paNum(x-s*0.2)},${paNum(y-h*0.3)} L${paNum(x-s*0.3)},${y} L${paNum(x-s*0.34)},${paNum(y-h*0.34)} Z" fill="${ink}"/>`;
  o+=`<path d="M${paNum(x-s*0.42)},${paNum(y-h*0.55)} C${paNum(x-s*0.56)},${paNum(y-h*0.5)} ${paNum(x-s*0.6)},${paNum(y-h*0.3)} ${paNum(x-s*0.55)},${paNum(y-h*0.12)}" stroke="${ink}" stroke-width="${paNum(s*0.045)}" fill="none" stroke-linecap="round"/>`; // 尾
  if(rider) o+=paFigure(x+s*0.02,y-h*0.78,s*0.62,'figure',ink,null);
  return o;
}

/* ---------- 场景合成 ---------- */
function sceneSVG(desc, opt){
  const W=opt.W||300, H=opt.H||420;
  const seed=paHash((opt.seed||'')+(desc.m||[]).join()+desc.t);
  const rng=paRng(seed);
  const T=PA_TIME[desc.t]||PA_TIME.day;
  const MO=PA_MOOD[desc.mood]||PA_MOOD.quiet;
  const PG=PA_POET[opt.poet];
  const uid='g'+(seed%100000);
  const hy=Math.round(H*(0.56+rng()*0.1));           // 地平线
  const NSEG=Math.max(5,Math.round(7*W/H));          // 山脊分段随画幅加密
  const motifs=(desc.m||[]).slice(0,5);
  const has=t=>motifs.includes(t);
  const waterM=['river','lake','waterfall','waves','stream','lotuspond'].filter(has);
  const hasWater=waterM.length>0 || has('sailboat')||has('boat')||has('figureboat')||has('gull')||has('bridge');
  const heroK=opt.heroMode?1.55:1;                   // 立绘：主体放大
  const L={sky:[],cel:[],far:[],mid:[],water:[],near:[],fg:[],wx:[],lite:[]};
  const far=pMix(T.far,T.sky[2],T.hazek*0.5), mid=T.mid, near=T.near, ink=T.ink;

  /* 天空 */
  L.sky.push(`<rect width="${W}" height="${H}" fill="url(#sk${uid})"/>`);
  /* 地面 / 水面：分层入画 */
  if(hasWater){
    L.water.push(`<rect x="0" y="${hy}" width="${W}" height="${H-hy}" fill="url(#wt${uid})"/>`);
    // 对岸远滩 + 水平线亮痕
    L.water.push(`<path d="${ridge(rng,-10,W+10,hy+H*0.012,H*0.02,NSEG+3,false)}" fill="${pMix(far,T.water[0],0.5)}" opacity=".6"/>`);
    L.water.push(`<path d="M0,${hy} H${W}" stroke="${pMix(T.light,T.sky[2],0.4)}" stroke-width="1" opacity=".35"/>`);
    // 近岸黑滩
    L.near.push(`<path d="${ridge(rng,-10,W+10,H*0.965,H*0.06,NSEG,false)}" fill="${pMix(ink,near,0.4)}"/>`);
  }else{
    L.mid.push(`<rect x="0" y="${hy}" width="${W}" height="${H-hy}" fill="url(#gd${uid})"/>`);
    // 中景丘带 + 近景暗坡，打破平地
    L.mid.push(`<path d="${ridge(rng,-10,W+10,hy+H*0.09,H*0.05,NSEG+2,false)}" fill="${pMix(mid,near,0.45)}" opacity=".8"/>`);
    L.near.push(`<path d="${ridge(rng,-10,W+10,H*0.985,H*0.075,NSEG,false)}" fill="${pMix(near,ink,0.5)}"/>`);
    // 地面墨点草痕
    let tick='';
    for(let i=0;i<Math.round(16*W/300);i++){
      const tx=rng()*W, ty=hy+H*0.12+rng()*(H-hy-H*0.16), tl=2+rng()*5;
      tick+=`<path d="M${paNum(tx)},${paNum(ty)} l${paNum(rng()*2-1)},${paNum(-tl)}" stroke="${pMix(near,T.light,0.16)}" stroke-width="1" opacity="${paNum(0.16+rng()*0.22)}"/>`;
    }
    L.near.push(tick);
  }

  /* 天体位置 */
  const celX=W*(0.28+rng()*0.44), celY=H*(0.13+rng()*0.1), celR=Math.min(W,H)*0.1*(0.9+rng()*0.5);
  let hasCel=false;

  function figGroup(x,y,h,pose){
    return `<ellipse cx="${paNum(x)}" cy="${paNum(y-h*0.42)}" rx="${paNum(h*0.75)}" ry="${paNum(h*0.65)}" fill="url(#fh${uid})"/>`+
      `<ellipse cx="${paNum(x)}" cy="${paNum(y+2)}" rx="${paNum(h*0.33)}" ry="${paNum(h*0.045)}" fill="${ink}" opacity=".32"/>`+
      paFigure(x,y,h,pose,ink,rng);
  }
  const P={
    moon(){ hasCel=true;
      L.cel.push(`<circle cx="${paNum(celX)}" cy="${paNum(celY)}" r="${paNum(celR*2.6)}" fill="url(#ha${uid})"/>`,
        `<circle cx="${paNum(celX)}" cy="${paNum(celY)}" r="${paNum(celR)}" fill="${T.cel}"/>`,
        `<circle cx="${paNum(celX-celR*0.3)}" cy="${paNum(celY-celR*0.2)}" r="${paNum(celR*0.16)}" fill="${pMix(T.cel,'#c8b890',0.5)}" opacity=".5"/>`,
        `<circle cx="${paNum(celX+celR*0.25)}" cy="${paNum(celY+celR*0.3)}" r="${paNum(celR*0.11)}" fill="${pMix(T.cel,'#c8b890',0.5)}" opacity=".4"/>`);
    },
    crescent(){ hasCel=true;
      L.cel.push(`<circle cx="${paNum(celX)}" cy="${paNum(celY)}" r="${paNum(celR*2.2)}" fill="url(#ha${uid})"/>`,
        `<path d="M${paNum(celX)},${paNum(celY-celR)} A${paNum(celR)},${paNum(celR)} 0 1 1 ${paNum(celX)},${paNum(celY+celR)} A${paNum(celR*1.35)},${paNum(celR*1.35)} 0 1 0 ${paNum(celX)},${paNum(celY-celR)} Z" fill="${T.cel}"/>`);
    },
    sun(){ hasCel=true;
      L.cel.push(`<circle cx="${paNum(celX)}" cy="${paNum(celY)}" r="${paNum(celR*2.4)}" fill="url(#ha${uid})"/>`,
        `<circle cx="${paNum(celX)}" cy="${paNum(celY)}" r="${paNum(celR*0.92)}" fill="${T.cel}"/>`);
    },
    setsun(){ hasCel=true;
      const sy=hy-celR*0.5;
      L.cel.push(`<circle cx="${paNum(celX)}" cy="${paNum(sy)}" r="${paNum(celR*3)}" fill="url(#ha${uid})"/>`,
        `<circle cx="${paNum(celX)}" cy="${paNum(sy)}" r="${paNum(celR*1.25)}" fill="${pMix(T.cel,'#ff7a40',0.45)}"/>`);
    },
    stars(){
      const n=Math.round((16+Math.floor(rng()*12))*W/300);
      for(let i=0;i<n;i++){
        const sx=rng()*W, sy=rng()*hy*0.78, sr=0.7+rng()*1.7;
        L.sky.push(`<circle cx="${paNum(sx)}" cy="${paNum(sy)}" r="${paNum(sr)}" fill="${T.cel}" opacity="${paNum(0.35+rng()*0.6)}"/>`);
        if(rng()<0.28) L.sky.push(`<path d="M${paNum(sx-sr*3.4)},${paNum(sy)} L${paNum(sx+sr*3.4)},${paNum(sy)} M${paNum(sx)},${paNum(sy-sr*3.4)} L${paNum(sx)},${paNum(sy+sr*3.4)}" stroke="${T.cel}" stroke-width=".6" opacity=".55"/>`);
      }
    },
    milkyway(){
      L.sky.push(`<g transform="rotate(${paNum(-24+rng()*10)} ${W/2} ${H*0.25})"><rect x="${-W*0.3}" y="${paNum(H*0.1)}" width="${W*1.6}" height="${paNum(H*0.16)}" fill="url(#mw${uid})"/></g>`);
      for(let i=0;i<26;i++){ const sx=rng()*W, sy=rng()*hy*0.7;
        L.sky.push(`<circle cx="${paNum(sx)}" cy="${paNum(sy)}" r="${paNum(0.4+rng()*1.1)}" fill="${T.cel}" opacity="${paNum(0.25+rng()*0.6)}"/>`); }
    },
    cloudband(){
      for(let i=0;i<3+Math.floor(rng()*2);i++){
        const cy=H*(0.12+rng()*0.3), cw=W*(0.34+rng()*0.44), cx=rng()*W;
        L.cel.push(`<ellipse cx="${paNum(cx)}" cy="${paNum(cy)}" rx="${paNum(cw/2)}" ry="${paNum(cw*0.022)}" fill="${pMix(T.sky[2],T.light,0.3)}" opacity="${paNum(0.2+rng()*0.16)}"/>`,
          `<ellipse cx="${paNum(cx+cw*0.2)}" cy="${paNum(cy-cw*0.018)}" rx="${paNum(cw*0.3)}" ry="${paNum(cw*0.015)}" fill="${pMix(T.sky[2],T.light,0.42)}" opacity="${paNum(0.2+rng()*0.14)}"/>`,
          `<ellipse cx="${paNum(cx-cw*0.14)}" cy="${paNum(cy+cw*0.02)}" rx="${paNum(cw*0.24)}" ry="${paNum(cw*0.012)}" fill="${pMix(T.sky[2],T.light,0.2)}" opacity="${paNum(0.16+rng()*0.14)}"/>`);
      }
    },
    dawnglow(){
      L.cel.push(`<rect x="0" y="${paNum(hy-H*0.24)}" width="${W}" height="${paNum(H*0.24)}" fill="url(#dg${uid})"/>`);
    },
    mountains(){
      L.far.push(`<path d="${ridge(rng,-10,W+10,hy-H*0.02,H*0.13,NSEG,false)}" fill="${pMix(far,T.sky[2],0.4)}" opacity=".8"/>`);
      L.far.push(`<path d="${ridge(rng,-10,W+10,hy,H*0.2,NSEG,false)}" fill="${far}" opacity=".9"/>`);
      L.far.push(`<path d="${ridge(rng,-10,W+10,hy,H*0.115,NSEG-1,false)}" fill="${pMix(far,mid,0.6)}"/>`);
    },
    peaks(){
      L.far.push(`<path d="${ridge(rng,-10,W+10,hy-H*0.03,H*0.2,NSEG,true)}" fill="${pMix(far,T.sky[2],0.42)}" opacity=".85"/>`);
      L.far.push(`<path d="${ridge(rng,-10,W+10,hy,H*0.36,NSEG+1,true)}" fill="${far}" opacity=".92"/>`);
      L.far.push(`<path d="${ridge(rng,-20,W*0.85,hy,H*0.23,NSEG-1,true)}" fill="${pMix(far,mid,0.62)}"/>`);
    },
    cliff(){
      const cx=rng()<0.5?0:W, d=cx===0?1:-1, w1=W*0.3;
      const X=k=>paNum(cx+d*w1*k);
      L.mid.push(`<path d="M${cx},${H} L${cx},${paNum(H*0.03)} C${X(0.42)},${paNum(H*0.06)} ${X(0.26)},${paNum(H*0.16)} ${X(0.48)},${paNum(H*0.28)} C${X(0.66)},${paNum(H*0.38)} ${X(0.3)},${paNum(H*0.5)} ${X(0.52)},${paNum(H*0.62)} C${X(0.7)},${paNum(H*0.74)} ${X(0.42)},${paNum(H*0.86)} ${X(0.6)},${H} Z" fill="${mid}"/>`);
      L.mid.push(`<path d="M${cx},${H} L${cx},${paNum(H*0.3)} C${X(0.2)},${paNum(H*0.4)} ${X(0.12)},${paNum(H*0.6)} ${X(0.3)},${paNum(H*0.78)} C${X(0.4)},${paNum(H*0.9)} ${X(0.24)},${paNum(H*0.95)} ${X(0.34)},${H} Z" fill="${pMix(mid,ink,0.4)}"/>`);
      for(let i=0;i<4;i++){
        const sy=H*(0.16+i*0.2);
        L.mid.push(`<path d="M${X(0.06+rng()*0.1)},${paNum(sy)} q${paNum(d*w1*0.16)},${paNum(H*0.015)} ${paNum(d*w1*(0.26+rng()*0.14))},${paNum(H*0.005+rng()*4)}" stroke="${pMix(mid,T.light,0.2)}" stroke-width="1.1" fill="none" opacity=".4"/>`);
      }
      const ty=H*(0.05+rng()*0.06);
      L.mid.push(`<path d="M${X(0.34)},${paNum(ty+H*0.03)} L${X(0.5)},${paNum(ty)}" stroke="${ink}" stroke-width="2"/>`,
        `<ellipse cx="${X(0.52)}" cy="${paNum(ty)}" rx="${paNum(w1*0.16)}" ry="${paNum(w1*0.05)}" fill="${ink}"/>`,
        `<ellipse cx="${X(0.44)}" cy="${paNum(ty+H*0.016)}" rx="${paNum(w1*0.11)}" ry="${paNum(w1*0.04)}" fill="${ink}" opacity=".85"/>`);
    },
    dunes(){
      L.far.push(`<path d="M-10,${hy} Q${paNum(W*0.25)},${paNum(hy-H*0.07)} ${paNum(W*0.5)},${hy} T${W+10},${paNum(hy-H*0.02)} L${W+10},${H} L-10,${H} Z" fill="${pMix(far,'#a07040',0.35)}"/>`);
      L.mid.push(`<path d="M-10,${paNum(hy+H*0.1)} Q${paNum(W*0.4)},${paNum(hy+H*0.02)} ${paNum(W*0.75)},${paNum(hy+H*0.12)} T${W+10},${paNum(hy+H*0.08)} L${W+10},${H} L-10,${H} Z" fill="${pMix(mid,'#8a5a30',0.3)}"/>`);
    },
    wallcity(){
      const wy=hy-H*0.015, wh=H*0.05, teeth=10;
      let d=`M-5,${paNum(wy)} `;
      for(let i=0;i<=teeth;i++){ const tx=-5+(W+10)/teeth*i;
        d+=`L${paNum(tx)},${paNum(wy)} L${paNum(tx)},${paNum(wy-wh*0.3)} L${paNum(tx+(W+10)/teeth*0.45)},${paNum(wy-wh*0.3)} L${paNum(tx+(W+10)/teeth*0.45)},${paNum(wy)} `; }
      d+=`L${W+5},${paNum(wy+wh)} L-5,${paNum(wy+wh)} Z`;
      L.far.push(`<path d="${d}" fill="${pMix(far,ink,0.3)}"/>`);
    },
    gatetower(){
      const gx=W*(0.3+rng()*0.4), gw=W*0.34, gy=hy+H*0.005;
      L.mid.push(`<rect x="${paNum(gx-gw/2)}" y="${paNum(gy-H*0.1)}" width="${paNum(gw)}" height="${paNum(H*0.1)}" fill="${mid}"/>`,
        `<path d="M${paNum(gx-gw*0.14)},${gy} L${paNum(gx-gw*0.14)},${paNum(gy-H*0.055)} A${paNum(gw*0.14)},${paNum(gw*0.14)} 0 0 1 ${paNum(gx+gw*0.14)},${paNum(gy-H*0.055)} L${paNum(gx+gw*0.14)},${gy} Z" fill="${pMix(T.sky[1],T.sky[2],0.5)}"/>`,
        `<rect x="${paNum(gx-gw*0.4)}" y="${paNum(gy-H*0.155)}" width="${paNum(gw*0.8)}" height="${paNum(H*0.055)}" fill="${pMix(mid,ink,0.4)}"/>`,
        paRoof(gx,gy-H*0.155,gw*0.94,H*0.05,pMix(mid,ink,0.55)));
    },
    watchtower(){
      const tx=W*(0.6+rng()*0.25), ty=hy+H*0.01, tw=W*0.1;
      L.mid.push(`<path d="M${paNum(tx-tw/2)},${ty} L${paNum(tx-tw*0.34)},${paNum(ty-H*0.2)} L${paNum(tx+tw*0.34)},${paNum(ty-H*0.2)} L${paNum(tx+tw/2)},${ty} Z" fill="${pMix(mid,ink,0.3)}"/>`,
        `<rect x="${paNum(tx-tw*0.5)}" y="${paNum(ty-H*0.235)}" width="${paNum(tw)}" height="${paNum(H*0.035)}" fill="${pMix(mid,ink,0.45)}"/>`,
        paRoof(tx,ty-H*0.235,tw*1.3,H*0.028,pMix(mid,ink,0.6)));
    },
    pagoda(){
      const px=W*(0.25+rng()*0.5), py=hy+H*0.005, pw=W*0.16, tiers=4+Math.floor(rng()*2);
      let o='';
      for(let i=0;i<tiers;i++){
        const ty=py-H*0.05*i, tw=pw*(1-i*0.14);
        o+=`<rect x="${paNum(px-tw*0.32)}" y="${paNum(ty-H*0.038)}" width="${paNum(tw*0.64)}" height="${paNum(H*0.038)}" fill="${pMix(far,ink,0.28)}"/>`+paRoof(px,ty-H*0.038,tw,H*0.026,pMix(far,ink,0.42));
      }
      o+=`<path d="M${paNum(px)},${paNum(py-H*0.05*tiers-H*0.01)} L${paNum(px)},${paNum(py-H*0.05*tiers-H*0.045)}" stroke="${pMix(far,ink,0.4)}" stroke-width="2"/>`;
      L.far.push(o);
    },
    temple(){
      const tx=W*(0.3+rng()*0.4), ty=hy-H*0.02, tw=Math.max(W*0.24,H*0.3);
      L.far.push(`<rect x="${paNum(tx-tw*0.4)}" y="${paNum(ty-H*0.05)}" width="${paNum(tw*0.8)}" height="${paNum(H*0.05)}" fill="${pMix(far,ink,0.3)}"/>`,
        paRoof(tx,ty-H*0.05,tw,H*0.045,pMix(far,ink,0.45)),
        `<rect x="${paNum(tx-tw*0.28)}" y="${paNum(ty-H*0.115)}" width="${paNum(tw*0.56)}" height="${paNum(H*0.028)}" fill="${pMix(far,ink,0.35)}"/>`,
        paRoof(tx,ty-H*0.115,tw*0.7,H*0.04,pMix(far,ink,0.5)));
    },
    pavilion(){
      const px=W*(0.28+rng()*0.44), py=hasWater?hy+H*0.09:hy+H*0.03, pw=W*0.2;
      L.mid.push(`<path d="M${paNum(px-pw*0.3)},${py} L${paNum(px-pw*0.3)},${paNum(py-H*0.07)} M${paNum(px+pw*0.3)},${py} L${paNum(px+pw*0.3)},${paNum(py-H*0.07)} M${paNum(px-pw*0.18)},${py} L${paNum(px-pw*0.18)},${paNum(py-H*0.07)} M${paNum(px+pw*0.18)},${py} L${paNum(px+pw*0.18)},${paNum(py-H*0.07)}" stroke="${pMix(mid,ink,0.5)}" stroke-width="2"/>`,
        `<rect x="${paNum(px-pw*0.36)}" y="${paNum(py-H*0.078)}" width="${paNum(pw*0.72)}" height="${paNum(H*0.012)}" fill="${pMix(mid,ink,0.5)}"/>`,
        paRoof(px,py-H*0.078,pw,H*0.05,pMix(mid,ink,0.62)),
        `<rect x="${paNum(px-pw*0.4)}" y="${paNum(py)}" width="${paNum(pw*0.8)}" height="${paNum(H*0.008)}" fill="${pMix(mid,ink,0.45)}"/>`);
      if(hasWater) L.water.push(`<rect x="${paNum(px-pw*0.3)}" y="${paNum(py+2)}" width="${paNum(pw*0.6)}" height="${paNum(H*0.05)}" fill="${pMix(mid,ink,0.4)}" opacity=".25"/>`);
    },
    hut(){
      const hx=W*(0.3+rng()*0.4), hyy=hy+H*(hasWater?0.02:0.1), hw=Math.max(W*0.2,H*0.24);
      L.near.push(`<rect x="${paNum(hx-hw*0.34)}" y="${paNum(hyy-H*0.06)}" width="${paNum(hw*0.68)}" height="${paNum(H*0.06)}" fill="${pMix(near,ink,0.4)}"/>`,
        `<path d="M${paNum(hx-hw*0.52)},${paNum(hyy-H*0.055)} Q${paNum(hx)},${paNum(hyy-H*0.16)} ${paNum(hx+hw*0.52)},${paNum(hyy-H*0.055)} L${paNum(hx+hw*0.42)},${paNum(hyy-H*0.04)} Q${paNum(hx)},${paNum(hyy-H*0.125)} ${paNum(hx-hw*0.42)},${paNum(hyy-H*0.04)} Z" fill="${pMix(near,'#907040',0.35)}"/>`,
        `<rect x="${paNum(hx-hw*0.08)}" y="${paNum(hyy-H*0.045)}" width="${paNum(hw*0.16)}" height="${paNum(H*0.045)}" fill="${T.light}" opacity=".55"/>`);
    },
    village(){
      for(let i=0;i<3;i++){
        const vx=W*(0.15+rng()*0.7), vy=hy-H*0.01-rng()*H*0.02, vw=Math.max(W*0.07,H*0.085);
        L.far.push(`<rect x="${paNum(vx-vw/2)}" y="${paNum(vy-vw*0.5)}" width="${paNum(vw)}" height="${paNum(vw*0.5)}" fill="${pMix(far,ink,0.35)}"/>`,
          `<path d="M${paNum(vx-vw*0.62)},${paNum(vy-vw*0.48)} L${paNum(vx)},${paNum(vy-vw*0.95)} L${paNum(vx+vw*0.62)},${paNum(vy-vw*0.48)} Z" fill="${pMix(far,ink,0.5)}"/>`);
        if(rng()<0.6) L.far.push(`<path d="M${paNum(vx+vw*0.2)},${paNum(vy-vw*0.95)} C${paNum(vx+vw*0.3)},${paNum(vy-vw*1.6)} ${paNum(vx)},${paNum(vy-vw*2)} ${paNum(vx+vw*0.24)},${paNum(vy-vw*2.6)}" stroke="${pMix(far,T.light,0.4)}" stroke-width="${paNum(vw*0.14)}" fill="none" opacity=".4" stroke-linecap="round"/>`);
      }
    },
    bridge(){
      const bx=W*(0.3+rng()*0.4), by=hy+H*0.1, bw=W*0.44;
      L.mid.push(`<path d="M${paNum(bx-bw/2)},${paNum(by)} Q${paNum(bx)},${paNum(by-H*0.09)} ${paNum(bx+bw/2)},${paNum(by)} L${paNum(bx+bw/2)},${paNum(by+4)} Q${paNum(bx)},${paNum(by-H*0.075)} ${paNum(bx-bw/2)},${paNum(by+4)} Z" fill="${pMix(mid,ink,0.5)}"/>`,
        `<path d="M${paNum(bx-bw*0.2)},${paNum(by-H*0.028)} A${paNum(bw*0.2)},${paNum(H*0.05)} 0 0 1 ${paNum(bx+bw*0.2)},${paNum(by-H*0.028)}" fill="${pMix(T.sky[1],T.sky[2],0.4)}"/>`);
      L.water.push(`<path d="M${paNum(bx-bw*0.18)},${paNum(by+6)} A${paNum(bw*0.18)},${paNum(H*0.04)} 0 0 0 ${paNum(bx+bw*0.18)},${paNum(by+6)}" fill="${pMix(mid,ink,0.4)}" opacity=".3"/>`);
    },
    road(){
      L.near.push(`<path d="M${paNum(W*0.46)},${paNum(hy+2)} C${paNum(W*(0.3+rng()*0.1))},${paNum(hy+H*0.1)} ${paNum(W*(0.6+rng()*0.2))},${paNum(hy+H*0.2)} ${paNum(W*(0.25+rng()*0.2))},${H} L${paNum(W*(0.5+rng()*0.2))},${H} C${paNum(W*0.72)},${paNum(hy+H*0.18)} ${paNum(W*0.5)},${paNum(hy+H*0.08)} ${paNum(W*0.5)},${paNum(hy+2)} Z" fill="${pMix(mid,T.light,0.25)}" opacity=".5"/>`);
    },
    window(){ /* 室内框式构图：后置处理 */ },
    river(){
      L.water.push(`<path d="M0,${paNum(hy+H*0.02)} C${paNum(W*0.3)},${paNum(hy+H*0.04)} ${paNum(W*0.6)},${paNum(hy+H*0.01)} ${W},${paNum(hy+H*0.05)}" stroke="${pMix(T.water[1],T.light,0.35)}" stroke-width="1.4" fill="none" opacity=".6"/>`);
      for(let i=0;i<9;i++){
        const wy=hy+H*0.05+i*H*0.036, ww=W*(0.16+rng()*0.5);
        L.water.push(`<path d="M${paNum(rng()*(W-ww))},${paNum(wy)} h${paNum(ww)}" stroke="${pMix(T.water[1],T.light,0.28)}" stroke-width="${paNum(1+i*0.35)}" opacity="${paNum(0.28+rng()*0.22)}" stroke-linecap="round"/>`);
      }
      for(let i=0;i<3;i++){
        const wy=hy+H*(0.14+rng()*0.16), ww=W*(0.06+rng()*0.1);
        L.water.push(`<ellipse cx="${paNum(rng()*W)}" cy="${paNum(wy)}" rx="${paNum(ww)}" ry="${paNum(2+rng()*2)}" fill="${pMix(T.water[0],ink,0.3)}" opacity=".4"/>`);
      }
    },
    lake(){
      for(let i=0;i<8;i++){
        const wy=hy+H*0.04+i*H*0.035, ww=W*(0.12+rng()*0.32);
        L.water.push(`<ellipse cx="${paNum(rng()*W)}" cy="${paNum(wy)}" rx="${paNum(ww/2)}" ry="${paNum(1.2+i*0.2)}" fill="${pMix(T.water[1],T.light,0.3)}" opacity="${paNum(0.2+rng()*0.2)}"/>`);
      }
    },
    waterfall(){
      const fx=W*(0.3+rng()*0.36), fw=W*0.11;
      L.mid.push(`<path d="M${paNum(fx-fw*2.4)},${paNum(H*0.02)} L${paNum(fx-fw*0.7)},${paNum(H*0.08)} L${paNum(fx-fw*0.62)},${paNum(hy+H*0.12)} L${paNum(fx-fw*2.8)},${paNum(hy+H*0.16)} Z" fill="${mid}"/>`,
        `<path d="M${paNum(fx+fw*0.7)},${paNum(H*0.05)} L${paNum(fx+fw*2.6)},${paNum(H*0.01)} L${paNum(fx+fw*3)},${paNum(hy+H*0.18)} L${paNum(fx+fw*0.66)},${paNum(hy+H*0.13)} Z" fill="${pMix(mid,ink,0.25)}"/>`);
      L.water.push(`<rect x="${paNum(fx-fw*0.62)}" y="${paNum(H*0.06)}" width="${paNum(fw*1.28)}" height="${paNum(hy+H*0.1-H*0.06)}" fill="url(#fa${uid})"/>`);
      for(let i=0;i<4;i++) L.water.push(`<ellipse cx="${paNum(fx+(rng()*2-1)*fw)}" cy="${paNum(hy+H*0.11+rng()*H*0.03)}" rx="${paNum(fw*(0.5+rng()*0.7))}" ry="${paNum(3+rng()*3)}" fill="${T.light}" opacity="${paNum(0.14+rng()*0.16)}"/>`);
    },
    waves(){
      for(let i=0;i<6;i++){
        const wy=hy+H*0.03+i*H*0.05;
        let d=`M-6,${paNum(wy)}`;
        for(let x=0;x<W+20;x+=26) d+=` q13,${paNum(-5-rng()*6)} 26,0`;
        L.water.push(`<path d="${d}" stroke="${pMix(T.water[1],T.light,0.3)}" stroke-width="${paNum(1+i*0.25)}" fill="none" opacity="${paNum(0.5-i*0.05)}"/>`);
      }
    },
    stream(){
      L.water.push(`<path d="M${paNum(W*0.42)},${paNum(hy)} C${paNum(W*0.3)},${paNum(hy+H*0.12)} ${paNum(W*0.6)},${paNum(hy+H*0.2)} ${paNum(W*0.36)},${H} L${paNum(W*0.6)},${H} C${paNum(W*0.76)},${paNum(hy+H*0.2)} ${paNum(W*0.5)},${paNum(hy+H*0.1)} ${paNum(W*0.52)},${paNum(hy)} Z" fill="url(#wt${uid})"/>`,
        `<path d="M${paNum(W*0.46)},${paNum(hy+H*0.04)} C${paNum(W*0.4)},${paNum(hy+H*0.12)} ${paNum(W*0.56)},${paNum(hy+H*0.18)} ${paNum(W*0.47)},${paNum(hy+H*0.3)}" stroke="${pMix(T.water[1],T.light,0.35)}" stroke-width="1.4" fill="none" opacity=".55"/>`);
    },
    lotuspond(){
      for(let i=0;i<7;i++){
        const lx=W*(0.1+rng()*0.8), ly=hy+H*0.08+rng()*H*0.22, lr=6+rng()*13;
        L.water.push(`<path d="M${paNum(lx)},${paNum(ly)} m${paNum(-lr)},0 a${paNum(lr)},${paNum(lr*0.42)} 0 1 0 ${paNum(lr*2)},0 a${paNum(lr)},${paNum(lr*0.42)} 0 1 0 ${paNum(-lr*2)},0 M${paNum(lx)},${paNum(ly)} l${paNum(lr*0.8)},${paNum(-lr*0.2)}" fill="${pMix('#2e5e46',T.water[1],0.3)}" stroke="${pMix(T.water[0],ink,0.3)}" stroke-width=".6" opacity="${paNum(0.75+rng()*0.25)}"/>`);
      }
      L.water.push(`<path d="M${paNum(W*0.6)},${paNum(hy+H*0.16)} q2,-14 0,-20 q6,8 3,20 Z" fill="#c47a8a"/>`);
    },
    pine(){
      const px=W*(rng()<0.5?0.14+rng()*0.12:0.72+rng()*0.14), py=H*(0.985), s=H*0.4*(0.85+rng()*0.4);
      let o=`<path d="M${paNum(px)},${paNum(py)} C${paNum(px+s*0.03)},${paNum(py-s*0.38)} ${paNum(px-s*0.07)},${paNum(py-s*0.58)} ${paNum(px+s*0.06)},${paNum(py-s*0.88)}" stroke="${ink}" stroke-width="${paNum(s*0.055)}" fill="none" stroke-linecap="round"/>`;
      o+=`<path d="M${paNum(px-s*0.01)},${paNum(py-s*0.34)} C${paNum(px-s*0.14)},${paNum(py-s*0.4)} ${paNum(px-s*0.2)},${paNum(py-s*0.46)} ${paNum(px-s*0.27)},${paNum(py-s*0.48)}" stroke="${ink}" stroke-width="${paNum(s*0.032)}" fill="none" stroke-linecap="round"/>`;
      for(let i=0;i<5;i++){
        const by=py-s*(0.36+i*0.14), bx=px+(i%2?-1:1)*s*(0.15-i*0.014)+s*0.02*i;
        const rx2=s*(0.3-i*0.042);
        o+=`<ellipse cx="${paNum(bx)}" cy="${paNum(by)}" rx="${paNum(rx2)}" ry="${paNum(s*0.052)}" fill="${ink}" opacity=".94"/>`;
        o+=`<ellipse cx="${paNum(bx+rx2*0.3)}" cy="${paNum(by-s*0.03)}" rx="${paNum(rx2*0.55)}" ry="${paNum(s*0.035)}" fill="${pMix(ink,'#2e5040',0.3)}" opacity=".8"/>`;
      }
      o+=`<ellipse cx="${paNum(px+s*0.06)}" cy="${paNum(py-s*0.92)}" rx="${paNum(s*0.16)}" ry="${paNum(s*0.05)}" fill="${ink}"/>`;
      L.near.push(o);
    },
    bamboo(){
      const side=rng()<0.5, n=4+Math.floor(rng()*3);
      const S=H/420;
      let o='';
      for(let i=0;i<n;i++){
        const bx=(side?W*0.04:W*0.68)+i*W*0.055+rng()*10*S, bh=H*(0.3+rng()*0.26), lean=(rng()*2-1)*24*S;
        const bw=(4.5+rng()*3)*S;
        const inkc=i%2?pMix(ink,'#2e5040',0.35):ink;
        o+=`<path d="M${paNum(bx)},${H} C${paNum(bx+lean*0.3)},${paNum(H-bh*0.5)} ${paNum(bx+lean)},${paNum(H-bh*0.8)} ${paNum(bx+lean)},${paNum(H-bh)}" stroke="${inkc}" stroke-width="${paNum(bw)}" fill="none" stroke-linecap="round"/>`;
        for(let k=1;k<4;k++) o+=`<path d="M${paNum(bx+lean*k*0.22-bw*0.7)},${paNum(H-bh*k*0.26)} h${paNum(bw*1.4)}" stroke="${pMix(inkc,T.light,0.35)}" stroke-width="${paNum(1.2*S)}"/>`;
        for(let k=0;k<6;k++){
          const t2=0.34+k*0.12, ly=H-bh*t2, lx=bx+lean*t2;
          const nj=3+(rng()<0.5?1:0);
          for(let j=0;j<nj;j++){
            const ang=-0.9+j*0.44+(rng()*0.36-0.18), ll=(20+rng()*22)*S;
            o+=`<path d="M${paNum(lx)},${paNum(ly)} q${paNum(Math.cos(ang)*ll*0.5)},${paNum(Math.sin(ang)*ll*0.4-3*S)} ${paNum(Math.cos(ang)*ll)},${paNum(Math.sin(ang)*ll*0.55+4*S)}" stroke="${inkc}" stroke-width="${paNum(2.8*S)}" fill="none" stroke-linecap="round" opacity=".9"/>`;
          }
        }
      }
      L.near.push(o);
    },
    willow(){
      const wx=W*(rng()<0.5?0.13:0.85), wy=H*0.985, s=H*0.42;
      const S=H/420;
      let o=`<path d="M${paNum(wx)},${paNum(wy)} C${paNum(wx+s*0.07)},${paNum(wy-s*0.45)} ${paNum(wx-s*0.05)},${paNum(wy-s*0.65)} ${paNum(wx+s*0.1)},${paNum(wy-s*0.9)}" stroke="${ink}" stroke-width="${paNum(s*0.075)}" fill="none" stroke-linecap="round"/>`;
      o+=`<path d="M${paNum(wx+s*0.02)},${paNum(wy-s*0.5)} C${paNum(wx+s*0.2)},${paNum(wy-s*0.62)} ${paNum(wx+s*0.26)},${paNum(wy-s*0.72)} ${paNum(wx+s*0.34)},${paNum(wy-s*0.78)}" stroke="${ink}" stroke-width="${paNum(s*0.04)}" fill="none" stroke-linecap="round"/>`;
      const gr=pMix(ink,'#3e6e4e',0.42);
      for(let i=0;i<13;i++){
        const src=rng()<0.6?[wx+s*0.1+(rng()*2-1)*s*0.14, wy-s*(0.74+rng()*0.16)]:[wx+s*0.3+(rng()*2-1)*s*0.08, wy-s*(0.68+rng()*0.12)];
        const bx=src[0], by=src[1], dl=s*(0.45+rng()*0.35), sw=(rng()<0.4?1.8:1.2)*S;
        o+=`<path d="M${paNum(bx)},${paNum(by)} C${paNum(bx+s*0.16)},${paNum(by+dl*0.16)} ${paNum(bx+s*(0.1+rng()*0.14))},${paNum(by+dl*0.6)} ${paNum(bx+s*(0.03+rng()*0.18))},${paNum(by+dl)}" stroke="${gr}" stroke-width="${paNum(sw)}" fill="none" opacity="${paNum(0.6+rng()*0.35)}"/>`;
      }
      L.near.push(o);
    },
    blossom(){
      const bx=W*(rng()<0.5?0.16:0.8), by=H*0.99, s=H*0.3, pk=rng()<0.5?'#e8a8b8':'#f0e0e8';
      let o=`<path d="M${paNum(bx)},${paNum(by)} C${paNum(bx+s*0.04)},${paNum(by-s*0.36)} ${paNum(bx-s*0.1)},${paNum(by-s*0.5)} ${paNum(bx+s*0.14)},${paNum(by-s*0.72)} M${paNum(bx+s*0.03)},${paNum(by-s*0.42)} C${paNum(bx+s*0.24)},${paNum(by-s*0.52)} ${paNum(bx+s*0.3)},${paNum(by-s*0.6)} ${paNum(bx+s*0.42)},${paNum(by-s*0.62)}" stroke="${ink}" stroke-width="${paNum(s*0.035)}" fill="none"/>`;
      for(let i=0;i<16;i++){
        const fx=bx+s*(0.02+rng()*0.44), fy=by-s*(0.42+rng()*0.4);
        o+=`<circle cx="${paNum(fx)}" cy="${paNum(fy)}" r="${paNum(1.6+rng()*2.2)}" fill="${pk}" opacity="${paNum(0.6+rng()*0.4)}"/>`;
      }
      L.near.push(o);
    },
    redmaple(){
      const mx=W*(rng()<0.5?0.16:0.8), my=H*0.99, s=H*0.28;
      L.near.push(`<path d="M${paNum(mx)},${paNum(my)} C${paNum(mx+s*0.05)},${paNum(my-s*0.4)} ${paNum(mx-s*0.05)},${paNum(my-s*0.55)} ${paNum(mx+s*0.08)},${paNum(my-s*0.7)}" stroke="${ink}" stroke-width="${paNum(s*0.04)}" fill="none"/>`+
        `<ellipse cx="${paNum(mx+s*0.06)}" cy="${paNum(my-s*0.76)}" rx="${paNum(s*0.3)}" ry="${paNum(s*0.2)}" fill="#a83828" opacity=".85"/>`+
        `<ellipse cx="${paNum(mx+s*0.22)}" cy="${paNum(my-s*0.62)}" rx="${paNum(s*0.18)}" ry="${paNum(s*0.12)}" fill="#c24a30" opacity=".8"/>`);
    },
    grass(){
      let o='';
      for(let i=0;i<40;i++){
        const gx=rng()*W, gy=hy+H*0.06+rng()*(H-hy-H*0.08), gl=3+rng()*7;
        o+=`<path d="M${paNum(gx)},${paNum(gy)} q${paNum(rng()*3-1.5)},${paNum(-gl)} ${paNum(rng()*4-2)},${paNum(-gl*1.4)}" stroke="${pMix(near,'#5a7a4a',0.4)}" stroke-width="1" fill="none" opacity="${paNum(0.35+rng()*0.4)}"/>`;
      }
      L.near.push(o);
    },
    reeds(){
      const side=rng()<0.5;
      let o='';
      for(let i=0;i<8;i++){
        const rx=(side?W*0.04:W*0.74)+rng()*W*0.2, ry=H*0.99, rh=H*(0.16+rng()*0.12), lean=(rng()*2-1)*10;
        o+=`<path d="M${paNum(rx)},${paNum(ry)} C${paNum(rx+lean*0.4)},${paNum(ry-rh*0.6)} ${paNum(rx+lean)},${paNum(ry-rh*0.85)} ${paNum(rx+lean*1.2)},${paNum(ry-rh)}" stroke="${pMix(ink,'#8a7a50',0.3)}" stroke-width="1.2" fill="none"/><ellipse cx="${paNum(rx+lean*1.2)}" cy="${paNum(ry-rh)}" rx="1.8" ry="5" transform="rotate(${paNum(lean*2)} ${paNum(rx+lean*1.2)} ${paNum(ry-rh)})" fill="${pMix(ink,'#b09a68',0.4)}"/>`;
      }
      L.near.push(o);
    },
    baretree(){
      const tx=W*(rng()<0.55?0.2:0.78), ty=H*0.99, s=H*0.34;
      function br(x,y,ang,len,wd,dep){
        if(dep<=0||len<3) return '';
        const x2=x+Math.cos(ang)*len, y2=y-Math.sin(ang)*len;
        let o=`<path d="M${paNum(x)},${paNum(y)} L${paNum(x2)},${paNum(y2)}" stroke="${ink}" stroke-width="${paNum(wd)}" stroke-linecap="round"/>`;
        const n=2+(rng()<0.4?1:0);
        for(let i=0;i<n;i++) o+=br(x2,y2,ang+(rng()*1.1-0.55),len*(0.6+rng()*0.16),wd*0.62,dep-1);
        return o;
      }
      L.near.push(br(tx,ty,Math.PI/2+(rng()*0.3-0.15),s*0.34,s*0.045,5));
    },
    wildflower(){
      let o='';
      for(let i=0;i<9;i++){
        const fx=rng()*W, fy=hy+H*0.1+rng()*(H-hy-H*0.14);
        o+=`<path d="M${paNum(fx)},${paNum(fy)} l0,-7" stroke="${pMix(near,'#5a7a4a',0.5)}" stroke-width=".8"/><circle cx="${paNum(fx)}" cy="${paNum(fy-8)}" r="${paNum(1.4+rng()*1.2)}" fill="${['#e8c86a','#d88a9a','#e8e8e0'][Math.floor(rng()*3)]}" opacity=".8"/>`;
      }
      L.near.push(o);
    },
    geese(){
      const gy=H*(0.12+rng()*0.16), gx=W*(0.2+rng()*0.4), n=5+Math.floor(rng()*4);
      let o='';
      for(let i=0;i<n;i++){
        const k=Math.ceil(i/2), sideg=i%2?1:-1;
        const px=gx+sideg*k*16+k*3, py=gy+k*9, sc=1-k*0.06;
        o+=`<path d="M${paNum(px-5*sc)},${paNum(py)} Q${paNum(px)},${paNum(py-4*sc)} ${paNum(px+5*sc)},${paNum(py)}" stroke="${pMix(ink,T.sky[0],0.25)}" stroke-width="${paNum(1.7*sc)}" fill="none" stroke-linecap="round"/>`;
      }
      L.cel.push(o);
    },
    bird(){
      const bx=W*(0.24+rng()*0.5), by=H*(0.16+rng()*0.2);
      L.cel.push(`<path d="M${paNum(bx-6)},${paNum(by)} Q${paNum(bx)},${paNum(by-5)} ${paNum(bx+6)},${paNum(by)}" stroke="${pMix(ink,T.sky[0],0.2)}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`);
    },
    birds(){
      let o='';
      for(let i=0;i<6;i++){
        const bx=W*(0.14+rng()*0.66), by=H*(0.1+rng()*0.26), sc=0.6+rng()*0.8;
        o+=`<path d="M${paNum(bx-5*sc)},${paNum(by)} Q${paNum(bx)},${paNum(by-4*sc)} ${paNum(bx+5*sc)},${paNum(by)}" stroke="${pMix(ink,T.sky[0],0.22)}" stroke-width="${paNum(1.5*sc)}" fill="none" stroke-linecap="round"/>`;
      }
      L.cel.push(o);
    },
    crow(){
      const cx2=W*(0.24+rng()*0.5), cy2=H*(0.3+rng()*0.2);
      L.mid.push(`<ellipse cx="${paNum(cx2)}" cy="${paNum(cy2)}" rx="4.6" ry="2.8" fill="${ink}"/><circle cx="${paNum(cx2+3.6)}" cy="${paNum(cy2-2.2)}" r="1.9" fill="${ink}"/><path d="M${paNum(cx2+5.2)},${paNum(cy2-2.2)} l3.4,.8 l-3.4,.8 Z" fill="${ink}"/><path d="M${paNum(cx2-4)},${paNum(cy2)} l-4,1.6" stroke="${ink}" stroke-width="1.4"/>`);
    },
    horse(){ L.near.push(paHorse(W*(0.3+rng()*0.4), H*0.97, W*0.3, ink, false)); },
    gull(){
      for(let i=0;i<3;i++){
        const gx=W*(0.2+rng()*0.6), gy=hy+H*(0.02+rng()*0.1);
        L.water.push(`<path d="M${paNum(gx-4)},${paNum(gy)} Q${paNum(gx)},${paNum(gy-3.4)} ${paNum(gx+4)},${paNum(gy)}" stroke="${pMix(T.light,T.water[0],0.2)}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`);
      }
    },
    figure(){ L.near.push(figGroup(W*(0.34+rng()*0.3), H*0.965, H*0.225*heroK, 'figure')); },
    figuresit(){ L.near.push(figGroup(W*(0.34+rng()*0.3), H*0.965, H*0.175*heroK, 'figuresit')); },
    figurestaff(){ L.near.push(figGroup(W*(0.3+rng()*0.36), H*0.965, H*0.225*heroK, 'figurestaff')); },
    figuredrink(){ L.near.push(figGroup(W*(0.32+rng()*0.3), H*0.965, H*0.235*heroK, 'figuredrink')); },
    figurepair(){ L.near.push(figGroup(W*0.5, H*0.965, H*0.205*heroK, 'figurepair')); },
    monk(){ L.near.push(figGroup(W*(0.36+rng()*0.26), H*0.965, H*0.19*heroK, 'monk')); },
    soldier(){ L.near.push(figGroup(W*(0.3+rng()*0.36), H*0.965, H*0.225*heroK, 'soldier')); },
    figureride(){ L.near.push(`<ellipse cx="${paNum(W*0.48)}" cy="${paNum(H*0.955)}" rx="${paNum(W*0.19*heroK)}" ry="${paNum(H*0.014)}" fill="${ink}" opacity=".28"/>`+paHorse(W*(0.32+rng()*0.32), H*0.95, W*0.32*heroK, ink, true)); },
    figuredonkey(){ L.near.push(`<ellipse cx="${paNum(W*0.48)}" cy="${paNum(H*0.96)}" rx="${paNum(W*0.16*heroK)}" ry="${paNum(H*0.012)}" fill="${ink}" opacity=".28"/>`+paHorse(W*(0.32+rng()*0.32), H*0.955, W*0.26*heroK, ink, true)); },
    figureboat(){ P._boat(true); },
    boat(){ P._boat(false); },
    _boat(withMan){
      const bx=W*(0.3+rng()*0.4), by=hy+H*(0.1+rng()*0.14), bw=W*0.24;
      L.water.push(`<path d="M${paNum(bx-bw/2)},${paNum(by-4)} Q${paNum(bx)},${paNum(by+bw*0.12)} ${paNum(bx+bw/2)},${paNum(by-6)} L${paNum(bx+bw*0.36)},${paNum(by)} Q${paNum(bx)},${paNum(by+bw*0.07)} ${paNum(bx-bw*0.36)},${paNum(by)} Z" fill="${ink}"/>`,
        `<ellipse cx="${paNum(bx)}" cy="${paNum(by+7)}" rx="${paNum(bw*0.4)}" ry="2" fill="${ink}" opacity=".28"/>`);
      if(withMan) L.water.push(paFigure(bx-bw*0.1, by-3, bw*0.42, 'figuresit', ink, rng),
        `<path d="M${paNum(bx+bw*0.24)},${paNum(by-bw*0.34)} L${paNum(bx+bw*0.5)},${paNum(by+6)}" stroke="${ink}" stroke-width="1.6"/>`);
    },
    sailboat(){
      const bx=W*(0.34+rng()*0.32), by=hy+H*(0.06+rng()*0.1), sc=W*0.14*(0.8+rng()*0.5);
      L.water.push(`<path d="M${paNum(bx-sc*0.6)},${paNum(by)} Q${paNum(bx)},${paNum(by+sc*0.24)} ${paNum(bx+sc*0.6)},${paNum(by-sc*0.06)} L${paNum(bx+sc*0.44)},${paNum(by+sc*0.1)} Q${paNum(bx)},${paNum(by+sc*0.18)} ${paNum(bx-sc*0.44)},${paNum(by+sc*0.08)} Z" fill="${ink}"/>`,
        `<path d="M${paNum(bx)},${paNum(by)} L${paNum(bx)},${paNum(by-sc*1.3)}" stroke="${ink}" stroke-width="${paNum(sc*0.05)}"/>`,
        `<path d="M${paNum(bx+sc*0.04)},${paNum(by-sc*1.26)} C${paNum(bx+sc*0.5)},${paNum(by-sc*0.9)} ${paNum(bx+sc*0.46)},${paNum(by-sc*0.4)} ${paNum(bx+sc*0.06)},${paNum(by-sc*0.12)} Z" fill="${pMix(ink,T.light,0.18)}"/>`,
        `<path d="M${paNum(bx+sc*0.07)},${paNum(by-sc*1.02)} h${paNum(sc*0.32)} M${paNum(bx+sc*0.07)},${paNum(by-sc*0.76)} h${paNum(sc*0.36)} M${paNum(bx+sc*0.07)},${paNum(by-sc*0.5)} h${paNum(sc*0.3)}" stroke="${ink}" stroke-width="${paNum(sc*0.02)}" opacity=".6"/>`,
        `<ellipse cx="${paNum(bx)}" cy="${paNum(by+sc*0.22)}" rx="${paNum(sc*0.5)}" ry="1.6" fill="${ink}" opacity=".25"/>`);
    },
    wineset(){
      const wx=W*0.72, wy=H*0.94, s=H*0.09;
      L.fg.push(`<ellipse cx="${paNum(wx)}" cy="${paNum(wy+2)}" rx="${paNum(s*1.4)}" ry="${paNum(s*0.16)}" fill="${ink}" opacity=".4"/>`,
        `<path d="M${paNum(wx-s*0.5)},${paNum(wy)} C${paNum(wx-s*0.62)},${paNum(wy-s*0.5)} ${paNum(wx-s*0.4)},${paNum(wy-s*0.72)} ${paNum(wx-s*0.24)},${paNum(wy-s*0.8)} L${paNum(wx-s*0.28)},${paNum(wy-s*1.05)} L${paNum(wx-s*0.06)},${paNum(wy-s*1.05)} L${paNum(wx-s*0.1)},${paNum(wy-s*0.8)} C${paNum(wx+s*0.08)},${paNum(wy-s*0.72)} ${paNum(wx+s*0.28)},${paNum(wy-s*0.5)} ${paNum(wx+s*0.18)},${paNum(wy)} Z" fill="${ink}"/>`,
        `<path d="M${paNum(wx-s*0.5)},${paNum(wy-s*0.6)} q${paNum(-s*0.3)},${paNum(-s*0.1)} ${paNum(-s*0.34)},${paNum(-s*0.4)}" stroke="${ink}" stroke-width="${paNum(s*0.09)}" fill="none"/>`,
        `<path d="M${paNum(wx+s*0.44)},${paNum(wy)} l${paNum(s*0.09)},${paNum(-s*0.34)} q${paNum(s*0.15)},${paNum(-s*0.06)} ${paNum(s*0.3)},0 l${paNum(s*0.09)},${paNum(s*0.34)} Z" fill="${ink}"/>`,
        `<ellipse cx="${paNum(wx-s*0.17)}" cy="${paNum(wy-s*1.05)}" rx="${paNum(s*0.12)}" ry="${paNum(s*0.035)}" fill="${T.light}" opacity=".6"/>`);
    },
    sword(){
      const sx=W*0.78, sy=H*0.97, len=H*0.3, ang=-64*Math.PI/180;
      const dx=Math.cos(ang), dy=Math.sin(ang);
      const tipx=sx+dx*len, tipy=sy+dy*len;
      L.fg.push(`<path d="M${paNum(sx)},${paNum(sy)} L${paNum(tipx)},${paNum(tipy)}" stroke="${pMix(T.light,'#b8c8d8',0.5)}" stroke-width="${paNum(len*0.035)}" stroke-linecap="round"/>`,
        `<path d="M${paNum(sx)},${paNum(sy)} L${paNum(tipx)},${paNum(tipy)}" stroke="${T.light}" stroke-width="${paNum(len*0.012)}" stroke-linecap="round" opacity=".9"/>`,
        `<path d="M${paNum(sx-dy*len*0.05)},${paNum(sy+dx*len*0.05)} L${paNum(sx+dy*len*0.05)},${paNum(sy-dx*len*0.05)}" stroke="${ink}" stroke-width="${paNum(len*0.03)}" stroke-linecap="round"/>`,
        `<path d="M${paNum(sx)},${paNum(sy)} l${paNum(-dx*len*0.1)},${paNum(-dy*len*0.1)}" stroke="${ink}" stroke-width="${paNum(len*0.028)}" stroke-linecap="round"/>`,
        `<circle cx="${paNum(sx-dx*len*0.12)}" cy="${paNum(sy-dy*len*0.12)}" r="${paNum(len*0.02)}" fill="#c23b2e"/>`);
    },
    zither(){
      const zx=W*0.5, zy=H*0.93, zw=W*0.44;
      L.fg.push(`<path d="M${paNum(zx-zw/2)},${paNum(zy)} L${paNum(zx+zw/2)},${paNum(zy-zw*0.06)} L${paNum(zx+zw/2)},${paNum(zy)} L${paNum(zx-zw/2)},${paNum(zy+zw*0.05)} Z" fill="${ink}"/>`,
        Array.from({length:5},(_,i)=>`<path d="M${paNum(zx-zw*0.44)},${paNum(zy+zw*0.028-i*1.7)} L${paNum(zx+zw*0.44)},${paNum(zy-zw*0.052-i*1.7)}" stroke="${pMix(T.light,'#c8b890',0.3)}" stroke-width=".7" opacity=".8"/>`).join(''));
    },
    lantern(){
      const lx=W*(0.62+rng()*0.2), ly=H*(0.4+rng()*0.2), lr=H*0.035;
      L.near.push(`<circle cx="${paNum(lx)}" cy="${paNum(ly)}" r="${paNum(lr*3.2)}" fill="url(#la${uid})"/>`,
        `<path d="M${paNum(lx)},${paNum(ly-lr*2.4)} L${paNum(lx)},${paNum(ly-lr*1.3)}" stroke="${ink}" stroke-width="1.4"/>`,
        `<ellipse cx="${paNum(lx)}" cy="${paNum(ly)}" rx="${paNum(lr*0.9)}" ry="${paNum(lr)}" fill="#d86038"/>`,
        `<rect x="${paNum(lx-lr*0.5)}" y="${paNum(ly-lr*1.3)}" width="${paNum(lr)}" height="${paNum(lr*0.3)}" fill="${ink}"/>`,
        `<rect x="${paNum(lx-lr*0.5)}" y="${paNum(ly+lr)}" width="${paNum(lr)}" height="${paNum(lr*0.28)}" fill="${ink}"/>`,
        `<path d="M${paNum(lx)},${paNum(ly+lr*1.3)} l0,${paNum(lr*0.9)}" stroke="#c8a040" stroke-width="1"/>`);
    },
    candle(){
      const cx2=W*(0.56+rng()*0.2), cy2=H*0.62;
      L.near.push(`<circle cx="${paNum(cx2)}" cy="${paNum(cy2-8)}" r="26" fill="url(#la${uid})"/>`,
        `<rect x="${paNum(cx2-2.4)}" y="${paNum(cy2)}" width="4.8" height="16" fill="${pMix(T.light,'#c09a60',0.4)}"/>`,
        `<path d="M${paNum(cx2)},${paNum(cy2-9)} q3.4,5 0,9 q-3.4,-4 0,-9 Z" fill="#ffca60"/>`);
    },
    belltower(){
      const bx=W*(0.3+rng()*0.4), by=hy+H*0.02, bw=W*0.18;
      L.mid.push(`<path d="M${paNum(bx-bw*0.3)},${by} L${paNum(bx-bw*0.3)},${paNum(by-H*0.08)} M${paNum(bx+bw*0.3)},${by} L${paNum(bx+bw*0.3)},${paNum(by-H*0.08)}" stroke="${pMix(mid,ink,0.5)}" stroke-width="2.4"/>`,
        paRoof(bx,by-H*0.085,bw*1.15,H*0.045,pMix(mid,ink,0.6)),
        `<path d="M${paNum(bx)},${paNum(by-H*0.075)} l0,${paNum(H*0.012)} m${paNum(-bw*0.09)},0 q${paNum(bw*0.09)},${paNum(H*0.008)} ${paNum(bw*0.18)},0 l${paNum(-bw*0.03)},${paNum(H*0.028)} q${paNum(-bw*0.06)},${paNum(H*0.01)} ${paNum(-bw*0.12)},0 Z" fill="${pMix(mid,ink,0.45)}"/>`);
      for(let i=1;i<=3;i++) L.mid.push(`<path d="M${paNum(bx+bw*0.3+i*9)},${paNum(by-H*0.05)} a${paNum(i*8)},${paNum(i*8)} 0 0 1 0,${paNum(H*0.001+i*4)}" stroke="${PA_MOOD.quiet.acc}" stroke-width="1" fill="none" opacity="${paNum(0.5-i*0.12)}"/>`);
    },
    beacon(){
      const bx=W*(0.66+rng()*0.2), by=hy+H*0.01, bw=Math.max(W*0.05,H*0.055);
      L.mid.push(`<path d="M${paNum(bx-bw/2)},${by} L${paNum(bx-bw*0.36)},${paNum(by-H*0.13)} L${paNum(bx+bw*0.36)},${paNum(by-H*0.13)} L${paNum(bx+bw/2)},${by} Z" fill="${pMix(mid,ink,0.4)}"/>`,
        `<rect x="${paNum(bx-bw*0.44)}" y="${paNum(by-H*0.145)}" width="${paNum(bw*0.88)}" height="${paNum(H*0.016)}" fill="${pMix(mid,ink,0.55)}"/>`);
      const smk=pMix('#b08868',T.sky[2],0.45);
      let sx2=bx, sy2=by-H*0.15;
      for(let i=0;i<6;i++){
        const rr=bw*(0.22+i*0.13);
        L.mid.push(`<circle cx="${paNum(sx2)}" cy="${paNum(sy2)}" r="${paNum(rr)}" fill="${smk}" opacity="${paNum(0.4-i*0.05)}"/>`);
        sx2+=(rng()*2-1)*bw*0.22+bw*0.08; sy2-=rr*1.5;
      }
      L.mid.push(`<ellipse cx="${paNum(bx)}" cy="${paNum(by-H*0.152)}" rx="${paNum(bw*0.3)}" ry="${paNum(bw*0.18)}" fill="#e86a30" opacity=".95"/>`,
        `<ellipse cx="${paNum(bx)}" cy="${paNum(by-H*0.158)}" rx="${paNum(bw*0.16)}" ry="${paNum(bw*0.1)}" fill="#ffc060" opacity=".95"/>`);
    },
    banner(){
      const bx=W*(0.24+rng()*0.4), by=H*0.97, bh=H*0.34;
      L.near.push(`<path d="M${paNum(bx)},${paNum(by)} L${paNum(bx)},${paNum(by-bh)}" stroke="${ink}" stroke-width="2.6"/>`,
        `<path d="M${paNum(bx+1)},${paNum(by-bh)} C${paNum(bx+bh*0.2)},${paNum(by-bh*1.02)} ${paNum(bx+bh*0.26)},${paNum(by-bh*0.9)} ${paNum(bx+bh*0.4)},${paNum(by-bh*0.94)} L${paNum(bx+bh*0.34)},${paNum(by-bh*0.78)} C${paNum(bx+bh*0.2)},${paNum(by-bh*0.76)} ${paNum(bx+bh*0.14)},${paNum(by-bh*0.84)} ${paNum(bx+1)},${paNum(by-bh*0.8)} Z" fill="#a03024"/>`);
    },
  };
  for(const m of motifs){ if(P[m]) P[m](); }
  if(desc.fg && P[desc.fg] && !motifs.includes(desc.fg)) P[desc.fg]();

  /* 无天体的夜给点星光 */
  if(!hasCel && (desc.t==='night') && !has('stars') && !has('milkyway')){
    for(let i=0;i<8;i++) L.sky.push(`<circle cx="${paNum(rng()*W)}" cy="${paNum(rng()*hy*0.6)}" r="${paNum(0.5+rng())}" fill="${T.cel}" opacity="${paNum(0.25+rng()*0.4)}"/>`);
  }
  /* 月光水路 */
  if(hasCel && hasWater && (has('moon')||has('crescent')||has('setsun')||has('sun'))){
    L.water.push(`<path d="M${paNum(celX-celR*0.85)},${paNum(hy+3)} L${paNum(celX+celR*0.85)},${paNum(hy+3)} L${paNum(celX+celR*2.4)},${H} L${paNum(celX-celR*2.4)},${H} Z" fill="url(#mp${uid})" opacity=".6"/>`);
    for(let i=0;i<5;i++){
      const wy2=hy+H*0.05+i*H*0.055, ww2=celR*(1+i*0.5);
      L.water.push(`<path d="M${paNum(celX-ww2/2+(rng()*2-1)*celR*0.4)},${paNum(wy2)} h${paNum(ww2)}" stroke="${T.cel}" stroke-width="${paNum(1.2+i*0.4)}" opacity="${paNum(0.4-i*0.055)}" stroke-linecap="round"/>`);
    }
  }

  /* 天候覆盖层 */
  const WX={
    snow(){ let o=''; for(let i=0;i<46;i++){ o+=`<circle cx="${paNum(rng()*W)}" cy="${paNum(rng()*H)}" r="${paNum(0.7+rng()*1.9)}" fill="#f0f4f8" opacity="${paNum(0.35+rng()*0.5)}"/>`; } L.wx.push(o);
      L.wx.push(`<rect x="0" y="${paNum(H*0.9)}" width="${W}" height="${paNum(H*0.1)}" fill="#e8eef2" opacity=".14"/>`); },
    rain(){ let o=''; for(let i=0;i<34;i++){ const rx2=rng()*W, ry2=rng()*H; o+=`<path d="M${paNum(rx2)},${paNum(ry2)} l${paNum(-2.2)},${paNum(9+rng()*8)}" stroke="${pMix(T.light,T.sky[1],0.5)}" stroke-width=".8" opacity="${paNum(0.2+rng()*0.3)}"/>`; } L.wx.push(o); },
    mist(){ for(let i=0;i<3;i++){ const my=H*(0.42+i*0.16+rng()*0.06); L.wx.push(`<ellipse cx="${paNum(W*(0.3+rng()*0.4))}" cy="${paNum(my)}" rx="${paNum(W*0.62)}" ry="${paNum(H*0.035)}" fill="${pMix(T.sky[2],T.light,0.35)}" opacity="${paNum(0.2+rng()*0.14)}"/>`); } },
    wind(){ for(let i=0;i<4;i++){ const wy2=H*(0.24+rng()*0.5); L.wx.push(`<path d="M${paNum(-10)},${paNum(wy2)} C${paNum(W*0.3)},${paNum(wy2-14-rng()*10)} ${paNum(W*0.6)},${paNum(wy2+10)} ${paNum(W+10)},${paNum(wy2-8-rng()*12)}" stroke="${pMix(T.light,T.sky[2],0.5)}" stroke-width="1" fill="none" opacity="${paNum(0.2+rng()*0.16)}"/>`); } },
    frost(){ for(let i=0;i<12;i++){ const fx2=rng()*W, fy2=H*0.7+rng()*H*0.28; L.wx.push(`<path d="M${paNum(fx2-2.4)},${paNum(fy2)} h4.8 M${paNum(fx2)},${paNum(fy2-2.4)} v4.8" stroke="#d8e8f0" stroke-width=".7" opacity="${paNum(0.4+rng()*0.4)}"/>`); }
      L.wx.push(`<rect x="0" y="${paNum(H*0.8)}" width="${W}" height="${paNum(H*0.2)}" fill="#cfe0ec" opacity=".1"/>`); },
    petals(){ let o=''; for(let i=0;i<20;i++){ const px2=rng()*W, py2=rng()*H, rot=rng()*360; o+=`<ellipse cx="${paNum(px2)}" cy="${paNum(py2)}" rx="2.6" ry="1.3" transform="rotate(${paNum(rot)} ${paNum(px2)} ${paNum(py2)})" fill="#e8aab8" opacity="${paNum(0.4+rng()*0.5)}"/>`; } L.wx.push(o); },
    leaves(){ let o=''; for(let i=0;i<16;i++){ const px2=rng()*W, py2=rng()*H, rot=rng()*360; o+=`<ellipse cx="${paNum(px2)}" cy="${paNum(py2)}" rx="3" ry="1.4" transform="rotate(${paNum(rot)} ${paNum(px2)} ${paNum(py2)})" fill="#c08a40" opacity="${paNum(0.35+rng()*0.45)}"/>`; } L.wx.push(o); },
  };
  if(desc.w && WX[desc.w]) WX[desc.w]();

  /* 室内窗景 */
  let windowFrame='';
  if(has('window')){
    const fw=W*0.09;
    windowFrame=`<path d="M0,0 H${W} V${H} H0 Z M${paNum(fw)},${paNum(fw*1.4)} H${paNum(W-fw)} V${paNum(H-fw*1.8)} H${paNum(fw)} Z" fill-rule="evenodd" fill="${pMix(ink,'#241610',0.5)}"/>`+
      `<path d="M${paNum(fw)},${paNum(H*0.38)} H${paNum(W-fw)} M${paNum(W*0.5)},${paNum(fw*1.4)} V${paNum(H-fw*1.8)}" stroke="${pMix(ink,'#3a281c',0.4)}" stroke-width="5" opacity=".9"/>`+
      `<rect x="${paNum(fw*0.55)}" y="${paNum(fw*0.9)}" width="${paNum(W-fw*1.1)}" height="${paNum(H-fw*0.9-fw*1.2)}" fill="none" stroke="${pMix('#6a4a2a','#3a281c',0.3)}" stroke-width="${paNum(fw*0.5)}"/>`;
  }

  /* 诗人淡彩 & 情绪水洗 & 五行微调 */
  const washes=[];
  if(MO.wash) washes.push(`<rect width="${W}" height="${H}" fill="${MO.wash}" opacity="${MO.washOp}"/>`);
  if(PG) washes.push(`<rect width="${W}" height="${H}" fill="${PG.wash}" opacity="${PG.op}"/>`);
  if(opt.color && PA_WUXING[opt.color]) washes.push(`<rect width="${W}" height="${H}" fill="${PA_WUXING[opt.color]}" opacity="0.035"/>`);

  const defs=`<defs>
  <linearGradient id="sk${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.sky[0]}"/><stop offset=".55" stop-color="${T.sky[1]}"/><stop offset="1" stop-color="${T.sky[2]}"/></linearGradient>
  <linearGradient id="gd${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pMix(T.sky[2],mid,0.5)}"/><stop offset="1" stop-color="${near}"/></linearGradient>
  <linearGradient id="wt${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pMix(T.water[1],T.sky[2],0.4)}"/><stop offset="1" stop-color="${T.water[0]}"/></linearGradient>
  <radialGradient id="ha${uid}"><stop offset="0" stop-color="${T.cel}" stop-opacity=".34"/><stop offset=".5" stop-color="${T.cel}" stop-opacity=".12"/><stop offset="1" stop-color="${T.cel}" stop-opacity="0"/></radialGradient>
  <linearGradient id="mp${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.cel}" stop-opacity=".5"/><stop offset="1" stop-color="${T.cel}" stop-opacity=".04"/></linearGradient>
  <linearGradient id="fa${uid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${T.light}" stop-opacity=".08"/><stop offset=".5" stop-color="${T.light}" stop-opacity=".5"/><stop offset="1" stop-color="${T.light}" stop-opacity=".08"/></linearGradient>
  <linearGradient id="mw${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.cel}" stop-opacity="0"/><stop offset=".5" stop-color="${T.cel}" stop-opacity=".16"/><stop offset="1" stop-color="${T.cel}" stop-opacity="0"/></linearGradient>
  <linearGradient id="dg${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.cel}" stop-opacity="0"/><stop offset="1" stop-color="${pMix(T.cel,'#ff9a50',0.4)}" stop-opacity=".4"/></linearGradient>
  <radialGradient id="la${uid}"><stop offset="0" stop-color="#ffb050" stop-opacity=".5"/><stop offset="1" stop-color="#ffb050" stop-opacity="0"/></radialGradient>
  <radialGradient id="fh${uid}"><stop offset="0" stop-color="${T.light}" stop-opacity=".13"/><stop offset=".7" stop-color="${T.light}" stop-opacity=".045"/><stop offset="1" stop-color="${T.light}" stop-opacity="0"/></radialGradient>
  <radialGradient id="vg${uid}" cx=".5" cy=".42" r=".8"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity=".26"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
  <filter id="gr${uid}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0.95 0 0 0 0 0.9 0 0 0 0 0.8 0 0 0 .05 0"/><feComposite operator="over" in2="SourceGraphic"/></filter>
  </defs>`;
  const grain=opt.noGrain?'':`<rect width="${W}" height="${H}" filter="url(#gr${uid})" opacity=".5" fill="none"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${defs}
<g>${L.sky.join('')}${L.cel.join('')}</g>
<g>${L.far.join('')}</g>
<g>${L.mid.join('')}</g>
<g>${L.water.join('')}</g>
<g>${L.near.join('')}</g>
<g>${L.fg.join('')}</g>
<g>${L.wx.join('')}</g>
${washes.join('')}
${windowFrame}
<rect width="${W}" height="${H}" fill="url(#vg${uid})"/>
${grain}</svg>`;
}

/* ---------- 缓存与对外接口 ---------- */
const _artCache=new Map();
function svgURL(svg){ return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg).replace(/%20/g,' '); }
function verseArt(poet, verse, color){
  const key='v|'+poet+'|'+verse+'|'+(color||'');
  if(!_artCache.has(key)){
    if(_artCache.size>900) _artCache.clear();
    _artCache.set(key, svgURL(sceneSVG(sceneOf(verse), {W:300,H:420,poet,color,seed:poet+verse})));
  }
  return _artCache.get(key);
}
function poemArt(poet, title){
  const key='p|'+poet+'|'+title;
  if(!_artCache.has(key)){
    let verse='', pc=(typeof config!=='undefined'&&config[poet])||null;
    if(pc){ const pm=pc.poems.find(p=>p.title===title); if(pm&&pm.lines.length){
      const best=pm.lines.find(l=>sceneOf(l.verse).fg)||pm.lines[0]; verse=best.verse; } }
    _artCache.set(key, svgURL(sceneSVG(sceneOf(verse||title), {W:600,H:400,poet,seed:poet+title,noGrain:false})));
  }
  return _artCache.get(key);
}

/* ---------- 诗人立绘（程序化手绘） ---------- */
const HERO_SCENE={
  李白:  {t:'night', w:'petals', m:['moon','stars','peaks','river','figuredrink'], fg:'sword', mood:'bold'},
  杜甫:  {t:'dusk',  w:'leaves', m:['cloudband','mountains','hut','baretree','figurestaff'], fg:null, mood:'sad'},
  王维:  {t:'day',   w:'mist',   m:['mountains','stream','bamboo','figuresit'], fg:null, mood:'zen'},
  白居易:{t:'day',   w:'petals', m:['cloudband','lake','willow','boat','figure'], fg:null, mood:'joy'},
  贾岛:  {t:'night', w:'frost',  m:['crescent','peaks','baretree','figuredonkey'], fg:'lantern', mood:'cold'},
  高适:  {t:'dusk',  w:'snow',   m:['setsun','dunes','watchtower','geese','soldier'], fg:'banner', mood:'war'},
};
function heroArtGen(poet){
  const key='h|'+poet;
  if(!_artCache.has(key)){
    const desc=HERO_SCENE[poet]||{t:'day',w:null,m:['mountains','figure'],fg:null,mood:'quiet'};
    _artCache.set(key, svgURL(sceneSVG(desc,{W:480,H:640,poet,seed:'hero'+poet,heroMode:true})));
  }
  return _artCache.get(key);
}

/* ---------- 页面背景（程序化全景） ---------- */
const PAGE_SCENE={
  home:  {t:'night', w:null,   m:['moon','milkyway','peaks','river','sailboat','blossom'], fg:null, mood:'quiet'},
  hero:  {t:'dawn',  w:'mist', m:['dawnglow','peaks','pine'], fg:null, mood:'bold'},
  deck:  {t:'dusk',  w:'petals',m:['cloudband','lake','pavilion','willow'], fg:null, mood:'quiet'},
  battle:{t:'dusk',  w:'wind', m:['setsun','cloudband','mountains','river','beacon'], fg:null, mood:'war'},
  online:{t:'night', w:null,   m:['milkyway','stars','mountains','lake'], fg:null, mood:'quiet'},
  codex: {t:'day',   w:'mist', m:['cloudband','mountains','temple','stream'], fg:null, mood:'zen'},
  forge: {t:'night', w:null,   m:['crescent','village','hut','bamboo','lantern'], fg:null, mood:'quiet'},
  guide: {t:'dawn',  w:null,   m:['dawnglow','mountains','bridge','river','willow'], fg:null, mood:'joy'},
};
function pageBg(id){
  const key='bg|'+id;
  if(!_artCache.has(key)){
    const desc=PAGE_SCENE[id]||PAGE_SCENE.home;
    _artCache.set(key, svgURL(sceneSVG(desc,{W:1600,H:900,seed:'bg'+id,noGrain:true})));
  }
  return _artCache.get(key);
}
