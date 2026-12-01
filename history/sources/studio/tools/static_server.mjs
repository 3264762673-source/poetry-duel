import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = process.cwd();
const port = Number(process.argv[2] || 8058);
const mime = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".json":"application/json; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png" };

http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
  let file=path.resolve(root,"."+pathname);
  if(!file.startsWith(root)){ res.writeHead(403).end("Forbidden"); return; }
  if(fs.existsSync(file)&&fs.statSync(file).isDirectory()) file=path.join(file,"index.html");
  if(!fs.existsSync(file)){ res.writeHead(404).end("Not found"); return; }
  res.writeHead(200,{"Content-Type":mime[path.extname(file)]||"application/octet-stream","Cache-Control":"no-store"});
  fs.createReadStream(file).pipe(res);
}).listen(port,"127.0.0.1",()=>console.log(`http://127.0.0.1:${port}/web-5.8/`));
