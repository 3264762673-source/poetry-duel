import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {
  DELIVERY_BUDGET,ENCODING_PROFILES,EXPECTED,PRODUCTION_DIMENSIONS,REASSEMBLY_THRESHOLDS,
  buildQueue,ingestScroll,isExactScrollRatio,loadPoemCatalogue,loadSharp,normalizationPlan,normalizeSource,
  validateDimensionSet,validateSourceMetadata,verifyManifest,verifyReassembly,
} from '../../tools/art-5.17/inkscroll-lib.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const project=path.resolve(here,'../..');
const critical516={
  'web-5.16-shared/art-runtime-5.16.js':'C8DAA4EAAB62292AB814864B212506F47D97D88B18EA865A9285FF8F0D381BE2',
  'web-5.16-shared/art-editor-5.16.js':'DB5493D438B910D2990C541178A7084B85826723AFB2AED51AB896156E236C73',
  'web-5.16-shared/art-editor-5.16.css':'3FB815DDE4B9C290D7E8FE4A365104873B6D8AFB059C3542009AFE31285A4C58',
  'web-5.16-shared/theme-5.16.css':'232836EF8C0618B834CABC8310F8B16B03AAE2C87900ABB59055E95F599BCC4A',
  'web-5.16-gufeng/app.js':'8E860DBAD9FE62FD9ECE7F908401C9753E0C6D7228704597E225A3F7E1DD6247',
  'web-5.16-gufeng/game-data.js':'6BA02D6BF831DDC13557604CCFAC3A93A59632ADF9EE9DD783C55AB9F071FCF0',
  'web-5.16-gufeng/engine.js':'A006E66D6C35C974188A8408549F8AAFC2CCD7BB4D1DF6AFDF3AC54AD91C19FC',
  'web-5.16-gufeng/netcode.js':'5C7CFBF769572D02127872DB6C2D9BC65F62AADFF15828B0A7F00C8534541929',
  'web-5.16-gufeng/index.html':'C971D59B2275F26E7646FEAEBC5C5AE057C2CF857D124A8DE587E28DE35B0B38',
};

function sha(buffer){ return crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase(); }
let passed=0;
let fixtureAssetRoot;
let fixtureEntry;
async function test(name,fn){
  await fn(); passed+=1; console.log(`  ✓ ${name}`);
}

const temp=await fs.mkdtemp(path.join(os.tmpdir(),'poemfight-517-'));
try{
  console.log('\n诗战 5.17 · 连续长卷图片管线契约\n');

  await test('5.16 九个关键文件 SHA-256 保持冻结',async()=>{
    for(const [relative,expected] of Object.entries(critical516)){
      assert.equal(sha(await fs.readFile(path.join(project,relative))),expected,relative);
    }
  });

  await test('生产尺寸严格满足一卷四卡与 260:90 / 65:90',async()=>{
    assert.equal(validateDimensionSet(PRODUCTION_DIMENSIONS),true);
    assert.equal(isExactScrollRatio(8320,2880),true);
    assert.equal(isExactScrollRatio(2600,900),true);
    assert.equal(PRODUCTION_DIMENSIONS.master.width/4,PRODUCTION_DIMENSIONS.printCard.width);
    assert.equal(PRODUCTION_DIMENSIONS.runtime.width/4,PRODUCTION_DIMENSIONS.webCard.width);
    assert.throws(()=>validateDimensionSet({...PRODUCTION_DIMENSIONS,runtime:{width:2599,height:900}}),/26:9/);
  });

  await test('四档 WebP 编码合同固定质量、智能子采样与 effort，且不再使用 lossless',async()=>{
    assert.deepEqual(ENCODING_PROFILES.master,{quality:94,alphaQuality:100,smartSubsample:true,effort:6});
    assert.deepEqual(ENCODING_PROFILES.printCard,{quality:94,alphaQuality:100,smartSubsample:true,effort:6});
    assert.deepEqual(ENCODING_PROFILES.runtime,{quality:92,alphaQuality:100,smartSubsample:true,effort:5});
    assert.deepEqual(ENCODING_PROFILES.webCard,{quality:91,alphaQuality:100,smartSubsample:true,effort:5});
    assert.ok(Object.values(ENCODING_PROFILES).every(profile=>!Object.hasOwn(profile,'lossless')));
    assert.deepEqual(REASSEMBLY_THRESHOLDS.print,{rmse:3,boundaryRmse:7,p99ChannelDiff:10,maxChannelDiff:64,alphaMaxChannelDiff:0,boundaryBandPixels:4});
    assert.equal(DELIVERY_BUDGET.targetMaxBytes,25*1024*1024);
  });

  await test('母卷入口拒绝错误比例、低清生产稿和 SVG',async()=>{
    assert.throws(()=>validateSourceMetadata({width:1536,height:1024,format:'png'},{quality:'draft'}),/精确 26:9/);
    assert.throws(()=>validateSourceMetadata({width:2600,height:900,format:'png'},{quality:'production'}),/生产母卷至少/);
    assert.throws(()=>validateSourceMetadata({width:8320,height:2880,format:'svg'},{quality:'production'}),/仅接受/);
    assert.deepEqual(validateSourceMetadata({width:1300,height:450,format:'webp'},{quality:'draft'}),{width:1300,height:450,format:'webp'});
  });

  await test('近似 imagegen 尺寸只规划最大 26k×9k 裁切，明显错误仍拒绝',async()=>{
    const exact=normalizationPlan({width:2132,height:738});
    assert.equal(exact.status,'exact');
    const common=normalizationPlan({width:2134,height:737});
    assert.deepEqual({status:common.status,width:common.targetWidth,height:common.targetHeight,left:common.left,top:common.top,right:common.right,bottom:common.bottom},{status:'normalizable',width:2106,height:729,left:14,top:4,right:14,bottom:4});
    assert.ok(common.relativeError<=0.005);
    const odd=normalizationPlan({width:2131,height:738});
    assert.deepEqual({width:odd.targetWidth,height:odd.targetHeight,left:odd.left,right:odd.right,top:odd.top,bottom:odd.bottom},{width:2106,height:729,left:12,right:13,top:4,bottom:5});
    assert.equal(normalizationPlan({width:1536,height:1024}).status,'rejected');
    assert.equal(normalizationPlan({width:2134,height:737},{tolerance:.0001}).status,'rejected');
  });

  await test('归一化先保留 source-original，再逐像素纯裁切且重复运行不覆盖备份',async()=>{
    const sharp=await loadSharp();
    const directory=path.join(temp,'normalize','李白','测试诗');
    await fs.mkdir(directory,{recursive:true});
    const source=path.join(directory,'source.png');
    const width=2134,height=737,channels=3;
    const pixels=Buffer.alloc(width*height*channels);
    for(let y=0;y<height;y+=1){
      for(let x=0;x<width;x+=1){
        const offset=(y*width+x)*channels;
        pixels[offset]=x%251; pixels[offset+1]=y%241; pixels[offset+2]=(x+y)%239;
      }
    }
    await sharp(pixels,{raw:{width,height,channels}}).png().toFile(source);
    const originalFileSha=sha(await fs.readFile(source));
    const result=await normalizeSource({sourcePath:source});
    assert.equal(result.changed,true);
    assert.equal(result.backupCreated,true);
    assert.equal(path.basename(result.backupPath),'source-original.png');
    assert.equal(sha(await fs.readFile(result.backupPath)),originalFileSha);
    const metadata=await sharp(source).metadata();
    assert.deepEqual({width:metadata.width,height:metadata.height},{width:2106,height:729});
    const expected=await sharp(result.backupPath).extract({left:14,top:4,width:2106,height:729}).ensureAlpha().raw().toBuffer();
    const actual=await sharp(source).ensureAlpha().raw().toBuffer();
    assert.equal(sha(actual),sha(expected),'归一化不得缩放、拉伸或重采样像素');
    const backupSha=sha(await fs.readFile(result.backupPath));
    const second=await normalizeSource({sourcePath:source});
    assert.equal(second.changed,false);
    assert.equal(sha(await fs.readFile(result.backupPath)),backupSha,'已有 source-original.png 不得覆盖');
  });

  await test('从 5.16 只读卡池生成 72 首 / 288 句制作队列',async()=>{
    const gameData=path.join(project,'web-5.16-gufeng','game-data.js');
    const catalogue=await loadPoemCatalogue(gameData);
    assert.equal(catalogue.length,EXPECTED.poems);
    assert.equal(catalogue.reduce((sum,item)=>sum+item.lines.length,0),EXPECTED.cards);
    assert.deepEqual([...new Set(catalogue.map(item=>item.poet))].sort(),['李白','杜甫','王维','白居易','贾岛','高适'].sort());
    assert.ok(catalogue.every(item=>item.moduleId===`${item.poet}|${item.title}`));
    const queuePath=path.join(temp,'queue.json');
    const queue=await buildQueue({gameDataPath:gameData,queuePath});
    assert.equal(queue.entries.length,72);
    assert.match(queue.entries[0].input,/poems\/.+\/source\.png$/);
    assert.equal(JSON.parse(await fs.readFile(queuePath,'utf8')).entries.length,72);
  });

  await test('草稿母卷从两层同源 RGBA 平面输出双母卷、八切片和近似复拼证明',async()=>{
    const sharp=await loadSharp();
    const width=1300,height=450,channels=3;
    const pixels=Buffer.alloc(width*height*channels);
    const colors=[[31,47,52],[112,45,39],[52,92,68],[179,142,72]];
    for(let y=0;y<height;y+=1){
      for(let x=0;x<width;x+=1){
        const color=colors[Math.min(3,Math.floor(x/(width/4)))];
        const offset=(y*width+x)*channels;
        pixels[offset]=color[0]; pixels[offset+1]=color[1]; pixels[offset+2]=color[2];
      }
    }
    const source=path.join(temp,'source.png');
    await sharp(pixels,{raw:{width,height,channels}}).png().toFile(source);
    const assetRoot=path.join(temp,'assets');
    const dimensions={
      master:{width:1040,height:360},runtime:{width:520,height:180},
      printCard:{width:260,height:360},webCard:{width:130,height:180},
    };
    const entry=await ingestScroll({input:source,assetRoot,poet:'李白',title:'静夜思',quality:'draft',dimensions});
    fixtureAssetRoot=assetRoot;
    fixtureEntry=entry;
    assert.equal(entry.productionReady,false);
    assert.equal(entry.cards.print.length,4);
    assert.equal(entry.cards.web.length,4);
    assert.equal(entry.seamChecks.print.passed,true);
    assert.equal(entry.seamChecks.web.passed,true);
    assert.equal(entry.seamChecks.print.method,'decoded RGBA approximate reassembly');
    assert.ok(entry.seamChecks.print.metrics.rmse<=REASSEMBLY_THRESHOLDS.print.rmse);
    assert.ok(entry.seamChecks.web.metrics.boundaryRmse<=REASSEMBLY_THRESHOLDS.web.boundaryRmse);
    assert.deepEqual(entry.encoding.profiles,ENCODING_PROFILES);
    assert.equal(entry.provenance.master.cards.length,4);
    assert.equal(new Set(entry.provenance.master.cards.map(item=>item.sourcePlaneRawSha256)).size,1);
    assert.deepEqual(entry.provenance.master.cards.map(item=>item.sourceInterval),[
      {xStart:0,xEndExclusive:260,yStart:0,yEndExclusive:360,width:260,height:360},
      {xStart:260,xEndExclusive:520,yStart:0,yEndExclusive:360,width:260,height:360},
      {xStart:520,xEndExclusive:780,yStart:0,yEndExclusive:360,width:260,height:360},
      {xStart:780,xEndExclusive:1040,yStart:0,yEndExclusive:360,width:260,height:360},
    ]);
    assert.equal(entry.provenance.runtime.generatedFrom.rawSha256,entry.provenance.master.rawSha256);
    const describedBytes=[entry.master,entry.runtime,...entry.cards.print,...entry.cards.web].reduce((sum,item)=>sum+item.bytes,0);
    assert.equal(entry.delivery.bytes,describedBytes);
    assert.equal(entry.delivery.withinTargetMax,true);
    assert.equal(entry.master.width,1040);
    assert.equal(entry.runtime.width,520);
    assert.equal(entry.source.asset.path,'poems/李白/静夜思/source.png');
    assert.equal(entry.master.path,'poems/李白/静夜思/master.webp');
    assert.deepEqual(entry.cards.print.map(item=>item.path),['01.webp','02.webp','03.webp','04.webp'].map(name=>`poems/李白/静夜思/${name}`));
    assert.deepEqual(entry.cards.web.map(item=>item.path),['01.webp','02.webp','03.webp','04.webp'].map(name=>`poems/李白/静夜思/web/${name}`));
    const verified=await verifyManifest(assetRoot);
    assert.equal(verified.checkedPoems,1);
    assert.equal(verified.checkedCards,8);
    await assert.rejects(()=>ingestScroll({input:source,assetRoot,poet:'李白',title:'静夜思',quality:'draft',dimensions}),/显式使用 --replace/);
    const js=await fs.readFile(path.join(assetRoot,'manifest.js'),'utf8');
    const context=vm.createContext({});
    vm.runInContext(js,context);
    assert.equal(context.POEM517_INKSCROLL_MANIFEST.poems[0].moduleId,'李白|静夜思');
  });

  await test('视觉阈值能拒绝尺寸正确但内容错误的伪切片',async()=>{
    const sharp=await loadSharp();
    const badCard=path.join(temp,'bad-card.webp');
    await sharp({create:{width:260,height:360,channels:4,background:{r:0,g:0,b:0,alpha:1}}})
      .webp(ENCODING_PROFILES.printCard).toFile(badCard);
    const masterPath=path.resolve(fixtureAssetRoot,...fixtureEntry.master.path.split('/'));
    const cardPaths=fixtureEntry.cards.print.map(item=>path.resolve(fixtureAssetRoot,...item.path.split('/')));
    cardPaths[1]=badCard;
    await assert.rejects(()=>verifyReassembly(masterPath,cardPaths,{thresholds:REASSEMBLY_THRESHOLDS.print}),/视觉误差超标/);
  });

  await test('manifest 验证拒绝伪造源区间和降级编码参数',async()=>{
    const manifestPath=path.join(fixtureAssetRoot,'manifest.json');
    const original=await fs.readFile(manifestPath,'utf8');
    try{
      const wrongInterval=JSON.parse(original);
      wrongInterval.poems[0].provenance.master.cards[2].sourceInterval.xStart+=1;
      await fs.writeFile(manifestPath,`${JSON.stringify(wrongInterval,null,2)}\n`,'utf8');
      await assert.rejects(()=>verifyManifest(fixtureAssetRoot),/不是精确四等分区间/);

      const downgraded=JSON.parse(original);
      downgraded.poems[0].encoding.profiles.master.quality=93;
      await fs.writeFile(manifestPath,`${JSON.stringify(downgraded,null,2)}\n`,'utf8');
      await assert.rejects(()=>verifyManifest(fixtureAssetRoot),/编码参数与 5\.17 合同不一致/);
    }finally{
      await fs.writeFile(manifestPath,original,'utf8');
    }
    assert.equal((await verifyManifest(fixtureAssetRoot)).passed,true);
  });

  await test('Web 运行层优先静态母卷，并可直接解析四张独立卡',async()=>{
    const runtimeSource=await fs.readFile(path.join(project,'web-5.17-shared','inkscroll-runtime-5.17.js'),'utf8');
    const validEntry={
      moduleId:'李白|静夜思',poet:'李白',title:'静夜思',status:'ready',
      runtime:{path:'poems/李白/静夜思/runtime.webp',width:2600,height:900},
      cards:{web:[0,1,2,3].map(index=>({index:index+1,path:`poems/李白/静夜思/web/0${index+1}.webp`,width:650,height:900}))},
    };
    const unsafe={...validEntry,moduleId:'坏|路径',title:'坏路径',runtime:{...validEntry.runtime,path:'../escape.webp'}};
    const context=vm.createContext({
      URL,console,
      document:{baseURI:'http://127.0.0.1:8877/web-5.17-inkscroll/index.html',documentElement:{dataset:{}}},
      POEM517_INKSCROLL_MANIFEST:{schema:'poemfight-inkscroll-manifest/v1',basePath:'../assets/art_v4/',poems:[validEntry,unsafe]},
      poemScrollArt(poet,title){ return `fallback:${poet}|${title}`; },
      CustomEvent:class CustomEvent{constructor(type,init){this.type=type;this.detail=init.detail;}},
      dispatchEvent(){return true;},
    });
    context.globalThis=context;
    vm.runInContext(runtimeSource,context);
    const api=context.POEM517_INKSCROLL;
    assert.equal(api.counts.readyPoems,1);
    assert.equal(api.resolveScroll('李白','静夜思'),'http://127.0.0.1:8877/assets/art_v4/poems/%E6%9D%8E%E7%99%BD/%E9%9D%99%E5%A4%9C%E6%80%9D/runtime.webp');
    assert.match(api.resolveCard('李白','静夜思',2),/web\/03\.webp$/);
    assert.equal(api.resolveScroll('杜甫','春望'),'fallback:杜甫|春望');
    assert.equal(api.resolveCard('杜甫','春望',0),'');
    assert.equal(api.resolveCardOrScroll('李白','静夜思',1).kind,'card');
  });

  await test('组合运行时实算 用户自定义 > art_v4 > 5.16 回退',async()=>{
    const [scrollSource,customSource]=await Promise.all([
      fs.readFile(path.join(project,'web-5.17-shared','inkscroll-runtime-5.17.js'),'utf8'),
      fs.readFile(path.join(project,'web-5.17-shared','art-runtime-5.17.js'),'utf8'),
    ]);
    const entry={
      moduleId:'李白|静夜思',poet:'李白',title:'静夜思',status:'ready',
      runtime:{path:'poems/李白/静夜思/runtime.webp',width:2600,height:900},
      cards:{web:[0,1,2,3].map(index=>({index:index+1,path:`poems/李白/静夜思/web/0${index+1}.webp`,width:650,height:900}))},
    };
    const context=vm.createContext({
      URL,Blob,console:{log:console.log,warn(){},error:console.error},
      document:{
        baseURI:'http://127.0.0.1:8897/web-5.17-gufeng/index.html',
        documentElement:{dataset:{},style:{setProperty(){}}},body:{dataset:{}},
        getElementById(){return null;},
      },
      POEM517_THEME:{id:'gufeng',name:'墨卷古风'},
      POEM517_INKSCROLL_MANIFEST:{schema:'poemfight-inkscroll-manifest/v1',basePath:'../assets/art_v4/',poems:[entry]},
      poemScrollArt(poet,title){return `fallback:${poet}|${title}`;},heroArtGen(poet){return `portrait:${poet}`;},
      CustomEvent:class CustomEvent{constructor(type,init={}){this.type=type;this.detail=init.detail;}},
      dispatchEvent(){return true;},addEventListener(){},
    });
    context.globalThis=context;
    vm.runInContext(scrollSource,context);
    vm.runInContext(customSource,context);
    await context.POEM517_ART.ready;
    assert.match(context.poemScrollArt('李白','静夜思'),/assets\/art_v4\/poems\/.+\/runtime\.webp$/);
    assert.equal(context.poemScrollArt('杜甫','春望'),'fallback:杜甫|春望');
    await context.POEM517_ART.put({kind:'scroll',poet:'李白',title:'静夜思',moduleId:'李白|静夜思',blob:new Blob([new Uint8Array([82,73,70,70])],{type:'image/webp'}),width:2600,height:900,filename:'custom.webp'});
    assert.match(context.poemScrollArt('李白','静夜思'),/^blob:/);
    await context.POEM517_ART.remove({kind:'scroll',poet:'李白',title:'静夜思',moduleId:'李白|静夜思'});
    assert.match(context.poemScrollArt('李白','静夜思'),/assets\/art_v4\/poems\/.+\/runtime\.webp$/);
  });

  await test('空清单可增量运行，但最终 complete + production 门槛会阻止假交付',async()=>{
    const root=path.join(temp,'empty-assets');
    await fs.mkdir(root,{recursive:true});
    const incremental=await verifyManifest(root);
    assert.equal(incremental.checkedPoems,0);
    await assert.rejects(()=>verifyManifest(root,{requireComplete:true,requireProduction:true}),/应有 72 首/);
  });

  await test('验收页与正式接入所需三段依赖齐全且脚本可解析',async()=>{
    const html=await fs.readFile(path.join(project,'web-5.17-inkscroll','index.html'),'utf8');
    assert.match(html,/assets\/art_v4\/manifest\.js/);
    assert.match(html,/web-5\.17-shared\/inkscroll-runtime-5\.17\.js/);
    assert.match(html,/gallery\.js/);
    for(const relative of ['web-5.17-shared/inkscroll-runtime-5.17.js','web-5.17-inkscroll/gallery.js']){
      new vm.Script(await fs.readFile(path.join(project,relative),'utf8'),{filename:relative});
    }
  });

  console.log(`\nPOEM 5.17 INKSCROLL PASS：${passed}/14 组契约通过。\n`);
}finally{
  const resolved=path.resolve(temp);
  if(!resolved.startsWith(path.resolve(os.tmpdir())+path.sep)||!path.basename(resolved).startsWith('poemfight-517-')){
    throw new Error(`拒绝清理非测试目录：${resolved}`);
  }
  await fs.rm(resolved,{recursive:true,force:true,maxRetries:8,retryDelay:150});
}
