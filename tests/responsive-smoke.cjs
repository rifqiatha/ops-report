/* Verify the navigation layout at the three responsive breakpoints.  This
   runs only against a disposable local server set by OPS_TEST_URL. */
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');

const url = process.env.OPS_TEST_URL || 'http://127.0.0.1:43872';
const browserPath = process.env.OPS_TEST_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function ready(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  if (await page.locator('#login').isVisible()) { await page.locator('#password').fill('admin123'); await page.locator('#loginBtn').click(); }
  await page.waitForFunction(() => document.documentElement.classList.contains('ops-ui-ready'));
  await page.waitForTimeout(250);
  return errors;
}

(async () => {
  const browser = await chromium.launch({ executablePath: browserPath, headless: true });

  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let errors = await ready(desktop);
  const desktopLayout = await desktop.evaluate(() => {
    const logo = document.querySelector('.sidebar .logo').getBoundingClientRect();
    const sidebar = document.querySelector('.sidebar').getBoundingClientRect();
    return { logoTop: logo.top, logoHeight: logo.height, sidebarWidth: sidebar.width, overflow: document.documentElement.scrollWidth > innerWidth };
  });
  assert(desktopLayout.logoTop >= 18 && desktopLayout.logoHeight >= 52, `desktop logo spacing: ${JSON.stringify(desktopLayout)}`);
  assert.equal(desktopLayout.overflow, false, 'desktop horizontal overflow');

  const tablet = await browser.newPage({ viewport: { width: 900, height: 900 } });
  errors = errors.concat(await ready(tablet));
  const rail = await tablet.evaluate(() => ({
    railWidth: document.querySelector('.sidebar').getBoundingClientRect().width,
    toggle: document.querySelector('.responsive-nav-toggle').getBoundingClientRect().width,
    overflow: document.documentElement.scrollWidth > innerWidth
  }));
  assert(rail.railWidth >= 70 && rail.railWidth <= 76 && rail.toggle === 42, `tablet rail: ${JSON.stringify(rail)}`);
  assert.equal(rail.overflow, false, 'tablet horizontal overflow');
  await tablet.setViewportSize({ width: 818, height: 689 });
  await tablet.locator('.responsive-nav-toggle').click();
  await tablet.waitForTimeout(150);
  const tabletDrawer = await tablet.evaluate(() => {
    const sidebar = document.querySelector('.sidebar').getBoundingClientRect();
    const logo = document.querySelector('.sidebar .logo').getBoundingClientRect();
    const nav = document.querySelector('.sidebar nav').getBoundingClientRect();
    const toggle = document.querySelector('.responsive-nav-toggle').getBoundingClientRect();
    const active = document.querySelector('.sidebar-folder.current .sidebar-folder-toggle,.sidebar .nav.active');
    return {
      sidebarWidth: sidebar.width,
      logoTop: logo.top,
      navGap: nav.top - logo.bottom,
      wordmark: document.querySelector('.sidebar .logo > span:last-child').getBoundingClientRect().width,
      toggleLeft: toggle.left,
      toggleRight: toggle.right,
      activeColor: getComputedStyle(active).color,
      activeBackground: getComputedStyle(active).backgroundColor,
      overflow: document.documentElement.scrollWidth > innerWidth
    };
  });
  assert(tabletDrawer.sidebarWidth >= 270 && tabletDrawer.sidebarWidth <= 330, `tablet drawer width: ${JSON.stringify(tabletDrawer)}`);
  assert(tabletDrawer.logoTop <= 22 && tabletDrawer.navGap <= 22 && tabletDrawer.wordmark > 60, `tablet drawer header: ${JSON.stringify(tabletDrawer)}`);
  assert(tabletDrawer.toggleRight <= tabletDrawer.sidebarWidth - 10 && tabletDrawer.toggleLeft >= 200, `tablet close placement: ${JSON.stringify(tabletDrawer)}`);
  assert.notEqual(tabletDrawer.activeBackground, 'rgb(29, 49, 85)', `tablet active contrast: ${JSON.stringify(tabletDrawer)}`);
  assert.equal(tabletDrawer.overflow, false, 'tablet drawer horizontal overflow');
  await tablet.locator('.responsive-nav-toggle').click();
  await tablet.evaluate(() => show('server'));
  await tablet.waitForTimeout(120);
  const serverFilter = await tablet.evaluate(() => {
    const filter = document.querySelector('#server .filter').getBoundingClientRect();
    const controls = [...document.querySelectorAll('#server .filter select')].map(node => node.getBoundingClientRect());
    return {
      filterWidth: filter.width,
      controlCount: controls.length,
      clipped: controls.some(box => box.left < filter.left - 1 || box.right > filter.right + 1),
      overflow: document.documentElement.scrollWidth > innerWidth
    };
  });
  assert.equal(serverFilter.controlCount, 3, `server filter controls: ${JSON.stringify(serverFilter)}`);
  assert.equal(serverFilter.clipped, false, `server filter is clipped: ${JSON.stringify(serverFilter)}`);
  assert.equal(serverFilter.overflow, false, 'server filter horizontal overflow');
  await tablet.evaluate(() => show('server'));
  await tablet.waitForTimeout(120);
  const monthlyActions = await tablet.evaluate(() => {
    const title = document.querySelector('#temperatureReportSettings').getBoundingClientRect();
    const controls = [...document.querySelectorAll('#temperatureReportSettings #monthlyRoom,#temperatureReportSettings #monthlyPrint')]
      .map(node => node.getBoundingClientRect());
    return {
      count: controls.length,
      clipped: controls.some(box => box.left < title.left - 1 || box.right > title.right + 1),
      overflow: document.documentElement.scrollWidth > innerWidth
    };
  });
  assert(monthlyActions.count >= 2, `temperature controls missing: ${JSON.stringify(monthlyActions)}`);
  assert.equal(monthlyActions.clipped, false, `temperature controls are clipped: ${JSON.stringify(monthlyActions)}`);
  assert.equal(monthlyActions.overflow, false, 'temperature controls horizontal overflow');
  await tablet.evaluate(() => show('attendance'));
  await tablet.waitForTimeout(120);
  assert.equal(await tablet.locator('#attendancePrint').count(), 1, 'attendance print button must be available');
  const weekendStatus = await tablet.locator('#attendanceRows tr.attendance-public-holiday .status').first().textContent();
  assert.equal(weekendStatus.trim(), 'Libur', `weekend status should be Libur, got: ${weekendStatus}`);
  const popupPromise = tablet.waitForEvent('popup');
  await tablet.locator('#attendancePrint').click();
  const printWindow = await popupPromise;
  await printWindow.waitForTimeout(150);
  const printLayout = await printWindow.evaluate(() => ({
    title: document.querySelector('h1')?.textContent.trim(),
    headers: [...document.querySelectorAll('th')].map(node => node.textContent.trim()),
    columns: document.querySelectorAll('colgroup col').length,
    rows: document.querySelectorAll('tbody tr').length,
    hasHoliday: Boolean(document.querySelector('tbody tr.holiday'))
  }));
  assert.deepEqual(printLayout.headers, ['First Name', 'Record Date', 'Earliest Time', 'Latest Time'], `attendance print headers: ${JSON.stringify(printLayout)}`);
  assert.equal(printLayout.title, 'DAILY ATTENDANCE', `attendance print title: ${JSON.stringify(printLayout)}`);
  assert.equal(printLayout.columns, 4, `attendance print column count: ${JSON.stringify(printLayout)}`);
  assert(printLayout.rows >= 28 && printLayout.rows <= 31 && printLayout.hasHoliday, `attendance print rows: ${JSON.stringify(printLayout)}`);
  await printWindow.close();

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  errors = errors.concat(await ready(phone));
  const closedPhone = await phone.evaluate(() => {
    const toggle = document.querySelector('.responsive-nav-toggle').getBoundingClientRect();
    const title = document.querySelector('#pageTitle').getBoundingClientRect();
    return { titleLeft: title.left, toggleRight: toggle.right, overflow: document.documentElement.scrollWidth > innerWidth };
  });
  assert(closedPhone.titleLeft >= closedPhone.toggleRight + 8, `phone title clears menu button: ${JSON.stringify(closedPhone)}`);
  assert.equal(closedPhone.overflow, false, 'closed phone horizontal overflow');
  await phone.locator('.responsive-nav-toggle').click();
  await phone.waitForTimeout(150);
  const drawer = await phone.evaluate(() => {
    const sidebar = document.querySelector('.sidebar').getBoundingClientRect();
    const logo = document.querySelector('.sidebar .logo').getBoundingClientRect();
    const nav = document.querySelector('.sidebar nav').getBoundingClientRect();
    const toggle = document.querySelector('.responsive-nav-toggle').getBoundingClientRect();
    const main = document.querySelector('main').getBoundingClientRect();
    return {
      sidebarWidth: sidebar.width,
      logoTop: logo.top,
    wordmark: document.querySelector('.sidebar .logo > span:last-child').getBoundingClientRect().width,
      navGap: nav.top - logo.bottom,
      toggleWidth: toggle.width,
      toggleHeight: toggle.height,
      mainLeft: main.left,
      activeGroupColor: getComputedStyle(document.querySelector('.sidebar-folder.current .sidebar-folder-toggle,.sidebar .nav.active')).color,
      activeGroupBackground: getComputedStyle(document.querySelector('.sidebar-folder.current .sidebar-folder-toggle,.sidebar .nav.active')).backgroundColor,
      overflow: document.documentElement.scrollWidth > innerWidth
    };
  });
  assert(drawer.sidebarWidth >= 240 && drawer.sidebarWidth <= 344, `phone drawer width: ${JSON.stringify(drawer)}`);
  assert(drawer.logoTop <= 20 && drawer.navGap <= 22, `phone drawer spacing: ${JSON.stringify(drawer)}`);
  assert(drawer.wordmark > 60, `phone drawer wordmark is visible: ${JSON.stringify(drawer)}`);
  assert.equal(drawer.toggleWidth, 42, 'phone menu button width');
  assert.equal(drawer.toggleHeight, 42, 'phone menu button height');
  assert.equal(drawer.mainLeft, 0, 'phone content uses full width');
  assert.notEqual(drawer.activeGroupColor, 'rgb(69, 86, 117)', `active sidebar text contrast: ${JSON.stringify(drawer)}`);
  assert.notEqual(drawer.activeGroupBackground, 'rgb(29, 49, 85)', `active sidebar background contrast: ${JSON.stringify(drawer)}`);
  assert.equal(drawer.overflow, false, 'phone horizontal overflow');
  if (errors.length) throw new Error(`Browser errors: ${errors.join(' | ')}`);

  await browser.close();
  console.log('PASS: desktop sidebar, tablet icon rail, and mobile drawer are responsive and overflow-free');
})().catch(error => { console.error(error); process.exit(1); });
