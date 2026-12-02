'use strict';
// Intercepted synthetic records only; no real account or hosted data is used.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
const fixed=new Date('2026-11-24T16:00:00+01:00'),at=s=>Date.parse('2026-11-24T'+s+'+01:00');
const active=(id,name,start)=>({id,name,status:'running',startAt:start,createdAt:start,endAt:null,segments:[{start,end:null}],notes:'',precision:'measured'});
const fixture={version:1,sessions:[active('work','Synthetic work',at('15:00:00')+123),active('study','Synthetic study',at('15:30:00'))],events:[],todos:[],schedule:[]};
(async()=>{
 const browser=await chromium.launch({headless:true}),errors=[];
 async function setup(){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
  await page.addInitScript(workspace=>{if(!localStorage.getItem('track-switch-fixture')){localStorage.setItem('track-switch-fixture','1');localStorage.setItem('lifeos-live-v1',JSON.stringify(workspace))}},fixture);
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready'));await page.locator('#lifeosNavigation [data-view="tracking"]').click();return {context,page};
 }
 const workspace=page=>page.evaluate(()=>window.lifeosReadOnlyWorkspace());
 async function openSwitch(page){
  await page.locator('#caLive [data-ca-sheet="activity"][data-ca-id="work"]').click();await page.locator('#loCADialog [data-ca-act="switch"]').click();
  await page.locator('#caSwitchName').waitFor({state:'visible',timeout:5000});assert(await page.locator('#loCADialog').isVisible(),'Switch opens in the visible Track sheet');
 }
 try{
  const {context,page}=await setup();try{
   const before=await workspace(page);await openSwitch(page);assert((await page.locator('.ca-switch-explanation').innerText()).includes('Synthetic work'),'The source activity is identified before approval');assert.deepEqual(await workspace(page),before,'Opening switch does not edit activities');
   await page.locator('[data-ca-switch-cancel]').click();assert.deepEqual(await workspace(page),before,'Cancelling switch keeps every record');
   await page.locator('#loCADialog [data-ca-act="switch"]').click();assert(await page.locator('#caSwitchName').isVisible());await page.locator('#caSwitchSubmit').click();assert.deepEqual(await workspace(page),before,'An empty name does not switch');await page.locator('#caSwitchName').fill('   ');await page.locator('#caSwitchSubmit').click();assert(/enter an activity name/i.test(await page.locator('#caSwitchStatus').innerText()));assert.deepEqual(await workspace(page),before,'Whitespace cannot create a switch');
   await page.locator('#caSwitchName').fill('Synthetic project');
   for(const theme of ['dark','light']){
    if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
    for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]){
     await page.setViewportSize(size);const button=page.locator('#caSwitchSubmit');await button.scrollIntoViewIfNeeded();const box=await button.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {width:r.width,height:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom,hit:node===hit||node.contains(hit)}});assert(box.width>=44&&box.height>=44&&box.left>=0&&box.right<=size.width+1&&box.top>=0&&box.bottom<=size.height+1&&box.hit,'Switch action is visible and touchable: '+JSON.stringify({theme,size,box}));
    }
    if(process.env.TRACK_SWITCH_CAPTURE){await page.setViewportSize({width:393,height:780});fs.mkdirSync('docs/design/track/current',{recursive:true});await page.screenshot({path:'docs/design/track/current/v1-live-switch-'+theme+'.png'})}
   }
   await page.locator('#caSwitchSubmit').click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.some(s=>s.name==='Synthetic project'&&s.status==='running'));
   let saved=await workspace(page),old=saved.sessions.find(s=>s.id==='work'),next=saved.sessions.find(s=>s.name==='Synthetic project');assert.equal(old.status,'finished');assert.equal(old.endAt,+fixed);assert.equal(old.segments[0].end,+fixed);assert.equal(next.switchedFrom,'work');assert.equal(next.startAt,+fixed);assert.deepEqual(saved.sessions.find(s=>s.id==='study'),before.sessions.find(s=>s.id==='study'),'Concurrent activity stays unchanged');assert.equal(saved.events.filter(e=>e.type==='SWITCH_OUT').length,1);assert.equal(saved.events.filter(e=>e.type==='SWITCH_IN').length,1);
   await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().sessions.some(s=>s.name==='Synthetic project'));assert.deepEqual(await workspace(page),saved,'Switch and all other records survive reload');await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('#loTrackConceptA [data-ca-tab="history"]').click();assert((await page.locator('#caHistory').innerText()).includes('Synthetic work'),'Finished source is accessible in History');
  }finally{await context.close()}
  {
   const {context,page}=await setup();try{await openSwitch(page);await page.locator('#caSwitchName').fill('Stale draft');await page.evaluate(()=>document.querySelector('#sessions [data-act="pause"][data-id="work"]').click());await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.find(s=>s.id==='work')?.status==='paused');const changed=await workspace(page);await page.locator('#caSwitchSubmit').click();assert((await page.locator('#caSwitchStatus').innerText()).toLowerCase().includes('changed'));assert.equal(await page.locator('#caSwitchName').inputValue(),'Stale draft');assert.deepEqual(await workspace(page),changed,'A changed source is never switched');}finally{await context.close()}
  }
  {
   const {context,page}=await setup();try{await page.locator('#caLive [data-ca-act="pause"][data-ca-id="work"]').click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.find(s=>s.id==='work')?.status==='paused');const paused=await workspace(page);await openSwitch(page);await page.locator('#caSwitchName').fill('After pause');await page.locator('#caSwitchSubmit').click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.some(s=>s.name==='After pause'));const saved=await workspace(page);assert.deepEqual(saved.sessions.find(s=>s.id==='work').segments,paused.sessions.find(s=>s.id==='work').segments,'Switching a paused activity preserves its saved segments');assert.deepEqual(saved.sessions.find(s=>s.id==='study'),paused.sessions.find(s=>s.id==='study'));}finally{await context.close()}
  }
  {
   const {context,page}=await setup();try{const before=await workspace(page);await page.locator('#caLive [data-ca-sheet="activity"][data-ca-id="work"]').click();await page.locator('#loCADialog [data-ca-act="edit"]').click();assert(await page.locator('#editModal').isVisible(),'A live activity opens the existing editor');await page.locator('#editName').fill('Synthetic work renamed');await page.locator('#editNote').fill('Synthetic note');await page.locator('#saveEdit').click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.find(s=>s.id==='work')?.name==='Synthetic work renamed');const saved=await workspace(page);assert.equal(saved.sessions.find(s=>s.id==='work').startAt,before.sessions.find(s=>s.id==='work').startAt,'Editing a name preserves timestamp precision');assert.deepEqual(saved.sessions.find(s=>s.id==='work').segments,before.sessions.find(s=>s.id==='work').segments);assert.deepEqual(saved.sessions.find(s=>s.id==='study'),before.sessions.find(s=>s.id==='study'));await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().sessions.find(s=>s.id==='work')?.name==='Synthetic work renamed');assert.deepEqual(await workspace(page),saved);}finally{await context.close()}
  }
  {
   const {context,page}=await setup();try{const before=await workspace(page);await openSwitch(page);await page.locator('#caSwitchName').fill('Unsaved draft');await page.evaluate(()=>{window.__switchSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifeos-v4-stage21-atomic')throw Error('Synthetic quota failure');return window.__switchSetItem.call(this,key,value)}});try{await page.locator('#caSwitchSubmit').click();assert(/not saved|could not|recovery/i.test(await page.locator('#caSwitchStatus').innerText()),'Failed save is explained');assert.equal(await page.locator('#caSwitchName').inputValue(),'Unsaved draft');assert.deepEqual(await workspace(page),before,'A failed checkpoint retains the original sessions and events')}finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__switchSetItem;delete window.__switchSetItem})}}finally{await context.close()}
  }
  for(const withCheckpoint of [false,true]){
   const {context,page}=await setup();try{
    if(withCheckpoint)assert.equal((await page.evaluate(()=>window.lifeosSetDayReviewed('2026-11-24',null,false))).ok,true);
    await openSwitch(page);await page.locator('#caSwitchName').fill('Do not overwrite');
    const changed=await page.evaluate(()=>{const saved=JSON.parse(localStorage.getItem('lifeos-live-v1')),extra={...saved.sessions[0],id:'other-writer',name:'Other synthetic writer'};saved.sessions.push(extra);const raw=JSON.stringify(saved);localStorage.setItem('lifeos-live-v1',raw);return raw});
    const checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));await page.locator('#caSwitchSubmit').click();
    assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),changed,'A changed compatibility workspace is never overwritten');assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint,'A conflicting saved copy blocks the switch');assert((await page.locator('#caSwitchStatus').innerText()).toLowerCase().includes('review'));assert.equal(await page.locator('#caSwitchName').inputValue(),'Do not overwrite');
   }finally{await context.close()}
  }
  {
   const {context,page}=await setup();try{
    await openSwitch(page);await page.locator('#caSwitchName').fill('Other tab draft');const second=await context.newPage();await second.route('**/*',serve);await second.clock.install({time:fixed});await second.clock.setFixedTime(fixed);await second.goto(origin+'/');await second.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready'));await second.locator('#lifeosNavigation [data-view="tracking"]').click();await second.locator('#caLive [data-ca-act="pause"][data-ca-id="study"]').click();await second.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.find(s=>s.id==='study')?.status==='paused');
    const fresh=await second.evaluate(()=>({canonical:localStorage.getItem('lifeos-v4-stage21-atomic'),mirror:localStorage.getItem('lifeos-live-v1')}));await page.locator('#caSwitchSubmit').click();assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),fresh.canonical,'A newer tab checkpoint is never overwritten');assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),fresh.mirror,'A newer tab mirror is never overwritten');assert((await page.locator('#caSwitchStatus').innerText()).length>0);assert.equal(await page.locator('#caSwitchName').inputValue(),'Other tab draft');
   }finally{await context.close()}
  }
  {
   const {context,page}=await setup();try{
    await openSwitch(page);await page.locator('#caSwitchName').fill('Uncertain draft');await page.evaluate(()=>{window.__switchSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){const result=window.__switchSetItem.call(this,key,value);if(key==='lifeos-v4-stage21-atomic')throw Error('Synthetic uncertain write');return result}});
    try{await page.locator('#caSwitchSubmit').click();assert.equal(await page.evaluate(()=>window.lifeosTrackingCheckpointUnverified),true,'An uncertain commit pauses further saving');assert((await page.locator('#caSwitchStatus').innerText()).toLowerCase().includes('review'));assert.equal(await page.locator('#caSwitchName').inputValue(),'Uncertain draft');assert(await page.locator('#caSwitchSubmit').isDisabled(),'An uncertain switch cannot be retried blindly')}finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__switchSetItem;delete window.__switchSetItem})}
   }finally{await context.close()}
  }
  assert.deepEqual(errors,[]);console.log('PASS: Track switch, cancel, stale tabs and compatibility copies, failed and uncertain saves, concurrent preservation, reload, themes and touch access');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
