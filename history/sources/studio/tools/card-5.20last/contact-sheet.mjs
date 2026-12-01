#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadSharp} from './lib/render.mjs';
import {selectRepresentativeCards,sha256Buffer} from './lib/source-data.mjs';

const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const outputRoot=path.resolve(process.argv[2]||path.join(projectRoot,'cards-5.20last'));
const manifest=JSON.parse(await fs.readFile(path.join(outputRoot,'manifest.json'),'utf8'));
if(manifest.mode!=='all'||manifest.cards.length!==288)throw new Error('需要完整的 288 张普通卡 manifest');
const {cards,metrics,stitchModule}=selectRepresentativeCards(manifest.cards,{minimum:12});
const sharp=await loadSharp();
const tileW=325,tileH=450,gap=16,columns=4,rows=Math.ceil(cards.length/columns);
const width=columns*tileW+(columns+1)*gap,height=rows*tileH+(rows+1)*gap;
const composite=[];
for(let index=0;index<cards.length;index++){
  const bytes=await fs.readFile(path.join(outputRoot,...cards[index].render.outputs.web.path.split('/')));
  const input=await sharp(bytes).resize(tileW,tileH).png().toBuffer();
  composite.push({input,left:gap+(index%columns)*(tileW+gap),top:gap+Math.floor(index/columns)*(tileH+gap)});
}
const bytes=await sharp({create:{width,height,channels:3,background:'#d8cbb5'}}).composite(composite).png().toBuffer();
await fs.mkdir(path.join(outputRoot,'qa'),{recursive:true});
await fs.writeFile(path.join(outputRoot,'qa/contact-sheet.png'),bytes);
const report={schema:'poemfight-card-5.20last-visual-sample/v1',cards:cards.map(card=>({id:card.cardId,poet:card.poet,poem:card.poem,reasons:card.selectionReasons,source:card.render.outputs.web.path})),metrics,stitchModule,output:{path:'qa/contact-sheet.png',width,height,bytes:bytes.length,sha256:sha256Buffer(bytes)}};
await fs.writeFile(path.join(outputRoot,'qa/contact-sheet.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
