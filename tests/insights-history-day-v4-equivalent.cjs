'use strict';
// Current Insights History equivalent of the retired V4 day drilldown.
// Offline synthetic records only: no Render service or personal data.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-preview.local';
const serve=route=>{const req=route.request(),u=new URL(req.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&req.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.abort()};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light'])for(const size of [{width:320,height:480},{width:393,height:780}]){
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'UTC'}),page=await context.newPage(),errors=[];
  try{
   page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
   const fixed=new Date('2026-11-26T16:00:00Z');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
   await page.addInitScript(()=>{
    const first=Date.parse('2026-11-26T10:00:00Z'),second=Date.parse('2026-11-26T10:30:00Z');
    const session=(id,name,start)=>({id,name,status:'finished',startAt:start,endAt:start+3600000,segments:[{start,end:start+3600000}],precision:'measured'});
    localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[session('a','Synthetic reading',first),session('b','Synthetic study',second)],events:[],schedule:[],todos:[]}));
   });
   await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));
   const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
   await page.locator('#lifeosNavigation [data-view="analytics"]').click();
   if(theme==='light'){await page.locator('#ilv1-app [data-ilv-theme]').click();assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),'light')}
   const chart=page.locator('#ilv1-app .ilv-ring'),chartLabel=await chart.getAttribute('aria-label');
   assert.match(chartLabel,/2h recorded; 1h 30m unique; 30m overlap/);assert.equal(await page.locator('#lifeosNavigation button[data-view]').count(),6);
   await page.locator('#ilv1-app [data-ilv-tab="history"]').click();
   await page.locator('#ilv1-app [data-ih-period]').first().click();const day=page.locator('#ilv1-app [data-ih-day="2026-11-26"]');await day.focus();await page.keyboard.press('Enter');
   const heading=page.locator('#ilv1-app .ih-title');assert.equal(await heading.innerText(),'Day details');assert(await heading.evaluate(el=>document.activeElement===el),'Day details heading must receive keyboard focus');
   const metrics=await page.locator('#ilv1-app .ih-summary > div').allInnerTexts();assert.equal(metrics.length,3);assert.match(metrics[0],/2h\s*Recorded/);assert.match(metrics[1],/1h 30m\s*Unique time/);assert.match(metrics[2],/30m\s*Overlap/);
   assert.match(await page.locator('#ilv1-content').innerText(),/Synthetic reading/);assert.match(await page.locator('#ilv1-content').innerText(),/Synthetic study/);
   await page.locator('#ilv1-app [data-ih-shift="-1"]').click();assert.match(await page.locator('#ilv1-content').innerText(),/No qualifying records for this day/);
   await page.locator('#ilv1-app [data-ih-shift="1"]').click();assert.match(await page.locator('#ilv1-content').innerText(),/Synthetic reading/);
   await page.locator('#ilv1-app [data-ih-back]').click();assert.equal(await page.locator('#ilv1-app .ih-title').innerText(),'History');
   await page.locator('#ilv1-app [data-ih-exit]').click();await page.locator('#ilv1-app [data-ilv-theme]').click();
   assert.notEqual(await page.locator('html').getAttribute('data-lifeos-theme'),theme);assert.equal(await chart.getAttribute('aria-label'),chartLabel);
   await page.locator('#ilv1-app [data-ilv-theme]').click();assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),theme);assert.equal(await chart.getAttribute('aria-label'),chartLabel);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'History must not overflow horizontally');
   assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log('PASS: Insights History day details preserve overlap accounting, focus and records in both themes');
 }finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
