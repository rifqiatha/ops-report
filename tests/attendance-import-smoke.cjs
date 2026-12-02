/* Run with OPS_ATTENDANCE_FIXTURES as a semicolon-separated list of exported
   Daily Attendance XLS files.  The files are deliberately external fixtures,
   not committed employee attendance data. */
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');

const fixtures = (process.env.OPS_ATTENDANCE_FIXTURES || '').split(';').filter(Boolean);
if (!fixtures.length) throw new Error('Set OPS_ATTENDANCE_FIXTURES to at least one Daily Attendance XLS file.');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.OPS_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(process.env.OPS_TEST_URL || 'http://127.0.0.1:43872', { waitUntil: 'domcontentloaded' });
  if (await page.locator('#login').isVisible()) { await page.locator('#password').fill('admin123'); await page.locator('#loginBtn').click(); }
  await page.waitForFunction(() => document.documentElement.classList.contains('ops-ui-ready') && Boolean(window.XLSX));
  await page.evaluate(() => show('attendance'));
  await page.locator('#attendance .import input').setInputFiles(fixtures);
  await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('berhasil diimpor'));
  await page.locator('[data-period-month="attendance"]').selectOption('8');
  await page.locator('[data-period-year="attendance"]').selectOption('2026');
  await page.waitForTimeout(150);
  const result = await page.evaluate(() => ({
    rows: document.querySelectorAll('#attendanceRows tr').length,
    september: [...document.querySelectorAll('#attendanceRows tr')].some(row => row.textContent.includes('01 Sep 2026')),
    seconds: [...document.querySelectorAll('#attendanceRows tr')].some(row => row.textContent.includes('08:19:50')),
    leave: [...document.querySelectorAll('#attendanceRows tr')].some(row => row.textContent.includes('IZIN KE DOKTER')),
    error: document.querySelector('#toast')?.textContent,
    overflow: document.documentElement.scrollWidth > innerWidth
  }));
  assert(result.rows >= 28 && result.rows <= 31, `unexpected imported row count: ${JSON.stringify(result)}`);
  assert(result.september, `September record missing after XLS import: ${JSON.stringify(result)}`);
  assert(result.seconds, `attendance seconds missing after XLS import: ${JSON.stringify(result)}`);
  assert(result.leave, `leave reason missing after XLS import: ${JSON.stringify(result)}`);
  assert.equal(result.overflow, false, 'imported attendance layout overflows');
  if (errors.length) throw new Error(`browser errors: ${errors.join(' | ')}`);
  await browser.close();
  console.log('PASS: legacy Daily Attendance XLS imports, preserves leave reasons, and renders the selected month.');
})().catch(error => { console.error(error); process.exit(1); });
