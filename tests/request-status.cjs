const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const url = process.env.OPS_TEST_URL;
assert.equal(url, 'http://127.0.0.1:43873');

const upper = 'PB-QA-019';
const lower = 'PB-QA-018';
const rows = [
  [upper, '22 Des 2026', '3 item pengajuan', '3 item', 'Pemasangan QA', 'Menunggu'],
  [lower, '10 Nov 2026', 'Kabel QA', '1 item', 'Persediaan QA', 'Disetujui']
];

async function state(body) {
  const response = await fetch(url + '/api/state', body ? {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
  } : undefined);
  assert(response.ok, await response.clone().text());
  return response.json();
}

async function run() {
  await state({ data: { request: rows } });
  const browser = await chromium.launch({ headless: true,
    executablePath: process.env.OPS_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => window.opsDatabaseReady);
    if (await page.locator('#login').isVisible()) {
      await page.locator('#password').fill('admin123');
      await page.locator('#loginBtn').click();
    }
    await page.locator('.nav[data-page="request"]').click();
    const control = code => page.getByRole('combobox', { name: 'Status ' + code, exact: true });
    const statusOnServer = async code => (await state()).data.request.find(row => row[0] === code)[5];
    const choose = async (code, value) => {
      await control(code).selectOption(value);
      await page.locator('#toast').filter({ hasText: code + ' tersimpan sebagai ' + value }).waitFor();
      assert.equal(await statusOnServer(code), value);
    };
    assert.equal(await control(upper).inputValue(), 'Menunggu');
    assert.equal(await control(lower).inputValue(), 'Disetujui');
    await choose(lower, 'Ditolak');
    assert.equal(await control(upper).inputValue(), 'Menunggu');
    await page.locator('#request th').filter({ hasText: /^No\./ }).click();
    assert.equal(await page.locator('#requestRows tr').first().locator('td').first().innerText(), lower);
    for (const [code, value] of [[upper, 'Disetujui'], [lower, 'Menunggu'], [upper, 'Ditolak']]) {
      await choose(code, value);
    }
    await page.locator('[data-erp-filter="request"] [data-status="ditolak"]').click();
    await control(upper).waitFor();
    assert.equal(await control(lower).count(), 0, 'Only rejected requests pass the filter');
    await choose(upper, 'Menunggu');
    await control(upper).waitFor({ state: 'detached' });
    await page.locator('[data-erp-filter="request"] [data-status="all"]').click();

    const stateRoute = '**/api/state';
    await page.route(stateRoute, route => route.request().method() === 'POST'
      ? route.fulfill({ status: 503, json: { ok: false, error: 'Simulasi simpan status gagal' } }) : route.continue());
    await control(lower).selectOption('Disetujui');
    await page.locator('#toast').filter({ hasText: 'Simulasi simpan status gagal' }).waitFor();
    assert.equal(await statusOnServer(lower), 'Menunggu');
    await page.unroute(stateRoute);
    const retryResponse = page.waitForResponse(response => response.url().endsWith('/api/state') && response.request().method() === 'POST' && response.ok());
    await page.locator('.database-save-indicator').click();
    await retryResponse;
    assert.equal(await statusOnServer(lower), 'Disetujui');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.evaluate(() => window.opsDatabaseReady);
    await page.locator('.nav[data-page="request"]').click();
    assert.equal(await control(upper).inputValue(), 'Menunggu');
    assert.equal(await control(lower).inputValue(), 'Disetujui');
    // Legacy callers can edit row arrays in place. The baseline must own its own rows.
    await page.evaluate(async code => {
      data.request.find(row => row[0] === code)[5] = 'Ditolak';
      const first = await window.opsSaveState();
      if(first.request.find(row => row[0] === code)[5] !== 'Ditolak')throw new Error('Perubahan langsung pertama tidak tersimpan');
      data.request.find(row => row[0] === code)[5] = 'Disetujui';
      await window.opsSaveState();
    }, upper);
    assert.equal(await statusOnServer(upper), 'Disetujui');
    assert.deepEqual((await state()).data.request.map(row => row.slice(0, 5)), rows.map(row => row.slice(0, 5)));
    assert.deepEqual(errors, []);
    console.log('PASS: status pilihan dua pengajuan, urutan, filter, kegagalan simpan, simpan ulang, reload, dan isolasi snapshot.');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
