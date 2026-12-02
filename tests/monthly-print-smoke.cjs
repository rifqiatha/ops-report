/* Ensure a generic legacy holiday label never leaks into the monthly printout. */
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');

const url = process.env.OPS_TEST_URL || 'http://127.0.0.1:43872';
const browserPath = process.env.OPS_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

(async () => {
  const browser = await chromium.launch({ executablePath: browserPath, headless: true });
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  if (await page.locator('#login').isVisible()) { await page.locator('#password').fill('admin123'); await page.locator('#loginBtn').click(); }
  await page.evaluate(() => show('monthly'));
  await page.waitForSelector('#monthlyTemperatureRows tr[data-day="1"]');
  await page.evaluate(() => {
    const row = document.querySelector('#monthlyTemperatureRows tr[data-day="1"]');
    row.className = 'holiday-row';
    row.innerHTML = '<td>1</td><td>01/11/2026</td><td>Minggu, 1 November 2026</td><td class="temperature-day-reason" colspan="3">TANGGAL MERAH / LIBUR</td><td></td><td></td><td></td>';
  });
  const popup = page.waitForEvent('popup');
  await page.locator('#monthlyPrint').click();
  const print = await popup;
  await print.waitForLoadState('domcontentloaded');
  const result = await print.evaluate(() => ({
    hasGenericLabel: document.body.textContent.includes('TANGGAL MERAH / LIBUR'),
    firstRowCells: document.querySelector('.monthly-table tbody tr')?.cells.length
  }));
  assert.equal(result.hasGenericLabel, false, `generic holiday label leaked into print: ${JSON.stringify(result)}`);
  assert.equal(result.firstRowCells, 9, `holiday row must retain standard blank cells: ${JSON.stringify(result)}`);
  await print.close();
  await browser.close();
  console.log('PASS: monthly print removes generic holiday labels and keeps blank red cells');
})().catch(error => { console.error(error); process.exit(1); });
