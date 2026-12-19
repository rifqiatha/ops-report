/* Runs only against the disposable regression server. */
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
let browser;
(async()=>{
  browser=await chromium.launch({headless:true,executablePath:process.env.OPS_TEST_BROWSER||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'});
  const context=await browser.newContext({viewport:{width:1440,height:950}});
  await context.addInitScript(()=>{if(!sessionStorage.layoutTestStarted){localStorage.setItem('ops-report-local-login-paused','1');sessionStorage.layoutTestStarted='1';}});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  let release;
  const gate=new Promise(resolve=>release=resolve);
  await page.route('**/app.js?*',async route=>{await gate;await route.continue();});
  const navigation=page.goto(process.env.OPS_TEST_URL||'http://127.0.0.1:43873',{waitUntil:'domcontentloaded'});
  await page.locator('#loginUser').waitFor();
  assert.equal(await page.locator('#loginBtn').isDisabled(),true,'initial login waits for account initialization');
  assert.equal(await page.locator('#password').inputValue(),'','initial HTML contains no prefilled password');
  assert.equal(await page.locator('#login .login-scene').count(),1,'modern login is present before application JavaScript loads');
  assert(!await page.locator('#login').innerText().then(text=>text.includes('Masuk ke dashboard')),'legacy login markup removed');
  release();await navigation;await page.unroute('**/app.js?*');
  await page.waitForFunction(()=>document.querySelector('#login')?.dataset.loginReady==='true');
  await page.locator('#password').fill('admin123');await page.locator('#loginBtn').click();
  await page.evaluate(async()=>{await window.opsDatabaseReady;});
  await page.waitForTimeout(700);
  const modules=['attendance','work','server','reimburse','request','employees','expenses','academy'];
  for(const width of [1440,900,390]){
    await page.setViewportSize({width,height:950});
    for(const module of modules){
      await page.evaluate(value=>show(value),module);
      const geometry=await page.evaluate(module=>{
        const section=document.getElementById(module),heading=section.querySelector(':scope > .section-title');
        const controls=[...(heading?.querySelectorAll('.workspace-page-actions button,.workspace-page-actions label.outline')||[])].filter(node=>node.getBoundingClientRect().width&&getComputedStyle(node).display!=='none');
        const boxes=controls.map(node=>{const r=node.getBoundingClientRect();return {text:node.textContent.trim(),left:r.left,right:r.right,top:r.top,bottom:r.bottom,height:r.height};});
        const overlap=boxes.some((a,i)=>boxes.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1));
        const pageControls=[...section.querySelectorAll('button,label.outline')].filter(node=>node.getBoundingClientRect().width&&getComputedStyle(node).visibility!=='hidden'&&!node.closest('details:not([open])'));
        const overlappingControls=[];
        pageControls.forEach((node,i)=>pageControls.slice(i+1).forEach(other=>{
          if(node.contains(other)||other.contains(node))return;
          const a=node.getBoundingClientRect(),b=other.getBoundingClientRect();
          if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)overlappingControls.push([node.textContent.trim(),other.textContent.trim()]);
        }));
        return {overflow:document.documentElement.scrollWidth>innerWidth,overlap,overlappingControls,boxes,centralized:!heading||Boolean(heading.querySelector(':scope > .workspace-page-actions'))};
      },module);
      assert.equal(geometry.overflow,false,`${module} overflows at ${width}`);
      assert.equal(geometry.overlap,false,`${module} controls overlap at ${width}: ${JSON.stringify(geometry.boxes)}`);
      assert.deepEqual(geometry.overlappingControls,[],`${module} page controls overlap at ${width}`);
      assert(geometry.centralized,`${module} uses shared action layout`);
      if(width===1440)assert(geometry.boxes.every(box=>Math.abs(box.height-42)<1),`${module} action heights: ${JSON.stringify(geometry.boxes)}`);
    }
  }
  await page.setViewportSize({width:1440,height:950});await page.evaluate(()=>show('work'));
  await page.screenshot({path:path.join(os.tmpdir(),'ops-workspace-r62.png')});
  let navigationCount=0;page.on('framenavigated',frame=>{if(frame===page.mainFrame())navigationCount++;});
  await page.locator('#logout').click();
  await page.locator('#login').waitFor();
  assert.equal(navigationCount,0,'logout changes view without reloading legacy HTML');
  assert.equal(await page.locator('#app').isHidden(),true,'dashboard hidden on logout');
  assert.equal(await page.locator('.ai-fab').isHidden(),true,'AI actions hidden on logout');
  assert.equal(await page.locator('#password').inputValue(),'','logout clears password');
  assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('ops-session-restored')),false,'early restoration styles removed');
  assert.equal(await page.evaluate(()=>localStorage.getItem('ops-report-session')),null);
  assert(await page.locator('.login-scene').evaluate(node=>node.getBoundingClientRect().width>400),'desktop scene fills its column');
  assert.equal(await page.locator('.scene-sun').count(),0,'decorative circle removed');
  assert(await page.locator('.login-card').evaluate(node=>node.getBoundingClientRect().width/innerWidth<.35),'desktop login reserves most of the screen for the background');
  await page.screenshot({path:path.join(os.tmpdir(),'ops-login-r62.png')});
  await page.reload({waitUntil:'domcontentloaded'});await page.locator('#loginBtn:not([disabled])').waitFor();
  assert.equal(await page.locator('#app').isHidden(),true,'reload respects explicit logout');
  for(const width of [1440,900,390]){
    await page.setViewportSize({width,height:800});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`login overflows at ${width}`);
    assert(await page.locator('#loginBtn').isVisible());
  }
  await page.locator('#password').fill('admin123');await page.locator('#loginBtn').click();
  assert.equal(await page.locator('#app').isVisible(),true,'login works again after logout/reload');
  assert.deepEqual(errors,[]);
  console.log('PASS: initial login with delayed JS, shared action layout at desktop/tablet/mobile, no overlapping controls, logout without reload, session clearing and login again.');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>browser?.close());
