const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
function probe(port){return new Promise(resolve=>{
  const req=http.get(`http://127.0.0.1:${port}/__poem63_health`,res=>{
    let body='';res.on('data',x=>body+=x);
    res.on('end',()=>{try{resolve(JSON.parse(body))}catch{resolve({occupied:true})}});
  });
  req.setTimeout(800,()=>{resolve({occupied:true});req.destroy()});
  req.on('error',()=>resolve(null));
})}
function open(port){const url=`http://127.0.0.1:${port}/web-6.4-cardbacks/`;console.log(url);if(process.argv.includes('--no-open'))return;spawn('cmd.exe',['/c','start','',url],{detached:true,windowsHide:true,stdio:'ignore'}).unref()}
(async()=>{for(let port=8070;port<8100;port++){const status=await probe(port);if(status?.root===root){open(port);return}if(status)continue;const log=fs.openSync(path.join(__dirname,'server.log'),'a');const child=spawn(process.execPath,[path.join(__dirname,'serve.cjs')],{cwd:root,detached:true,windowsHide:true,stdio:['ignore',log,log],env:{...process.env,POEM63_PORT:String(port)}});child.unref();fs.closeSync(log);for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,150));const health=await probe(port);if(health?.root===root){fs.writeFileSync(path.join(__dirname,'server-state.json'),JSON.stringify({port,pid:health.pid,root}));open(port);return}}throw Error('Local server did not start; see tools/server.log')}throw Error('Ports 8070–8080 are occupied')})().catch(e=>{console.error(e.message);process.exitCode=1});
