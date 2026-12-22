const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const url=process.env.OPS_TEST_URL;
assert.equal(url,'http://127.0.0.1:43873');
const fixture={
  reimburse:Array.from({length:18},(_,i)=>['RB-'+(i+1),i===17?'31 Okt 2026':'1 Nov 2026','QA','Beli '+i,i===17?'Rp1.198.300':'Rp9.000',i===17?'Disetujui':'Menunggu']),
  request:[['PB-10','12 Nov 2026','Kertas','12 pcs','Arsip','Menunggu'],['PB-2','2 Nov 2026','Kabel','2 pcs','Server','Disetujui']],
  expenses:[['exp01','2026-11-10','Makanan','Bakso','A',5000,false],['exp02','2026-11-11','Makanan','Ayam','B',12000,false]],
  work:Array.from({length:55},(_,i)=>['16 Nov 2026','Network','Pekerjaan '+(i+1),'Uji','Selesai']),
  attendance:[['QA','16 Nov 2026','08:10','17:00','Hadir'],['QA','17 Nov 2026','07:01','18:30','Hadir']],
  server:[['16/11/2026','Lantai 5','10:00','23°C','50%','Normal',''],['17/11/2026','Lantai 5','10:00','22°C','55%','Normal','']]
};
async function run(){
  assert.ok((await fetch(url+'/api/state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:fixture})})).ok);
  const browser=await chromium.launch({executablePath:process.env.OPS_TEST_BROWSER||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'});
  try{
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.stack));
    page.setDefaultTimeout(5000);
    await page.route('**/api/state',async route=>{
      if(route.request().method()==='GET')await new Promise(resolve=>setTimeout(resolve,300));
      await route.continue();
    });
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>window.opsDatabaseReady);
    if(await page.locator('#login').isVisible()){
      await page.fill('#password','admin123');await page.click('#loginBtn');
    }
    const showPage=key=>page.evaluate(k=>show(k),key);
    const header=(body,n)=>page.locator('table:has(#'+body+') thead th').nth(n);
    const first=(body,n=0)=>page.locator('#'+body+' tr').first().locator('td').nth(n).innerText();
    const original=await page.evaluate(()=>JSON.stringify(data));
    await showPage('reimburse');
    const rb='reimburseRows';
    await header(rb,4).click();
    await header(rb,4).press('Enter');
    assert.equal(await first(rb),'RB-18');
    await header(rb,4).click();
    assert.equal(await first(rb),'RB-1');
    await header(rb,1).click();
    assert.equal(await first(rb),'RB-18');
    await page.locator('#reimburseRows [data-edit]').first().click();
    assert.equal(await page.innerText('#finalReimbursementModal h3'),'RB-18');
    await page.click('#finalReimbursementModal .close');
    await page.click('[data-erp-filter="reimburse"] [data-status="setuju"]');
    await header(rb,0).click();
    assert.equal(await page.locator('#reimburseRows tr').count(),1);
    await showPage('request');
    await header('requestRows',3).click();
    assert.equal(await first('requestRows'),'PB-2');
    await header('requestRows',4).click();
    assert.equal(await first('requestRows'),'PB-10');
    await showPage('expenses');
    await header('expenseRows',4).click();
    assert.equal(await first('expenseRows',2),'Bakso');
    await header('expenseRows',4).click();
    assert.equal(await first('expenseRows',2),'Ayam');
    await showPage('work');
    const print=()=>page.evaluate(()=>{
      let html='';
      window.open=()=>({document:{write:s=>html+=s,close(){}},print(){}});
      document.getElementById('workPrintFiltered').click();
      return [...new DOMParser().parseFromString(html,'text/html').querySelectorAll('tbody tr')].map(row=>[...row.cells].map(c=>c.textContent));
    });
    const before=await print();
    assert.equal(before.length,55);
    await header('workRows',2).click();
    await header('workRows',2).click();
    assert.equal(await first('workRows',2),'Pekerjaan 55');
    assert.deepEqual(await print(),before);
    assert.deepEqual(before.map(row=>Number(row[0])),before.map((_,i)=>i+1));
    await showPage('attendance');
    await header('attendanceRows',2).click();
    assert.equal(await first('attendanceRows',2),'07:01');
    await showPage('server');
    await header('serverRows',4).click();
    await page.waitForSelector('#serverRows .server-row-number');
    assert.equal(await first('serverRows',4),'22°C');
    await showPage('overtime');
    await header('otRows',1).click();
    await showPage('internet');
    await header('internetRows',1).click();
    assert.equal(await page.evaluate(()=>JSON.stringify(data)),original);
    await page.evaluate(()=>window.opsSaveState());
    const saved=await (await fetch(url+'/api/state')).json();
    for(const [key,rows] of Object.entries(fixture))assert.deepEqual(saved.data[key],rows,key);
    await page.reload();
    await page.evaluate(()=>window.opsDatabaseReady);
    assert.deepEqual(await page.evaluate(()=>data.expenses),fixture.expenses);
    assert.deepEqual(errors,[]);
    console.log('PASS: sorting across pages, numeric values, dates, status filters, targeted edit, unchanged data and sequential print.');
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
