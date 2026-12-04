'use strict';
// Measure only the authorized disposable synthetic service. No workspace API writes.
const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const origin='https://lifeos-synthetic-testing-preview.onrender.com';
const credentials=JSON.parse(fs.readFileSync(process.env.LIFEOS_SYNTHETIC_CREDENTIALS_FILE,'utf8'));
const redact=value=>Object.values(credentials).filter(x=>typeof x==='string'&&x.length>0)
  .reduce((text,secret)=>text.split(secret).join('[redacted]'),String(value));
async function timing(page){
  return page.evaluate(()=>{
    const n=performance.getEntriesByType('navigation')[0];
    const paint=performance.getEntriesByName('first-contentful-paint')[0];
    const resources=performance.getEntriesByType('resource');
    const slow=resources.filter(r=>new URL(r.name).origin===location.origin)
      .sort((a,b)=>b.duration-a.duration).slice(0,5)
      .map(r=>({path:new URL(r.name).pathname,durationMs:Math.round(r.duration)}));
    const rounded=x=>Math.round(x||0);
    return {ttfbMs:rounded(n.responseStart),domContentLoadedMs:rounded(n.domContentLoadedEventEnd),
      loadMs:rounded(n.loadEventEnd),firstPaintMs:rounded(paint?.startTime),
      resources:resources.length,slowResources:slow};
  });
}
(async()=>{
  const browser=await chromium.launch({headless:true,proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});
  try{
    for(const item of [{theme:'dark',width:393,height:780},{theme:'light',width:320,height:480}]){
      const context=await browser.newContext({viewport:{width:item.width,height:item.height},
        isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm',ignoreHTTPSErrors:true});
      try{
        const page=await context.newPage(),errors=[];let blocked=0;
        page.setDefaultTimeout(30000);
        page.on('pageerror',e=>errors.push(redact(e.message)));
        await context.route('**/*',route=>{
          const req=route.request(),u=new URL(req.url());
          if(u.origin!==origin||(u.pathname.startsWith('/api/')&&req.method()!=='GET')){blocked++;return route.abort()}
          return route.continue();
        });
        await page.goto(origin+'/login',{waitUntil:'domcontentloaded',timeout:90000});
        assert.match(await page.locator('body').innerText(),/Do not enter your personal LifeOS credentials/i);
        await page.locator('#username').fill(credentials.username);
        await page.locator('#password').fill(credentials.password);
        let start=Date.now();
        await page.getByRole('button',{name:'Sign in securely'}).click();
        await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace,null,{timeout:90000});
        const signInReadyMs=Date.now()-start;
        assert.match(await page.locator('#lifeos-synthetic-banner').innerText(),/Synthetic test data only/);
        const counts=await page.evaluate(()=>{const w=window.lifeosReadOnlyWorkspace();return {activities:(w.sessions||[]).length,plans:(w.schedule||[]).length,tasks:(w.todos||[]).length}});
        if(item.theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
        start=Date.now();
        await page.reload({waitUntil:'domcontentloaded',timeout:90000});
        await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace,null,{timeout:90000});
        const reloadReadyMs=Date.now()-start;
        console.log(JSON.stringify({theme:item.theme,viewport:item.width+'x'+item.height,
          signInReadyMs,reloadReadyMs,syntheticCounts:counts,navigation:await timing(page),
          blockedRequests:blocked,pageErrors:errors}));
        assert.deepEqual(errors,[]);
      }finally{await context.close()}
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(redact(e.stack||e));process.exitCode=1});
