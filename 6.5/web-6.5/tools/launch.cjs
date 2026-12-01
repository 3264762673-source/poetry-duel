const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {spawn} = require('node:child_process');
const {setTimeout: delay} = require('node:timers/promises');
const root = path.resolve(__dirname, '../..');

function probe(port) {
  return new Promise(resolve => {
    const req = http.get(`http://127.0.0.1:${port}/__poem65_health`, res => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('error', () => resolve({occupied:true}));
      res.on('end', () => {
        try { resolve(JSON.parse(body)); }
        catch { resolve({occupied:true}); }
      });
    });
    req.setTimeout(800, () => { resolve({occupied:true}); req.destroy(); });
    req.on('error', () => resolve(null));
  });
}

function showAddress(port) {
  const url = `http://127.0.0.1:${port}/web-6.5/`;
  console.log(url);
  if (process.argv.includes('--no-open') || process.platform !== 'win32') return;
  spawn('cmd.exe', ['/c','start','',url], {detached:true,windowsHide:true,stdio:'ignore'}).unref();
}

function start(port) {
  const log = fs.openSync(path.join(__dirname, 'server.log'), 'a');
  try {
    const child = spawn(process.execPath, [path.join(__dirname,'serve.cjs')], {
      cwd:root, detached:true, windowsHide:true, stdio:['ignore',log,log],
      env:{...process.env,POEM65_PORT:String(port)},
    });
    child.unref();
  } finally {
    fs.closeSync(log);
  }
}

async function launch() {
  for (let port=8075; port<8100; port++) {
    const status = await probe(port);
    if (status?.root === root) return showAddress(port);
    if (status) continue;
    start(port);
    for (let i=0; i<30; i++) {
      await delay(150);
      const health = await probe(port);
      if (health?.root === root) {
        fs.writeFileSync(path.join(__dirname,'server-state.json'),JSON.stringify({port,pid:health.pid,root}));
        return showAddress(port);
      }
      if (health) break;
      if (i === 29) throw Error('Local server did not start. See tools/server.log.');
    }
  }
  throw Error('Ports 8075–8099 are occupied.');
}

launch().catch(error => { console.error(error.message); process.exitCode=1; });
