'use strict';
// Synthetic records and offline routed requests only; no hosted data is used.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{
   page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);await page.clock.install({time:new Date('2026-11-26T16:00:00+01:00')});await page.clock.setFixedTime(new Date('2026-11-26T16:00:00+01:00'));
   await page.addInitScript(()=>localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[{id:'one',name:'One',done:false},{id:'two',name:'Two',done:true}],goals:[{id:'g1',name:'Read books',category:'personal',match:'Reading',unit:'sessions',target:2},{id:'g2',name:'Exceeded goal',category:'personal',match:'Reading',unit:'sessions',target:.5},{id:'g3',name:'Missing target',category:'personal',match:'Reading',unit:'sessions',target:0}],personalLogs:[{id:'r1',date:'2026-11-26',category:'Reading',minutes:30,precision:'measured'},{id:'s1',date:'2026-11-26',category:'Sleep',minutes:420,precision:'measured'}]})));
   await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
   await page.locator('#lifeosNavigation [data-view="goals"]').click();await page.locator('#gv161-overview').waitFor({state:'visible'});if(theme==='light')await page.locator('.lifeos-theme-toggle').click();
   const card=name=>page.locator('#gv161-app .gv161-card').filter({has:page.getByRole('heading',{name,exact:true})});
   for(const size of [{width:320,height:480},{width:393,height:780}]){
    await page.setViewportSize(size);const reading=card('Read books');assert.match(await reading.innerText(),/1\s*\/\s*2/);assert.match(await reading.innerText(),/50%/);
    const progress=reading.getByRole('progressbar',{name:'Read books progress'});assert.equal(await progress.getAttribute('aria-valuenow'),'50');assert.equal(await progress.getAttribute('aria-valuetext'),'50% of target recorded');
    const exceeded=card('Exceeded goal').getByRole('progressbar',{name:'Exceeded goal progress'});assert.equal(await exceeded.getAttribute('aria-valuenow'),'100');assert.equal(await exceeded.getAttribute('aria-valuetext'),'200% of target recorded');
    assert.equal(await card('Missing target').locator('[role="progressbar"]').count(),0,'Missing targets must not report invented progress');assert.equal(await card('Missing target').locator('.gv161-ring').getAttribute('aria-label'),'Target not set');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   await page.locator('#lifeosNavigation [data-view="life"]').click();await page.locator('#mlv1-hub [data-ml-open="overview"]').click();await page.locator('#mlv1-overview [data-ml-detail]').click();const life=page.locator('#loLifeVisual');await life.waitFor({state:'visible'});
   const text=await life.innerText();assert.match(text,/Measured sleep average\s+7 h/);assert.match(text,/Reading/);assert.match(text,/Sleep/);assert.match(text,/2 entries/);
   assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log('PASS: V4-equivalent recorded goal progress, accessible percentage, sleep and routine evidence in both themes');
 }finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
