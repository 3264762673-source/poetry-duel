const fs=require('node:fs'),path=require('node:path');
const web=path.resolve(__dirname,'..'),source=path.dirname(web),out=path.resolve(source,'../6.35test');
fs.mkdirSync(out,{recursive:true});
function copy(rel,dest=rel){const from=path.join(source,rel),to=path.join(out,dest);fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(from,to)}
fs.cpSync(web,path.join(out,'web-6.35test'),{recursive:true,filter:p=>!p.split(path.sep).some(s=>s==='node_modules'||s==='.git')&&!/server(?:-state\.json|\.log|\.pid)|error\.log$/.test(path.basename(p))});
for(const f of ['web-5.17-shared/inkscroll-runtime-5.17.js','web-5.18-shared/inkscroll-512-verse-adapter.js','assets/art_v4/manifest.js','assets/art_v4/manifest.json'])copy(f);
const manifest=JSON.parse(fs.readFileSync(path.join(source,'assets/art_v4/manifest.json')));const art=new Set();
for(const p of manifest.poems)for(const asset of [p.runtime,...p.cards.web,...p.cards.print])art.add('assets/art_v4/'+asset.path);
for(const rel of art)copy(rel);
for(const poet of ['李白','杜甫','王维','白居易','贾岛','高适'])copy('assets/art_v3/portraits/gufeng/'+poet+'.webp');
fs.mkdirSync(path.join(out,'runtime'),{recursive:true});if(!fs.existsSync(path.join(out,'runtime/node.exe')))fs.copyFileSync(process.execPath,path.join(out,'runtime/node.exe'));
fs.writeFileSync(path.join(out,'Start-6.35test.cmd'),'@echo off\r\n"%~dp0runtime\\node.exe" "%~dp0web-6.35test\\tools\\launch.cjs"\r\nif errorlevel 1 pause\r\n');
fs.writeFileSync(path.join(out,'Stop-6.35test.cmd'),'@echo off\r\n"%~dp0runtime\\node.exe" "%~dp0web-6.35test\\tools\\stop.cjs"\r\nif errorlevel 1 pause\r\n');
fs.copyFileSync(path.join(web,'README-6.3.md'),path.join(out,'使用说明.md'));
fs.copyFileSync(path.join(web,'vendor/LICENSE-node.txt'),path.join(out,'runtime/LICENSE'));
fs.writeFileSync(path.join(out,'version.json'),JSON.stringify({version:'6.35test',baseline:'5.20last',rules:'5.12',three:'0.185.1',blender:'4.2.0',runtime:process.version,models:'web-6.35test/models',artFiles:art.size,offlineSolo:true,heroStats:'fixed-base',drawerMs:300,chainHints:true,tableEffects:true},null,2));
console.log(out+'\nPackaged '+art.size+' local art files.');

