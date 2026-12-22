const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const url=process.env.OPS_TEST_URL;
assert.equal(url,'http://127.0.0.1:43873');
const rb='RB-QA-100',pb='PB-QA-101';
const palette={header:'#123abc',body:'#f1f2f3',total:'#e0fae1'};
const rbKey='ops-reimbursement-letter',pbKey='ops-request-final';
const rbColors='ops-reimbursement-table-colors',pbColors='ops-request-table-colors';
const preferences={
  [rbColors]:{[rb]:palette},[pbColors]:{[pb]:palette},
  [rbKey]:{[rb]:{letterDate:'2026-11-18',requester:'QA',recipient:'QA Tujuan',closing:'Penutup RB',status:'Disetujui',items:[{name:'Galon QA',quantity:'2 pcs',amount:'60000'}]}},
  [pbKey]:{[pb]:{date:'2026-11-18',requester:'QA',recipient:'QA Tujuan',invoiceNumber:'INV-QA-01',company:'QA Corp',items:[{name:'Kabel QA',quantity:'2',unit:'pcs',price:'15000'}]}},
  'ops-request-openings':{[pb]:'Pembuka QA'},
  'ops-request-invoice-headers':{[pb]:{city:'Bandung'}},
  'ops-request-invoice-closings':{[pb]:'Penutup invoice QA'}
};
async function state(body){
  const response=await fetch(url+'/api/state',body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:undefined);
  assert(response.ok,await response.clone().text());
  return response.json();
}
async function run(){
  await state({
    data:{
      attendance:[['QA','18 Nov 2026','08:00','17:00','Hadir']],
      reimburse:[[rb,'18 Nov 2026','QA','Galon QA','Rp60.000','Disetujui']],
      request:[[pb,'18 Nov 2026','Kabel QA','2 pcs','Kebutuhan QA','Disetujui']]
    },
    preferences:Object.fromEntries(Object.entries(preferences).map(([key,value])=>[key,JSON.stringify(value)]))
  });
  assert.equal((await state()).data.reimburse[0][0],rb);
  const browser=await chromium.launch({headless:true,executablePath:process.env.OPS_TEST_BROWSER||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'});
  try{
    const context=await browser.newContext({permissions:['clipboard-read','clipboard-write']});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.stack));
    const warnings=[];
    page.on('console',message=>{if(message.type()==='warning')warnings.push(message.text());});
    await page.addInitScript(()=>{const open=window.open.bind(window);window.open=(...args)=>{const win=open(...args);if(win)win.print=()=>{};return win;};});
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>window.opsDatabaseReady);
    if(await page.locator('#login').isVisible()){
      await page.locator('#password').fill('admin123');
      await page.locator('#loginBtn').click();
    }
    assert.equal(await page.evaluate(()=>data.reimburse[0][0]),rb);
    const get=(snapshot,key,id)=>JSON.parse(snapshot.preferences[key])[id];
    for(const [module,id,prefix,key,colorKey] of [['reimburse',rb,'rb',rbKey,rbColors],['request',pb,'rq',pbKey,pbColors]]){
      await page.locator(`.nav[data-page="${module}"]`).click();
      const copy=page.getByRole('button',{name:`Salin surat ${id}`});
      await copy.click({timeout:5000}).catch(async error=>{
        throw new Error(error.message+' '+JSON.stringify(await page.locator(`#${module}Rows tr`).evaluateAll(rows=>rows.map(row=>row.cells[0]?.textContent)))+' '+[...errors,...warnings].join(' | '));
      });
      const hex=page.locator(`#${prefix}HeaderColorHex`);
      if(module==='reimburse'){
        const controls=page.locator('#finalReimbursementModal .receipt-upload-actions > .outline');
        for(const width of [1280,390]){
          await page.setViewportSize({width,height:900});
          const sizes=await controls.evaluateAll(nodes=>nodes.map(node=>{
            const {width,height}=node.getBoundingClientRect();
            return [Math.round(width),Math.round(height)];
          }));
          assert.equal(sizes.length,3);
          assert.deepEqual(sizes,[sizes[0],sizes[0],sizes[0]]);
        }
        await page.setViewportSize({width:1280,height:900});
      }
      assert.equal(await hex.inputValue(),'#123ABC');
      await page.getByRole('button',{name:'Salin kode warna Kepala tabel'}).click();
      assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'#123ABC');
      if(module==='request'){
        assert.equal(await page.locator('#fqOpening').inputValue(),'Pembuka QA');
        assert.equal(await page.locator('#fqInvoiceClosing').inputValue(),'Penutup invoice QA');
        assert.equal(await page.locator('[data-ih="city"]').inputValue(),'Bandung');
        assert.match(await page.locator('#fqInvoiceNumber').inputValue(),/^INV-PB-\d{4}-\d+$/);
      }else assert.equal(await page.locator('#rbStatus').inputValue(),'Menunggu');
      const [popup]=await Promise.all([page.waitForEvent('popup'),page.locator(module==='reimburse'?'#rbPrint':'#fqPrintRequest').click()]);
      assert.match(await popup.locator('body').innerText(),module==='reimburse'?/Galon QA/:/Kabel QA/);
      assert.match(await popup.content(),/#123abc/i);
      if(module==='request'){
        assert.match(await popup.locator('.paper-table').innerText(),/SUBTOTAL\s+Rp\s*30\.000/);
        assert.doesNotMatch(await popup.locator('.paper-table').innerText(),/ESTIMASI TOTAL/);
      }
      await popup.close();
      await page.evaluate(()=>window.opsSaveState());
      assert.equal((await state()).data[module].length,1,'printing a draft does not save it');
      await copy.click();
      await hex.fill('ABCDEF');
      await hex.press('Tab');
      assert.equal(await hex.inputValue(),'#ABCDEF');
      await page.locator(module==='reimburse'?'#rbSave':'#fqSave').click();
      await page.evaluate(()=>window.opsSaveState());
      const saved=await state();
      const copyRow=saved.data[module].find(row=>row[0]!==id);
      assert.equal(saved.data[module].length,2);
      assert.equal(copyRow[5],'Menunggu');
      assert.deepEqual(get(saved,key,id),preferences[key][id]);
      assert.deepEqual(get(saved,key,copyRow[0]).items,preferences[key][id].items);
      assert.deepEqual(get(saved,colorKey,id),palette);
      assert.deepEqual(get(saved,colorKey,copyRow[0]),{...palette,header:'#abcdef'});
      if(module==='request'){
        assert.equal(get(saved,key,copyRow[0]).invoiceNumber,'INV-'+copyRow[0]);
        assert.equal(get(saved,'ops-request-invoice-headers',copyRow[0]).city,'Bandung');
        assert.equal(get(saved,'ops-request-invoice-closings',copyRow[0]),'Penutup invoice QA');
      }
      await page.locator(module==='reimburse'?'#finalReimbursementModal .close':'#finalRequestModal .close').click();
      // Simulate a server response with the opposite order to the visible table.
      const row=code=>page.locator('#'+module+'Rows tr').filter({hasText:code});
      const edit=code=>row(code).locator('[data-edit],[data-request-document]').first().click();
      const modal=page.locator(module==='reimburse'?'#finalReimbursementModal':'#finalRequestModal');
      await page.evaluate(key=>{data[key].reverse();},module);
      await edit(id);
      assert.equal(await modal.locator('h3').innerText(),id);
      await modal.locator('.close').click();
      await edit(copyRow[0]);
      assert.equal(await modal.locator('h3').innerText(),copyRow[0]);
      await page.locator(module==='reimburse'?'#rbRequester':'#fqRequester').fill('Edited QA');
      await page.locator(module==='reimburse'?'#rbSave':'#fqSave').click();
      await page.evaluate(()=>window.opsSaveState());
      const changed=await state();
      assert.equal(get(changed,key,copyRow[0]).requester,'Edited QA');
      assert.deepEqual(get(changed,key,id),preferences[key][id]);
      await modal.locator('.close').click();
      await page.evaluate(key=>{data[key].reverse();},module);
      let confirmation='';
      page.once('dialog',async dialog=>{confirmation=dialog.message();await dialog.accept();});
      await row(copyRow[0]).getByRole('button',{name:'Hapus',exact:true}).click();
      assert.ok(confirmation.includes(copyRow[0]),confirmation);
      await page.evaluate(()=>window.opsSaveState());
      const remaining=await state();
      assert.deepEqual(remaining.data[module].map(record=>record[0]),[id]);
      assert.deepEqual(get(remaining,key,id),preferences[key][id]);
    }
    const discardRequestDraft=async()=>{
      const discard=page.getByRole('button',{name:'Buang draf lokal'});
      await discard.waitFor();
      page.once('dialog',dialog=>dialog.accept());
      await discard.click();
    };
    const requestRow=page.locator('#requestRows tr').filter({hasText:pb});
    await requestRow.locator('[data-request-document]').click();
    assert.equal(await page.locator('#requestInvoiceSection').evaluate(details=>details.open),false);
    await page.locator('#finalRequestModal .close').click();
    await page.locator('.nav[data-page="settings"]').click();
    const png=await page.evaluate(()=>{
      const canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d');
      ctx.fillText('QA',12,20);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await page.locator('input[data-signature="pelaksana"]').setInputFiles({
      name:'signature-qa.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')
    });
    await page.locator('#preview-pelaksana img').waitFor();
    await page.evaluate(()=>window.opsSaveState());
    await page.locator('.nav[data-page="request"]').click();
    await requestRow.locator('[data-request-invoice]').click();
    const invoice=page.locator('#requestInvoiceSection');
    const dropdown=invoice.locator('.invoice-print-dropdown');
    const chooseParts=()=>dropdown.locator('summary').click();
    assert.equal(await invoice.evaluate(details=>details.open),true);
    assert.equal(await page.locator('#fqInvoiceNumber').inputValue(),'INV-QA-01');
    assert.equal(await page.locator('#fqInvoiceNumber').getAttribute('readonly'),'');
    await invoice.locator(':scope > summary').click();
    assert.equal(await page.locator('#fqBankName').isVisible(),false);
    await invoice.locator(':scope > summary').click();
    await page.fill('#fqBankName','Bank QA');
    await page.fill('#fqBankAccount','00123456789');
    await page.fill('#fqInvoiceNotes','Mohon sertakan nomor invoice.');
    await page.fill('#fqPhone','0812000000');
    assert.equal(await dropdown.evaluate(details=>details.open),false);
    const fieldPosition=await page.locator('#fqBankName').evaluate(node=>node.getBoundingClientRect().top+node.closest('.modal-card').scrollTop);
    await chooseParts();
    assert.equal(await page.locator('#fqBankName').evaluate(node=>node.getBoundingClientRect().top+node.closest('.modal-card').scrollTop),fieldPosition);
    await page.uncheck('[data-invoice-section="payment"]');
    assert.equal(await dropdown.locator('[data-invoice-count]').innerText(),'10/11');
    await page.keyboard.press('Escape');
    assert.equal(await dropdown.evaluate(details=>details.open),false);
    await page.setViewportSize({width:390,height:844});
    await chooseParts();
    const mobileMenu=await dropdown.locator('fieldset').boundingBox();
    const mobileModal=await page.locator('#finalRequestModal .modal-card').boundingBox();
    assert.ok(mobileMenu.x>=mobileModal.x&&mobileMenu.x+mobileMenu.width<=mobileModal.x+mobileModal.width);
    await dropdown.locator('summary').press('Escape');
    await page.setViewportSize({width:1280,height:900});
    await page.click('#fqSave');
    await page.evaluate(()=>window.opsSaveState());
    assert.equal(get(await state(),pbKey,pb).invoiceSections.payment,false);
    const [invoicePrint]=await Promise.all([page.waitForEvent('popup'),page.click('#fqPrintInvoice')]);
    await invoicePrint.locator('.invoice').waitFor();
    assert.equal(await invoicePrint.locator('.invoice h1').innerText(),'INVOICE');
    assert.match(await invoicePrint.locator('.invoice-meta').innerText(),/INV-QA-01/);
    assert.equal(await invoicePrint.locator('[data-invoice-payment]').count(),0);
    assert.match(await invoicePrint.locator('[data-invoice-notes]').innerText(),/Mohon sertakan/);
    assert.match(await invoicePrint.locator('[data-invoice-contact]').innerText(),/0812000000/);
    assert.match(await invoicePrint.locator('.invoice-amount').innerText(),/Rp\s*30\.000/);
    assert.equal(await invoicePrint.locator('.invoice-signature img').getAttribute('src'),'data:image/png;base64,'+png);
    await invoicePrint.emulateMedia({media:'print'});
    const printed=await invoicePrint.locator('.invoice').evaluate(element=>{
      const hero=element.querySelector('.invoice-hero'), table=element.querySelector('.invoice-table'), footer=element.querySelector('.invoice-footer');
      return {
        heading:getComputedStyle(hero.querySelector('h1')).color,
        headingBackground:getComputedStyle(hero).backgroundColor,
        footerText:getComputedStyle(footer.querySelector('b')).color,
        tableHeader:getComputedStyle(table.querySelector('th')).backgroundColor,
        spaceBeforeFooter:footer.getBoundingClientRect().top-element.querySelector('.invoice-summary').getBoundingClientRect().bottom
      };
    });
    assert.equal(printed.heading,'rgb(255, 255, 255)');
    assert.equal(printed.headingBackground,'rgb(34, 42, 52)');
    assert.equal(printed.footerText,'rgb(255, 255, 255)');
    assert.equal(printed.tableHeader,'rgb(221, 231, 240)');
    assert.ok(Math.abs(printed.spaceBeforeFooter)<2,'Contact and signature sit directly below the totals');
    const pdf=await invoicePrint.pdf({path:process.env.OPS_INVOICE_REVIEW_PDF,preferCSSPageSize:true});
    assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1);
    await invoicePrint.close();
    await requestRow.locator('[data-request-invoice]').click();
    assert.equal(await page.locator('[data-invoice-section="payment"]').isChecked(),false);
    await chooseParts();
    await page.check('[data-invoice-section="payment"]');
    await page.keyboard.press('Escape');
    await page.locator('#fqItems [data-rq-qty]').first().fill('0');
    await page.click('#fqPrintInvoice');
    assert.equal(await page.locator('#finalRequestModal').isVisible(),true);
    await page.locator('#fqItems [data-rq-qty]').first().fill('2');
    await page.evaluate(()=>{
      for(let index=2;index<=42;index++){
        document.querySelector('#fqAdd').click();
        const row=document.querySelector('#fqItems').lastElementChild;
        row.querySelector('[data-rq-name]').value='Item pengujian '+index+' dengan nama panjang untuk menguji cetak lintas halaman';
        row.querySelector('[data-rq-qty]').value='1';
        row.querySelector('[data-rq-price]').value='1000';
      }
    });
    const [longInvoice]=await Promise.all([page.waitForEvent('popup'),page.click('#fqPrintInvoice')]);
    await longInvoice.locator('.invoice').waitFor();
    assert.equal(await longInvoice.locator('.invoice-table tbody tr').count(),42);
    assert.match(await longInvoice.locator('[data-invoice-payment]').innerText(),/Nomor rekening\s+00123456789/);
    const longPdf=await longInvoice.pdf({preferCSSPageSize:true,printBackground:true});
    assert.ok((longPdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length>1);
    await longInvoice.close();
    assert.equal(get(await state(),pbKey,pb).items.length,1,'Printing a long draft does not change saved items');
    await requestRow.locator('[data-request-invoice]').click();
    await discardRequestDraft();
    await chooseParts();
    await page.check('[data-invoice-section="payment"]');
    for(const section of ['title','number','date','recipient','bankAccount','items','total','notes','contact','signature']){
      await page.uncheck(`[data-invoice-section="${section}"]`);
    }
    await page.keyboard.press('Escape');
    const [hiddenInvoice]=await Promise.all([page.waitForEvent('popup'),page.click('#fqPrintInvoice')]);
    await hiddenInvoice.locator('[data-invoice-payment]').waitFor();
    assert.equal(await hiddenInvoice.locator('.invoice > *').count(),1);
    assert.match(await hiddenInvoice.locator('.invoice').innerText(),/Bank QA/);
    assert.doesNotMatch(await hiddenInvoice.locator('.invoice').innerText(),/00123456789/);
    await hiddenInvoice.close();
    await requestRow.locator('[data-request-invoice]').click();
    await discardRequestDraft();
    const originalItem=page.locator('#fqItems tr').first();
    assert.equal(await originalItem.locator('[data-rq-optional]').inputValue(),'main','Legacy items are main items');
    const updateItem=async (row,name,price)=>{
      await row.locator('[data-rq-name]').fill(name);
      await row.locator('[data-rq-qty]').fill('1');
      await row.locator('[data-rq-price]').fill(price);
    };
    await updateItem(originalItem,'Perangkat A','7550000');
    for(const [name,price,isOptional] of [['Layanan B','800000',false],['Instalasi C','1000000',false],['Kabel tambahan','1110000',true],['Switch tambahan','850000',true]]){
      await page.click(isOptional?'#fqAddOptional':'#fqAdd');
      const row=page.locator('#fqItems tr').last();
      assert.equal(await row.locator('[data-rq-optional]').inputValue(),isOptional?'optional':'main');
      await updateItem(row,name,price);
    }
    assert.match(await page.locator('#fqCostSummary').innerText(),/9\.350\.000.*1\.960\.000.*11\.310\.000/);
    const stateRoute='**/api/state';
    await page.route(stateRoute,route=>route.request().method()==='POST'
      ?route.fulfill({status:503,json:{ok:false,error:'Simulasi simpan gagal'}}):route.continue());
    await page.click('#fqSave');
    await page.getByRole('status').filter({hasText:'Server belum menyimpan'}).waitFor();
    assert.equal(get(await state(),pbKey,pb).items.length,1);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.evaluate(()=>window.opsDatabaseReady);
    await page.locator('.nav[data-page="request"]').click();
    await requestRow.locator('[data-request-invoice]').click();
    await page.getByRole('status').filter({hasText:'Draf dari browser dipulihkan'}).waitFor();
    assert.equal(await page.locator('#fqItems tr').count(),5);
    assert.equal(await page.locator('#fqItems tr').last().locator('[data-rq-price]').inputValue(),'850000');
    await page.unroute(stateRoute);
    await page.click('#fqSave');
    await page.evaluate(()=>window.opsSaveState());
    const proposalSaved=get(await state(),pbKey,pb);
    assert.equal(proposalSaved.items.filter(item=>item.optional).length,2);
    assert.equal(proposalSaved.includeOptionalItems,true);
    const [both]=await Promise.all([page.waitForEvent('popup'),page.click('#fqPrintInvoice')]);
    assert.equal(await both.locator('[data-request-cost-item="optional"]').count(),2);
    assert.match(await both.locator('[data-request-cost-subtotal="main"]').innerText(),/9\.350\.000/);
    assert.match(await both.locator('[data-request-cost-subtotal="optional"]').innerText(),/1\.960\.000/);
    assert.match(await both.locator('.invoice-amount').innerText(),/11\.310\.000/);
    await both.close();
    await requestRow.locator('[data-request-invoice]').click();
    await page.uncheck('#fqIncludeOptional');
    await page.click('#fqSave');
    await page.evaluate(()=>window.opsSaveState());
    assert.equal(get(await state(),pbKey,pb).includeOptionalItems,false);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.evaluate(()=>window.opsDatabaseReady);
    await page.locator('.nav[data-page="request"]').click();
    await requestRow.locator('[data-request-invoice]').click();
    assert.equal(await page.locator('#fqIncludeOptional').isChecked(),false);
    assert.equal(await page.locator('#fqItems [data-rq-optional] option:checked[value="optional"]').count(),2);
    const [mainOnly]=await Promise.all([page.waitForEvent('popup'),page.click('#fqPrintInvoice')]);
    assert.equal(await mainOnly.locator('[data-request-cost-item="main"]').count(),3);
    assert.equal(await mainOnly.locator('[data-request-cost-item="optional"]').count(),0);
    assert.match(await mainOnly.locator('.invoice-amount').innerText(),/9\.350\.000/);
    await mainOnly.close();
    await requestRow.locator('[data-request-document]').click();
    const [requestPrint]=await Promise.all([page.waitForEvent('popup'),page.click('#fqPrintRequest')]);
    assert.equal(await requestPrint.locator('[data-request-cost-item="optional"]').count(),2);
    await requestPrint.setViewportSize({width:658,height:900});
    await requestPrint.emulateMedia({media:'print'});
    const printedTable=requestPrint.locator('.paper-table');
    assert.match(await printedTable.innerText(),/Subtotal A[\s\S]*Subtotal B[\s\S]*11\.310\.000/);
    const overflow=await printedTable.locator('.request-money').evaluateAll(cells=>cells.filter(cell=>{
      const range=document.createRange();
      range.selectNodeContents(cell);
      const text=range.getBoundingClientRect(),box=cell.getBoundingClientRect();
      return text.left<box.left||text.right>box.right||range.getClientRects().length>1&&text.height>22;
    }).map(cell=>cell.textContent));
    assert.deepEqual(overflow,[],'Printed Rupiah amounts fit their A4 cells');
    await requestPrint.close();
    await requestRow.locator('[data-request-invoice]').click();
    const signatureMode=page.locator('#fqInvoiceSignatureMode');
    await signatureMode.selectOption('wet');
    await page.click('#fqSave');
    await page.evaluate(()=>window.opsSaveState());
    assert.equal(get(await state(),pbKey,pb).invoiceSignatureMode,'wet');
    const [wetInvoice]=await Promise.all([page.waitForEvent('popup'),page.click('#fqPrintInvoice')]);
    const wetBox=wetInvoice.locator('.invoice-signature');
    assert.equal(await wetBox.locator('img').count(),0,'Wet print does not use the Settings image');
    assert.equal(await wetBox.innerText(),'QA');
    assert.ok((await wetBox.locator('.invoice-wet-space').boundingBox()).height>40);
    await wetInvoice.close();

    await requestRow.locator('[data-request-invoice]').click();
    await signatureMode.selectOption('draw');
    await page.click('#fqPrintInvoice');
    assert.equal(await page.locator('#finalRequestModal').isVisible(),true,'Blank drawn signature can be completed before printing');
    const canvas=page.locator('.invoice-signature-drawing canvas');
    await page.setViewportSize({width:390,height:844});
    await canvas.scrollIntoViewIfNeeded();
    const box=await canvas.boundingBox();
    await page.mouse.move(box.x+20,box.y+20);
    await page.mouse.down();
    await page.mouse.move(box.x+55,box.y+40,{steps:5});
    await page.mouse.up();
    const drawing=await page.locator('#fqInvoiceSignatureDrawing').inputValue();
    assert.match(drawing,/^data:image\/png;base64,/);
    assert.notEqual(drawing,'data:image/png;base64,'+png);
    await page.click('#fqSave');
    await page.evaluate(()=>window.opsSaveState());
    assert.equal(get(await state(),pbKey,pb).invoiceSignatureDrawing,drawing);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.evaluate(()=>window.opsDatabaseReady);
    await page.evaluate(()=>show('request'));
    await requestRow.locator('[data-request-invoice]').click();
    assert.equal(await signatureMode.inputValue(),'draw');
    const [drawnInvoice]=await Promise.all([page.waitForEvent('popup'),page.click('#fqPrintInvoice')]);
    assert.equal(await drawnInvoice.locator('.invoice-signature img').getAttribute('src'),drawing);
    await drawnInvoice.close();
    await requestRow.locator('[data-request-invoice]').click();
    await page.getByRole('button',{name:'Hapus gambar',exact:true}).click();
    assert.equal(await page.locator('#fqInvoiceSignatureDrawing').inputValue(),'');
    await page.locator('#finalRequestModal .close').click();
    await requestRow.locator('[data-copy-letter]').click();
    assert.equal(await signatureMode.inputValue(),'draw');
    assert.equal(await page.locator('#fqInvoiceSignatureDrawing').inputValue(),'','A copied invoice does not reuse a hand-drawn signature');
    await page.locator('#finalRequestModal .close').click();
    await requestRow.locator('[data-request-document]').click();
    const beforeStatus=(await state()).data.request;
    const nextStatus=beforeStatus[0][5]==='Disetujui'?'Menunggu':'Disetujui';
    await state({baseData:{request:beforeStatus},data:{request:beforeStatus.map(row=>row[0]===pb?[...row.slice(0,5),nextStatus]:row)}});
    await page.fill('#fqPurpose','Rincian diperbarui dari tab lama');
    await page.click('#fqSave');
    await page.getByRole('status').filter({hasText:'Pengajuan tersimpan di server'}).waitFor();
    const simultaneous=await state();
    assert.equal(simultaneous.data.request[0][5],nextStatus);
    assert.equal(get(simultaneous,pbKey,pb).purpose,'Rincian diperbarui dari tab lama');
    await page.waitForFunction(status=>document.querySelector('#request .erp-monitor-stats b:last-of-type')
      &&[...document.querySelectorAll('#request .erp-monitor-stats b')].at(-1).textContent===(status==='Disetujui'?'1':'0'),nextStatus);
    assert.deepEqual(errors,[]);
    console.log('PASS: invoice and request PDFs, A4 amounts, draft recovery, optional items, Settings and wet signatures, and a hand-drawn signature saved and printed after reload.');
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
