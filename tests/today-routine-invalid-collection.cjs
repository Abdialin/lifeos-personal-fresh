'use strict';
// All requests are intercepted; the fixture does not contact a hosted account.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline routine collection fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const invalid of [null,{recovery:'synthetic raw value'}]){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',e=>errors.push(e.stack));await page.route('**/*',serve);
    const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
    await page.addInitScript(value=>{if(localStorage.getItem('invalid-routine-fixture'))return;const t=Date.parse('2026-11-26T09:00:00+01:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'original',name:'Synthetic original',status:'finished',startAt:t,endAt:t+1800000,segments:[{start:t,end:t+1800000}]}],events:[],schedule:[],todos:[],idealRoutines:value}));localStorage.setItem('invalid-routine-fixture','1')},invalid);
    await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));
    const saved=await page.evaluate(()=>({mirror:localStorage.getItem('lifeos-live-v1'),atomic:localStorage.getItem('lifeos-v4-stage21-atomic')}));assert.deepEqual(JSON.parse(saved.mirror).idealRoutines,invalid);
    assert(await page.locator('#lifeosStarterApply').isDisabled(),'Sample import must be unavailable until recovery review');assert((await page.locator('#lifeosStarterStatus').textContent()).includes('recovery review'));
    await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');await page.locator('.pov-settings summary').click();await page.locator('.pov-settings [data-v136-tab="more"]').click();await page.locator('[data-v136-screen="more"] > details > summary').click();await page.locator('#idealRoutineForm').locator('xpath=ancestor::details[1]/summary').click();
    assert((await page.locator('#idealRoutineList').innerText()).includes('recovery review'));
    await page.locator('#idealRoutineName').fill('Synthetic new routine');await page.locator('#idealRoutineDay').selectOption('4');await page.locator('#idealRoutineTime').fill('19:00');await page.locator('#idealRoutineMinutes').fill('30');await page.locator('#idealRoutineForm button[type="submit"]').click();
    assert((await page.locator('#idealRoutineDefinitionStatus').innerText()).includes('recovery review'));
    const result=await page.evaluate(()=>window.lifeosSocialHabitBridge.reviewIdealChange({id:'invalid',start:'19:00',durationMinutes:30}));assert.equal(result.ok,false);
    await page.evaluate(()=>{document.getElementById('idealReview').click();document.getElementById('personalReviewWeek').click()});
    assert((await page.locator('#idealProposalList').textContent()).includes('1 routine preference needs review'));const personal=await page.locator('#personalCompletionResults').textContent();assert(personal.includes('1 routine preference(s) need review'),'Personal review must surface rejected preferences: '+personal+'; errors: '+JSON.stringify(errors));
    for(const tab of ['calendar','tasks','compare','improve']){await page.locator('[data-v136-tab="'+tab+'"]:visible').first().click();await page.waitForSelector('#pa'+tab[0].toUpperCase()+tab.slice(1),{state:'visible'});if(tab==='compare')assert((await page.locator('#paCompare').innerText()).includes('preferences need recovery review'))}
    for(const view of ['dashboard','tracking','schedule','goals','analytics','life']){await page.locator('#lifeosNavigation [data-view="'+view+'"]').click();await page.waitForFunction(v=>document.body.dataset.lifeosView===v,view)}
    assert.deepEqual(await page.evaluate(()=>({mirror:localStorage.getItem('lifeos-live-v1'),atomic:localStorage.getItem('lifeos-v4-stage21-atomic')})),saved,'Invalid collections must never be replaced or silently saved');
    await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));assert.deepEqual(JSON.parse(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1'))).idealRoutines,invalid);assert.deepEqual(errors,[],'Malformed collections should not crash the app');
   }finally{await context.close()}
  }
  console.log('PASS: malformed routine collections remain intact, block edits and surface recovery review');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
