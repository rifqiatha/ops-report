/* Disposable database only; no production records or credentials. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright-core');
const { mergeAttendance } = require('../dist/data-integrity.js');
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-integrity-'));
const port = 43872;
const url = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['server.js'], {
  cwd: path.join(__dirname, '..'),
  env: { ...process.env, OPS_DB_DRIVER:'sqlite', OPS_DB_PATH:path.join(directory,'test.db'), PORT:String(port) },
  stdio: ['ignore', 'pipe', 'pipe']
});
let logs = '';
server.stdout.on('data', chunk => logs += chunk);
server.stderr.on('data', chunk => logs += chunk);
const request = async (body) => {
  const response = await fetch(`${url}/api/state`, body ? {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)} : {});
  return { status:response.status, body:await response.json() };
};
let browser;
(async () => {
  for (let i=0;i<80;i++) {
    if (server.exitCode !== null) throw new Error(logs);
    try { if ((await fetch(`${url}/api/health`)).ok) break; } catch {}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  const old=['Employee A','01 Nov 2026','08:00:00','17:00:00','Hadir'];
  const b=['Employee B','02 Nov 2026','08:10:00','17:30:00','Hadir'];
  await request({data:{attendance:[old],work:[],reimburse:[['RB-TEST','1 Nov 2026','QA','Evidence','Rp1000','Menunggu']]}});
  const baseline=(await request()).body.data;
  const additions = await Promise.all([
    request({baseData:baseline,data:{attendance:[old,b]}}),
    request({baseData:baseline,data:{work:[['1 Nov 2026','Server','QA','test','done']]}})
  ]);
  assert(additions.every(result=>result.status===200));
  let live=(await request()).body.data;
  assert.equal(live.attendance.length,2,'concurrent attendance addition retained');
  assert.equal(live.work.length,1,'partial save retains other modules');
  assert.equal(live.reimburse.length,1,'partial save retains receipts module');
  const editBase=live;
  const edited=[...b]; edited[3]='18:00:00';
  assert.equal((await request({baseData:editBase,data:{attendance:[old,edited]}})).status,200);
  assert.equal((await request({baseData:editBase,data:{attendance:[old]}})).status,409,'stale deletion must report a conflict');
  const before=JSON.stringify((await request()).body.data);
  assert.equal((await request({data:{attendance:Array(10001).fill(old)}})).status,400,'oversized rows rejected, not truncated');
  assert.equal((await request({data:{attendance:['not a row']}})).status,400,'invalid rows rejected');
  assert.equal(JSON.stringify((await request()).body.data),before,'invalid request does not alter data');
  const preferenceBase = (await request()).body.preferences;
  assert.equal((await request({data:{},preferences:{'ops-test-one':'a'},basePreferences:preferenceBase})).status,200);
  assert.equal((await request({data:{},preferences:{'ops-test-two':'b'},basePreferences:preferenceBase})).status,200);
  assert.equal((await request()).body.preferences['ops-test-one'],'a','independent preference edits retained');
  assert.equal((await request({data:{},preferences:{'ops-test-one':'stale'},basePreferences:preferenceBase})).status,409);
  const requestPref='ops-request-final';
  const common=(await request()).body.preferences;
  const editRequest=docs=>request({data:{},preferences:{[requestPref]:JSON.stringify(docs)},basePreferences:common});
  assert.equal((await editRequest({'PB-A':{purpose:'A'}})).status,200);
  assert.equal((await editRequest({'PB-B':{purpose:'B'}})).status,200,'Different documents merge');
  assert.deepEqual(JSON.parse((await request()).body.preferences[requestPref]),{'PB-A':{purpose:'A'},'PB-B':{purpose:'B'}});
  assert.equal((await editRequest({'PB-A':{purpose:'stale'}})).status,409,'Same document keeps conflict protection');
  const requestRow=['PB-C','22 Des 2026','Item lama','1 item','Pemasangan','Menunggu'];
  assert.equal((await request({data:{request:[requestRow]}})).status,200);
  const requestBaseline={request:[requestRow]};
  const approved=[...requestRow.slice(0,5),'Disetujui'];
  const revised=[requestRow[0],requestRow[1],'2 item pengajuan','2 item','Pemasangan tahap 2','Menunggu'];
  assert.equal((await request({baseData:requestBaseline,data:{request:[approved]}})).status,200);
  assert.equal((await request({baseData:requestBaseline,data:{request:[revised]}})).status,200,'A status update merges with another tab editing the details');
  const expected=[...revised.slice(0,5),'Disetujui'];
  assert.deepEqual((await request()).body.data.request,[expected]);
  assert.equal((await request({baseData:requestBaseline,data:{request:[revised]}})).status,200,'Safe retry preserves the other change');
  assert.equal((await request({baseData:requestBaseline,data:{request:[[...requestRow.slice(0,4),'Keperluan konflik','Menunggu']]}})).status,409);
  assert.equal((await request({baseData:requestBaseline,data:{request:[]}})).status,409);
  assert.equal((await request({baseData:{request:[]},data:{request:[requestRow]}})).status,409,'Concurrent new records cannot reuse an existing code');
  assert.deepEqual((await request()).body.data.request,[expected],'Conflicts preserve the existing document');
  const uploadAttachment = async(name,content) => {
    const response=await fetch(`${url}/api/attachments`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({module:'work',name,content:Buffer.from(content).toString('base64')})});
    assert.equal(response.status,200);return (await response.json()).item;
  };
  const firstFile=await uploadAttachment('first.csv','one,two');
  await uploadAttachment('second.csv','three,four');
  assert.equal((await uploadAttachment('first.csv','one,two')).id,firstFile.id,'duplicate attachment does not multiply files');
  assert.equal((await (await fetch(`${url}/api/attachments?module=work`)).json()).items.length,2,'all original attachments retained');
  assert.equal(await (await fetch(`${url}/api/attachments/${firstFile.id}`)).text(),'one,two','attachment downloads original bytes');
  assert(fs.readdirSync(path.join(directory,'state-backups')).length>0,'recovery snapshots created');
  const combined=mergeAttendance([old],[['Employee A','2026-11-01','','18:00:00','Hadir']]);
  const legacy = ['Employee A','01 Nov 2026','08:29','17:17','Hadir'];
  const full = ['Employee A','01 Nov 2026','08:29:17','17:17:50','Hadir'];
  for (const [previous,incoming] of [[legacy,full],[full,legacy]]) {
    assert.deepEqual(mergeAttendance([previous],[incoming])[0].slice(2,4),full.slice(2,4));
  }
  assert.equal(combined.length,1); assert.equal(combined[0][2],'08:00:00'); assert.equal(combined[0][3],'18:00:00');

  browser=await chromium.launch({headless:true,executablePath:process.env.OPS_TEST_BROWSER||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const xlsx=path.join(os.tmpdir(),'ops-test-xlsx.js');
  assert(fs.existsSync(xlsx),'Download xlsx.full.min.js to the temporary ops-test-xlsx.js before running this test.');
  await page.route('**/xlsx.full.min.js',route=>route.fulfill({path:xlsx,contentType:'application/javascript'}));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{await window.opsDatabaseReady;show('attendance');});
  await page.waitForTimeout(200); // Guards against the former delayed importer override.
  const csv=(name,rows)=>({name,mimeType:'text/csv',buffer:Buffer.from('First Name,Last Name,Record Date,Earliest Time,Latest Time\n'+rows.join('\n'))});
  const upload=async(selector,files)=>{
    await page.locator(selector).setInputFiles(files);
    await page.waitForFunction(()=>!window.__opsAttendanceImportBusy);
    const toast=await page.locator('#toast').textContent();
    assert(!toast.startsWith('Gagal'),toast);
  };
  await upload('#attendanceImportFile',csv('nov.csv',['New,Employee,2026-11-03,08:01:12,17:04:16']));
  await upload('#attendanceImportFile',[
    csv('dec.csv',['New,Employee,2026-12-02,08:02:20,17:35:40']),
    csv('second.csv',['Other,Employee,2026-12-02,08:03:00,18:00:00'])
  ]);
  const rows=(await request()).body.data.attendance;
  assert.equal(rows.length,5,'separate and batch uploads append, without dropping old data');
  assert(rows.some(row=>row[0]==='New Employee'&&row[2]==='08:01:12'),'full employee name and seconds retained');
  await upload('#universalUploadAttendance',csv('same.csv',['New,Employee,2026-11-03,08:01:12,17:04:16']));
  assert.equal((await request()).body.data.attendance.length,5,'alternate upload uses the same parser and is idempotent');
  await page.locator('#attendanceImportFile').setInputFiles([
    csv('valid.csv',['Third,Person,2026-12-04,08:00:00,17:00:00']),csv('invalid.csv',['this,is,not,a,date'])
  ]);
  await page.waitForFunction(()=>!window.__opsAttendanceImportBusy);
  assert.match(await page.locator('#toast').textContent(),/Gagal/);
  assert.equal((await request()).body.data.attendance.length,5,'one invalid file rejects the whole batch');
  const XLSX=require(xlsx),book=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([
    ['Daily Attendance'],['First Name','Last Name','Record Date','Earliest Time','Latest Time'],
    ['Spreadsheet','User',new Date(2026,11,7),8/24,17/24]
  ]),'First');
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([
    ['First Name','Last Name','Record Date','Earliest Time','Latest Time'],
    ['Another','User',new Date(2026,11,8),'IZIN KE DOKTER','']
  ]),'Second');
  await upload('#attendanceImportFile',{name:'multi-sheet.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(XLSX.write(book,{type:'array',bookType:'xlsx'}))});
  const sheetRows=(await request()).body.data.attendance;
  assert.equal(sheetRows.length,7,'all worksheets imported');
  assert(sheetRows.some(row=>row[0]==='Spreadsheet User'&&row[2]==='08:00:00'),'numeric Excel times preserved');
  assert(sheetRows.some(row=>row[0]==='Another User'&&row[2]==='IZIN KE DOKTER'),'leave reason preserved');
  await upload('#attendanceImportFile',{name:'employee-names.csv',mimeType:'text/csv',buffer:Buffer.from('Employee Name,Date,Check In,Check Out\nNamed Employee,2026-12-09,08:02:00,17:10:00')});
  assert((await request()).body.data.attendance.some(row=>row[0]==='Named Employee'&&row[2]==='08:02:00'),'common spreadsheet employee/check-in headers accepted');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.evaluate(async()=>{await window.opsDatabaseReady;});
  assert.equal(await page.evaluate(()=>data.attendance.length),8,'archive survives reload');
  await page.evaluate(()=>show('work'));
  await page.locator('#universalUploadWork').setInputFiles({name:'proof.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\nQA attachment\n%%EOF')});
  await page.waitForFunction(()=>document.querySelector('#work .attachment-archive summary')?.textContent.includes('(3)'));
  assert.equal(await page.locator('#work .attachment-list a').count(),3,'generic upload preserves all attachments and renders downloadable links');
  assert.equal(errors.length,0,errors.join('\n'));
  for(const width of [1440,900,390]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(()=>{show('attendance');});
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`no overflow at ${width}`);
  }
  console.log('PASS: concurrent/partial saves, conflicts, validation, recovery snapshots, separate/batch/alternate imports, duplicate import, invalid batch rollback, reload and responsive attendance.');
})().catch(error=>{console.error(error);console.error(logs);process.exitCode=1;}).finally(async()=>{
  await browser?.close();
  server.kill();
  // Temp database remains available for debugging; never touch a production volume.
});
