'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'isolated fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const finishedDuringPause of [true,false]){
  const context=await browser.newContext({viewport:{width:393,height:780},timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);
  const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
  await page.addInitScript(during=>{if(localStorage.getItem('habit-pause-auto-fixture'))return;const end=Date.parse(during?'2026-11-26T12:00:00+01:00':'2026-11-26T15:00:00+01:00'),start=end-1800000;const def={id:'h',title:'Study',startDate:'2026-11-26',everyDays:1,targetMode:'minutes',targetAmount:20,matchText:'Study',autoComplete:true,autoSince:Date.parse('2026-11-26T00:00:00+01:00'),habitPauseEventsV1:[{action:'pause',day:'2026-11-26',at:Date.parse('2026-11-26T10:00:00+01:00')},{action:'resume',day:'2026-11-26',at:Date.parse('2026-11-26T14:00:00+01:00')}]};localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'s',name:'Study',status:'finished',startAt:start,endAt:end,segments:[{start,end}]}],events:[],schedule:[],todos:[],goals:[],habitDefinitions:[def],habitChecks:[],personalLogs:[],workouts:[]}));localStorage.setItem('habit-pause-auto-fixture','1')},finishedDuringPause);
  try{await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosSocialHabitBridge?.read&&window.LifeOSHabitLifecycleV1);await page.evaluate(()=>window.dispatchEvent(new Event('lifeos-v77-tracking-changed')));await page.waitForTimeout(350);
   const records=await page.evaluate(()=>structuredClone(window.lifeosSocialHabitBridge.read()));assert.equal(records.habitChecks.length,finishedDuringPause?0:1,finishedDuringPause?'A session completed while paused is not automatically backfilled':'An eligible session after resume may be auto-confirmed');
   if(!finishedDuringPause)assert.equal(records.habitChecks[0].checkSource,'auto-linked-evidence');
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());await page.reload();await page.waitForFunction(()=>window.lifeosSocialHabitBridge?.read);assert.equal((await page.evaluate(()=>window.lifeosSocialHabitBridge.read().habitChecks)).length,finishedDuringPause?0:1);assert.deepEqual((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions,before.sessions);assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log('PASS: opt-in auto-confirmation excludes sessions finished during a pause, including after resume');
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
