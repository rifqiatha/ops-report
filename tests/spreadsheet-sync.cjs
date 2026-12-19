const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright-core');
const directory=fs.mkdtempSync(path.join(os.tmpdir(),'ops-sheets-'));
const fixturePath=path.join(directory,'fixtures.json');
const endpoint=module=>`https://script.google.com/macros/s/ops-test-${module}/exec`;
const fixture={
  work:{delay:150,payload:{ok:true,rows:[{date:'16/11/2026',category:'Server',title:'Existing work',detail:'Old detail',solution:'Old solution'},{date:'17/11/2026',category:'Network',title:'New spreadsheet job',detail:'Network check',solution:'Normal'}]}},
  r610:{payload:{ok:true,rows:[{date:'16/11/2026',room:'R.610 Kaca',time:'09:10',temperature:'21',humidity:'40',status:'Normal'}]}},
  lantai5:{payload:{ok:true,rows:[{date:'17/11/2026',room:'Lantai 5',time:'09:12',temperature:'23',humidity:'45',status:'Normal'}]}},
  internet:{payload:{ok:true,service:'checklist_internet',rows:[{type:'checklist',date:'2026-11-17',activity:'Pulled from spreadsheet',sourceKey:'qa-internet',time:'10:00',status:'Up'}]}}
};
const saveFixture=()=>fs.writeFileSync(fixturePath,JSON.stringify(fixture));saveFixture();
const url='http://127.0.0.1:43874';
const server=spawn(process.execPath,['--require',path.join(__dirname,'sheets-preload.cjs'),'server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,OPS_DB_DRIVER:'sqlite',OPS_DB_PATH:path.join(directory,'test.db'),OPS_SHEET_FIXTURE:fixturePath,PORT:'43874'},stdio:['ignore','pipe','pipe']});
let logs='',browser;server.stdout.on('data',chunk=>logs+=chunk);server.stderr.on('data',chunk=>logs+=chunk);
const api=async(route,body)=>{
  const response=await fetch(url+route,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{});
  const result=await response.json();if(!response.ok)throw new Error(result.error);return result;
};
(async()=>{
  for(let i=0;i<80;i++){try{if((await fetch(url+'/api/health')).ok)break;}catch{}if(server.exitCode!==null)throw new Error(logs);await new Promise(resolve=>setTimeout(resolve,100));}
  await api('/api/state',{data:{attendance:[['Existing Employee','16 Nov 2026','08:00','17:00','Hadir']],work:[['16 Nov 2026','Server','Existing work','Old detail','Old solution']],server:[['16/11/2026','R.610 Kaca','08:00','24°C','48%','Normal','QA']]}});
  await api('/api/work/config',{endpoint:endpoint('work'),token:'test-only-token'});
  await api('/api/temperature/config',{r610Endpoint:endpoint('r610'),lantai5Endpoint:endpoint('lantai5'),r610Token:'test-only-token'});
  await api('/api/internet/config',{endpoint:endpoint('internet'),token:'test-only-token'});
  browser=await chromium.launch({headless:true,executablePath:process.env.OPS_TEST_BROWSER||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'});
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{await window.opsDatabaseReady;await window.opsSaveState();show('work');});
  await page.evaluate(()=>{data.attendance.push(['Pending Employee','17 Nov 2026','08:00','17:00','Hadir']);persist();});
  await page.locator('#workSheetSync').evaluate(element=>element.open=true);
  await page.locator('#workSheetPull').click();
  await page.waitForFunction(()=>document.querySelector('#workSheetStatus')?.textContent.includes('laporan dibaca'));
  assert.equal(await page.evaluate(()=>data.work.length),2,'server pull preserves existing work and shows new records');
  assert.match(await page.locator('#workRows').innerText(),/New spreadsheet job/);
  assert.equal((await api('/api/state')).data.attendance.length,2,'pending attendance saved before pull');
  await page.evaluate(()=>{data.work[0][4]='Edited after sync';persist();});
  await page.evaluate(async()=>window.opsSaveState());
  assert((await api('/api/state')).data.work.some(row=>row[4]==='Edited after sync'),'post-sync edit uses refreshed baseline');
  await page.evaluate(()=>show('server'));
  await page.locator('#googleSheetsDualSync').click();
  await page.waitForFunction(()=>document.querySelector('#googleSheetsDualStatus')?.textContent.includes('Tersimpan di database: 2'));
  assert.equal(await page.evaluate(()=>data.server.length),2,'temperature button uses server sync and refreshes display');
  assert(await page.evaluate(()=>data.server.some(row=>row[3]==='21°C')));
  fixture.lantai5.status=503;saveFixture();
  await page.locator('#googleSheetsDualSync').click();
  await page.waitForFunction(()=>document.querySelector('#googleSheetsDualStatus')?.textContent.includes('sebagian sumber gagal'));
  assert.equal((await api('/api/state')).data.server.length,2,'partial source failure retains previous room data');
  await page.evaluate(()=>show('internet'));
  await page.locator('#internetSheetPull:not([disabled])').waitFor();
  await page.locator('#internetSheetPull').click();
  await page.waitForFunction(()=>document.querySelector('#internetSyncStatus')?.textContent.includes('1 data spreadsheet berhasil'));
  assert.match(await page.locator('#internetRows').innerText(),/Pulled from spreadsheet/);
  await page.locator('#internetSheetPull').click();
  await page.waitForFunction(()=>!document.querySelector('#internetSheetPull').disabled);
  assert.equal((await api('/api/internet/state')).entries.length,1,'repeated Internet pulls are idempotent');
  const internetBase=(await api('/api/internet/state')).entries;
  await Promise.all(['A','B'].map(id=>api('/api/internet/state',{entries:[...internetBase,{...internetBase[0],id:`manual-${id}`,sourceKey:`manual-${id}`}],baseEntries:internetBase})));
  assert.equal((await api('/api/internet/state')).entries.length,3,'concurrent Internet saves preserve independent additions');
  fixture.work.html='<html>Sign in to Google</html>';saveFixture();
  const previous=(await api('/api/state')).data.work;
  await page.evaluate(()=>show('work'));await page.locator('#workSheetPull').click();
  await page.waitForFunction(()=>document.querySelector('#workSheetStatus')?.textContent.startsWith('Gagal:'));
  assert.match(await page.locator('#workSheetStatus').textContent(),/HTML/);
  assert.deepEqual((await api('/api/state')).data.work,previous,'invalid response preserves archive');
  await page.reload({waitUntil:'domcontentloaded'});await page.evaluate(async()=>{await window.opsDatabaseReady;await window.opsSaveState();});
  assert.equal(await page.evaluate(()=>data.server.length),2,'pulled temperature survives reload');
  assert.equal(await page.evaluate(()=>data.attendance.length),2,'attendance survives other module pulls');
  await page.waitForFunction(()=>document.documentElement.dataset.saveStatus==='saved');
  let idleWrites=0;page.on('request',request=>{if(request.method()==='POST'&&request.url().endsWith('/api/state'))idleWrites++;});
  await page.waitForTimeout(1700);
  assert(idleWrites<=1,'idle page does not endlessly save snapshots');
  await page.route('**/api/state',route=>route.request().method()==='POST'?route.abort('failed'):route.continue());
  await page.evaluate(async()=>{
    data.attendance.push(['Retry Employee','18 Nov 2026','08:00','17:00','Hadir']);persist();
    try{await window.opsSaveState();}catch{}
  });
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.saveStatus),'error','save failure is shown instead of a permanent spinner');
  await page.unroute('**/api/state');await page.evaluate(async()=>window.opsSaveState());
  assert.equal((await api('/api/state')).data.attendance.length,3,'retry saves pending records');
  assert.deepEqual(errors,[]);
  console.log('PASS: real server routes with simulated Sheets; work/temperature/Internet buttons, pending saves, post-sync edits, partial failure, invalid HTML, idempotency and reload.');
})().catch(error=>{console.error(error);console.error(logs);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();});
