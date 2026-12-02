/* Verify that the dashboard avoids optional heavy work at startup. */
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');

const url = process.env.OPS_TEST_URL || 'http://127.0.0.1:43872';
const browserPath = process.env.OPS_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

(async () => {
  const browser = await chromium.launch({ executablePath: browserPath, headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  const xlsxRequests = [];
  const errors = [];
  page.on('request', request => {
    if (request.url().includes('xlsx.full.min.js')) xlsxRequests.push(request.url());
  });
  page.on('pageerror', error => errors.push(error.message));

  const documentResponse = await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.match(documentResponse.headers()['cache-control'] || '', /no-store/, 'HTML must revalidate after a deployment');
  assert.equal(documentResponse.headers()['x-frame-options'], 'DENY', 'HTML must refuse framing');
  assert.equal(documentResponse.headers()['x-content-type-options'], 'nosniff', 'HTML must refuse MIME sniffing');
  if (await page.locator('#login').isVisible()) { await page.locator('#password').fill('admin123'); await page.locator('#loginBtn').click(); }
  await page.waitForFunction(() => document.documentElement.classList.contains('ops-ui-ready'));
  assert.equal(xlsxRequests.length, 0, 'XLSX must not load until a file import is requested');
  assert.equal(await page.locator('#monthlyDetailedDocument').count(), 0, 'monthly document must remain lazy on dashboard');

  const assetHeaders = await page.evaluate(async () => {
    const response = await fetch('app.js?v=20261202-r20', { cache: 'no-store' });
    return response.headers.get('cache-control') || '';
  });
  assert.match(assetHeaders, /immutable/, 'versioned JavaScript must be cacheable');

  assert.equal(errors.length, 0, `browser errors: ${errors.join(' | ')}`);
  await browser.close();
  console.log('PASS: startup defers XLSX and monthly document; cache policy is version-safe');
})().catch(error => { console.error(error); process.exit(1); });
