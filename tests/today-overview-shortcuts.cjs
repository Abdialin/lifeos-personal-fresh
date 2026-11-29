'use strict';
// Exercise the real navigation handlers against intercepted synthetic data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline shortcut fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[],dialogs=[];
 try{
  page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>{dialogs.push(dialog.message());return dialog.dismiss()});await page.route('**/*',serve);const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
  await page.addInitScript(()=>{const a=Date.parse('2026-11-26T08:00:00+01:00'),b=Date.parse('2026-11-26T09:00:00+01:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'sample',name:'Synthetic study',status:'finished',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}]}],events:[],schedule:[],todos:[],goals:[],personalLogs:[]}))});
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
  const today=async()=>{if(await page.evaluate(()=>document.body.dataset.lifeosView)!=='dashboard')await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.locator('#apTab0').click()};
  const click=async selector=>{await today();const button=page.locator('#apPage0 .ap-v1-quick '+selector);await button.scrollIntoViewIfNeeded();await button.click()};
  const unchanged=async label=>assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Opening '+label+' must not create or alter records');
  for(const theme of ['dark','light']){
   await today();if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   for(const size of [{width:393,height:780},{width:393,height:460}]){
    await page.setViewportSize(size);
    await click('[data-ap-live-nav="tracking"]');await page.waitForFunction(()=>document.body.dataset.lifeosView==='tracking');assert(await page.locator('#caLive').isVisible());await unchanged('Track');
    await click('[data-ap-live-quick="past"]');await page.waitForFunction(()=>document.body.dataset.lifeosView==='tracking');await page.locator('#caPastName').waitFor({state:'visible'});await unchanged('manual logging');await page.locator('#loCADialog [data-ca-close]').last().click();await page.locator('#loCADialog').waitFor({state:'hidden'});
    await click('[data-ap-live-quick="task"]');await page.waitForFunction(()=>document.body.dataset.lifeosView==='schedule');await page.locator('#paTaskSheet').waitFor({state:'visible'});await unchanged('task editor');await page.locator('#paTaskSheet [data-task-close]').click();
    await click('[data-ap-live-quick="plan"]');await page.waitForFunction(()=>document.body.dataset.lifeosView==='schedule');await page.locator('#scheduleForm').waitFor({state:'visible'});await unchanged('plan editor');await page.keyboard.press('Escape');
    await click('[data-ap-live-quick="routine"]');await page.waitForFunction(()=>document.body.dataset.lifeosView==='life'&&document.body.dataset.loLifeSection==='routines');await page.locator('#personalLogForm').waitFor({state:'visible'});await unchanged('routine editor');
    await click('[data-ap-live-quick="goal"]');await page.waitForFunction(()=>document.body.dataset.lifeosView==='goals');await page.locator('#goalForm').waitFor({state:'visible'});await unchanged('goal editor');await page.locator('#gv161-app [data-gv163-close]').click();
    await click('[data-ap-live-nav="analytics"]');await page.waitForFunction(()=>document.body.dataset.lifeosView==='analytics');await unchanged('Insights');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Destination layout must not overflow');
   }
  }
  await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace);await unchanged('reload');assert.deepEqual(dialogs,[]);assert.deepEqual(errors,[]);
  console.log('PASS: all seven Today shortcuts open their intended existing destination without writing records in both themes and short viewports');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
