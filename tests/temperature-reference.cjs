const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {chromium}=require('playwright-core');
let browser;
(async()=>{
  browser=await chromium.launch({headless:true,executablePath:process.env.OPS_TEST_BROWSER||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'});
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  let popups=0;page.on('popup',()=>popups++);
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(process.env.OPS_TEST_URL||'http://127.0.0.1:43873',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.classList.contains('ops-ui-ready'));
  await page.evaluate(async()=>{await window.opsDatabaseReady;show('server');});
  await page.locator('#temperatureReportSettings #monthlyPrint').waitFor();
  await page.evaluate(()=>{
    const source=(label,width,height)=>{const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const context=canvas.getContext('2d');context.fillStyle='#334155';context.font='20px Arial';context.fillText(label,2,22);return canvas.toDataURL('image/png');};
    localStorage.setItem('ops-shared-signatures',JSON.stringify({paraf:source('QA',120,32),pelaksana:source('TEST CHECKER',200,80),approval:source('TEST APPROVAL',200,80)}));
    // Conflicting dashboard colour preferences cannot change the reference form.
    localStorage.setItem('ops-monthly-temperature-print-colors',JSON.stringify({header:'#abcdef',weekend:'#123456',leave:'#654321'}));
    const open=window.opsTemperaturePrint.openWindow;window.opsTemperaturePrint.openWindow=()=>{const popup=open();if(popup)popup.print=()=>{popup.document.body.dataset.printCalled='yes';};return popup;};
  });
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'ops-print-reference-'));
  for(const room of ['Lantai 5','R.610 Kaca'])for(const [year,month,days] of [[2026,10,30],[2027,0,31],[2027,1,28],[2028,1,29]]){
    await page.evaluate(({room,year,month,days})=>{
      const manual={};manual[`${room}-${year}-${month}-25`]={kind:'leave',note:'IZIN KE DOKTER'};
      localStorage.setItem('ops-monthly-day-details',JSON.stringify(manual));
      localStorage.setItem('ops-monthly-footer-notes',JSON.stringify({[`${room}-${year}-${month}`]:['Periksa perangkat sebelum pergantian shift.','','','','']}));
      data.server=Array.from({length:days},(_,index)=>[`${String(index+1).padStart(2,'0')}/${String(month+1).padStart(2,'0')}/${year}`,room,'12:00',index===1?'32.2°C':'25.9°C','51%',index===2?'Abnormal':'Normal','RA']);
    },{room,year,month,days});
    await page.locator('#monthlyRoom').selectOption(room);await page.locator('#monthlyMonth').selectOption(String(month));await page.locator('#monthlyYear').selectOption(String(year));
    const [popup]=await Promise.all([page.waitForEvent('popup'),page.locator('#monthlyPrint').click()]);
    popup.on('pageerror',error=>errors.push(error.message));
    await popup.locator('body[data-print-ready="true"][data-print-called="yes"]').waitFor();
    assert.equal(await popup.evaluate(()=>typeof window.onafterprint),'function','print cleanup remains installed');
    await popup.evaluate(()=>window.onafterprint=null);
    assert.equal(await popup.locator('html').getAttribute('data-temperature-template'),'reference-v1');
    assert.equal(await popup.locator('.temperature thead tr').count(),1,'one header row, as in reference');
    assert.equal(await popup.locator('.temperature tbody tr').count(),days);
    assert.equal(await popup.locator('.legend,.period').count(),0,'no additional legend or period line');
    assert.equal(await popup.locator('.approval .note-row').count(),4);
    assert.equal(await popup.locator('.approval .signature-slot').count(),2);
    assert.equal(await popup.locator('.approval .signature-slot img').count(),2,'saved signatures loaded before print');
    assert.equal(await popup.locator('.approval .name-row b').allTextContents().then(names=>names.join('|')),'Rifqi Muhammad A|Yuna Sukmana');
    assert.equal(await popup.locator('.temperature thead th').first().evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(153, 153, 153)');
    assert.equal(await popup.locator('.holiday-row td').first().evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(255, 0, 0)');
    assert.equal(await popup.locator('.leave-row td').first().evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(255, 255, 0)');
    assert.equal(await popup.locator('.leave-row .reason').innerText(),'IZIN KE DOKTER');
    if(year===2026&&month===10){
      assert.equal(await popup.locator('.temperature tbody tr').first().locator('td').nth(2).innerText(),'Minggu, November 1, 2026');
      const normal=popup.locator('.temperature tbody tr').nth(1);
      assert.equal(await normal.locator('td').nth(6).innerText(),'Normal');
      assert.equal(await normal.locator('td').nth(7).innerText(),'Abnormal');
      assert.match(await normal.locator('td').nth(7).locator('span').getAttribute('class'),/not-selected/);
      assert.equal(await normal.locator('.paraf img').count(),1,'shared paraf used when record stores initials');
    }
    const geometry=await popup.evaluate(()=>{
      const report=document.querySelector('.temperature-report'),main=document.querySelector('.temperature'),footer=document.querySelector('.approval'),problems=[];
      const walker=document.createTreeWalker(report,NodeFilter.SHOW_TEXT);let node;
      while((node=walker.nextNode())){
        if(!node.textContent.trim())continue;
        const cell=node.parentElement.closest('td,th');if(!cell)continue;
        const range=document.createRange();range.selectNodeContents(node);const text=range.getBoundingClientRect(),box=cell.getBoundingClientRect();
        if(text.left<box.left-1||text.right>box.right+1||text.bottom>box.bottom+1)problems.push(node.textContent);
      }
      report.querySelectorAll('img').forEach(image=>{const box=image.getBoundingClientRect(),cell=image.closest('td').getBoundingClientRect();if(!image.complete||!image.naturalWidth||box.left<cell.left||box.right>cell.right||box.bottom>cell.bottom)problems.push('signature outside cell');});
      return {problems,width:main.getBoundingClientRect().width,footerWidth:footer.getBoundingClientRect().width,headerHeight:main.querySelector('thead').getBoundingClientRect().height,notesNumberRatio:footer.querySelector('tbody td').getBoundingClientRect().width/footer.getBoundingClientRect().width,documentHeight:report.getBoundingClientRect().height};
    });
    assert.deepEqual(geometry.problems,[],`cell overflow ${room}/${year}/${month}: ${JSON.stringify(geometry.problems)}`);
    assert(Math.abs(geometry.width-202*96/25.4)<1,'reference form width is 202 mm');
    assert(Math.abs(geometry.width-geometry.footerWidth)<1,'footer aligns with main table');
    assert(Math.abs(geometry.headerHeight-10.5*96/25.4)<1,'single header has reference height');
    assert(Math.abs(geometry.notesNumberRatio-.046)<.005,'notes number column keeps reference proportion');
    await popup.emulateMedia({media:'print'});
    assert.equal(await popup.locator('.holiday-row td').first().evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(255, 0, 0)','PDF media preserves red');
    assert.equal(await popup.locator('.leave-row td').first().evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(255, 255, 0)','PDF media preserves yellow');
    const name=`${room.replace(/[^a-z0-9]/ig,'-')}-${year}-${month+1}`;
    const pdf=await popup.pdf({path:path.join(directory,name+'.pdf'),preferCSSPageSize:true,printBackground:true});
    assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,`${name} must fit one A4 page`);
    if(year===2026&&month===10)await popup.locator('.temperature-report').screenshot({path:path.join(directory,name+'.png')});
    await popup.close();
  }
  // Both visible print controls and old room aliases use the same form.
  for(const module of ['panel','server-lantai5','server-r610']){
    await page.evaluate(module=>{
      document.getElementById('legacyPrintTest')?.remove();
      if(module==='panel')return;
      const button=document.createElement('button');button.id='legacyPrintTest';button.textContent='Legacy print test';button.onclick=()=>printDoc(module);document.querySelector('#server').prepend(button);
    },module);
    const before=popups;
    const [popup]=await Promise.all([page.waitForEvent('popup'),page.locator(module==='panel'?'#serverActionPanel [data-server-action="print"]':'#legacyPrintTest').click()]);
    await popup.locator('body[data-print-ready="true"]').waitFor();
    assert.equal(await popup.locator('html').getAttribute('data-temperature-template'),'reference-v1');
    assert.equal(popups,before+1,'exactly one print window per click');
    await popup.close();
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: reference-v1 table/header/footer geometry, fixed colours, full dates, Normal/Abnormal labels, signatures/paraf, no text overflow and one-page A4 PDFs for both rooms and 28/29/30/31 days.');
  console.log('Print review artifacts:',directory);
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>browser?.close());
