'use strict';
// Synthetic, intercepted browser fixture; no personal account is contacted.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const r=route.request(),u=new URL(r.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&r.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404})};
(async()=>{const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:650},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];try{
 page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);await page.clock.install({time:new Date('2026-11-26T16:00:00+01:00')});await page.addInitScript(()=>localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[],goals:[],workouts:[{id:'w1',date:'2026-11-25',type:'Strength training',minutes:60}],meals:[{id:'m1',date:'2026-11-26',name:'Lunch',calories:650}],personalLogs:[]})));
 await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
 await page.locator('#lifeosNavigation [data-view="life"]').click();
 for(const theme of ['dark','light']){
  if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
  await page.locator('#mlv1-hub [data-ml-open="fitness"]').click();await page.locator('#mlv1-fitness [data-ml-fitness-log]').click();await page.locator('#mlv1-fitness-log #fitnessForm').waitFor({state:'visible'});
  await page.locator('#fitnessMinutes').fill('37');await page.locator('#mlv1-fitness-log [data-ml-fitness-log-back]').click();await page.locator('#mlv1-fitness [data-ml-fitness-log]').click();await page.locator('#mlv1-fitness-log #fitnessForm').waitFor({state:'visible'});assert.equal(await page.locator('#fitnessMinutes').inputValue(),'37','Workout draft survives screen transitions');
  await page.locator('#fitnessMinutes').fill('');await page.locator('#mlv1-fitness-log [data-ml-fitness-log-back]').click();await page.locator('#mlv1-subbar [data-ml-back]').click();
  await page.locator('#mlv1-hub [data-ml-open="nutrition"]').click();await page.locator('#mlv1-nutrition header [data-ml-nutrition-target="mealForm"]').click();await page.locator('#mlv1-meal-log #mealForm').waitFor({state:'visible'});
  await page.locator('#mealName').fill('Synthetic unsaved meal');await page.locator('#mlv1-meal-log [data-ml-meal-back]').click();await page.locator('#mlv1-nutrition header [data-ml-nutrition-target="mealForm"]').click();await page.locator('#mlv1-meal-log #mealForm').waitFor({state:'visible'});assert.equal(await page.locator('#mealName').inputValue(),'Synthetic unsaved meal','Meal draft survives screen transitions');
  await page.locator('#mealName').fill('');await page.locator('#mlv1-meal-log [data-ml-meal-back]').click();await page.locator('#mlv1-subbar [data-ml-back]').click();
 }
 assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
 console.log('PASS: existing workout and meal editors retain unsaved drafts across My Life navigation in both themes');
 }finally{await context.close();await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
