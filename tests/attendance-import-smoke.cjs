/* Run with OPS_ATTENDANCE_FIXTURES as a semicolon-separated list of exported
   Daily Attendance XLS files.  The files are deliberately external fixtures,
   not committed employee attendance data. */
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');

const fixtures = (process.env.OPS_ATTENDANCE_FIXTURES || '').split(';').filter(Boolean);
if (!fixtures.length) throw new Error('Set OPS_ATTENDANCE_FIXTURES to at least one Daily Attendance XLS file.');

const fs = require('node:fs');
const url = process.env.OPS_TEST_URL;
assert.equal(url, 'http://127.0.0.1:43873', 'Use the disposable regression server');
const { dateKey } = require('../dist/data-integrity.js');
const key = row => row[0].toLowerCase() + '|' + dateKey(row[1]);

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.OPS_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: true });
  try {
    const page = await browser.newPage();
    const cachedExcel = require('node:path').join(require('node:os').tmpdir(), 'ops-test-xlsx.js');
    if (fs.existsSync(cachedExcel)) {
      await page.route('**/xlsx.full.min.js', route => route.fulfill({path:cachedExcel,contentType:'application/javascript'}));
    }
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await page.evaluate(() => window.opsDatabaseReady);
    if (await page.locator('#login').isVisible()) {
      await page.locator('#password').fill('admin123');
      await page.locator('#loginBtn').click();
    }
    const sources = await page.evaluate(async files => {
      const excel = await window.opsEnsureXlsx();
      const clock = /^\d{2}:\d{2}:\d{2}$/;
      return files.map(bytes => {
        const book = excel.read(Uint8Array.from(bytes), {type:'array'});
        return book.SheetNames.flatMap(name => {
          const cells = excel.utils.sheet_to_json(book.Sheets[name], {header:1,defval:'',raw:true});
          const headerIndex = cells.findIndex(row => row.includes('Earliest Time') && row.includes('Latest Time'));
          if (headerIndex < 0) return [];
          const header = cells[headerIndex];
          const value = (row, column) => row[header.indexOf(column)];
          return cells.slice(headerIndex + 1).flatMap(row => {
            const times = [value(row, 'Earliest Time'), value(row, 'Latest Time')];
            if (!times.every(time => clock.test(String(time)))) return [];
            const employee = [value(row, 'First Name'), value(row, 'Last Name')].filter(Boolean).join(' ');
            return [[employee, value(row, 'Record Date'), ...times, 'Hadir']];
          });
        });
      });
    }, fixtures.map(path => [...fs.readFileSync(path)]));
    const expected = new Map();
    for (const rows of sources) {
      assert.ok(rows.length > 0, 'Each export contains both punches with seconds');
      for (const row of rows) {
        assert.ok(dateKey(row[1]));
        const old = expected.get(key(row));
        expected.set(key(row), old ? [row[0],row[1],[old[2],row[2]].sort()[0],[old[3],row[3]].sort().at(-1),row[4]] : row);
      }
    }
    // Reproduce production data with legacy minute-only check-in times.
    await page.evaluate(rows => { data.attendance = rows; return window.opsSaveState(); },
      [...expected.values()].map(row => [row[0],row[1],row[2].slice(0,5),row[3].slice(0,5),row[4]]));
    await page.locator('.nav[data-page="attendance"]').click();
    await page.locator('#attendanceImportFile').setInputFiles(fixtures);
    await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('file diproses'));
    const {data} = await (await fetch(url + '/api/state')).json();
    const stored = new Map(data.attendance.map(row => [key(row),row]));
    for (const [id, row] of expected) assert.deepEqual(stored.get(id)?.slice(2,4), row.slice(2,4), 'Stored clock differs from XLS');
    await page.reload();
    await page.evaluate(() => window.opsDatabaseReady);
    const [sample] = [...expected.values()];
    const [year,month] = dateKey(sample[1]).split('-');
    await page.locator('[data-period-year="attendance"]').selectOption(year);
    await page.locator('[data-period-month="attendance"]').selectOption(String(Number(month)-1));
    await page.locator('[data-list-search="attendance"]').fill(sample[0]);
    await page.waitForFunction(() => [...document.querySelectorAll('#attendanceRows tr')].some(row =>
      [2,3].every(column => /^\d{2}:\d{2}:\d{2}$/.test(row.cells[column]?.textContent))), null, {timeout:5000});
    assert.deepEqual(errors,[]);
    console.log('PASS: ' + fixtures.length + ' XLS exports, ' + expected.size + ' distinct employee/date pairs with both punches, reimport and reload.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
