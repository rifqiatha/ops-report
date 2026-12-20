const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const path=require('node:path');
const os=require('node:os');
let browser;
(async()=>{
  browser=await chromium.launch({headless:true,executablePath:process.env.OPS_TEST_BROWSER||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'});
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(process.env.OPS_TEST_URL||'http://127.0.0.1:43873',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.classList.contains('ops-ui-ready'));
  if(await page.locator('#login').isVisible()){await page.locator('#password').fill('admin123');await page.locator('#loginBtn').click();}
  await page.evaluate(async()=>{await window.opsDatabaseReady;});
  const modules=['attendance','work','server','employees','overtime','reimburse','request','expenses','internet','settings','dashboard'];
  const violations=[];
  for(const width of [1920,1530,1440,1280,1100,900,768,600,390,320]){
    await page.setViewportSize({width,height:1000});
    for(const module of modules){
      await page.evaluate(module=>{
        show(module);
        document.querySelectorAll(`#${module} details`).forEach(node=>node.open=true);
      },module);
      const findings=await page.evaluate(module=>{
        const section=document.getElementById(module),findings=[];
        const containers='#attendanceDayControls,.filter,.panel,.work-sheet-sync,.temperature-report-settings,.internet-filter,.permission-field,.workspace-page-header,.internet-hero';
        section.querySelectorAll('button,input,select,textarea').forEach(control=>{
          if(control.closest('table,.table-wrap')||control.matches('[type="hidden"],[type="file"]'))return;
          if(!control.checkVisibility({checkVisibilityCSS:true,checkOpacity:true}))return;
          const card=control.closest(containers);if(!card)return;
          const box=control.getBoundingClientRect(),parent=card.getBoundingClientRect();
          if(box.left<parent.left-1||box.right>parent.right+1||box.bottom>parent.bottom+1||box.top<parent.top-1){
            findings.push({control:control.id||control.textContent.trim().slice(0,45)||control.type,container:card.id||card.className,rightExcess:Math.round(box.right-parent.right),bottomExcess:Math.round(box.bottom-parent.bottom)});
          }
        });
        return findings;
      },module);
      violations.push(...findings.map(item=>({width,module,...item})));
    }
  }
  assert.deepEqual(violations,[],`controls outside their containers: ${JSON.stringify(violations.slice(0,30))}`);
  await page.setViewportSize({width:1530,height:1000});await page.evaluate(()=>show('attendance'));
  await page.locator('#attendanceMarkerStart').fill('2026-11-25');await page.locator('#attendanceMarkerEnd').fill('2026-11-25');
  await page.locator('#attendanceMarkerKind').selectOption('leave');await page.locator('#attendanceMarkerReason').fill('Izin ke dokter');
  await page.locator('#applyAttendanceMarker').click();await page.evaluate(async()=>window.opsSaveState());
  const marker=await page.evaluate(()=>JSON.parse(localStorage.getItem('ops-attendance-day-markers'))['2026-11-25']);
  assert.equal(marker.kind,'leave');assert.equal(marker.reason,'Izin ke dokter');
  await page.screenshot({path:path.join(os.tmpdir(),'ops-attendance-r63.png')});
  await page.evaluate(()=>show('server'));
  const settings=page.locator('#temperatureReportSettings');
  await settings.locator('#monthlyRoom').selectOption('R.610 Kaca');
  await settings.locator('#monthlyYear').selectOption('2026');
  await settings.locator('#monthlyMonth').selectOption('10');
  await settings.locator('#monthlyLeaveDay').selectOption('25');
  await settings.locator('#monthlyLeaveStatus').selectOption('leave');
  await settings.locator('#monthlyLeaveNote').fill('Izin pengujian');
  await settings.locator('#applyMonthlyLeave').click();
  const temperatureNote=await page.evaluate(()=>JSON.parse(localStorage.getItem('ops-monthly-day-details'))['R.610 Kaca-2026-10-25']);
  assert.equal(temperatureNote.note,'Izin pengujian');
  assert.equal(temperatureNote.kind,'leave');
  assert.equal(await settings.locator('input[type=file]').count(),1,'One upload in the temperature settings');
  await settings.locator('details').evaluate(node=>{node.open=false;});
  const panelHeight=(await settings.boundingBox()).height;
  assert.ok(panelHeight<230,`Temperature settings height on desktop: ${panelHeight}px`);
  await settings.locator('summary').click();
  await settings.locator('[data-monthly-print-color]').first().waitFor({state:'visible',timeout:5000});
  await settings.locator('summary').click();
  await settings.screenshot({path:path.join(os.tmpdir(),'ops-temperature-settings-r76.png')});
  assert.deepEqual(errors,[]);
  console.log('PASS: controls contained in cards across eleven modules and ten viewport widths; expanded sync panels and date-range action verified.');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>browser?.close());
