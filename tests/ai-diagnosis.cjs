const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright-core');

(async () => {
  const sent = [];
  let failAI = false;
  const mock = createServer(async (request,response) => {
    let raw = '';
    for await (const chunk of request) raw += chunk;
    sent.push(JSON.parse(raw));
    response.writeHead(failAI ? 503 : 200, {'content-type':'application/json'});
    response.end(JSON.stringify(failAI ? {error:{code:'test_unavailable'}} : {
      choices:[{message:{content:'Periksa filter bulan pada halaman Absensi.'},finish_reason:'stop'}]
    }));
  });
  await new Promise(resolve => mock.listen(0,'127.0.0.1',resolve));
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(),'ops-qa-diagnosis-'));
  const url = 'http://127.0.0.1:43879';
  const app = spawn(process.execPath,['server.js'],{env:{...process.env,
    PORT:'43879',OPS_DB_DRIVER:'sqlite',OPS_DB_PATH:path.join(scratch,'test.db'),
    LLM_BASE_URL:'http://127.0.0.1:'+mock.address().port+'/v1',LLM_API_KEY:'test-key',
    LLM_MODELS:'test-model'
  },stdio:'ignore'});
  let browser;
  try {
    for(let i=0;i<60;i++){
      if(app.exitCode!==null)throw new Error('Disposable server did not start');
      if(await fetch(url+'/api/health').then(r=>r.ok).catch(()=>false))break;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    const post = async (route,body) => fetch(url+route,{
      method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)
    });
    assert.ok((await post('/api/state',{data:{attendance:[['PRIVATE NAME','16 Nov 2026','08:20','17:30','Hadir']]}})).ok);
    assert.equal((await post('/api/ai/diagnose',{module:'settings'})).status,400);
    const state = async () => (await (await fetch(url+'/api/state')).json()).data;
    const before = await state();
    browser = await chromium.launch({executablePath:process.env.OPS_TEST_BROWSER||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'});
    const page = await browser.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    const xlsx = path.join(os.tmpdir(),'ops-test-xlsx.js');
    if(fs.existsSync(xlsx)) await page.route('**/xlsx.full.min.js',route=>route.fulfill({path:xlsx,contentType:'application/javascript'}));
    await page.goto(url);
    if(await page.locator('#login').isVisible()){
      await page.fill('#password','admin123');
      await page.click('#loginBtn');
    }
    await page.evaluate(()=>window.opsDatabaseReady);
    await page.locator('.nav[data-page="attendance"]').click();
    let releaseStatus;
    const statusReady = new Promise(resolve => { releaseStatus = resolve; });
    const statusPath = '**/api/ai/status';
    const delayedStatus = async route => {
      await statusReady;
      await route.fulfill({json:{ok:true,configured:false,message:'Status dari panel lama'}}).catch(()=>{});
    };
    await page.route(statusPath, delayedStatus, {times:1});
    const startedStatus = page.waitForRequest(request=>request.url().endsWith('/api/ai/status'));
    await page.click('.ai-fab');
    await startedStatus;
    const summaryButton=page.getByRole('button',{name:'Ringkas',exact:true});
    assert.equal(await summaryButton.isDisabled(),true,'Summary waits for configuration status');
    await page.keyboard.press('Escape');
    releaseStatus();
    await page.locator('[data-period-month="attendance"]').selectOption('0');
    await page.click('.ai-fab');
    await page.waitForFunction(()=>[...document.querySelectorAll('.ai-box button')].some(button=>button.textContent==='Ringkas'&&!button.disabled));
    assert.doesNotMatch(await page.locator('.ai-box > .ai-out').innerText(),/Status dari panel lama/);
    await page.locator('.ai-diagnosis summary').click();
    const finding = page.locator('#diagnosticFinding');
    const advice = page.locator('#diagnosticAdvice');
    await finding.getByText('Arsip ada di periode lain.',{exact:false}).waitFor();
    assert.equal(sent.length,0,'Basic diagnosis does not call a provider');
    const preview = page.locator('#diagnosticPreview');
    await preview.setInputFiles({name:'private-employee.csv',mimeType:'text/csv',
      buffer:Buffer.from('First Name,Record Date,Earliest Time,Latest Time\nPRIVATE NAME,2026-11-16,08:20:38,17:30:51\n')});
    await finding.getByText('1 baris dengan detik',{exact:false}).waitFor();
    await page.click('#diagnosticExplain');
    await advice.getByText('Saran AI',{exact:false}).waitFor();
    assert.equal(sent.length,1);
    const content = JSON.stringify(sent[0].messages);
    assert.doesNotMatch(content,/PRIVATE NAME|test-key|private-employee|08:20:38/);
    failAI = true;
    await page.click('#diagnosticExplain');
    await advice.getByText('AI belum tersedia.',{exact:false}).waitFor();
    assert.match(await finding.innerText(),/Pratinjau/);
    await page.route('**/api/ai/diagnose',route=>route.abort());
    await page.click('#diagnosticCheck');
    await advice.getByText('Server tidak merespons.',{exact:false}).waitFor();
    assert.match(await finding.innerText(),/Pratinjau/);
    await page.unroute('**/api/ai/diagnose');
    await page.getByRole('button',{name:'Buka filter'}).click();
    await page.evaluate(()=>window.addEventListener('ops:diagnosis',event=>{window.qaOperation=event.detail;}));
    await page.locator('#attendanceImportFile').setInputFiles({
      name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from('wrong,header\n1,2\n')
    });
    await page.waitForFunction(()=>window.qaOperation?.stage==='read_failed',null,{timeout:8000});
    await page.click('.ai-fab');
    await finding.getByText('File belum berhasil dibaca.',{exact:false}).waitFor();
    await page.locator('#diagnosticModule').selectOption('work');
    await page.click('#diagnosticCheck');
    await finding.getByText('Koneksi spreadsheet belum lengkap.',{exact:false}).waitFor();
    assert.deepEqual(await state(),before,'Diagnostics and preview preserve data');
    assert.deepEqual(errors,[]);
    console.log('PASS: diagnosis, hidden period, invalid XLS/CSV input, preview, read-only state, data minimization, provider 503, and backend outage.');
  } finally {
    await browser?.close();
    app.kill();
    mock.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
