'use strict';
// Raw day accounting in intercepted synthetic browsers; no hosted data.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline day coverage fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),errors=[];
 try{
  const cases=[
   {name:'normal-start',zone:'Europe/Stockholm',start:'2026-11-26T00:00:00+01:00',at:'2026-11-26T00:00:01+01:00',hours:24,label:'<1%'},
   {name:'normal-live-threshold',zone:'Europe/Stockholm',start:'2026-11-26T00:00:00+01:00',at:'2026-11-26T00:07:11+01:00',hours:24,label:'<1%'},
   {name:'normal-live-unlogged',zone:'Europe/Stockholm',start:'2026-11-26T00:00:00+01:00',end:'2026-11-26T12:00:00+01:00',at:'2026-11-26T12:00:00+01:00',hours:24,label:'50%'},
   {name:'normal-end',zone:'Europe/Stockholm',start:'2026-11-26T00:00:00+01:00',at:'2026-11-26T23:59:59+01:00',hours:24,label:'>99%'},
   {name:'spring-end',zone:'Europe/Stockholm',start:'2026-03-29T00:00:00+01:00',at:'2026-03-29T23:59:59+02:00',hours:23,label:'>99%'},
   {name:'autumn-end',zone:'Europe/Stockholm',start:'2026-10-25T00:00:00+02:00',at:'2026-10-25T23:59:59+01:00',hours:25,label:'>99%'},
   {name:'half-hour-end',zone:'Australia/Lord_Howe',start:'2026-04-05T00:00:00+11:00',at:'2026-04-05T23:59:59+10:30',hours:24.5,label:'>99%'},
   {name:'short-half-hour-end',zone:'Australia/Lord_Howe',start:'2026-10-04T00:00:00+10:30',at:'2026-10-04T23:59:59+11:00',hours:23.5,label:'>99%'},
   {name:'complete-past',zone:'Europe/Stockholm',start:'2026-11-25T00:00:00+01:00',end:'2026-11-26T00:00:00+01:00',at:'2026-11-26T12:00:00+01:00',hours:24,label:'100%',past:true},
   {name:'complete-clock-change-past',zone:'Europe/Stockholm',start:'2026-10-25T00:00:00+02:00',end:'2026-10-26T00:00:00+01:00',at:'2026-10-26T12:00:00+01:00',hours:25,label:'100%',past:true},
   {name:'empty',zone:'Europe/Stockholm',start:'2026-11-26T00:00:00+01:00',at:'2026-11-26T12:00:00+01:00',hours:24,label:'0%',empty:true}
  ];
  for(const item of cases){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:item.zone}),page=await context.newPage();
   try{
    page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);const fixed=new Date(item.at);await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
    await page.addInitScript(({start,end,empty})=>{const a=Date.parse(start),b=end?Date.parse(end):null,sessions=empty?[]:[{id:'coverage',name:'Synthetic coverage',status:end?'finished':'running',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}],precision:'measured'}];localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[]}))},item);
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));await page.locator('#apTab3').click();if(item.past)await page.locator('[data-ap-review-shift="-1"]').click();
    const snapshot=await page.evaluate(start=>window.lifeosTodayAPlusSnapshot(Date.now(),Date.parse(start)),item.start),metrics=snapshot.metrics;assert.equal(metrics.dayLength,item.hours*3600000,item.name);assert.equal(metrics.unique+metrics.unlogged+metrics.remaining,metrics.dayLength,item.name);
    for(const theme of ['dark','light']){
     if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();const card=page.locator('#apPage3 .ap-card').filter({has:page.getByRole('heading',{name:'Recording completeness',exact:true})}),row=card.locator('.ap-row').filter({hasText:'Full local day recorded'}),value=await row.locator('strong').innerText(),width=await card.locator('.ap-bar > i').evaluate(node=>parseFloat(node.style.width)),actual=metrics.unique/metrics.dayLength*100;
     assert.equal(value,item.label,item.name+' must not imply that a partial day is fully or entirely unrecorded');assert(Math.abs(width-actual)<0.0001&&((actual===0&&width===0)||(actual===100&&width===100)||(actual>0&&actual<100&&width>0&&width<100)),item.name+' progress bar must retain the measured fraction, subject to CSS serialization: '+JSON.stringify({width,actual}));
     if(process.env.TODAY_REVIEW_DAY_COVERAGE_CAPTURE&&item.name==='normal-end'){await card.scrollIntoViewIfNeeded();fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-review-day-coverage-'+theme+'.png'})}
     await page.locator('#apTab1').click();const timeline=page.locator('#apPage1 .ap-v1-map-card > small').last(),timelineText=await timeline.innerText();assert(timelineText.includes(item.label+' of full day'),item.name+' Timeline must use the same full-day boundary label as Review: '+timelineText);
     if(process.env.TODAY_TIMELINE_DAY_COVERAGE_CAPTURE&&item.name==='normal-end'){await timeline.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-timeline-day-coverage-'+theme+'.png'})}
     await page.locator('#apTab3').click();
    }
    if(item.name==='normal-live-threshold'){await page.locator('#apTab1').click();const control=page.locator('#apPage1 [data-ap-live-period="0"]');await control.focus();const focused=await control.elementHandle();await page.clock.setFixedTime(new Date(+fixed+2000));await page.waitForFunction(()=>document.querySelector('[data-ap-timeline-full-day]')?.textContent==='1% of full day',null,{timeout:5000});assert(await focused.evaluate(node=>node.isConnected&&document.activeElement===node),'A live Timeline coverage change must retain its focused control');assert.equal(await page.locator('[data-ap-timeline-elapsed-coverage]').innerText(),'100% of elapsed time tracked')}
    if(item.name==='normal-live-unlogged'){await page.locator('#apTab1').click();const control=page.locator('#apPage1 [data-ap-live-period="2"]');await control.focus();const focused=await control.elementHandle();assert.equal(await page.locator('[data-ap-timeline-elapsed-coverage]').innerText(),'100% of elapsed time tracked');await page.clock.setFixedTime(new Date(+fixed+1000));await page.waitForFunction(()=>document.querySelector('[data-ap-timeline-elapsed-coverage]')?.textContent==='>99% of elapsed time tracked',null,{timeout:5000});assert(await focused.evaluate(node=>node.isConnected&&document.activeElement===node),'A newly unlogged second must update without replacing the focused Timeline control')}
    if(item.name==='normal-start'){const control=page.locator('#apPage3 [data-ap-summary-open]');await control.focus();await page.evaluate(()=>window.__coverageFocused=document.activeElement);await page.clock.setFixedTime(new Date(+fixed+10000));await page.waitForFunction(()=>{const bar=[...document.querySelectorAll('#apPage3 section')].find(node=>node.querySelector('h3')?.textContent==='Recording completeness')?.querySelector('.ap-bar > i'),m=window.lifeosTodayAPlusSnapshot().metrics;return bar&&Math.abs(parseFloat(bar.style.width)-m.unique/m.dayLength*100)<0.0001},null,{timeout:5000});const current=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot().metrics);assert.equal(current.unique,11000,'The live bar follows the new raw duration without waiting for a minute boundary');assert(await page.evaluate(()=>document.activeElement===window.__coverageFocused&&window.__coverageFocused.isConnected),'Updating the live bar must not replace a focused Review control')}
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);await page.reload();await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,item.name+' preserves original records after reload');
   }finally{await context.close()}
  }
  assert.deepEqual(errors,[]);console.log('PASS: Timeline and Review coverage distinguish partial boundaries and retain raw local-day proportions');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
