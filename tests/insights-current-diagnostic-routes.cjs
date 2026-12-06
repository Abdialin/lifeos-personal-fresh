'use strict';
// Verify the current Insights theme control and the retained historical day report using synthetic data.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light'])for(const size of [{width:393,height:780},{width:320,height:480}]){
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{
   page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);
   const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
   await page.addInitScript(()=>{const t=s=>Date.parse('2026-11-26T'+s+'+01:00'),session=(id,name,a,b)=>({id,name,status:'finished',startAt:t(a),endAt:t(b),segments:[{start:t(a),end:t(b)}]});localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[session('synthetic-study','Study','09:00:00','10:00:00'),session('synthetic-work','Work','09:30:00','10:30:00')],schedule:[],todos:[],events:[]}))});
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&window.LifeOSUnifiedAnalytics);
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').first().click();
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
   await page.locator('#lifeosNavigation [data-view="analytics"]').click();
   const app=page.locator('#ilv1-app'),themeControl=app.locator('[data-ilv-theme]');await themeControl.waitFor({state:'visible'});
   const initial=await page.evaluate(()=>document.documentElement.dataset.lifeosTheme);await themeControl.click();await page.waitForFunction(value=>document.documentElement.dataset.lifeosTheme!==value,initial);assert(await app.isVisible());assert.equal(await page.locator('#lifeosNavigation [data-view]').count(),6);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));await themeControl.click();await page.waitForFunction(value=>document.documentElement.dataset.lifeosTheme===value,initial);
   await app.locator('summary[aria-label="Insights settings and tools"]').click();await app.locator('[data-ilv-reports]').click();
   const old=page.locator('#v4Insights');await old.waitFor({state:'visible',timeout:10000});const days=old.locator('[data-v4-insight-day]');assert.equal(await days.count(),7);
   await old.locator('[data-v4-insight-day="2026-11-26"]').click();const selected=old.locator('[data-v4-insight-day][aria-pressed="true"]');assert.equal(await selected.count(),1);assert.equal(await selected.getAttribute('data-v4-insight-day'),'2026-11-26');assert(await selected.evaluate(el=>document.activeElement===el));
   const detail=old.locator('.v4-insight-detail');await detail.waitFor({state:'visible'});const text=await detail.innerText();assert.match(text,/2\.0h\s*Recorded/i);assert.match(text,/1\.5h\s*Unique/i);assert.match(text,/0\.5h\s*Overlap/i);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);assert.deepEqual(errors,[]);
   console.log(`PASS: current Insights theme and retained day report (${theme}, ${size.width}x${size.height})`);
  }finally{await context.close()}
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
