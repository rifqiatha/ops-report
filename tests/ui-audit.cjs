const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.OPS_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  });
  try {
    const url=process.env.OPS_TEST_URL;
    assert.equal(url,'http://127.0.0.1:43873','Use the disposable regression server');
    const page = await browser.newPage({ viewport:{width:1530,height:900} });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    await page.goto(process.env.OPS_TEST_URL || 'http://127.0.0.1:43873',{waitUntil:'domcontentloaded'});
    await page.evaluate(() => window.opsDatabaseReady);
    if (await page.locator('#login').isVisible()) {
      await page.fill('#password','admin123');
      await page.click('#loginBtn');
    }
    const modules = ['dashboard','employees','attendance','overtime','work','server','reimburse','request','expenses','academy','internet','settings'];
    for (const width of [1530,390,320]) {
      await page.setViewportSize({width,height:900});
      for (const module of modules) {
        await page.evaluate(id => show(id),module);
        await page.locator('#'+module+'.active-page').waitFor();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const failures = await page.locator('#'+module).evaluate(host => {
          const problems = [];
          const columnCount = row => [...row.cells].reduce((total,cell) => total+cell.colSpan,0);
          for (const table of [...host.querySelectorAll('table')].filter(table => table.checkVisibility())) {
            if (table.tHead?.rows.length !== 1) continue;
            const header = table.tHead.rows[0];
            const name = table.tBodies[0]?.id || 'table';
            const rows = [...table.tBodies].flatMap(body => [...body.rows]).filter(row => row.checkVisibility());
            if (rows.some(row => columnCount(row) !== columnCount(header))) problems.push(name+' has mismatched columns');
            if ([...header.cells].some(cell => !cell.textContent.trim()&&!cell.getAttribute('aria-label'))) problems.push(name+' has an unnamed column');
          }
          const actions = [...host.querySelectorAll('.workspace-page-actions button,.workspace-page-actions label.outline')]
            .filter(button => button.checkVisibility()).map(button => button.textContent.trim());
          if (actions.some((label,index)=>actions.indexOf(label)!==index)) problems.push('Duplicate page actions');
          return problems;
        });
        assert.deepEqual(failures,[],module+' at '+width+'px');
      }
      const trigger = page.locator('.ai-fab');
      await trigger.click();
      const dialog = page.getByRole('dialog',{name:'Asisten OPS Report'});
      await dialog.waitFor();
      assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Tutup');
      await page.keyboard.press('Shift+Tab');
      assert.equal(await page.evaluate(()=>document.activeElement.tagName),'SUMMARY');
      await page.keyboard.press('Escape');
      assert.equal(await dialog.isVisible(),false);
      assert.equal(await trigger.evaluate(element=>element===document.activeElement),true);
    }
    await page.evaluate(()=>show('expenses'));
    await page.click('#expenseAdd');
    await page.fill('#exDesc','Catatan QA audit');
    await page.fill('#exAmount','12345');
    const saves='**/api/state';
    await page.route(saves,route=>route.request().method()==='POST'
      ? route.fulfill({status:503,json:{ok:false,error:'Simulasi database sibuk'}})
      : route.continue());
    await page.click('#exSave');
    await page.waitForFunction(()=>document.documentElement.dataset.saveStatus==='error');
    assert.equal(await page.locator('#exDesc').inputValue(),'Catatan QA audit','Failed save leaves the form open');
    await page.unroute(saves);
    await page.click('#exSave');
    await page.locator('#exSave').waitFor({state:'detached'});
    await page.locator('#expenseMonth').selectOption('');
    const expense=page.locator('#expenseRows tr').filter({hasText:'Catatan QA audit'});
    await expense.waitFor();
    await expense.getByRole('button',{name:'Edit',exact:true}).click();
    await page.fill('#exDesc','Catatan QA diperbarui');
    // Use a tiny fixture and stub OCR so CI does not need an external CDN.
    await page.evaluate(()=>{window.Tesseract={recognize:async()=>({data:{text:''}})};});
    const png=await page.evaluate(()=>document.createElement('canvas').toDataURL('image/png').split(',')[1]);
    await page.locator('#exProof').setInputFiles({
      name:'bukti-qa.png',mimeType:'image/png',
      buffer:Buffer.from(png,'base64')
    });
    await page.getByText('Teks tidak terbaca. Isi rincian secara manual.').waitFor();
    assert.equal(await page.locator('#exDesc').inputValue(),'Catatan QA diperbarui');
    await page.click('#exSave');
    const edited=page.locator('#expenseRows tr').filter({hasText:'Catatan QA diperbarui'});
    await edited.waitFor().catch(async error=>{
      throw new Error(error.message+'\n'+await page.locator('#toast').textContent());
    });
    const proof=edited.getByRole('link',{name:'Lihat bukti'});
    await proof.waitFor();
    const proofUrl=url+await proof.getAttribute('href');
    assert.equal((await fetch(proofUrl)).status,200);
    await page.route('**/api/expenses/receipts',route=>route.fulfill({status:503,json:{ok:false}}));
    page.once('dialog',dialog=>dialog.accept());
    await page.click('#expenseDeleteProofs');
    await page.waitForFunction(()=>document.querySelector('#toast')?.textContent.includes('Penghapusan bukti pengeluaran gagal'));
    assert.equal(await proof.isVisible(),true);
    assert.equal((await fetch(proofUrl)).status,200);
    await page.unroute('**/api/expenses/receipts');
    page.once('dialog',dialog=>dialog.accept());
    await edited.getByRole('button',{name:'Hapus',exact:true}).click();
    await edited.waitFor({state:'detached'});
    const state=await (await fetch(url+'/api/state')).json();
    assert.ok(!state.data.expenses.some(row=>row[3].includes('Catatan QA')));
    assert.equal((await fetch(proofUrl)).status,404);

    const catalog=await (await fetch(url+'/api/academy/catalog')).json();
    assert.ok(catalog.files.some(file=>file.name==='Materi QA.txt'));
    const material=await fetch(url+'/api/academy/file?path=Materi%20QA.txt');
    assert.equal(await material.text(),'Materi pengujian OPS Report.');
    await page.evaluate(()=>show('work'));
    const archive=page.locator('#work .attachment-archive');
    const bytes='QA sample,17\n';
    await page.locator('#universalUploadWork').setInputFiles({
      name:'lampiran-qa.csv',mimeType:'text/csv',buffer:Buffer.from(bytes)
    });
    await archive.locator('summary').click();
    const link=archive.getByRole('link',{name:/lampiran-qa.csv/});
    await link.waitFor();
    assert.equal(await (await fetch(url+await link.getAttribute('href'))).text(),bytes);
    assert.deepEqual(errors,[]);
    console.log('PASS: 12 modules, table columns and actions, keyboard access, failed expense save/retry/edit/delete, Academy catalog/file and attachment upload/download.');
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
