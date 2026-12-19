/* Test-only upstream simulation. Loaded by the disposable server, never production. */
const fs=require('node:fs');
const realFetch=global.fetch;
global.fetch=async(input,options={})=>{
  const url=new URL(input instanceof Request?input.url:String(input));
  const match=url.pathname.match(/^\/macros\/s\/ops-test-(work|r610|lantai5|internet)\/exec$/);
  if(url.hostname!=='script.google.com'||!match)return realFetch(input,options);
  const fixtures=JSON.parse(fs.readFileSync(process.env.OPS_SHEET_FIXTURE,'utf8'));
  const fixture=fixtures[match[1]];
  if(!fixture)throw new Error('Missing test fixture');
  if(fixture.delay)await new Promise(resolve=>setTimeout(resolve,fixture.delay));
  return new Response(fixture.html||JSON.stringify(fixture.payload),{status:fixture.status||200,headers:{'content-type':fixture.html?'text/html':'application/json'}});
};
