const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');

const url = process.env.OPS_TEST_URL || 'http://127.0.0.1:43872';
const browserPath = process.env.OPS_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

(async () => {
  const browser = await chromium.launch({ executablePath: browserPath, headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.addInitScript(()=>{if(!sessionStorage.opsLoginTestStarted){localStorage.setItem('ops-report-local-login-paused','1');sessionStorage.opsLoginTestStarted='1';}});
  const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.locator('#login #loginBackgroundFiles').count(), 0, 'upload background must not exist inside the login page');
  assert.equal(await page.locator('#loginBackgroundManager').isVisible(), false, 'Settings-only background controls must stay hidden before login');
  assert.equal(response.headers()['x-frame-options'], 'DENY', 'frame protection header is required');
  assert.equal(response.headers()['x-content-type-options'], 'nosniff', 'MIME protection header is required');
  await page.locator('#password').fill('admin123');
  await page.locator('#loginBtn').click();
  await page.waitForFunction(() => document.documentElement.classList.contains('ops-ui-ready'));
  await page.evaluate(() => window.show('settings'));
  await page.locator('#loginBackgroundManager').waitFor();
  assert.equal(await page.locator('.local-mode-card').count(), 0, 'obsolete local-development card must not be rendered');
  assert.equal(await page.locator('#localUserManager').isVisible(), true, 'Super Admin must see user management');
  assert.equal(await page.locator('#managedPosition').count(), 1, 'user management must include a position field');
  assert.match(await page.locator('#managedRole').innerText(), /Super Admin/, 'Super Admin role must be available');
  const roles = await page.locator('#managedRole option').evaluateAll(options => options.map(option => option.value));
  assert.deepEqual(roles, ['Operator', 'Administrator', 'Viewer', 'Super Admin'], 'role choices must be unique and predictable');
  const upload = page.locator('#loginBackgroundFiles');
  assert.equal(await upload.count(), 1, 'upload background must only exist in Settings');
  assert.match(await upload.getAttribute('accept'), /image\/jpeg.*video\/webm/, 'upload must use the restricted media allowlist');
  await page.evaluate(() => {
    const users = [
      { id: 'admin', username: 'admin@banguntjipta.co.id', name: 'Administrator', password: 'admin123', role: 'Administrator' },
      { id: 'operator', username: 'operator@banguntjipta.co.id', name: 'Operator', password: 'operator123', role: 'Operator' }
    ];
    const session = JSON.stringify({ username: users[1].username });
    localStorage.setItem('ops-report-login-users', JSON.stringify(users));
    localStorage.setItem('ops-report-session', session);
    sessionStorage.setItem('opsAuth', session);
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.documentElement.classList.contains('ops-ui-ready'));
  await page.evaluate(() => window.show('settings'));
  assert.equal(await page.locator('#loginBackgroundManager').isVisible(), false, 'non-administrators must not see background controls');
  await browser.close();
  console.log('PASS: background controls are Settings-only and basic security headers are present');
})().catch(error => { console.error(error); process.exit(1); });
