const {spawn,spawnSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const directory=fs.mkdtempSync(path.join(os.tmpdir(),'ops-regression-'));
const env={...process.env,OPS_DB_DRIVER:'sqlite',OPS_DB_PATH:path.join(directory,'test.db'),PORT:'43873',OPS_TEST_URL:'http://127.0.0.1:43873'};
env.OPS_ACADEMY_PATH=path.join(directory,'academy');
fs.mkdirSync(env.OPS_ACADEMY_PATH);
fs.writeFileSync(path.join(env.OPS_ACADEMY_PATH,'Materi QA.txt'),'Materi pengujian OPS Report.');
const server=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env,stdio:['ignore','pipe','pipe']});
let logs='';server.stdout.on('data',chunk=>logs+=chunk);server.stderr.on('data',chunk=>logs+=chunk);
(async()=>{
  for(let i=0;i<80;i++){
    if(server.exitCode!==null)throw new Error(logs);
    try{if((await fetch(`${env.OPS_TEST_URL}/api/health`)).ok)break;}catch{}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  for(const filename of (process.argv.length>2?process.argv.slice(2):['temperature-reference.cjs','container-bounds.cjs','logout-layout.cjs','startup-performance-smoke.cjs','responsive-smoke.cjs','smoke-browser.cjs','monthly-print-smoke.cjs','login-media-persistence-smoke.cjs','login-background-settings-smoke.cjs','overtime-smoke.cjs','request-status.cjs','letter-copy-smoke.cjs','row-actions.cjs','table-sort.cjs','ui-audit.cjs'])){
    const child=spawnSync(process.execPath,[path.join(__dirname,filename)],{env,stdio:'inherit',timeout:90000});
    if(child.status!==0)throw new Error(`${filename} failed (${child.status}): ${child.error||''}`);
  }
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.kill());
