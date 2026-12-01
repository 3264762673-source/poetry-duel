#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {loadSharp} from './lib/render.mjs';

function sha256(value){ return crypto.createHash('sha256').update(value).digest('hex'); }
async function verifyAsset(root,descriptor){
  const filename=path.resolve(root,...descriptor.path.split('/'));
  const bytes=await fs.readFile(filename);
  const sharp=await loadSharp();
  const metadata=await sharp(bytes,{limitInputPixels:false}).metadata();
  if(metadata.width!==descriptor.width||metadata.height!==descriptor.height) throw new Error(`${descriptor.path} 尺寸错误`);
  if(sha256(bytes)!==descriptor.sha256) throw new Error(`${descriptor.path} hash 错误`);
  return bytes.length;
}

async function main(){
  const root=path.resolve(process.argv[2]||'../../outputs/card-5.18-samples/original');
  const manifest=JSON.parse(await fs.readFile(path.join(root,'manifest.json'),'utf8'));
  if(manifest.schema!=='poemfight-card-sample-manifest/v1') throw new Error('manifest schema 错误');
  if(!manifest.qa?.passed) throw new Error('manifest QA 未通过');
  const ids=new Set();
  let files=0,bytes=0;
  for(const card of manifest.cards){
    if(ids.has(card.cardId)) throw new Error(`重复卡号 ${card.cardId}`);
    ids.add(card.cardId);
    for(const descriptor of Object.values(card.render.outputs)){
      bytes+=await verifyAsset(root,descriptor);files+=1;
    }
    if(card.render.textQa.some(box=>box.overflow||box.fontSize<box.minFontSize||box.orphanLine||box.protectedTermSplit||((box.lines?.length||0)>1&&Array.from(box.lines.at(-1)).length<=2)||((box.lines?.length||0)===2&&box.lastLineWidthRatio<.35))) throw new Error(`${card.cardId} 文字溢出/字号/末行平衡/关键词断行失败`);
    if(!card.accept.length&&!card.render.textQa.some(box=>box.field==='acceptColors'&&box.text==='接：止')) throw new Error(`${card.cardId} 缺少“接：止”`);
  }
  for(const stitch of manifest.stitchPreviews){
    bytes+=await verifyAsset(root,stitch.full);files+=1;
    bytes+=await verifyAsset(root,stitch.preview);files+=1;
    if(stitch.cards.length!==4||stitch.qa.trimCoordinates.join(',')!=='0,2080,4160,6240,8320') throw new Error('复拼坐标错误');
  }
  const exactLabels={attack:'攻击',defense:'护甲',draw:'抽',pierce:'破军',mend:'归卷',seek:'寻句',chainatk:'势',shred:'裂甲'};
  for(const [type,label] of Object.entries(exactLabels)){
    const cards=manifest.cards.filter(card=>card.effect.type===type);
    if(!cards.length) throw new Error(`样卡未覆盖 ${type}`);
    if(cards.some(card=>card.effect.label!==label)) throw new Error(`${type} 关键词不是 5.12 FX_META：${label}`);
  }
  console.log(`CARD 5.18 SAMPLE PASS：${manifest.cards.length} 张，${files} 个图像文件，${(bytes/1024/1024).toFixed(2)} MiB。`);
}

main().catch(error=>{console.error(error.stack||error.message);process.exitCode=1;});
