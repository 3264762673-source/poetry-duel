const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const port = Number(process.env.POEM65_PORT) || 8075;
const mime = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.json':'application/json', '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg',
  '.svg':'image/svg+xml', '.glb':'model/gltf-binary', '.woff2':'font/woff2',
  '.wav':'audio/wav', '.mp3':'audio/mpeg',
};

http.createServer(async (req,res) => {
  let resource;
  try { resource = decodeURIComponent(new URL(req.url,'http://localhost').pathname); }
  catch { res.writeHead(400).end(); return; }
  if (resource === '/__poem65_health') {
    res.writeHead(200,{'Content-Type':'application/json'});
    res.end(JSON.stringify({name:'Poemfight 6.5',root,pid:process.pid}));
    return;
  }
  if (resource === '/') {
    res.writeHead(302,{Location:'/web-6.5/'}).end();
    return;
  }
  let file = path.resolve(root,'.'+resource);
  const relative = path.relative(root,file);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    res.writeHead(403).end();
    return;
  }
  try {
    if ((await fs.stat(file)).isDirectory()) file = path.join(file,'index.html');
    const body = await fs.readFile(file);
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
    res.end(body);
  } catch {
    res.writeHead(404).end('File not found');
  }
}).listen(port,'127.0.0.1',() => console.log(`诗战 · 诗席 6.5 http://127.0.0.1:${port}/web-6.5/`));
