import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {sha256Buffer,sha256File} from './source-data.mjs';

export const CANVAS=Object.freeze({
  trim:Object.freeze({width:2080,height:2880}),
  bleed:Object.freeze({width:2272,height:3072,pixels:96}),
  scroll:Object.freeze({width:8320,height:2880}),
  safe:Object.freeze({pixels:104}),
  web:Object.freeze({width:650,height:900}),
});

export const LAYOUT=Object.freeze({
  identity:Object.freeze({x:200,y:200,w:1872,h:310}),
  version:Object.freeze({x:212,y:210,w:260,h:280}),
  title:Object.freeze({x:500,y:214,w:1190,h:132}),
  sequence:Object.freeze({x:900,y:382,w:790,h:82}),
  color:Object.freeze({x:1725,y:220,w:325,h:260}),
  verse:Object.freeze({x:238,y:1365,w:1796,h:265}),
  infoBand:Object.freeze({x:0,y:1640,w:2272,h:1432}),
  effect:Object.freeze({x:200,y:1735,w:1870,h:425}),
  accept:Object.freeze({x:1210,y:1735,w:860,h:150}),
  full:Object.freeze({x:200,y:2160,w:1870,h:260}),
  resonance:Object.freeze({x:200,y:2432,w:1870,h:156}),
  passive:Object.freeze({x:200,y:2600,w:1870,h:175}),
  production:Object.freeze({x:200,y:2790,w:1870,h:82}),
});

const DEFAULT_NODE_MODULES='C:/Users/32647/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules';
const DEFAULT_FONTS=Object.freeze({
  sans:'C:/Windows/Fonts/msyh.ttc',
  sansBold:'C:/Windows/Fonts/msyhbd.ttc',
  serif:'C:/Windows/Fonts/simsun.ttc',
});
let sharpPromise;
let canvasPromise;

function importSpecifier(value){
  if(value==='sharp') return value;
  if(/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return value;
  return pathToFileURL(path.resolve(value)).href;
}

export async function loadSharp(){
  if(!sharpPromise){
    sharpPromise=(async()=>{
      const candidates=[];
      if(process.env.POEMFIGHT_SHARP_MODULE) candidates.push(process.env.POEMFIGHT_SHARP_MODULE);
      candidates.push('sharp',`${DEFAULT_NODE_MODULES}/sharp/dist/index.mjs`);
      const errors=[];
      for(const candidate of candidates){
        try{
          const sharp=(await import(importSpecifier(candidate))).default;
          sharp.cache(false);
          sharp.concurrency(1);
          return sharp;
        }catch(error){ errors.push(`${candidate}: ${error.code||error.message}`); }
      }
      throw new Error(`无法加载 Sharp：${errors.join(' | ')}`);
    })();
  }
  return sharpPromise;
}

async function loadCanvas(){
  if(!canvasPromise){
    canvasPromise=(async()=>{
      const candidate=process.env.POEMFIGHT_CANVAS_MODULE||`${DEFAULT_NODE_MODULES}/@napi-rs/canvas/index.js`;
      return import(importSpecifier(candidate));
    })();
  }
  return canvasPromise;
}

export async function loadFonts(){
  const files={
    sans:process.env.POEMFIGHT_FONT_SANS||DEFAULT_FONTS.sans,
    sansBold:process.env.POEMFIGHT_FONT_SANS_BOLD||DEFAULT_FONTS.sansBold,
    serif:process.env.POEMFIGHT_FONT_SERIF||DEFAULT_FONTS.serif,
  };
  for(const [name,filename] of Object.entries(files)){
    try{ await fs.access(filename); }
    catch{ throw new Error(`缺少 ${name} 字体：${filename}。可用 POEMFIGHT_FONT_* 环境变量指定。`); }
  }
  const canvas=await loadCanvas();
  canvas.GlobalFonts.registerFromPath(files.sans,'PoemCardSans');
  canvas.GlobalFonts.registerFromPath(files.sansBold,'PoemCardSansBold');
  canvas.GlobalFonts.registerFromPath(files.serif,'PoemCardSerif');
  return {
    files,
    hashes:Object.fromEntries(await Promise.all(Object.entries(files).map(async([key,filename])=>[key,await sha256File(filename)]))),
    families:{sans:'PoemCardSans',sansBold:'PoemCardSansBold',serif:'PoemCardSerif'},
    pangoFamilies:{sans:'Microsoft YaHei',sansBold:'Microsoft YaHei',serif:'SimSun'},
  };
}

export async function loadUiTokens(projectRoot){
  const uiRoot=path.join(projectRoot,'assets','ui-5.18');
  const bytes=await fs.readFile(path.join(uiRoot,'tokens.json'));
  const tokens=JSON.parse(bytes);
  if(tokens.schema!=='poemfight-ui-tokens/5.18') throw new Error(`UI token schema 错误：${tokens.schema}`);
  const requiredEffects=['attack','defense','draw','pierce','mend','seek','chainatk','shred'];
  const exactLabels={attack:'攻击',defense:'护甲',draw:'抽',pierce:'破军',mend:'归卷',seek:'寻句',chainatk:'势',shred:'裂甲'};
  for(const type of requiredEffects){
    if(tokens.effects?.[type]?.label!==exactLabels[type]) throw new Error(`UI token ${type} 必须使用 5.12 FX_META 关键词 ${exactLabels[type]}`);
  }
  for(const color of ['金','木','水','火','土']) if(!tokens.wuxing?.[color]) throw new Error(`UI token 缺少五行 ${color}`);
  return {tokens,uiRoot,sha256:sha256Buffer(bytes)};
}

function xmlEscape(value){
  return String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
}

function createMeasureContext(){
  return loadCanvas().then(canvas=>canvas.createCanvas(16,16).getContext('2d'));
}

function graphemes(value){ return Array.from(String(value)); }
const NO_LINE_START=new Set(Array.from('，。！？；：、〉》」』】》）〕〗”’'));
const NO_LINE_END=new Set(Array.from('〈《「『【〈（〔〖“‘'));

function textWidth(context,text,family,size,bold=false){
  context.font=`${bold?'700':'400'} ${size}px ${family}`;
  return context.measureText(text).width;
}

const PROTECTED_TERM=/(?:攻击|护甲|破军|归卷|寻句|裂甲|势|抽)\s*[0-9０-９]+/g;
function breaksProtectedTerm(left,right){
  const joined=left+right;
  const boundary=left.length;
  PROTECTED_TERM.lastIndex=0;
  for(const match of joined.matchAll(PROTECTED_TERM)){
    if(match.index<boundary&&match.index+match[0].length>boundary) return true;
  }
  return false;
}

function balanceTwoLines(context,lines,{family,size,bold,maxWidth}){
  if(lines.length!==2) return lines;
  const chars=graphemes(lines.join(''));
  let best=null;
  for(let index=1;index<chars.length;index+=1){
    const left=chars.slice(0,index).join('');
    const right=chars.slice(index).join('');
    if(NO_LINE_END.has(left.at(-1))||NO_LINE_START.has(right.at(0))||/^\s/u.test(right)||/\s$/u.test(left)) continue;
    if(breaksProtectedTerm(left,right)) continue;
    const leftWidth=textWidth(context,left,family,size,bold);
    const rightWidth=textWidth(context,right,family,size,bold);
    if(leftWidth>maxWidth||rightWidth>maxWidth) continue;
    const score=Math.abs(leftWidth-rightWidth);
    if(!best||score<best.score) best={lines:[left,right],score};
  }
  return best?.lines||lines;
}

function wrapMeasured(context,text,{family,size,bold,maxWidth}){
  // Explicit line breaks separate rule statements and edition-label rows.
  // Do not rebalance across them: that used to merge an effect into its reminder.
  if(String(text).includes('\n')) return String(text).split('\n').flatMap(line=>wrapMeasured(context,line,{family,size,bold,maxWidth}));
  const chars=graphemes(text);
  if(!chars.length) return [''];
  const lines=[];
  let current='';
  for(const char of chars){
    if(char==='\n'){
      lines.push(current);current='';continue;
    }
    const next=current+char;
    if(current&&textWidth(context,next,family,size,bold)>maxWidth){
      if(NO_LINE_START.has(char)) current=next;
      else{
        if(NO_LINE_END.has(current.at(-1))&&current.length>1){
          const carry=current.at(-1);
          current=current.slice(0,-1);
          lines.push(current);
          current=carry+char;
        }else{
          lines.push(current);
          current=char;
        }
      }
    }else current=next;
  }
  if(current||!lines.length) lines.push(current);
  if(lines.length>1&&graphemes(lines.at(-1)).length<=2){
    const previous=graphemes(lines.at(-2));
    const last=graphemes(lines.at(-1));
    while(last.length<=2&&previous.length>1){
      const candidate=previous.at(-1);
      const nextPrevious=previous.slice(0,-1).join('');
      const nextLast=candidate+last.join('');
      if(textWidth(context,nextPrevious,family,size,bold)>maxWidth||textWidth(context,nextLast,family,size,bold)>maxWidth) break;
      previous.pop();
      last.unshift(candidate);
    }
    lines[lines.length-2]=previous.join('');
    lines[lines.length-1]=last.join('');
  }
  return balanceTwoLines(context,lines,{family,size,bold,maxWidth});
}

async function renderPangoText({lines,fontKey,fontSize,color,bold,fonts,spacing}){
  const sharp=await loadSharp();
  const escaped=lines.map(xmlEscape).join('\n');
  const markup=`<span foreground="${color}">${bold?'<b>':''}${escaped}${bold?'</b>':''}</span>`;
  const fontfile=bold?fonts.files.sansBold:fonts.files[fontKey];
  const family=bold?fonts.pangoFamilies.sansBold:fonts.pangoFamilies[fontKey];
  return sharp({text:{text:markup,font:`${family} ${fontSize}`,fontfile,rgba:true,spacing}})
    .png().toBuffer({resolveWithObject:true});
}

async function fitText({field,text,box,fontKey='sans',preferred,min,maxLines=1,color='#172126',bold=false,align='left',vertical='top',fonts,measureContext}){
  for(let size=preferred;size>=min;size-=2){
    const family=bold?fonts.families.sansBold:fonts.families[fontKey];
    const lines=wrapMeasured(measureContext,text,{family,size,bold,maxWidth:box.w});
    const lineHeight=Math.ceil(size*1.18);
    if(lines.length>1&&graphemes(lines.at(-1)).length<=2) continue;
    const lineWidths=lines.map(line=>textWidth(measureContext,line,family,size,bold));
    const lastLineWidthRatio=lines.length===2?lineWidths.at(-1)/box.w:1;
    const protectedTermSplit=lines.some((line,index)=>index<lines.length-1&&breaksProtectedTerm(line,lines[index+1]));
    if(protectedTermSplit||(lines.length===2&&lastLineWidthRatio<.35)) continue;
    if(lines.length>maxLines||lines.length*lineHeight>box.h) continue;
    const rendered=await renderPangoText({lines,fontKey,fontSize:size,color,bold,fonts,spacing:Math.round(size*.18)});
    if(rendered.info.width>box.w+2||rendered.info.height>box.h+2) continue;
    let left=box.x;
    if(align==='center') left=box.x+Math.floor((box.w-rendered.info.width)/2);
    if(align==='right') left=box.x+box.w-rendered.info.width;
    let top=box.y;
    if(vertical==='middle') top=box.y+Math.floor((box.h-rendered.info.height)/2);
    if(vertical==='bottom') top=box.y+box.h-rendered.info.height;
    return {
      composite:{input:rendered.data,left,top},
      qa:{field,text,box,fontKey,fontSize:size,minFontSize:min,lineCount:lines.length,lines,lineWidths,lastLineWidthRatio,protectedTermSplit,width:rendered.info.width,height:rendered.info.height,left,top,overflow:false,orphanLine:false},
    };
  }
  throw new Error(`文字不能在不低于 ${min}px 的前提下放入 ${field}：${text}`);
}

function roundedRect(x,y,w,h,r,fill,stroke='none',strokeWidth=0,opacity=1){
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${strokeWidth}"/>`;
}

function baseOverlaySvg(card,tokens){
  const original=card.profile.id==='original';
  const sealColor=original?'#49657b':'#a43a30';
  const sealShape=original
    ?`<circle cx="342" cy="345" r="124" fill="${sealColor}" fill-opacity=".96" stroke="#f4eddd" stroke-width="10"/>`
    :`<rect x="220" y="223" width="244" height="244" rx="20" fill="${sealColor}" fill-opacity=".96" stroke="#f4eddd" stroke-width="10"/>`;
  const draftBar=card.art.productionReady?'':roundedRect(198,478,300,66,16,sealColor,'#f4eddd',5,.98);
  const color=tokens.wuxing[card.color].color;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS.bleed.width}" height="${CANVAS.bleed.height}" viewBox="0 0 ${CANVAS.bleed.width} ${CANVAS.bleed.height}">
  <defs>
    <linearGradient id="topPaper" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#f5efe1" stop-opacity=".96"/><stop offset=".56" stop-color="#eee4d2" stop-opacity=".90"/><stop offset="1" stop-color="#f7f0e4" stop-opacity=".95"/></linearGradient>
    <linearGradient id="infoPaper" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f2eadb" stop-opacity=".92"/><stop offset="1" stop-color="#e8dbc5" stop-opacity=".98"/></linearGradient>
    <linearGradient id="artShade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#10191d" stop-opacity=".04"/><stop offset="1" stop-color="#10191d" stop-opacity=".35"/></linearGradient>
    <pattern id="paperLines" width="73" height="47" patternUnits="userSpaceOnUse"><path d="M0 7c21 5 42-4 73 2M0 31c29-5 45 6 73 0" fill="none" stroke="#725f48" stroke-width="1" stroke-opacity=".055"/></pattern>
  </defs>
  <rect width="2272" height="3072" fill="url(#artShade)"/>
  ${roundedRect(184,184,1904,342,40,'url(#topPaper)','#eadfc9',5,.98)}
  ${sealShape}
  ${draftBar}
  ${roundedRect(1710,210,355,280,34,'#f4eddf','#d8c8ad',5,.97)}
  <rect x="1728" y="463" width="319" height="10" rx="5" fill="${color}"/>
  ${roundedRect(216,1342,1840,314,32,'#f5efe4','#d6c7ac',4,.92)}
  <rect x="0" y="1640" width="2272" height="1432" fill="url(#infoPaper)"/>
  <rect x="0" y="1640" width="2272" height="1432" fill="url(#paperLines)"/>
  <path d="M0 1642H2272" stroke="#735f45" stroke-width="7" stroke-opacity=".55"/>
  ${roundedRect(190,1722,1890,440,28,'#fffaf0','#cdbb9b',4,.52)}
  <rect x="190" y="1722" width="16" height="440" rx="8" fill="#8f3f32"/>
  ${roundedRect(1200,1732,860,158,22,'#fffaf0','#cdbb9b',3,.38)}
  <rect x="1200" y="1732" width="12" height="158" rx="6" fill="${color}"/>
  <path d="M200 2162H2070M200 2430H2070M200 2590H2070M200 2790H2070" stroke="#7e6b51" stroke-width="3" stroke-opacity=".42"/>
  <rect x="0" y="2968" width="2272" height="104" fill="#172126" fill-opacity=".88"/>
  </svg>`);
}

async function iconPng(iconPath,size,cache){
  const key=`${iconPath}|${size}`;
  if(cache.has(key)) return cache.get(key);
  const sharp=await loadSharp();
  const data=await sharp(await fs.readFile(iconPath),{density:300}).resize(size,size,{fit:'contain'}).png().toBuffer();
  cache.set(key,data);
  return data;
}

async function bleedArt(card){
  const sharp=await loadSharp();
  const metadata=await sharp(card.art.masterPath,{limitInputPixels:false}).metadata();
  if(metadata.width!==CANVAS.scroll.width||metadata.height!==CANVAS.scroll.height){
    throw new Error(`母卷尺寸不是 8320×2880：${card.moduleId}`);
  }
  const cardX=(card.lineNo-1)*CANVAS.trim.width;
  const cropLeft=Math.max(0,cardX-CANVAS.bleed.pixels);
  const cropRight=Math.min(CANVAS.scroll.width,cardX+CANVAS.trim.width+CANVAS.bleed.pixels);
  const missingLeft=Math.max(0,CANVAS.bleed.pixels-cardX);
  const missingRight=Math.max(0,cardX+CANVAS.trim.width+CANVAS.bleed.pixels-CANVAS.scroll.width);
  return sharp(card.art.masterPath,{limitInputPixels:false})
    .extract({left:cropLeft,top:0,width:cropRight-cropLeft,height:CANVAS.trim.height})
    .extend({top:CANVAS.bleed.pixels,bottom:CANVAS.bleed.pixels,left:missingLeft,right:missingRight,extendWith:'copy'})
    .png().toBuffer();
}

function outputPaths(card,outputRoot){
  const parts=[safeSegment(card.poet),safeSegment(card.poem)];
  return {
    trim:path.join(outputRoot,'card-fronts','print-32px-mm',...parts,`${card.cardId}.png`),
    bleed:path.join(outputRoot,'card-fronts','bleed-3mm',...parts,`${card.cardId}.png`),
    web:path.join(outputRoot,'card-fronts','web',...parts,`${card.cardId}.webp`),
  };
}

function safeSegment(value){
  const text=String(value).replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').trim().replace(/[. ]+$/g,'');
  if(!text||text==='.'||text==='..') throw new Error(`非法输出路径段：${value}`);
  return text;
}

async function addText(composites,qa,args){
  const fitted=await fitText(args);
  composites.push(fitted.composite);
  qa.push(fitted.qa);
  return fitted;
}

async function addIcon(composites,{input,left,top}){ composites.push({input,left,top}); }

export async function renderCard({card,outputRoot,ui,fonts,iconCache=new Map()}){
  const sharp=await loadSharp();
  const measureContext=await createMeasureContext();
  const composites=[{input:baseOverlaySvg(card,ui.tokens),left:0,top:0}];
  const textQa=[];
  const iconPath=relative=>path.join(ui.uiRoot,...relative.split('/'));
  const common={fonts,measureContext};
  const ink='#172126';
  const muted='#5b5144';
  const paper='#f5efe1';

  await addText(composites,textQa,{field:'versionName',text:card.profile.name,box:{x:232,y:256,w:220,h:78},fontKey:'sans',preferred:68,min:62,maxLines:1,color:paper,bold:true,align:'center',vertical:'middle',...common});
  await addText(composites,textQa,{field:'versionCode',text:card.profile.versionCode==='5.20last'?'5.20\nlast':card.profile.versionCode,box:{x:226,y:332,w:232,h:128},fontKey:'sans',preferred:52,min:48,maxLines:2,color:paper,bold:true,align:'center',vertical:'middle',...common});
  await addText(composites,textQa,{field:'draftSeal',text:card.art.productionReady?'可打样':'DRAFT / 样张',box:card.art.productionReady?{x:218,y:407,w:248,h:50}:{x:208,y:484,w:280,h:54},fontKey:'sans',preferred:card.art.productionReady?42:38,min:card.art.productionReady?40:36,maxLines:1,color:paper,bold:true,align:'center',vertical:'middle',...common});

  await addText(composites,textQa,{field:'poemTitle',text:card.poem,box:LAYOUT.title,fontKey:'serif',preferred:96,min:80,maxLines:1,color:ink,bold:false,align:'center',vertical:'middle',...common});
  await addText(composites,textQa,{field:'poet',text:card.poet,box:{x:505,y:382,w:360,h:82},fontKey:'serif',preferred:76,min:68,maxLines:1,color:ink,bold:false,align:'left',vertical:'middle',...common});
  await addText(composites,textQa,{field:'sequence',text:`${card.lineNo}/4 · ${card.role}`,box:LAYOUT.sequence,fontKey:'sans',preferred:66,min:62,maxLines:1,color:muted,bold:true,align:'center',vertical:'middle',...common});

  const colorToken=ui.tokens.wuxing[card.color];
  await addIcon(composites,{input:await iconPng(iconPath(colorToken.icon),104,iconCache),left:1836,top:238});
  await addText(composites,textQa,{field:'selfColorLabel',text:`本色 · ${card.color}`,box:{x:1740,y:354,w:300,h:74},fontKey:'sans',preferred:66,min:62,maxLines:1,color:ink,bold:true,align:'center',vertical:'middle',...common});

  await addText(composites,textQa,{field:'verse',text:card.verse,box:LAYOUT.verse,fontKey:'serif',preferred:116,min:82,maxLines:3,color:ink,bold:false,align:'center',vertical:'middle',...common});

  const effectToken=ui.tokens.effects[card.effect.type];
  await addIcon(composites,{input:await iconPng(iconPath(effectToken.icon),132,iconCache),left:232,top:1780});
  await addText(composites,textQa,{field:'effectKeyword',text:card.effect.keyword,box:{x:390,y:1758,w:760,h:126},fontKey:'sans',preferred:116,min:92,maxLines:1,color:'#7d3028',bold:true,align:'left',vertical:'middle',...common});
  await addText(composites,textQa,{field:'effectAction',text:card.effect.action,box:{x:235,y:1888,w:1800,h:194},fontKey:'sans',preferred:84,min:82,maxLines:2,color:ink,bold:false,align:'left',vertical:'middle',...common});
  await addText(composites,textQa,{field:'effectReminder',text:card.effect.reminder,box:{x:235,y:2072,w:1800,h:82},fontKey:'sans',preferred:66,min:62,maxLines:1,color:muted,bold:false,align:'left',vertical:'middle',...common});

  await addText(composites,textQa,{field:'acceptHeading',text:'接色',box:{x:1220,y:1738,w:820,h:68},fontKey:'sans',preferred:58,min:54,maxLines:1,color:ink,bold:true,align:'left',vertical:'middle',...common});
  if(!card.accept.length){
    await addText(composites,textQa,{field:'acceptColors',text:'接：止',box:{x:1220,y:1805,w:820,h:78},fontKey:'sans',preferred:72,min:64,maxLines:1,color:'#7d3028',bold:true,align:'left',vertical:'middle',...common});
  }else{
    await addText(composites,textQa,{field:'acceptPrefix',text:'接：',box:{x:1220,y:1805,w:100,h:78},fontKey:'sans',preferred:62,min:58,maxLines:1,color:ink,bold:true,align:'left',vertical:'middle',...common});
    const columns=card.accept.length;
    const itemW=Math.floor(720/columns);
    const itemH=78;
    for(let index=0;index<card.accept.length;index+=1){
      const colorName=card.accept[index];
      const token=ui.tokens.wuxing[colorName];
      const col=index%columns;
      const x=1320+col*itemW,y=1805;
      const size=card.accept.length>2?46:56;
      await addIcon(composites,{input:await iconPng(iconPath(token.icon),size,iconCache),left:x+10,top:y+Math.floor((itemH-size)/2)});
      await addText(composites,textQa,{field:`acceptColor${index+1}`,text:colorName,box:{x:x+size+16,y,w:itemW-size-20,h:itemH},fontKey:'sans',preferred:62,min:54,maxLines:1,color:ink,bold:true,align:'left',vertical:'middle',...common});
    }
  }

  await addText(composites,textQa,{field:'fullName',text:`整诗 · ${card.full.name}`,box:{x:220,y:2160,w:1830,h:100},fontKey:'serif',preferred:82,min:76,maxLines:1,color:'#65462e',bold:false,align:'left',vertical:'middle',...common});
  const fullSegment=Math.floor(1810/card.full.ops.length);
  for(let index=0;index<card.full.ops.length;index+=1){
    const op=card.full.ops[index];
    const x=220+index*fullSegment;
    await addIcon(composites,{input:await iconPng(iconPath(ui.tokens.effects[op.type].icon),54,iconCache),left:x+4,top:2292});
    await addText(composites,textQa,{field:`fullOp${index+1}`,text:`${['①','②','③'][index]} ${op.text}`,box:{x:x+68,y:2260,w:fullSegment-78,h:112},fontKey:'sans',preferred:76,min:72,maxLines:1,color:ink,bold:true,align:'left',vertical:'middle',...common});
  }

  if(card.resonance){
    const summary=card.resonance.ops.map((op,index)=>`${['①','②','③'][index]} ${op.text}`).join('　');
    await addText(composites,textQa,{field:'resonance',text:`共鸣 · ${card.resonance.tag}　${summary}`,box:LAYOUT.resonance,fontKey:'sans',preferred:72,min:66,maxLines:2,color:'#4d4a77',bold:true,align:'left',vertical:'middle',...common});
  }else{
    await addText(composites,textQa,{field:'resonance',text:'共鸣 · 无',box:LAYOUT.resonance,fontKey:'sans',preferred:68,min:64,maxLines:1,color:'#756d62',bold:true,align:'left',vertical:'middle',...common});
  }

  await addText(composites,textQa,{field:'passive',text:`绝艺 · ${card.passive.name}　${card.passive.text}`,box:LAYOUT.passive,fontKey:'sans',preferred:66,min:62,maxLines:2,color:ink,bold:false,align:'left',vertical:'middle',...common});
  const productionText=`${card.cardId} | ${card.profile.versionCode} | ${card.art.productionReady?'PRODUCTION':'DRAFT / 样张'} | © POEM FIGHT`;
  await addText(composites,textQa,{field:'production',text:productionText,box:LAYOUT.production,fontKey:'sans',preferred:58,min:52,maxLines:1,color:ink,bold:true,align:'left',vertical:'middle',...common});

  const art=await bleedArt(card);
  const bleedBuffer=await sharp(art,{limitInputPixels:false})
    .composite(composites)
    .png({compressionLevel:9,adaptiveFiltering:true})
    .toBuffer();
  const trimBuffer=await sharp(bleedBuffer,{limitInputPixels:false})
    .extract({left:CANVAS.bleed.pixels,top:CANVAS.bleed.pixels,width:CANVAS.trim.width,height:CANVAS.trim.height})
    .png({compressionLevel:9,adaptiveFiltering:true})
    .toBuffer();
  const webBuffer=await sharp(trimBuffer,{limitInputPixels:false})
    .resize(CANVAS.web.width,CANVAS.web.height,{fit:'fill',kernel:'lanczos3'})
    .webp({quality:92,alphaQuality:100,smartSubsample:true,effort:5})
    .toBuffer();
  const paths=outputPaths(card,outputRoot);
  for(const filename of Object.values(paths)) await fs.mkdir(path.dirname(filename),{recursive:true});
  await Promise.all([
    fs.writeFile(paths.bleed,bleedBuffer),
    fs.writeFile(paths.trim,trimBuffer),
    fs.writeFile(paths.web,webBuffer),
  ]);
  const outputDescriptors={
    bleed:{path:path.relative(outputRoot,paths.bleed).split(path.sep).join('/'),width:CANVAS.bleed.width,height:CANVAS.bleed.height,bytes:bleedBuffer.length,sha256:sha256Buffer(bleedBuffer)},
    trim:{path:path.relative(outputRoot,paths.trim).split(path.sep).join('/'),width:CANVAS.trim.width,height:CANVAS.trim.height,bytes:trimBuffer.length,sha256:sha256Buffer(trimBuffer)},
    web:{path:path.relative(outputRoot,paths.web).split(path.sep).join('/'),width:CANVAS.web.width,height:CANVAS.web.height,bytes:webBuffer.length,sha256:sha256Buffer(webBuffer)},
  };
  return {
    cardId:card.cardId,outputs:outputDescriptors,textQa,
    qa:{passed:textQa.every(item=>!item.overflow&&item.fontSize>=item.minFontSize),textFields:textQa.length,minimumFontSize:Math.min(...textQa.map(item=>item.fontSize)),artSource:'master.webp direct crop + true adjacent horizontal bleed'},
  };
}

export async function renderStitch({cards,renderedById,outputRoot}){
  if(cards.length!==4||cards.some((card,index)=>card.lineNo!==index+1)) throw new Error('复拼预览需要同诗 1—4 句');
  const sharp=await loadSharp();
  const composites=cards.map((card,index)=>({
    input:path.join(outputRoot,...renderedById.get(card.cardId).outputs.trim.path.split('/')),
    left:index*CANVAS.trim.width,top:0,
  }));
  const full=await sharp({create:{width:CANVAS.scroll.width,height:CANVAS.scroll.height,channels:4,background:'#f1eadc'}})
    .composite(composites).png({compressionLevel:9,adaptiveFiltering:true}).toBuffer();
  const preview=await sharp(full,{limitInputPixels:false}).resize(2080,720,{kernel:'lanczos3'})
    .webp({quality:92,smartSubsample:true,effort:5}).toBuffer();
  const folder=path.join(outputRoot,'stitch-previews',safeSegment(cards[0].poet),safeSegment(cards[0].poem));
  await fs.mkdir(folder,{recursive:true});
  const fullPath=path.join(folder,'trim-4up-8320x2880.png');
  const previewPath=path.join(folder,'preview-2080x720.webp');
  await Promise.all([fs.writeFile(fullPath,full),fs.writeFile(previewPath,preview)]);
  return {
    moduleId:cards[0].moduleId,
    cards:cards.map(card=>card.cardId),
    full:{path:path.relative(outputRoot,fullPath).split(path.sep).join('/'),width:8320,height:2880,bytes:full.length,sha256:sha256Buffer(full)},
    preview:{path:path.relative(outputRoot,previewPath).split(path.sep).join('/'),width:2080,height:720,bytes:preview.length,sha256:sha256Buffer(preview)},
    qa:{passed:true,order:['01 起','02 承','03 转','04 合'],trimCoordinates:[0,2080,4160,6240,8320],infoBandY:LAYOUT.infoBand.y-CANVAS.bleed.pixels},
  };
}

function referenceBaseSvg(reference){
  const balanced=reference.profile.id==='balanced';
  const accent=balanced?'#a94030':'#315e70';
  const seal=balanced
    ?`<rect x="174" y="154" width="236" height="236" rx="22" fill="${accent}" stroke="#f4eddd" stroke-width="9"/>`
    :`<circle cx="292" cy="272" r="118" fill="${accent}" stroke="#f4eddd" stroke-width="9"/>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2272" height="3072" viewBox="0 0 2272 3072">
  <defs>
    <linearGradient id="paper" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f5efe1"/><stop offset="1" stop-color="#e5d7bd"/></linearGradient>
    <pattern id="fibers" width="83" height="59" patternUnits="userSpaceOnUse"><path d="M0 14c25 5 54-6 83 1M0 43c30-6 48 5 83 0" fill="none" stroke="#715a3f" stroke-opacity=".07" stroke-width="2"/></pattern>
  </defs>
  <rect width="2272" height="3072" fill="url(#paper)"/>
  <rect width="2272" height="3072" fill="url(#fibers)"/>
  <rect x="96" y="96" width="2080" height="2880" rx="54" fill="none" stroke="${accent}" stroke-width="8" opacity=".72"/>
  ${seal}
  <rect x="448" y="154" width="1646" height="300" rx="34" fill="#fffaf0" fill-opacity=".70" stroke="#cdbb9b" stroke-width="4"/>
  <rect x="150" y="584" width="1972" height="2160" rx="42" fill="#fffaf0" fill-opacity=".58" stroke="#cdbb9b" stroke-width="4"/>
  <rect x="0" y="2768" width="2272" height="304" fill="#172126" fill-opacity=".92"/>
  <rect x="164" y="478" width="332" height="72" rx="18" fill="${accent}" stroke="#f4eddd" stroke-width="5"/>
  </svg>`);
}

function supplementalPaths(outputRoot,kind,id){
  if(kind==='reference') return {
    bleed:path.join(outputRoot,'reference-cards',`${id}.png`),
    trim:path.join(outputRoot,'reference-previews','print-32px-mm',`${id}.png`),
    web:path.join(outputRoot,'reference-previews','web',`${id}.webp`),
  };
  return {
    bleed:path.join(outputRoot,'card-back.png'),
    trim:path.join(outputRoot,'card-back-previews','trim-2080x2880.webp'),
    web:path.join(outputRoot,'card-back-previews','web-650x900.webp'),
  };
}

function descriptorsFor(outputRoot,items){
  return Object.fromEntries(Object.entries(items).map(([key,item])=>[key,{
    path:path.relative(outputRoot,item.path).split(path.sep).join('/'),width:item.width,height:item.height,bytes:item.buffer.length,sha256:sha256Buffer(item.buffer),format:item.format,
  }]));
}

export async function renderCardBack({profile,outputRoot,ui}){
  const sharp=await loadSharp();
  const token=ui.tokens.cardBacks?.[profile.id];
  if(!token?.rotationSafe180) throw new Error(`缺少180°安全卡背 token：${profile.id}`);
  const svg=await fs.readFile(path.join(ui.uiRoot,...token.file.split('/')));
  const bleedBuffer=await sharp(svg,{density:72}).resize(CANVAS.bleed.width,CANVAS.bleed.height,{fit:'fill'}).png({compressionLevel:9}).toBuffer();
  const trimRaw=await sharp(bleedBuffer).extract({left:96,top:96,width:2080,height:2880}).toBuffer();
  const trimBuffer=await sharp(trimRaw).webp({quality:96,smartSubsample:true,effort:5}).toBuffer();
  const webBuffer=await sharp(trimRaw).resize(650,900,{kernel:'lanczos3'}).webp({quality:92,smartSubsample:true,effort:5}).toBuffer();
  const sample=await sharp(bleedBuffer).resize(568,768).removeAlpha().raw().toBuffer();
  const rotated=await sharp(bleedBuffer).rotate(180).resize(568,768).removeAlpha().raw().toBuffer();
  let sumSquares=0,maxChannelDifference=0;
  for(let index=0;index<sample.length;index+=1){ const delta=Math.abs(sample[index]-rotated[index]);sumSquares+=delta*delta;if(delta>maxChannelDifference)maxChannelDifference=delta; }
  const rotationQa={rmse:Math.sqrt(sumSquares/sample.length),maxChannelDifference,passed:maxChannelDifference<30&&Math.sqrt(sumSquares/sample.length)<1};
  if(!rotationQa.passed) throw new Error(`${profile.id} 卡背180°安全校验失败：${JSON.stringify(rotationQa)}`);
  const paths=supplementalPaths(outputRoot,'back');
  await Promise.all(Object.values(paths).map(filename=>fs.mkdir(path.dirname(filename),{recursive:true})));
  await Promise.all([fs.writeFile(paths.bleed,bleedBuffer),fs.writeFile(paths.trim,trimBuffer),fs.writeFile(paths.web,webBuffer)]);
  return {id:`BACK-${profile.id.toUpperCase()}`,profile:profile.id,rotationQa,outputs:descriptorsFor(outputRoot,{
    bleed:{path:paths.bleed,buffer:bleedBuffer,width:2272,height:3072,format:'png'},
    trim:{path:paths.trim,buffer:trimBuffer,width:2080,height:2880,format:'webp'},
    web:{path:paths.web,buffer:webBuffer,width:650,height:900,format:'webp'},
  })};
}

export async function renderReferenceCard({reference,outputRoot,ui,fonts,iconCache=new Map()}){
  const sharp=await loadSharp();
  const measureContext=await createMeasureContext();
  const common={fonts,measureContext};
  const composites=[];
  const textQa=[];
  const iconPath=relative=>path.join(ui.uiRoot,...relative.split('/'));
  const accent=reference.profile.id==='balanced'?'#a94030':'#315e70';
  await addText(composites,textQa,{field:'edition',text:reference.profile.name,box:{x:190,y:180,w:204,h:90},fontKey:'sans',preferred:68,min:60,maxLines:1,color:'#f5efe1',bold:true,align:'center',vertical:'middle',...common});
  await addText(composites,textQa,{field:'version',text:reference.profile.versionCode==='5.20last'?'5.20\nlast':reference.profile.versionCode,box:{x:184,y:265,w:216,h:115},fontKey:'sans',preferred:48,min:44,maxLines:2,color:'#f5efe1',bold:true,align:'center',vertical:'middle',...common});
  await addText(composites,textQa,{field:'title',text:reference.title,box:{x:500,y:178,w:1540,h:132},fontKey:'serif',preferred:96,min:76,maxLines:1,color:'#172126',bold:false,align:'left',vertical:'middle',...common});
  await addText(composites,textQa,{field:'kicker',text:reference.kicker,box:{x:500,y:326,w:1540,h:86},fontKey:'sans',preferred:58,min:52,maxLines:1,color:'#5b5144',bold:false,align:'left',vertical:'middle',...common});
  await addText(composites,textQa,{field:'draft',text:'DRAFT / 样张',box:{x:178,y:485,w:304,h:58},fontKey:'sans',preferred:40,min:36,maxLines:1,color:'#f5efe1',bold:true,align:'center',vertical:'middle',...common});
  const columns=reference.blocks.length>=7?2:1;
  const rows=Math.ceil(reference.blocks.length/columns);
  const left=176,top=630,totalWidth=1920,totalHeight=2080,gapX=28,gapY=24;
  const blockWidth=Math.floor((totalWidth-gapX*(columns-1))/columns);
  const blockHeight=Math.floor((totalHeight-gapY*(rows-1))/rows);
  for(let index=0;index<reference.blocks.length;index+=1){
    const block=reference.blocks[index];
    const column=index%columns,row=Math.floor(index/columns);
    const x=left+column*(blockWidth+gapX),y=top+row*(blockHeight+gapY);
    composites.push({input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${blockWidth}" height="${blockHeight}"><rect x="2" y="2" width="${blockWidth-4}" height="${blockHeight-4}" rx="24" fill="#fffaf0" fill-opacity=".78" stroke="#cdbb9b" stroke-width="4"/><rect x="2" y="2" width="12" height="${blockHeight-4}" rx="6" fill="${accent}"/></svg>`),left:x,top:y});
    let headingX=x+34;
    if(block.icon){
      const [kind,key]=block.icon.split(':');
      const token=kind==='effect'?ui.tokens.effects[key]:ui.tokens.wuxing[key];
      await addIcon(composites,{input:await iconPng(iconPath(token.icon),72,iconCache),left:x+30,top:y+24});
      headingX=x+122;
    }
    await addText(composites,textQa,{field:`block${index+1}Heading`,text:block.heading,box:{x:headingX,y:y+20,w:x+blockWidth-30-headingX,h:92},fontKey:'sans',preferred:72,min:60,maxLines:2,color:accent,bold:true,align:'left',vertical:'middle',...common});
    const body=block.lines.join('\n');
    await addText(composites,textQa,{field:`block${index+1}Body`,text:body,box:{x:x+34,y:y+118,w:blockWidth-68,h:blockHeight-142},fontKey:'sans',preferred:62,min:54,maxLines:Math.max(3,block.lines.length*2),color:'#172126',bold:false,align:'left',vertical:'top',...common});
  }
  await addText(composites,textQa,{field:'footer',text:`${reference.id} | ${reference.profile.versionCode} | DRAFT / 样张 | © POEM FIGHT`,box:{x:200,y:2788,w:1872,h:84},fontKey:'sans',preferred:54,min:46,maxLines:1,color:'#f5efe1',bold:true,align:'left',vertical:'middle',...common});
  const bleedBuffer=await sharp(referenceBaseSvg(reference)).composite(composites).png({compressionLevel:9,adaptiveFiltering:true}).toBuffer();
  const trimBuffer=await sharp(bleedBuffer).extract({left:96,top:96,width:2080,height:2880}).png({compressionLevel:9,adaptiveFiltering:true}).toBuffer();
  const webBuffer=await sharp(trimBuffer).resize(650,900,{kernel:'lanczos3'}).webp({quality:92,smartSubsample:true,effort:5}).toBuffer();
  const paths=supplementalPaths(outputRoot,'reference',reference.id);
  await Promise.all(Object.values(paths).map(filename=>fs.mkdir(path.dirname(filename),{recursive:true})));
  await Promise.all([fs.writeFile(paths.bleed,bleedBuffer),fs.writeFile(paths.trim,trimBuffer),fs.writeFile(paths.web,webBuffer)]);
  const outputs=descriptorsFor(outputRoot,{
    bleed:{path:paths.bleed,buffer:bleedBuffer,width:2272,height:3072,format:'png'},
    trim:{path:paths.trim,buffer:trimBuffer,width:2080,height:2880,format:'png'},
    web:{path:paths.web,buffer:webBuffer,width:650,height:900,format:'webp'},
  });
  return {id:reference.id,title:reference.title,profile:reference.profile.id,outputs,textQa,qa:{passed:textQa.every(item=>!item.overflow&&!item.orphanLine&&!item.protectedTermSplit),minimumFontSize:Math.min(...textQa.map(item=>item.fontSize))}};
}
