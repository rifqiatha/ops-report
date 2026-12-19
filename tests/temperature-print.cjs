const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { chromium } = require('playwright-core');

const index = readFileSync('dist/index.html', 'utf8');
const worker = readFileSync('dist/service-worker.js', 'utf8');
const build = index.match(/name="ops-report-build" content="([^"]+)"/)[1];
const tag = build.replaceAll('.', '');
assert.ok(readFileSync('server.js', 'utf8').includes(`const buildVersion = '${build}'`));
assert.ok(index.includes(`app.js?v=${tag}`));
assert.ok(worker.includes(`/app.js?v=${tag}`));
assert.ok(worker.includes(`ops-report-shell-${tag}`));

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/fixture') return res.end('<!doctype html><title>Fixture</title>');
  if (url.pathname === '/legacy-worker.js') {
    res.setHeader('Content-Type', 'application/javascript');
    return res.end(`self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
      self.addEventListener('fetch',e=>{if(e.request.mode!=='navigate')
        e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));});`);
  }
  if (url.pathname.startsWith('/api/')) {
    res.writeHead(503, { 'Content-Type': 'application/json' });
    return res.end('{"ok":false,"error":"Fixture offline"}');
  }
  try {
    const file = url.pathname === '/' ? '/index.html' : url.pathname;
    const type = file.endsWith('.js') ? 'application/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.html') ? 'text/html' : 'application/octet-stream';
    const body = readFileSync('dist' + file);
    res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
    res.end(body);
  } catch { res.writeHead(404).end(); }
});

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({
    channel: 'chrome', executablePath: process.env.OPS_TEST_CHROME, headless: true
  });
  try {
    const context = await browser.newContext();
    await context.route(/^https?:\/\/(?!localhost:)/, route => route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const origin = 'http://localhost:' + server.address().port;
    await page.goto(origin + '/fixture');
    await page.evaluate(async () => {
      const cache = await caches.open('ops-report-shell-20261209-r53');
      await cache.put('/app.js?v=20261209-r53', new Response('throw new Error("old app loaded");'));
      await navigator.serviceWorker.register('/legacy-worker.js');
      await navigator.serviceWorker.ready;
      localStorage.setItem('ops-report-active-page', 'server');
      localStorage.setItem('ops-monthly-day-details', JSON.stringify({
        'Lantai 5-2026-10-3': {kind:'holiday',note:''},
        'Lantai 5-2026-10-25': {kind:'leave',note:'IZIN KE DOKTER'}
      }));
    });
    await page.addInitScript(() => {
      if (location.pathname !== '/') return;
      const open = window.open.bind(window);
      window.open = (...args) => {
        const popup = open(...args);
        if (popup) popup.print = () => popup.document.body.dataset.printCalled = 'yes';
        return popup;
      };
    });
    await page.goto(origin + '/', { waitUntil: 'commit' });
    await page.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/service-worker.js'));
    await page.waitForFunction(async () => !(await caches.keys()).includes('ops-report-shell-20261209-r53'));
    const button = page.locator('#temperatureReportSettings #monthlyPrint');
    await button.waitFor();
    await page.locator('#monthlyMonth').selectOption('10');
    await page.locator('#monthlyYear').selectOption('2026');
    await page.locator('#monthlyRoom').selectOption('Lantai 5');
    const [popup] = await Promise.all([page.waitForEvent('popup'), button.click()]);
    await popup.locator('body[data-print-called="yes"]').waitFor().catch(async error=>{throw new Error(error.message+' '+JSON.stringify(await popup.evaluate(()=>({ready:document.readyState,css:Boolean(document.querySelector('link')?.sheet),href:document.querySelector('link')?.href,resources:performance.getEntriesByType('resource').map(item=>({name:item.name,transfer:item.transferSize})),status:document.querySelector('.print-status')?.textContent,body:document.body.dataset,print:String(window.print).slice(0,120)}))));});
    assert.match(await popup.locator('h1').innerText(), /Lantai 5/);
    assert.equal(await popup.locator('.temperature tbody tr').count(), 30);
    assert.equal(await popup.locator('.temperature tbody tr').nth(2).locator('td').first().evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 0, 0)');
    assert.equal(await popup.locator('.leave-row .reason').innerText(), 'IZIN KE DOKTER');
    assert.equal(await popup.locator('.leave-row td').first().evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 0)');
    assert.deepEqual(errors, []);
    console.log('PASS: cache r53 replaced, button clicked, popup opened, print called, period and colors verified.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
