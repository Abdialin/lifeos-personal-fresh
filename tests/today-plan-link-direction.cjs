'use strict';
// Separate synthetic fixtures; no requests reach the hosted Preview.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline plan-link fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),now=new Date('2026-11-26T16:00:00+01:00'),errors=[];
 try{
  for(const scenario of ['activity-only','plan-only','activity-overnight','activity-paused','duplicate-activity-link','conflicting-directions']){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'});try{
    const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);await page.clock.install({time:now});await page.clock.setFixedTime(now);
    await page.addInitScript(scenario=>{
     const t=x=>Date.parse('2026-11-26T'+x+'+01:00'),session=(id,plannedId)=>({id,name:id,status:'finished',plannedId,startAt:t('08:00:00'),endAt:t('08:30:00'),createdAt:t('08:00:00'),segments:[{start:t('08:00:00'),end:t('08:30:00')}],precision:'measured'}),plan=(id,sessionId)=>({id,name:id,status:'started',sessionId,startAt:t('08:00:00'),endAt:t('09:00:00')});
     const sessions=[session('session',scenario==='plan-only'?null:'plan')],schedule=[plan('plan',scenario==='plan-only'?'session':null)];
     if(scenario==='activity-overnight'){const start=Date.parse('2026-11-25T23:30:00+01:00'),end=t('00:30:00');Object.assign(sessions[0],{createdAt:start,startAt:start,endAt:end,segments:[{start,end}]})}
     if(scenario==='activity-paused')Object.assign(sessions[0],{endAt:t('09:00:00'),segments:[{start:t('08:00:00'),end:t('08:15:00')},{start:t('08:45:00'),end:t('09:00:00')}]});
     if(scenario==='duplicate-activity-link')sessions.push(session('second-session','plan'));
     if(scenario==='conflicting-directions')schedule.push(plan('second-plan','session'));
     localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule,todos:[],goals:[]}));
    },scenario);
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&window.LifeOSPlanOverview?.build);const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
    const expected=scenario==='conflicting-directions'?'0 / 2':scenario==='plan-only'?'1 / 1':'0 / 1';assert.equal(await page.locator('#apPage0 .ap-v1-progress-row').filter({has:page.locator('span',{hasText:'Commitments'})}).locator('strong').innerText(),expected,scenario+' Overview count');
    const planCount=await page.evaluate(()=>window.LifeOSPlanOverview.build(window.lifeosReadOnlyWorkspace(),Date.now(),window.LifeOSUnifiedAnalytics).confirmed);assert.equal(planCount,scenario==='plan-only'?1:0,scenario+' must agree with Plan Overview for the same synthetic week');
    if(['activity-only','activity-overnight','activity-paused'].includes(scenario)){const evidence=await page.evaluate(()=>{const w=window.lifeosReadOnlyWorkspace();return window.lifeosTodayActivityEvidence(w.sessions[0],w)});assert.equal(evidence.plannedMs,3600000,'The related plan stays inspectable without asserting its outcome');const planConfirmed=await page.evaluate(()=>window.LifeOSPlanOverview.build(window.lifeosReadOnlyWorkspace(),Date.now(),window.LifeOSUnifiedAnalytics).confirmed);assert.equal(planConfirmed,0,'Today and Plan do not infer completion from a one-sided reference')}
    await page.locator('#apTab3').click();assert.equal(await page.locator('#apPage3 .ap-v1-review-metric').filter({hasText:'Confirmed plans'}).locator('strong').innerText(),expected,scenario+' Review count');if(scenario==='duplicate-activity-link'||scenario==='conflicting-directions')assert(await page.locator('#apPage3 .ap-v1-review-link-identity').isVisible(),scenario+' is identified for review');else assert.equal(await page.locator('#apPage3 .ap-v1-review-link-identity').count(),0);
    await page.locator('[data-ap-summary-open]').click();assert.equal(await page.locator('#apPage3 .ap-v1-review-metric').filter({hasText:'Confirmed plans'}).locator('strong').innerText(),expected,scenario+' Daily Summary count');assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);
   }finally{await context.close()}
  }
  assert.deepEqual(errors,[]);console.log('PASS: activity-only links remain inspectable without fabricating confirmation; conflicting directions remain reviewable');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
