'use strict';
// Synthetic, request-intercepted evidence; the week view must never write records.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'isolated fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
  const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
  await page.addInitScript(()=>{const habitDefinitions=[{id:'h1',title:'Reading',category:'Reading',startDate:'2026-11-20',everyDays:1},{id:'h2',title:'Gym',category:'Wellbeing',startDate:'2026-11-20',everyDays:2},{id:'h3',title:'Reflection',category:'Other',startDate:'2026-11-20',everyDays:1},{id:'h4',title:'Walking',category:'Wellbeing',startDate:'2026-10-19',everyDays:2}];const habitChecks=[{id:'c1',habitId:'h1',date:'2026-11-23',done:true},{id:'c2',habitId:'h1',date:'2026-11-24',done:false},{id:'c3',habitId:'h1',date:'2026-11-25',done:true,seedBatch:'sample'},{id:'d1',habitId:'h3',date:'2026-11-26',done:true},{id:'d2',habitId:'h3',date:'2026-11-26',done:false}];localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[{id:'keep',name:'Keep task'}],goals:[],habitDefinitions,habitChecks,personalLogs:[],workouts:[]}))});
  try{
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosSocialHabitBridge?.read);
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').first().click();
   const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
   await page.locator('#lifeosNavigation [data-view="life"]').click();await page.locator('#mlv1-hub [data-ml-open="habits"]').click();
   const hub=page.locator('#lo32HabitHub');await hub.waitFor({state:'visible'});await hub.locator('.lo32-habit-week > summary').click();
   const week=hub.locator('.lo32-habit-week');
   const state=(title,date)=>week.locator('[data-week-habit="'+title+'"][data-week-date="'+date+'"]');
   assert.match(await state('h1','2026-11-23').getAttribute('aria-label'),/confirmed/i);
   assert.match(await state('h1','2026-11-24').getAttribute('aria-label'),/not confirmed/i);
   assert.match(await state('h1','2026-11-25').getAttribute('aria-label'),/example/i);
   assert.match(await state('h1','2026-11-26').getAttribute('aria-label'),/not confirmed/i);
   assert.match(await state('h1','2026-11-27').getAttribute('aria-label'),/future/i);
   assert.match(await state('h2','2026-11-23').getAttribute('aria-label'),/not scheduled/i);
   assert.match(await state('h3','2026-11-26').getAttribute('aria-label'),/review/i);
   await hub.locator('[data-lo32-habit-id="h1"] .lo32-habit-details > summary').click();
   await hub.locator('[data-lo32-habit-id="h3"] .lo32-habit-details > summary').click();
   assert.match(await hub.locator('[data-lo32-habit-id="h1"]').innerText(),/1\/7 scheduled days confirmed/i,'Example checks are excluded from the card summary');
   assert.match(await hub.locator('[data-lo32-habit-id="h3"]').innerText(),/history needs review/i,'Conflicting checks withhold the summary');
   assert(await hub.locator('[data-lo32-check="h3"]').isDisabled(),'Ambiguous checks must not expose an actionable completion control');
   assert.match(await week.innerText(),/not.*missed|not.*failure/i,'Unconfirmed days are not presented as missed');
   await page.locator('#lo32HabitDate').fill('2026-11-19');
   await page.waitForFunction(()=>!!document.querySelector('[data-week-date="2026-11-16"]'));
   assert.match(await state('h1','2026-11-19').getAttribute('aria-label'),/not scheduled/i);
   assert(await hub.locator('.lo32-habit-week').evaluate(node=>node.open),'Date changes preserve the open week view');
   await page.locator('#lo32HabitDate').fill('2026-10-25');
   await page.waitForFunction(()=>!!document.querySelector('[data-week-date="2026-10-19"]'));
   assert.match(await state('h4','2026-10-24').getAttribute('aria-label'),/not scheduled/i);
   assert.match(await state('h4','2026-10-25').getAttribute('aria-label'),/not confirmed/i,'Local clock changes retain the every-other-day schedule');
   for(const size of [{width:393,height:780},{width:320,height:480}]){await page.setViewportSize(size);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal page overflow');}
   assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Browsing history must not save or alter records');assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log('PASS: habit weekly history distinguishes confirmations, unknowns, examples, ambiguity and future dates without writes');
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
