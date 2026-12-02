'use strict';
// Alarm controls use only synthetic local state and never modify tracked records.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com',key='lifeos.personal.focus.v207';
const fixed=new Date('2026-11-24T16:00:00+01:00'),start=Date.parse('2026-11-24T15:00:00+01:00');
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),errors=[];
 async function setup(){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
  await page.addInitScript(s=>{if(!localStorage.getItem('focus-alarm-fixture')){localStorage.setItem('focus-alarm-fixture','1');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'study',name:'Synthetic study',status:'running',startAt:s,createdAt:s,endAt:null,segments:[{start:s,end:null}],notes:'',precision:'measured'}],events:[],schedule:[],todos:[]}))}},start);
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&document.getElementById('lo207-start-focus'));const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());await page.locator('#lifeosNavigation [data-view="tracking"]').click();return {context,page,before};
 }
 try{
  {
   const {context,page,before}=await setup();try{
    await page.locator('#caLive [data-ca-sheet="focus"]').click();await page.locator('#caFocusDuration').selectOption('25');await page.locator('[data-ca-focus-start]').click();await page.waitForFunction(()=>document.querySelector('#caFocusLiveClock'));
    await page.clock.setFixedTime(new Date(+fixed+1501000));await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await page.locator('#lo221-alert-layer').waitFor({state:'visible'});await page.locator('#lo221-snooze').click();await page.locator('#loCADialog').waitFor({state:'hidden'});
    const snoozed=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);assert.equal(snoozed.kind,'alarm');assert.equal(snoozed.mode,'running');await page.locator('#caLive [data-ca-sheet="focus"]').click();assert(await page.locator('[data-ca-stop-alarm]').isVisible());
    const changed=JSON.stringify({...snoozed,end:snoozed.end+1000});await page.evaluate(({k,value})=>localStorage.setItem(k,value),{k:key,value:changed});await page.locator('[data-ca-stop-alarm]').click();assert(/changed/i.test(await page.locator('#caSnoozedAlarmError').innerText()));assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),changed);
    await page.locator('#loCADialog [data-ca-close]').last().click();await page.locator('#caLive [data-ca-sheet="focus"]').click();await page.evaluate(k=>{window.__alarmRemove=Storage.prototype.removeItem;Storage.prototype.removeItem=function(name){if(name===k)throw Error('Synthetic alarm removal rejected');return window.__alarmRemove.call(this,name)}},key);
    try{await page.locator('[data-ca-stop-alarm]').click();assert(/remains active/i.test(await page.locator('#caSnoozedAlarmError').innerText()));assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),changed)}finally{await page.evaluate(()=>{Storage.prototype.removeItem=window.__alarmRemove;delete window.__alarmRemove})}
    await page.locator('[data-ca-stop-alarm]').click();assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);
   }finally{await context.close()}
  }
  {
   const {context,page,before}=await setup();try{
    const alarm={label:'Synthetic alarm',kind:'alarm',mode:'running',end:+fixed+600000,remainingMs:600000,modeAt:+fixed,startedAt:+fixed,plannedMs:0,breakMs:0,pauseMs:0},newer=JSON.stringify({...alarm,label:'Newer synthetic alarm',end:+fixed+900000});
    await page.evaluate(({k,value})=>{localStorage.setItem(k,JSON.stringify(value));window.dispatchEvent(new Event('lifeos-v221-focus-changed'))},{k:key,value:alarm});await page.locator('#caLive [data-ca-sheet="focus"]').click();
    await page.evaluate(({k,newer})=>{window.__alarmGet=Storage.prototype.getItem;window.__alarmReads=0;Storage.prototype.getItem=function(name){const value=window.__alarmGet.call(this,name);if(name===k&&++window.__alarmReads===2)Storage.prototype.setItem.call(this,k,newer);return value}},{k:key,newer});
    try{await page.locator('[data-ca-stop-alarm]').click();assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),newer,'A replacement between review and stop must be preserved');assert(/changed|review/i.test(await page.locator('#caSnoozedAlarmError').innerText()));assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before)}finally{await page.evaluate(()=>{Storage.prototype.getItem=window.__alarmGet;delete window.__alarmGet})}
   }finally{await context.close()}
  }
  assert.deepEqual(errors,[]);console.log('PASS: Focus alarm snooze, guarded end, failed saves and replacement race preserve tracked activities');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
