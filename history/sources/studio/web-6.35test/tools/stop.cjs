const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const file=path.join(__dirname,'server-state.json'),root=path.resolve(__dirname,'../..');
if(!fs.existsSync(file)){console.log('No server started by this launcher.');process.exit(0)}
const saved=JSON.parse(fs.readFileSync(file));http.get(`http://127.0.0.1:${saved.port}/__poem63_health`,res=>{let data='';res.on('data',x=>data+=x);res.on('end',()=>{try{const actual=JSON.parse(data);if(actual.root!==root||actual.pid!==saved.pid)throw Error('Server identity differs; nothing stopped.');process.kill(saved.pid);fs.unlinkSync(file);console.log('Poemfight 6.3 server stopped.')}catch(e){console.error(e.message);process.exitCode=1}})}).on('error',()=>console.log('Server is already stopped.'));
