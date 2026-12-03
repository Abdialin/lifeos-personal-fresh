'use strict';
// Offline synthetic records only; exercise each read-only confirmation summary.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic identity fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const variant of ['duplicate','missing','other-day','valid']){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm',acceptDownloads:true}),page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);
    const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
    await page.addInitScript(variant=>{const t=x=>Date.parse('2026-11-26T'+x+':00+01:00'),p=(id,name,a,b,status)=>({id,name,startAt:t(a),endAt:t(b),status,sessionId:null,reminder:false});const schedule=[p('first','Morning','08:00','09:00','completed'),p('second','Meeting','09:00','10:00','completed'),p('future','Seminar','17:00','18:00','planned')];if(variant==='duplicate')schedule[1].id='first';if(variant==='missing')schedule[1].id=null;if(variant==='other-day')schedule.push({...p('first','Yesterday','08:00','09:00','planned'),startAt:Date.parse('2026-11-25T08:00:00+01:00'),endAt:Date.parse('2026-11-25T09:00:00+01:00')});localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule,todos:[],goals:[]}))},variant);
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&window.LifeOSInsightsV257);
    const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),unsafe=variant!=='valid';
    const progress=page.locator('#apPage0 .ap-v1-progress-row').filter({has:page.locator('span',{hasText:'Commitments'})});
    assert.equal(await progress.locator('strong').innerText(),unsafe?'Review':'2 / 3',variant+': Overview must not report an exact total for an unsafe identifier');
    await page.locator('[data-ap-quick-open="glance"]').click();const quick=page.locator('.ap-v1-quick-fact').filter({hasText:'Plan confirmed'});assert.equal(await quick.locator('b').innerText(),unsafe?'Needs review':'2 / 3',variant+': Quick Actions must agree');await page.locator('[data-ap-quick-back]').click();
    await page.locator('#apTab3').click();const metric=page.locator('#apPage3 .ap-v1-review-metric').filter({hasText:'Confirmed plans'});assert.equal(await metric.locator('strong').innerText(),unsafe?'—':'2 / 3',variant+': Review must not display an exact unsafe count');
    if(unsafe){
     const warning=page.locator('#apPage3 .ap-v1-review-plan-identity');assert((await warning.innerText()).includes('identifiers need review'));
     for(const theme of ['dark','light']){
      if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
      for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]){
       await page.setViewportSize(size);const button=warning.getByRole('button',{name:'Open Plan'});await button.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
       const result=await button.evaluate(node=>{const r=node.getBoundingClientRect(),n=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,navTop:n.top,hit:hit===node||node.contains(hit)}});assert(result.width>=44&&result.height>=44&&result.top>=0&&result.bottom<=result.navTop+1&&result.hit,JSON.stringify({variant,theme,size,result}));
       const note=await warning.locator('small').evaluate(node=>{const style=getComputedStyle(node),lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=lum(style.color),b=lum(getComputedStyle(node.closest('.ap-card')).backgroundColor);return {font:parseFloat(style.fontSize),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),clipped:node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1}});assert(note.font>=12&&note.contrast>=4.5&&!note.clipped,JSON.stringify({variant,theme,size,note}));
       assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
       if(process.env.TODAY_PLAN_IDENTITY_CAPTURE&&variant==='duplicate'&&size.width===393&&size.height===780){await page.evaluate(()=>document.activeElement?.blur());fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-review-plan-identity-'+theme+'.png'})}
      }
     }
    }
    await page.locator('[data-ap-summary-open]').click();assert.equal(await page.locator('#apPage3 .ap-v1-review-metric').filter({hasText:'Confirmed plans'}).locator('strong').innerText(),unsafe?'—':'2 / 3');
    await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.__identityShare=data.text}}));await page.locator('[data-ap-summary-share]').click();const shared=await page.evaluate(()=>window.__identityShare);assert(shared.includes(unsafe?'Plan confirmation unavailable':'Confirmed plans 2 / 3'));
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-ap-summary-export]').click()]),exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(exported.confirmedPlans,unsafe?null:2);assert.equal(exported.todayPlans,unsafe?null:3);assert.equal(exported.planIdentityNeedsReview,unsafe);
    const cross=await page.evaluate(()=>{const w=window.lifeosReadOnlyWorkspace(),a=window.LifeOSUnifiedAnalytics;return {plan:window.LifeOSPlanOverview.build(w,Date.now(),a),insights:window.LifeOSInsightsV257.planSummary(w,7,Date.now(),a)}});assert.equal(cross.plan.linkValidationUnavailable,unsafe,variant+': Plan must also withhold unsafe identities');assert.equal(cross.insights.confirmationUnavailable,unsafe,variant+': Insights must also withhold unsafe identities');if(unsafe)assert.equal(cross.insights.confirmed,null);else assert.equal(cross.plan.confirmed,2);
    if(variant==='duplicate'){
     await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='schedule'&&document.querySelector('#lifeosPlanOverview .pov-summary'));assert.equal(await page.locator('#lifeosPlanOverview .pov-summary-grid>div').first().locator('strong').innerText(),'—');assert((await page.locator('#lifeosPlanOverview .pov-summary').innerText()).includes('Plan confirmation unavailable'));
     await page.locator('#lifeosNavigation [data-view="analytics"]').click();await page.locator('#ilv1-app [data-ilv-tab="review"]').click();await page.locator('#ilv1-app [data-ir-legacy]').click();await page.locator('#lo184-detail-toggle').click();const insight=page.locator('#lo257-insights .lo257-stat').filter({hasText:'Verified past plans'});await insight.waitFor({state:'visible'});assert.equal(await insight.locator('strong').innerText(),'Unavailable');assert((await page.locator('#lo257-insights').innerText()).includes('Plan confirmations unavailable'));
     await page.locator('#lifeosNavigation [data-view="dashboard"]').click();
    }
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
    await page.reload();await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await progress.locator('strong').innerText(),unsafe?'Review':'2 / 3');
   }finally{await context.close()}
  }
  console.log('PASS: ambiguous plan identities withhold confirmation totals across Today, Plan, Insights and export without changing records');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
