/* Verify uploaded login media survives logout/reload and can be removed singly. */
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');

const url = process.env.OPS_TEST_URL || 'http://127.0.0.1:43873';
const browserPath = process.env.OPS_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL9eAAAAABJRU5ErkJggg==', 'base64');

(async () => {
  const browser = await chromium.launch({ executablePath: browserPath, headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  if (await page.locator('#login').isVisible()) {
    await page.locator('#password').fill('admin123');
    await page.locator('#loginBtn').click();
  }
  await page.waitForFunction(() => document.documentElement.classList.contains('ops-ui-ready'));
  await page.evaluate(async()=>{await window.opsDatabaseReady;});
  await page.locator('[data-page=settings]').click();
  await page.locator('#loginBackgroundFiles').setInputFiles([
    { name: 'satu.png', mimeType: 'image/png', buffer: pixel },
    { name: 'dua.png', mimeType: 'image/png', buffer: pixel }
  ]);
  await page.waitForFunction(() => document.querySelectorAll('[data-remove-login-media]').length === 2);
  await page.locator('#logout').click();
  await page.waitForFunction(() => !document.querySelector('#login')?.classList.contains('hidden'));
  await page.waitForFunction(() => {
    const scene = document.querySelector('.login-scene');
    const layer = document.querySelector('.login-scene-media');
    return scene?.classList.contains('has-custom-background') && layer?.complete && layer?.naturalWidth > 0 && layer?.src.includes('/api/login-media/');
  });
  await page.locator('#password').fill('admin123');
  await page.locator('#loginBtn').click();
  await page.locator('[data-page=settings]').click();
  await page.locator('[data-remove-login-media]').first().click();
  await page.waitForFunction(() => document.querySelectorAll('[data-remove-login-media]').length === 1);
  assert.equal(await page.locator('[data-remove-login-media]').count(), 1);
  await browser.close();
  console.log('PASS: login background survives logout and supports individual removal');
})().catch(error => { console.error(error); process.exit(1); });
