const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const url=process.env.OPS_TEST_URL;
assert.match(url,/^http:\/\/127\.0\.0\.1:43873$/);
const fixture={
  attendance:[['QA','16 Nov 2026','08:00','17:00','Hadir'],['QA','17 Nov 2026','08:01','17:01','Hadir']],
  work:[['16 Nov 2026','Network','QA work','Detail','Solusi'],['17 Nov 2026','Network','Other work','Detail','Solusi']],
  server:[['16/11/2026','Lantai 5','10:00','23°C','50%','Normal',''],['17/11/2026','Lantai 5','10:00','22°C','50%','Normal','']]
};
async function run(){
  const response=await fetch(url+'/api/state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:fixture})});
  assert.ok(response.ok);
  const browser=await chromium.launch({executablePath:process.env.OPS_TEST_BROWSER||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'});
  try{
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',err=>errors.push(err.stack));
    page.setDefaultTimeout(6000);
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>window.opsDatabaseReady);
    if(await page.locator('#login').isVisible()){
      await page.fill('#password','admin123');
      await page.click('#loginBtn');
    }
    const saved=async key=>{
      await page.evaluate(()=>window.opsSaveState());
      return (await (await fetch(url+'/api/state')).json()).data[key];
    };
    for(const [key,label,input,value,result] of [
      ['attendance','16 Nov 2026','input[type=time]','18:15','18:15'],
      ['work','QA work','input[type=text]','Updated job','Updated job'],
      ['server','16/11/2026','input[type=number]','54','54%']
    ]){
      await page.locator('.nav[data-page="'+key+'"]').click();
      const date=page.locator('table:has(#'+key+'Rows) th.ops-sort').filter({hasText:'Tanggal'}).first();
      await date.click();
      await date.click();
      const rows=page.locator('#'+key+'Rows tr');
      await rows.filter({hasText:label}).locator('[data-edit]').click();
      await page.locator('#formFields '+input).last().fill(value);
      await page.click('#saveEntry');
      const after=await saved(key);
      assert.equal(after.length,2);
      assert.ok(after.some(row=>row.includes(result)),JSON.stringify(after));
      const remove=rows.filter({hasText:result}).getByRole('button',{name:'Hapus',exact:true});
      page.once('dialog',dialog=>dialog.dismiss());
      await remove.click();
      assert.equal((await saved(key)).length,2);
      page.once('dialog',dialog=>dialog.accept());
      await remove.click();
      assert.deepEqual(await saved(key),[fixture[key][1]]);
      console.log('PASS edit, save, cancel and delete',key);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
