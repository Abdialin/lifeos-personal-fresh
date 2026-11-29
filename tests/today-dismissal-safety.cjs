'use strict';
// A fully intercepted browser with synthetic local records; no account or server writes.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline dismissal fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 try{
  page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
  await page.addInitScript(()=>{const a=Date.parse('2026-11-26T08:00:00+01:00'),b=Date.parse('2026-11-26T09:00:00+01:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'record',name:'Synthetic study',status:'finished',startAt:a,endAt:b,createdAt:a,segments:[{start:a,end:b}]}],events:[],schedule:[],todos:[]}))});
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTrackOpenTodayItem&&window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));
  const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
  const openRecord=async()=>{assert(await page.evaluate(()=>window.lifeosTrackOpenTodayItem('record','record',Date.parse('2026-11-26T08:00:00+01:00'))));await page.locator('#caTodayCategory').selectOption({label:'Fitness'})};
  const openGap=async()=>{const gap=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot().gaps.find(g=>g.a===Date.parse('2026-11-26T09:00:00+01:00')));assert(gap);assert(await page.evaluate(g=>window.lifeosTodayAPlusAction('gap',g.a+':'+g.b),gap));await page.locator('#caPastName').fill('Unsaved synthetic entry')};
  const openMove=async()=>{assert(await page.evaluate(()=>window.lifeosTrackOpenTodayItem('record','record',Date.parse('2026-11-26T08:00:00+01:00'))));await page.locator('[data-ca-today-move]').click();await page.locator('#caMoveStart').fill('2026-11-26T10:00')};
  const trigger=async method=>{if(method==='header')await page.locator('#loCADialog .ca-x').click();else if(method==='footer')await page.locator('#loCADialog [data-ca-close]').last().click();else if(method==='escape')await page.keyboard.press('Escape');else await page.evaluate(()=>document.getElementById('loCADialog').dispatchEvent(new MouseEvent('click',{bubbles:true}))) };
  const attempt=async(method,field,value)=>{
   await trigger(method);let consent=page.getByRole('dialog',{name:'Discard unsaved changes?'});await consent.waitFor({state:'visible'});await consent.getByRole('button',{name:'Cancel — keep my data'}).click();await consent.waitFor({state:'hidden'});assert.equal(await page.locator(field).inputValue(),value,'Cancelling '+method+' retains the unsaved value');assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);
   await trigger(method);consent=page.getByRole('dialog',{name:'Discard unsaved changes?'});await consent.waitFor({state:'visible'});await consent.getByRole('button',{name:'Discard changes'}).click();await page.locator('#loCADialog').waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Explicit discard never modifies the saved record');
  };
  for(const theme of ['dark','light']){
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   for(const size of [{width:393,height:780},{width:800,height:700}]){
    await page.setViewportSize(size);await page.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height,size);
    for(const method of ['header','footer','escape','backdrop']){await openRecord();await attempt(method,'#caTodayCategory','Fitness')}
    for(const method of ['header','escape','backdrop']){await openGap();await attempt(method,'#caPastName','Unsaved synthetic entry')}
    for(const method of ['header','footer','escape','backdrop']){await openMove();await attempt(method,'#caMoveStart','2026-11-26T10:00')}
    for(const [open,field,value] of [[openRecord,'#caTodayCategory','Fitness'],[openGap,'#caPastName','Unsaved synthetic entry'],[openMove,'#caMoveStart','2026-11-26T10:00']]){
     await open();const navigate=()=>page.evaluate(()=>document.querySelector('#lifeosNavigation [data-view="schedule"]').click());await navigate();let consent=page.getByRole('dialog',{name:'Discard unsaved changes?'});await consent.waitFor({state:'visible'});await consent.getByRole('button',{name:'Cancel — keep my data'}).click();await consent.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>document.body.dataset.lifeosView),'dashboard','Cancelling navigation retains Today');assert.equal(await page.locator(field).inputValue(),value);assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);
     await navigate();consent=page.getByRole('dialog',{name:'Discard unsaved changes?'});await consent.waitFor({state:'visible'});await consent.getByRole('button',{name:'Discard changes'}).click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='schedule');assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='dashboard');
    }
   }
  }
  await page.setViewportSize({width:393,height:780});await openRecord();await page.locator('[data-ca-today-move]').click();let confirm=page.getByRole('dialog',{name:'Discard unsaved changes?'});await confirm.waitFor({state:'visible'});await confirm.getByRole('button',{name:'Cancel — keep my data'}).click();assert.equal(await page.locator('#caTodayCategory').inputValue(),'Fitness');await page.locator('[data-ca-today-move]').click();confirm=page.getByRole('dialog',{name:'Discard unsaved changes?'});await confirm.waitFor({state:'visible'});await confirm.getByRole('button',{name:'Discard changes'}).click();await page.locator('#caMoveStart').waitFor({state:'visible'});assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);await page.locator('#loCADialog [data-ca-close]').last().click();await page.locator('#loCADialog').waitFor({state:'hidden'});
  // A successful category save clears the draft; ordinary Close must not ask again.
  await page.setViewportSize({width:393,height:780});await openRecord();await page.locator('[data-ca-category-save]').click();await page.waitForFunction(()=>document.getElementById('caCategoryMessage')?.textContent.includes('saved'));await page.locator('#loCADialog [data-ca-close]').last().click();await page.locator('#loCADialog').waitFor({state:'hidden'});assert.equal(await page.getByRole('dialog',{name:'Discard unsaved changes?'}).count(),0);
  const after=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.equal(after.sessions.length,1);assert.equal(after.sessions[0].activityDetailsV252.category,'Fitness');await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace);assert.equal((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions[0].activityDetailsV252.category,'Fitness');assert.deepEqual(errors,[]);
  console.log('PASS: draft dismissal confirmation for all Today close paths, themes and mobile/desktop; successful save closes normally');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
