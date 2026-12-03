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

  /* Extra workspaces must survive the legacy sidebar regrouping and open
     without requiring a full reload. */
  assert.equal(await page.locator('.sidebar-extra-menu [data-page="expenses"]').count(), 1, 'expense menu must be present');
  assert.equal(await page.locator('.sidebar-extra-menu [data-page="academy"]').count(), 1, 'academy menu must be present');
  await page.locator('.sidebar-extra-menu [data-page="expenses"]').click();
  await page.waitForFunction(() => document.querySelector('#expenses')?.classList.contains('active-page'));
  await page.locator('.sidebar-extra-menu [data-page="academy"]').click();
  await page.waitForFunction(() => document.querySelector('#academy')?.classList.contains('active-page'));
  assert.equal(await page.locator('#academyWorkspace').count(), 1, 'academy workspace must remain available');
  const sidebarScroll = await page.locator('.sidebar').evaluate(node => {
    const css = getComputedStyle(node);
    return { overflowY: css.overflowY, navOverflow: getComputedStyle(node.querySelector('nav')).overflowY };
  });
  assert.match(sidebarScroll.overflowY, /(auto|scroll)/, 'sidebar must have one usable scrollbar');
  assert.equal(sidebarScroll.navOverflow, 'visible', 'navigation must not trap lower menu in a nested scrollbar');

  const assetHeaders = await page.evaluate(async () => {
    const response = await fetch('app.js?v=20261203-r41', { cache: 'no-store' });
    return response.headers.get('cache-control') || '';
  });
  assert.match(assetHeaders, /immutable/, 'versioned JavaScript must be cacheable');

  assert.equal(errors.length, 0, `browser errors: ${errors.join(' | ')}`);
  await browser.close();
  console.log('PASS: startup defers XLSX and monthly document; cache policy is version-safe');
})().catch(error => { console.error(error); process.exit(1); });
