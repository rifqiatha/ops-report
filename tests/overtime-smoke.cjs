const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

const url = process.env.OPS_TEST_URL;
const storageKey = 'ops-overtime-notes';
const employee = 'QA Overtime';
const serverKey = employee + '|2026-11-16';
const browserKey = employee + '|2026-11-18';
const clearedKey = employee + '|2026-11-21';
const serverNotes = { [serverKey]: 'Libur nasional – catatan dari server', [clearedKey]: '' };
const browserNotes = { [serverKey]: 'Versi lama', [browserKey]: 'Cuti bersama – catatan dari browser', [clearedKey]: 'Sudah dihapus' };

async function state(body) {
  const response = await fetch(url + '/api/state', body ? {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
  } : undefined);
  assert(response.ok, await response.clone().text());
  return response.json();
}

async function run() {
  const before = await state();
  await state({
    data: { ...before.data, attendance: [
      [employee, '16/11/2026', '08:16', '17:09:22', 'Hadir'],
      [employee, '2026-11-18', '08:28', '20:03:52', 'Hadir'],
      [employee, '21 Nov 2026', '22:00:30', '02:00', 'Hadir'],
      [employee, '24 Nov 2026', '08:00', '17:09:99', 'Hadir']
    ], reimburse: [
      ['RB-QA-001', '18 Nov 2026', employee, '2 item reimbursement', 'Rp100.000', 'Menunggu'],
      ['RB-QA-002', '18 Nov 2026', employee, '2 item reimbursement', 'Rp200.000', 'Menunggu']
    ] },
    preferences: {
      [storageKey]: JSON.stringify(serverNotes),
      'ops-qa-large-state': 'x'.repeat(100000),
      'ops-employee-directory': JSON.stringify({ 'QA Profil Tanpa Absensi': {} }),
      'ops-reimbursement-letter': JSON.stringify({
        'RB-QA-001': {items:[{name:'2 item reimbursement',amount:'100000'}]},
        'RB-QA-003': {items:[{name:'Item lengkap',amount:'50000'}]}
      }),
      'ops-reimbursement-breakdown-backup': JSON.stringify({
        'RB-QA-001': {items:[{name:'Dokumen',amount:'40000'},{name:'Transport',amount:'60000'}]}
      }),
      'ops-reimbursement-items': JSON.stringify({
        'RB-QA-001': { items: [{description:'Dokumen',amount:'40000'},{description:'Transport',amount:'60000'}] },
        'RB-QA-002': { items: [{description:'Nominal lama',amount:'108000'}] }
      })
    }
  });
  const browser = await chromium.launch({
    executablePath: process.env.OPS_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(({ key, notes }) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(notes));
      const open = window.open.bind(window);
      window.open = (...args) => {
        const popup = open(...args);
        if (popup) popup.print = () => {};
        return popup;
      };
    }, { key: storageKey, notes: browserNotes });
    await page.goto(url);
    if (await page.locator('#login').isVisible()) {
      await page.locator('#password').fill('admin123');
      await page.locator('#loginBtn').click();
    }
    const selectPeriod = async () => {
      await page.evaluate(() => window.opsDatabaseReady);
      await page.locator('.nav[data-page="overtime"]').click();
      await page.locator('#otEmployee').selectOption(employee,{timeout:5000}).catch(async error=>{
        throw new Error(error.message+' '+JSON.stringify(await page.evaluate(()=>({
          options:[...document.querySelector('#otEmployee').options].map(option=>option.value),
          employees:data.attendance.map(row=>row[0])
        })))+' '+errors.join(' | '));
      });
      await page.locator('#otStart').fill('2026-11-16');
      await page.locator('#otEnd').fill('2026-12-15');
    };
    const note = key => page.locator(`input[data-note-key="${key}"]`);
    await selectPeriod();
    assert.equal(await page.evaluate(()=>attendanceWorkedMinutes('07:36:22','20:43:01')),787);
    assert.deepEqual(await page.locator('#otEmployee option').allTextContents(), [employee]);
    await page.waitForFunction(() => document.querySelector('#otHours').textContent === '8j 28m');
    assert.equal(await page.locator('#otWorkHours').innerText(), '24j 28m');
    assert.equal(await page.locator('#otAmount').innerText(), 'Rp50.800');
    assert.equal(await note(serverKey).inputValue(), serverNotes[serverKey]);
    assert.equal(await note(browserKey).inputValue(), browserNotes[browserKey]);
    assert.equal(await note(clearedKey).inputValue(), '');
    await page.evaluate(() => window.opsSaveState());
    assert.equal(JSON.parse((await state()).preferences[storageKey])[browserKey], browserNotes[browserKey]);

    await note(browserKey).fill('Keterangan lembur baru');
    const [saved] = await Promise.all([
      page.waitForResponse(response => response.url() === url + '/api/state' && response.request().method() === 'POST'),
      note(browserKey).press('Tab')
    ]);
    assert(saved.ok());
    await page.reload();
    await selectPeriod();
    assert.equal(await note(browserKey).inputValue(), 'Keterangan lembur baru');

    const beforeRecovery = await state();
    const recovery = {
      format: 'ops-overtime-notes-v1',
      employee: 'QA Nama Lama',
      notes: {
        '2026-11-16': 'Jangan timpa catatan server',
        '2026-11-21': 'Jangan pulihkan catatan yang sudah dihapus',
        '2026-11-24': 'Keterangan hasil pemulihan',
        '2026-11-25': 'Tidak ada absensi'
      }
    };
    page.once('dialog', dialog => dialog.accept());
    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.locator('#otRecoverNotes').click()
    ]);
    await fileChooser.setFiles({
      name: 'cadangan-qa.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(recovery))
    });
    await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('dipulihkan dan tersimpan'));
    const afterRecovery = await state();
    assert.deepEqual(afterRecovery.data, beforeRecovery.data);
    assert.deepEqual(JSON.parse(afterRecovery.preferences[storageKey]), {
      ...JSON.parse(beforeRecovery.preferences[storageKey]),
      [employee + '|2026-11-24']: 'Keterangan hasil pemulihan'
    });
    await page.reload();
    await selectPeriod();
    assert.equal(await note(employee + '|2026-11-24').inputValue(), 'Keterangan hasil pemulihan');

    const sortDate=page.locator('#overtimeReport th.ops-sort').filter({hasText:'Tanggal'}).first();
    await sortDate.click();
    await sortDate.click();
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator('#otPrint').click()]);
    const printedNumbers=await popup.locator('tbody tr td:first-child').allTextContents();
    assert.match(printedNumbers.pop().trim(),/^TOTAL/i);
    assert.equal(printedNumbers.length,30);
    assert.deepEqual(printedNumbers.map(Number),printedNumbers.map((_,i)=>i+1));
    const printed = await popup.locator('body').innerText();
    assert.match(printed, /24j 28m/);
    assert.match(printed, /8j 28m/);
    assert(printed.includes(serverNotes[serverKey]));
    assert.match(printed, /Keterangan lembur baru/);
    assert.match(printed, /Keterangan hasil pemulihan/);
    await popup.close();
    await page.locator('.nav[data-page="employees"]').click();
    await page.locator(`[data-employee-open="${employee}"]`).click();
    assert.equal(await page.locator('#employeeDetailWork').innerText(), '24j 28m');
    await page.locator('#employeeDetailModal .close').click();
    await page.locator('.nav[data-page="reimburse"]').click();
    await page.locator('#reimburseRows tr').filter({hasText:'RB-QA-001'}).getByRole('button',{name:'Edit'}).click();
    assert.deepEqual(await page.locator('#rbItems [data-rb-name]').evaluateAll(fields=>fields.map(field=>field.value)), ['Dokumen','Transport']);
    const beforePrint=await state();
    const staleDocuments=JSON.parse(beforePrint.preferences['ops-reimbursement-letter']);
    staleDocuments['RB-QA-003']={items:[{name:'2 item reimbursement',amount:'50000'}]};
    const staleSave=await fetch(url+'/api/state',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({data:{},baseData:{},preferences:{'ops-reimbursement-letter':JSON.stringify(staleDocuments)}})
    });
    assert.equal(staleSave.status,409);
    assert.equal((await state()).preferences['ops-reimbursement-letter'],beforePrint.preferences['ops-reimbursement-letter']);
    await page.locator('#rbItems [data-rb-amount]').first().fill('50000');
    const [letter]=await Promise.all([page.waitForEvent('popup'),page.locator('#rbPrint').click()]);
    assert.match(await letter.locator('body').innerText(),/Rp110\.000/);
    await letter.close();
    await page.evaluate(()=>window.opsSaveState());
    const afterPrint=await state();
    assert.deepEqual(afterPrint.data.reimburse,beforePrint.data.reimburse);
    assert.equal(afterPrint.preferences['ops-reimbursement-letter'],beforePrint.preferences['ops-reimbursement-letter']);
    await page.locator('#reimburseRows tr').filter({hasText:'RB-QA-002'}).getByRole('button',{name:'Edit'}).click();
    assert.match(await page.locator('#finalReimbursementModal .doc-meta').innerText(), /Rp200\.000/);
    assert.deepEqual(await page.locator('#rbItems [data-rb-name]').evaluateAll(fields=>fields.map(field=>field.value)), ['','']);
    await page.locator('#rbSave').click();
    assert.match(await page.locator('#toast').innerText(), /bukti transaksi/);
    assert.equal((await state()).data.reimburse.find(row=>row[0]==='RB-QA-002')[4],'Rp200.000');
    await page.locator('#finalReimbursementModal .close').click();

    let failInitialRead=true;
    let failNextSave=false;
    await page.route('**/api/state',route=>{
      if(route.request().method()==='GET'&&failInitialRead){
        failInitialRead=false;
        return route.abort('failed');
      }
      if(route.request().method()==='POST'&&failNextSave){
        failNextSave=false;
        return route.abort('failed');
      }
      return route.continue();
    });
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('.database-save-indicator')?.textContent.includes('Koneksi data gagal'));
    await page.locator('.database-save-indicator').click();
    await page.evaluate(()=>window.opsDatabaseReady);
    await page.locator('.nav[data-page="attendance"]').click();
    const editable=page.locator('#attendanceRows tr').filter({hasText:'16 Nov 2026'});
    await editable.getByRole('button',{name:'Edit'}).click();
    assert.equal(await page.locator('#formFields input[type=date]').inputValue(),'2026-11-16');
    await page.locator('#formFields input[type=time]').last().fill('19:09:22');
    failNextSave=true;
    await page.locator('#saveEntry').click();
    await page.waitForFunction(()=>document.querySelector('.database-save-indicator')?.textContent.includes('Belum tersimpan'));
    await selectPeriod();
    assert.equal(await page.locator('#otHours').innerText(),'10j 28m');
    await page.locator('.database-save-indicator').click();
    await page.waitForFunction(()=>document.documentElement.dataset.saveStatus==='saved');
    const retryState=await state();
    assert.equal(retryState.data.attendance.find(row=>row[0]===employee&&row[1]==='16 Nov 2026')[3],'19:09:22');
    assert.equal(JSON.parse(retryState.preferences[storageKey])[browserKey],'Keterangan lembur baru');

    await page.locator('.nav[data-page="reimburse"]').click();
    await page.locator('#reimburse .add').click();
    await page.locator('#rbAdd').click();
    await page.locator('#rbAddManual').click();
    await page.locator('#rbItems [data-rb-name]').last().fill('Item manual');
    await page.locator('#rbItems [data-rb-amount]').last().fill('5000');
    const addFromOvertime=async()=>{
      await page.locator('#rbAdd').click();
      await page.locator('#rbAddOvertime').click();
      await page.locator('#rbOvertimeEmployee').selectOption(employee);
      await page.locator('#rbOvertimePeriod').selectOption('2026-11-16');
      assert.match(await page.locator('#rbOvertimeTotal').innerText(),/Rp62\.800/);
      await page.locator('#rbUseOvertime').click();
    };
    await addFromOvertime();
    await addFromOvertime();
    assert.equal(await page.locator('#rbItems tr[data-overtime-source]').count(),1);
    await page.locator('#rbSave').click();
    await page.evaluate(()=>window.opsSaveState());
    const withReimbursement=await state();
    const newRow=withReimbursement.data.reimburse.find(row=>!retryState.data.reimburse.some(old=>old[0]===row[0]));
    assert.equal(newRow[4],'Rp67.800');
    const document=JSON.parse(withReimbursement.preferences['ops-reimbursement-letter'])[newRow[0]];
    assert.equal(document.items[0].name,'Item manual');
    assert.deepEqual(document.items[1].overtimeSource,{employee,start:'2026-11-16',end:'2026-12-15'});
    assert.equal(document.items[1].amount,'62800');
    assert.deepEqual(withReimbursement.data.attendance,retryState.data.attendance);
    await page.locator('#finalReimbursementModal .close').click();

    await page.locator('.nav[data-page="settings"]').click();
    await page.locator('#managedUsername').fill('qa-menu');
    await page.locator('#managedName').fill('QA Menu');
    await page.locator('#managedPosition').fill('Operator QA');
    await page.locator('#managedPassword').fill('qa-menu-123');
    await page.locator('#managedRole').selectOption('Viewer');
    const passwordTop=()=>page.locator('#managedPassword').evaluate(el=>el.getBoundingClientRect().top+scrollY);
    const beforeOpen=await passwordTop();
    await page.locator('#managedPermissions summary').click();
    assert.equal(await passwordTop(),beforeOpen,'Dropdown tidak menggeser kata sandi');
    await page.locator('#managedPermissions input[value="attendance"]').check();
    await page.locator('#managedPermissions input[value="monthly"]').uncheck();
    assert.equal(await page.locator('#managedPermissionsCount').innerText(),'2 menu dipilih');
    await page.locator('#saveLoginUser').click();
    await page.locator('.nav[data-page="settings"]').click();
    await page.locator('#loginUserRows tr').filter({hasText:'qa-menu'}).getByRole('button',{name:'Ubah'}).click();
    await page.waitForFunction(()=>document.querySelector('#managedPermissions input[value="attendance"]').checked);
    assert.equal(await page.locator('#managedPermissions input[value="monthly"]').isChecked(),false);
    assert.deepEqual(errors, []);
    console.log('PASS: overtime totals with seconds and overnight shifts, recovered notes, save/reload, print and employee profile');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
