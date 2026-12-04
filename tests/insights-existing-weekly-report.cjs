'use strict';
// Current Insights route to the historical weekly and activity reports, with disposable records.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{
   page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);
   const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
   await page.addInitScript(()=>{const at=s=>Date.parse('2026-11-'+s+'+01:00');const start=at('25T09:00:00'),end=at('25T10:00:00'),start2=at('26T10:00:00'),end2=at('26T10:30:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'synthetic-a',name:'Study',status:'finished',startAt:start,endAt:end,segments:[{start,end}]},{id:'synthetic-b',name:'Quran',status:'finished',startAt:start2,endAt:end2,segments:[{start:start2,end:end2}]}],schedule:[],todos:[],events:[]}))});
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.LifeOSWeeklyAveragesV208&&window.lifeosReadOnlyWorkspace);
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').first().click();
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
   await page.locator('#lifeosNavigation [data-view="analytics"]').click();
   await page.locator('#ilv1-app summary[aria-label="Insights settings and tools"]').click();
   await page.locator('#ilv1-app [data-ilv-reports]').click();
   const weekly=page.locator('#lo208-weekly-averages'),days=weekly.locator('.lo208-day');
   await days.first().waitFor({state:'visible',timeout:10000});
   assert.equal(await days.count(),7);assert.equal(await weekly.locator('.lo208-kpi').count(),4);
   const computed=await page.evaluate(()=>window.LifeOSWeeklyAveragesV208.compute(window.lifeosReadOnlyWorkspace(),Date.now()));
   assert.equal(computed.days.reduce((sum,day)=>sum+day.uniqueMs,0),5400000);
   assert.equal(computed.days.reduce((sum,day)=>sum+day.totalMs,0),5400000);
   await days.last().click();assert.equal(await days.last().getAttribute('aria-pressed'),'true');
   const activity=page.locator('#lo209-activity-insights');await activity.waitFor({state:'visible'});
   assert.equal(await activity.locator('.lo209-picker button').count(),6);
   await activity.locator('.lo209-picker button[data-kind="quran"]').click();
   assert.equal(await activity.locator('.lo209-day').count(),7);assert.equal(await activity.locator('button[data-kind="quran"]').getAttribute('aria-pressed'),'true');
   assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);assert.deepEqual(errors,[]);
   if(process.env.LIFEOS_WEEKLY_EVIDENCE_DIR){fs.mkdirSync(process.env.LIFEOS_WEEKLY_EVIDENCE_DIR,{recursive:true});await weekly.screenshot({path:path.join(process.env.LIFEOS_WEEKLY_EVIDENCE_DIR,theme+'-weekly.png')})}
   console.log('PASS: current Existing reports weekly and category controls ('+theme+')');
  }finally{await context.close()}
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
