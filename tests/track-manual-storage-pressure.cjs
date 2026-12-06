'use strict';
// Reject and ambiguously acknowledge synthetic checkpoint writes. No hosted
// endpoint, real account or personal data is used.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const r=route.request(),u=new URL(r.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&r.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light'])for(const mode of ['rejected','uncertain']){
  const context=await browser.newContext({viewport:{width:320,height:480},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[],dialogs=[];
  try{
   page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{dialogs.push(d.type());await d.dismiss()});await page.route('**/*',serve);
   const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
   await page.addInitScript(()=>{if(localStorage.getItem('manual-pressure-fixture'))return;const start=Date.parse('2026-11-26T08:00:00+01:00'),end=start+3600000;localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'existing',name:'Synthetic original',status:'finished',createdAt:start,startAt:start,endAt:end,segments:[{start,end}],notes:'Preserve this record',precision:'measured'}],events:[],schedule:[],todos:[]}));localStorage.setItem('manual-pressure-fixture','1')});
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
   await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('[data-ca-tab="history"]').click();await page.locator('#caHistory [data-ca-sheet="past"]').click();
   const dialog=page.locator('#loCADialog'),save=dialog.locator('[data-ca-save-past]');
   await dialog.locator('#caPastName').fill('Synthetic pressure entry');await dialog.locator('#caPastStart').fill('2026-11-26T10:00');await dialog.locator('#caPastEnd').fill('2026-11-26T10:30');
   await page.evaluate(mode=>{window.__pressureSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifeos-v4-stage21-atomic'){if(mode==='uncertain')window.__pressureSetItem.call(this,key,value);throw new DOMException('Synthetic storage limit','QuotaExceededError')}return window.__pressureSetItem.call(this,key,value)}},mode);
   try{await save.click()}finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__pressureSetItem;delete window.__pressureSetItem})}
   assert(await dialog.isVisible(),'Failed or uncertain save keeps the form open');assert.equal(await dialog.locator('#caPastName').inputValue(),'Synthetic pressure entry','The draft remains visible');
   assert.match(await dialog.locator('#caPastError').innerText(),/not saved|could not be verified/i,'The form explains the failed or uncertain save');
   assert.deepEqual(dialogs,[],'A failed Track manual save uses inline feedback instead of a browser alert');
   assert.equal(await dialog.getByText('Activity saved',{exact:true}).count(),0,'No unverified success message is shown');
   if(mode==='rejected'){
    await page.clock.runFor(2000);
    const warning=page.locator('#loTrackConceptA #lo265-storage-rescue');await warning.waitFor({state:'visible',timeout:5000});
    assert.equal(await warning.getAttribute('data-storage-condition'),'full','Actual quota rejection displays a full-storage warning');
    assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint,'A rejected write leaves the prior checkpoint unchanged');assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'A rejected write preserves all existing records');
    await save.click();await dialog.getByText('Activity saved',{exact:true}).waitFor({state:'visible'});const saved=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.deepEqual(saved.sessions.find(x=>x.id==='existing'),before.sessions[0]);assert.equal(saved.sessions.filter(x=>x.name==='Synthetic pressure entry').length,1,'Retry saves the draft exactly once');
    await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));assert.equal((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions.filter(x=>x.name==='Synthetic pressure entry').length,1,'The confirmed retry persists across reload');
   }else{
    assert(await save.isDisabled(),'An uncertain write cannot be retried blindly');assert(await dialog.locator('#caPastRecoveryExport').isVisible(),'Recovery export remains available');assert(await page.evaluate(()=>!!window.lifeosTrackingCheckpointUnverified));
    const uncertain=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));assert.notEqual(uncertain,checkpoint,'The uncertain checkpoint is preserved for review');const stored=JSON.parse(uncertain).workspace.sessions;assert.deepEqual(stored.find(x=>x.id==='existing'),before.sessions[0]);assert.equal(stored.filter(x=>x.name==='Synthetic pressure entry').length,1,'The possibly saved activity is not duplicated');
   }
   assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log('PASS: Track manual storage rejection and uncertain-write recovery in both themes');
 }finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
