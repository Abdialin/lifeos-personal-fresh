'use strict';
// Recheck the historical routine-day assertions through the current My Life route.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light'])for(const size of [{width:393,height:780},{width:320,height:480}]){
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{
   page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
   await page.addInitScript(()=>localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[],personalLogs:[{id:'synthetic-routine',date:'2026-11-26',category:'Reading',minutes:20,precision:'measured'}]})));
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);await page.clock.runFor(1000);const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
   await page.locator('#lifeosNavigation [data-view="life"]').click();const hub=page.locator('#mlv1-hub');await hub.waitFor({state:'visible'});if(theme==='light'){await hub.locator('.mlv1-menu summary').click();await hub.locator('[data-ml-action="theme"]').click()}
   await hub.locator('[data-ml-open="overview"]').click();await page.locator('#mlv1-overview [data-ml-detail]').click();const view=page.locator('#loLifeVisual');await view.waitFor({state:'visible'});const days=view.locator('[data-lo-routine-day]');assert.equal(await days.count(),7);assert.equal(await view.locator('[data-lo-routine-day][aria-pressed="true"]').count(),1);
   const selected=days.first(),date=await selected.getAttribute('data-lo-routine-day');await selected.click();const active=view.locator('[data-lo-routine-day][aria-pressed="true"]');assert.equal(await active.getAttribute('data-lo-routine-day'),date);assert(await active.evaluate(el=>document.activeElement===el));assert.match(await view.locator('.lo-life-rhythm-detail').innerText(),/entries/i);await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.clock.runFor(100);assert(await active.evaluate(el=>document.activeElement===el),'Refresh retains focus');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);assert.deepEqual(errors,[]);
   console.log(`PASS: current My Life routine-day historical assertions (${theme}, ${size.width}x${size.height})`);
  }finally{await context.close()}
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
