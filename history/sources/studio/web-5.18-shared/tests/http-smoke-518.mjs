/* Static HTTP smoke for the two generated 5.18 editions. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { ROOT_DIR } from '../../tools/build-web-518.mjs';

const mime={
  '.html':'text/html; charset=utf-8',
  '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8',
  '.webp':'image/webp'
};

function serve(root){
  return http.createServer((request,response)=>{
    const pathname=decodeURIComponent(new URL(request.url,'http://127.0.0.1').pathname);
    let file=path.resolve(root,`.${pathname}`);
    if(!file.startsWith(root+path.sep)&&file!==root){ response.writeHead(403).end('Forbidden'); return; }
    if(fs.existsSync(file)&&fs.statSync(file).isDirectory()) file=path.join(file,'index.html');
    fs.readFile(file,(error,body)=>{
      if(error){ response.writeHead(error.code==='ENOENT'?404:500).end(error.code||'Error'); return; }
      response.writeHead(200,{'Content-Type':mime[path.extname(file).toLowerCase()]||'application/octet-stream'});
      response.end(body);
    });
  });
}

async function request(base,pathname){
  const response=await fetch(new URL(pathname,base));
  const body=await response.text();
  return {status:response.status,contentType:response.headers.get('content-type')||'',body};
}

const server=serve(ROOT_DIR);
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const address=server.address();
const base=`http://127.0.0.1:${address.port}/`;

try{
  for(const [edition,expectedLabel] of [['web-5.18-original','data-poem-edition="original"'],['web-5.18-balanced','data-poem-edition="balanced"']]){
    const page=await request(base,`${edition}/index.html`);
    assert.equal(page.status,200,edition);
    assert.match(page.contentType,/text\/html/);
    assert.ok(page.body.includes(expectedLabel),`${edition} edition marker`);
    assert.ok(page.body.includes('../web-5.18-shared/inkscroll-512-verse-adapter.js'),`${edition} adapter bootstrap`);
    assert.ok(page.body.includes('../web-5.17-shared/inkscroll-runtime-5.17.js'),`${edition} runtime bootstrap`);
    const localDependencies=[
      'build-info.js','game-data.js','engine.js','netcode.js','app.js','guidance.js','vfx.js','styles.css','vfx.css',
      '../web-5.18-shared/edition-5.18.css','../web-5.18-shared/inkscroll-512-verse-adapter.js',
      '../web-5.17-shared/inkscroll-runtime-5.17.js','../assets/art_v4/manifest.js'
    ];
    for(const dependency of localDependencies){
      const response=await request(new URL(`${edition}/`,base),dependency);
      assert.equal(response.status,200,`${edition}/${dependency}`);
    }
  }
  console.log('✓ HTTP static smoke: Original and Balanced HTML plus all local runtime dependencies returned 200.');
} finally {
  await new Promise(resolve=>server.close(resolve));
}
