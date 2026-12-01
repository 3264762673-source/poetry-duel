from pathlib import Path
root=Path(__file__).resolve().parents[1]
p=root/'index.html'; s=p.read_text('utf-8')
s=s.replace('<title>诗战 6.4test · 曲水诗宴 · 3D 牌桌</title>','<title>诗战 6.4 · 卡背切换版</title>')
s=s.replace('</head>','<link rel="stylesheet" href="card-backs.css">\n</head>')
s=s.replace('<script defer src="table3d.bundle.js"></script>','<script src="card-backs.js"></script>\n<script defer src="table3d.bundle.js"></script>')
s=s.replace('6.4test / 5.12 RULES / FULL POEM TEST','6.4 / CARD BACK COLLECTION')
s=s.replace('<span class="editionTag">6.4test</span>','<span class="editionTag">卡背切换版</span>')
p.write_text(s,'utf-8')
p=root/'table3d.mjs';s=p.read_text('utf-8')
s=s.replace('let back;', '''let back;
// One texture per poet/style: async loads update their own texture, so fast switching is race-safe.
function poetBackTexture(poet){
 const catalog=globalThis.PoemCardBacks;if(!catalog)return back;
 const url=catalog.urlFor(poet),key='back:'+url;
 if(textureCache.has(key))return textureCache.get(key);
 const tex=new THREE.CanvasTexture(back.image);tex.colorSpace=THREE.SRGBColorSpace;
 tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());tex.userData.cardBackUrl=url;tex.userData.loaded=false;textureCache.set(key,tex);
 image(url).then(img=>{if(disposed)return;tex.image=img;tex.needsUpdate=true;tex.userData.loaded=true}).catch(()=>emitStatus('卡背加载失败，暂用默认背面；请检查本地图片后刷新',true));
 return tex;
}
function zoneBackTexture(zone){const side=zone.startsWith('enemy')?'enemy':'player';return poetBackTexture(current?.[side]?.poet||'李白')}
''')
s=s.replace('card?frontTexture(card):back','card?frontTexture(card):zoneBackTexture(zone)')
s=s.replace('item.face.material.map=back;','item.face.material.map=poetBackTexture(s[side].poet);')
s=s.replace('JSON.stringify([s.player.hand,s.enemy.handCount,','JSON.stringify([globalThis.PoemCardBacks?.revision,s.player.poet,s.enemy.poet,s.player.hand,s.enemy.handCount,')
s=s.replace('bridge.subscribe(sync);','globalThis.addEventListener("poem:cardbacks-change",()=>{lastKey="";sync()});\nbridge.subscribe(sync);')
s=s.replace('cards:cardMeshes.size,quality}', '''cards:cardMeshes.size,quality,cardBacks:{piles:[...piles].map(([name,p])=>({name,url:p.face.material.map?.userData.cardBackUrl||null,loaded:p.face.material.map?.userData.loaded||false})),hiddenCards:[...cardMeshes.values()].filter(c=>!c.userData.card).map(c=>({zone:c.userData.zone,url:c.userData.face.material.map?.userData.cardBackUrl||null,loaded:c.userData.face.material.map?.userData.loaded||false}))}}''')
s=s.replace('for(const t of textureCache.values())t.dispose();renderer?.dispose()', 'for(const t of textureCache.values())t.dispose();back?.dispose();renderer?.dispose()')
p.write_text(s,'utf-8')
for filename in ['serve.cjs','launch.cjs']:
 p=root/'tools'/filename;s=p.read_text('utf-8').replace('/web-6.4test/','/web-6.4-cardbacks/');p.write_text(s,'utf-8')
print('Integrated HTML, table textures, and launch URL.')
