'use strict';
// Preserve the useful V4 editor assertions against the current Plan interface.
// All requests and records are synthetic; no production endpoint is contacted.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const r=route.request(),u=new URL(r.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&r.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404,body:'isolated synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light'])for(const size of [{width:320,height:480},{width:393,height:780}]){
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{
   page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);await page.clock.install({time:new Date('2026-11-26T16:00:00+01:00')});
   await page.addInitScript(()=>{if(localStorage.getItem('calendar-editor-focus-fixture'))return;localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'s1',name:'Synthetic history',status:'finished',startAt:1764151200000,endAt:1764153000000,segments:[{start:1764151200000,end:1764153000000}]}],events:[],schedule:[],todos:[]}));localStorage.setItem('calendar-editor-focus-fixture','1')});
   await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
   await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
   const add=page.locator('#v136Workspace [data-v136-action="new"]'),form=page.locator('#scheduleForm'),name=page.locator('#scheduleName'),summary=page.locator('#v136PlanFormDetails summary');
   await add.click();await form.waitFor({state:'visible'});await page.waitForFunction(()=>document.activeElement===document.querySelector('#scheduleName'));
   await name.fill('Unsaved synthetic appointment');assert(await page.locator('#v136PeriodTitle').isVisible(),'Current Calendar remains present');
   if(process.env.LIFEOS_VISUAL_OUTPUT){fs.mkdirSync(process.env.LIFEOS_VISUAL_OUTPUT,{recursive:true});await page.screenshot({path:path.join(process.env.LIFEOS_VISUAL_OUTPUT,'calendar-editor-'+theme+'-'+size.width+'.png')})}
   await summary.click();await form.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Dismissal does not create or alter records');
   await add.click();await form.waitFor({state:'visible'});await page.waitForFunction(()=>document.activeElement===document.querySelector('#scheduleName'));assert.equal(await name.inputValue(),'Unsaved synthetic appointment','Reopening preserves an unsubmitted draft');
   await summary.click();await form.waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Plan must not overflow horizontally');await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Records remain unchanged after reload');assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log('PASS: Calendar editor focus, dismissal and draft preservation in both themes and mobile sizes');
 }finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
