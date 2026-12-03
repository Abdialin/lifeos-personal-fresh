'use strict';
// Disposable intercepted browser fixture; no hosted account is accessed.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic plan evidence fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const theme of ['dark','light']){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
    await page.addInitScript(()=>{
     if(localStorage.getItem('insights-plan-fixture'))return;const t=s=>Date.parse('2026-11-26T'+s+':00+01:00'),a=t('10:00'),b=t('10:30');
     const sessions=[{id:'shared',name:'Recorded session',status:'finished',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}]}];
     const schedule=[{id:'a',name:'First linked plan',status:'started',startAt:a,endAt:b,sessionId:'shared'},{id:'b',name:'Second linked plan',status:'started',startAt:a,endAt:b,sessionId:'shared'},{id:'manual',name:'Past appointment',status:'planned',startAt:t('13:00'),endAt:t('14:00'),sessionId:null,reminder:false}];
     localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,schedule,events:[],todos:[]}));localStorage.setItem('insights-plan-fixture','1');
    });
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.LifeOSInsightsV257?.planSummary&&window.LifeOSPlanOverview?.build);if(theme==='light')await page.locator('#todayAPlus .ap-header button').first().click();
    const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
    const counts=()=>page.evaluate(()=>{const w=window.lifeosReadOnlyWorkspace(),now=Date.now();return {insights:window.LifeOSInsightsV257.planSummary(w,7,now),plan:window.LifeOSPlanOverview.build(w,now,window.LifeOSUnifiedAnalytics).confirmed}});
    let result=await counts();assert.equal(result.insights.confirmed,0);assert.equal(result.insights.unverified,3);assert.equal(result.plan,0);
    await page.locator('#apTab0').click();await page.waitForFunction(()=>[...document.querySelectorAll('#apPage0 .ap-v1-progress-row')].some(x=>x.getAttribute('aria-label')?.startsWith('0 of 3 commitments confirmed')));
    await page.locator('#lifeosNavigation [data-view="analytics"]').click();await page.locator('#ilv1-app [data-ilv-tab="review"]').click();await page.locator('#ilv1-app [data-ir-legacy]').click();await page.locator('#lo184-detail-toggle').click();const stat=page.locator('#lo257-insights .lo257-stat').filter({hasText:'Verified past plans'});await stat.waitFor({state:'visible'});assert.equal(await stat.locator('strong').innerText(),'0 / 3');assert((await page.locator('#lo257-insights').innerText()).includes('not assumed missed'));
    if(process.env.INSIGHTS_CONFIRM_CAPTURE){fs.mkdirSync('docs/design/insights/current',{recursive:true});await stat.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));await page.screenshot({path:'docs/design/insights/current/v1-plan-confirmations-'+theme+'.png'})}
    assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);
    await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.locator('#apTab2').click();const toggle=page.locator('#apPage2 [data-ap-agenda-commitments]');if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();await page.locator('#apAgendaCommitments [data-ap-detail="plan"][data-ap-key="manual"]').click();await page.locator('#loCADialog').waitFor({state:'visible'});await page.locator('[data-ca-today-plan-confirm]').click();const consent=page.getByRole('dialog',{name:'Confirm completion?'});await consent.waitFor({state:'visible'});assert((await consent.innerText()).includes('without adding tracked time'));await consent.getByRole('button',{name:'Confirm completion',exact:true}).click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.find(p=>p.id==='manual').status==='completed');await page.locator('#loCADialog [data-ca-close]').last().click();
    result=await counts();assert.equal(result.insights.confirmed,1);assert.equal(result.insights.unverified,2);assert.equal(result.plan,1);await page.locator('#apTab0').click();await page.waitForFunction(()=>[...document.querySelectorAll('#apPage0 .ap-v1-progress-row')].some(x=>x.getAttribute('aria-label')?.startsWith('1 of 3 commitments confirmed')));
    const after=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.deepEqual(after.sessions,before.sessions);assert.deepEqual(after.schedule.filter(x=>x.id!=='manual'),before.schedule.filter(x=>x.id!=='manual'));
    await page.locator('#lifeosNavigation [data-view="analytics"]').click();await page.locator('#ilv1-app [data-ilv-tab="review"]').click();await page.locator('#ilv1-app [data-ir-legacy]').click();if(!await stat.isVisible())await page.locator('#lo184-detail-toggle').click();await page.waitForFunction(()=>[...document.querySelectorAll('#lo257-insights .lo257-stat')].some(x=>x.textContent.includes('Verified past plans')&&x.querySelector('strong')?.textContent==='1 / 3'));
    await page.evaluate(()=>{window.__insightsAnalytics=window.LifeOSUnifiedAnalytics;window.LifeOSUnifiedAnalytics={...window.__insightsAnalytics,planLinkIndex:undefined};window.dispatchEvent(new Event('lifeos-v65-plan-committed'))});await page.waitForFunction(()=>[...document.querySelectorAll('#lo257-insights .lo257-stat')].some(x=>x.textContent.includes('Verified past plans')&&x.querySelector('strong')?.textContent==='Unavailable'));assert((await page.locator('#lo257-insights').innerText()).includes('Plan confirmations unavailable'));
    await page.evaluate(()=>{window.LifeOSUnifiedAnalytics=window.__insightsAnalytics;delete window.__insightsAnalytics;window.dispatchEvent(new Event('lifeos-v65-plan-committed'))});await page.waitForFunction(()=>[...document.querySelectorAll('#lo257-insights .lo257-stat')].some(x=>x.textContent.includes('Verified past plans')&&x.querySelector('strong')?.textContent==='1 / 3'));assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),after);
    await page.reload();await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.LifeOSInsightsV257?.planSummary);assert.equal((await counts()).insights.confirmed,1);assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),after);assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: Today, Plan and Insights agree on synthetic plan confirmations and unavailable evidence');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
