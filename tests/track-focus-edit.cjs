'use strict';
// Synthetic Focus edits must preserve precise elapsed time and tracked records.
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
  await page.addInitScript(s=>{if(!localStorage.getItem('focus-edit-fixture')){localStorage.setItem('focus-edit-fixture','1');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'study',name:'Synthetic study',status:'running',startAt:s,createdAt:s,endAt:null,segments:[{start:s,end:null}],notes:'',precision:'measured'}],events:[],schedule:[],todos:[]}))}},start);
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&document.getElementById('lo207-start-focus'));
  const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('#caLive [data-ca-sheet="focus"]').click();return {context,page,before};
 }
 const saved=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'null'),key);
 const advance=async(page,ms)=>{await page.clock.setFixedTime(new Date(+fixed+ms));await page.evaluate(()=>window.dispatchEvent(new Event('focus')))};
 const begin=async page=>{await page.locator('#caFocusDuration').selectOption('25');await page.locator('[data-ca-focus-start]').click();await page.waitForFunction(()=>document.querySelector('#caFocusLiveClock'))};
 try{
  {
   const {context,page,before}=await setup();try{
    await begin(page);await advance(page,312345);await page.locator('[data-ca-focus-edit]').click();
    await page.locator('#caFocusEditName').fill('Synthetic deep work');await page.locator('#caFocusEditMinutes').fill('45');
    for(const theme of ['dark','light']){if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());if(process.env.TRACK_FOCUS_EDIT_CAPTURE){fs.mkdirSync('docs/design/track/current',{recursive:true});await page.screenshot({path:'docs/design/track/current/v1-focus-edit-'+theme+'.png'})}}
    await page.locator('[data-ca-focus-edit-save]').click();if(errors.length)throw new Error('Page error during Focus edit: '+errors.join('; '));if(await page.locator('#caFocusEditError').count()){const message=await page.locator('#caFocusEditError').innerText();if(message)throw new Error('Focus edit rejected: '+message)}await page.locator('#caFocusLiveClock').waitFor({state:'visible'});let state=await saved(page);
    assert.equal(state.label,'Synthetic deep work');assert.equal(state.startedAt,+fixed);assert.equal(state.plannedMs,2700000);assert.equal(state.remainingMs,2387655);assert.equal(state.end,+fixed+2700000,'Editing preserves exact elapsed milliseconds');
    await page.locator('[data-ca-focus-edit]').click();await page.locator('#caFocusEditMinutes').fill('5');const beforeInvalid=await page.evaluate(k=>localStorage.getItem(k),key);await page.locator('[data-ca-focus-edit-save]').click();assert(/longer.*elapsed/i.test(await page.locator('#caFocusEditError').innerText()));assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),beforeInvalid);
    const replacement=JSON.stringify({...state,label:'Newer synthetic focus'});await page.evaluate(({k,value})=>localStorage.setItem(k,value),{k:key,value:replacement});await page.locator('#caFocusEditMinutes').fill('50');await page.locator('[data-ca-focus-edit-save]').click();assert(/changed/i.test(await page.locator('#caFocusEditError').innerText()));assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),replacement,'A stale edit cannot replace a newer session');assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);
   }finally{await context.close()}
  }
  {
   const {context,page,before}=await setup();try{
    await begin(page);await advance(page,600000);await page.locator('[data-ca-focus-control="pause"]').click();await advance(page,780000);await page.locator('[data-ca-focus-edit]').click();await page.locator('#caFocusEditMinutes').fill('50');await page.locator('[data-ca-focus-edit-save]').click();let state=await saved(page);assert.equal(state.mode,'paused');assert.equal(state.remainingMs,2400000);assert.equal(state.startedAt,+fixed);
    await page.locator('[data-ca-focus-control="pause"]').click();state=await saved(page);assert.equal(state.end,+fixed+3180000);assert.equal(state.pauseMs,180000);assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);
   }finally{await context.close()}
  }
  {
   const {context,page,before}=await setup();try{
    await page.locator('#caFocusDuration').selectOption('custom');await page.locator('#caFocusCustomMinutes').fill('1');await page.locator('.ca-focus-cycle-options summary').click();await page.locator('#caFocusCycles').selectOption('2');await page.locator('#caFocusAutoBreak').check();await page.locator('#caFocusBreakDuration').fill('1');await page.locator('[data-ca-focus-start]').click();await page.waitForFunction(()=>document.querySelector('#caFocusLiveClock'));await advance(page,61000);await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||'null')?.mode==='break',key);
    await page.locator('[data-ca-focus-edit]').click();assert(/next and later cycles/i.test(await page.locator('#loCADialog').innerText()));await page.locator('#caFocusEditMinutes').fill('2');await page.locator('[data-ca-focus-edit-save]').click();let state=await saved(page);assert.equal(state.autoBreakUntil,+fixed+120000);assert.equal(state.remainingMs,120000);await advance(page,121000);await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||'null')?.cyclePlanV1?.index===2,key);state=await saved(page);assert.equal(state.end,+fixed+240000);assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);
   }finally{await context.close()}
  }
  for(const uncertain of [false,true]){
   const {context,page,before}=await setup();try{
    await begin(page);await page.locator('[data-ca-focus-edit]').click();await page.locator('#caFocusEditMinutes').fill('50');const original=await page.evaluate(k=>localStorage.getItem(k),key);
    await page.evaluate(({k,uncertain})=>{window.__focusEditSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(name,value){if(name===k){if(uncertain)window.__focusEditSetItem.call(this,name,value);throw Error('Synthetic focus edit storage failure')}return window.__focusEditSetItem.call(this,name,value)}},{k:key,uncertain});
    try{await page.locator('[data-ca-focus-edit-save]').click();const message=await page.locator('#caFocusEditError').innerText();if(uncertain){assert(/could not be verified/i.test(message));assert(await page.locator('[data-ca-focus-edit-save]').isDisabled());assert.equal(await page.evaluate(()=>window.lifeosFocusSaveUnverified),true)}else{assert(/could not save/i.test(message));assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),original);assert(!(await page.locator('[data-ca-focus-edit-save]').isDisabled()))}assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before)}finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__focusEditSetItem;delete window.__focusEditSetItem})}
   }finally{await context.close()}
  }
  {
   const {context,page,before}=await setup();try{
    await begin(page);await page.locator('[data-ca-focus-edit]').click();await page.locator('#caFocusEditMinutes').fill('50');await page.evaluate(()=>{const edit=window.LifeOSFocusActionsV1.edit;window.LifeOSFocusActionsV1.edit=(...args)=>{edit(...args);throw Error('Synthetic exception after save')}});await page.locator('[data-ca-focus-edit-save]').click();assert.equal((await saved(page)).plannedMs,3000000);assert(/could not be verified/i.test(await page.locator('#caFocusEditError').innerText()));assert(await page.locator('[data-ca-focus-edit-save]').isDisabled());assert.equal(await page.evaluate(()=>window.lifeosFocusSaveUnverified),true);assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);
   }finally{await context.close()}
  }
  assert.deepEqual(errors,[]);console.log('PASS: Focus edits preserve elapsed precision, pauses, cycles, newer sessions and tracked records');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
