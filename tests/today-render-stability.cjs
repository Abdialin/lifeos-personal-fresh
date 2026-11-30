'use strict';
// Fixed-clock, network-intercepted synthetic workspace; checks redraw identity.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:360,height:650},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{const req=route.request(),u=new URL(req.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&req.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404,body:'offline redraw fixture'})});
 const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
 await page.addInitScript(()=>{const start=Date.parse('2026-11-26T15:00:00+01:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'active',name:'Research',status:'running',createdAt:start,startAt:start,endAt:null,segments:[{start,end:null}],precision:'measured'}],events:[],schedule:[],todos:[]}))});
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);await page.waitForTimeout(400);
  const original=await page.locator('#apPage0 [data-ap-live-action="pause"]').elementHandle();
  const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
  const initial=await page.evaluate(()=>({checkpoint:localStorage.getItem('lifeos-v4-stage21-atomic'),engineReady:!!window.LifeOSGoalEvidenceV175?.measure,clock:document.getElementById('apClock')?.textContent}));
  await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='tracking');
  await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='dashboard');await page.waitForTimeout(250);
  const unchanged=await original.evaluate(node=>node.isConnected&&node===document.querySelector('#apPage0 [data-ap-live-action="pause"]'));const afterReturn=await page.evaluate(()=>({checkpoint:localStorage.getItem('lifeos-v4-stage21-atomic'),engineReady:!!window.LifeOSGoalEvidenceV175?.measure,clock:document.getElementById('apClock')?.textContent}));
  assert.equal(unchanged,true,'Read-only return to Today must not replace an unchanged activity control: '+JSON.stringify({checkpointChanged:initial.checkpoint!==afterReturn.checkpoint,engineBefore:initial.engineReady,engineAfter:afterReturn.engineReady,clockBefore:initial.clock,clockAfter:afterReturn.clock}));
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Read-only navigation must not change records');
  // Exercise the original intermittent null-bounding-box scenario repeatedly
  // after real cross-section navigation, without waiting for the control itself.
  for(const theme of ['dark','light']){
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   for(const size of [{width:360,height:650},{width:393,height:780}]){
    await page.setViewportSize(size);
    for(const view of ['tracking','schedule','goals','analytics','life']){
     const pause=await page.locator('#apPage0 [data-ap-live-action="pause"]').elementHandle();
     await page.locator('#lifeosNavigation [data-view="'+view+'"]').click();await page.waitForFunction(expected=>document.body.dataset.lifeosView===expected,view);
     await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='dashboard');await page.locator('#apPage0').waitFor({state:'visible'});
     const rect=await page.locator('#apPage0 [data-ap-live-action="pause"]').boundingBox();
     assert(rect&&rect.width>=44&&rect.height>=44,'The unchanged pause control has a usable bounding box immediately after navigation: '+JSON.stringify({theme,size,view,rect}));
     await page.waitForTimeout(220);assert(await pause.evaluate(node=>node.isConnected&&node===document.querySelector('#apPage0 [data-ap-live-action="pause"]')),'A delayed read-only return must not replace the control: '+JSON.stringify({theme,size,view}));
    }
   }
  }
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Repeated navigation and theme changes preserve all records');
  // Simulate bookkeeping-only checkpoint changes without changing the in-memory
  // synthetic workspace. Restore the exact checkpoint before any actual save.
  await page.evaluate(()=>{const key='lifeos-v4-stage21-atomic';window.__checkpointBeforeMeta=localStorage.getItem(key);const parsed=window.__checkpointBeforeMeta?JSON.parse(window.__checkpointBeforeMeta):{};parsed.__syntheticMetadataOnly='changed';localStorage.setItem(key,JSON.stringify(parsed))});await page.waitForTimeout(1200);
  assert.equal(await original.evaluate(node=>node.isConnected),true,'Checkpoint metadata alone must not replace an unchanged control');
  await page.evaluate(()=>{const key='lifeos-v4-stage21-atomic';if(window.__checkpointBeforeMeta===null)localStorage.removeItem(key);else localStorage.setItem(key,window.__checkpointBeforeMeta);delete window.__checkpointBeforeMeta});await page.waitForTimeout(1200);
  assert.equal(await original.evaluate(node=>node.isConnected),true,'Restoring identical checkpoint data must not redraw');
  await page.waitForFunction(()=>!!window.LifeOSGoalEvidenceV175?.measure);await page.evaluate(()=>{window.__goalEngineBefore=window.LifeOSGoalEvidenceV175;delete window.LifeOSGoalEvidenceV175});await page.waitForTimeout(1200);
  assert.equal(await original.evaluate(node=>node.isConnected),true,'Goal engine readiness cannot redraw an empty goals card');await page.evaluate(()=>{window.LifeOSGoalEvidenceV175=window.__goalEngineBefore;delete window.__goalEngineBefore});await page.waitForTimeout(1200);
  assert.equal(await original.evaluate(node=>node.isConnected),true,'Loading goal evidence with no goals cannot redraw unchanged controls');
  await page.evaluate(()=>{window.__focusEvidenceBefore=window.lifeosTodayActivityEvidence;delete window.lifeosTodayActivityEvidence});await page.waitForTimeout(1200);
  assert.equal(await original.evaluate(node=>node.isConnected&&node===document.querySelector('#apPage0 [data-ap-live-action="pause"]')),true,'Unavailable Review focus evidence must not replace an unchanged Overview control');await page.evaluate(()=>{window.lifeosTodayActivityEvidence=window.__focusEvidenceBefore;delete window.__focusEvidenceBefore});await page.waitForTimeout(1200);
  assert.equal(await original.evaluate(node=>node.isConnected&&node===document.querySelector('#apPage0 [data-ap-live-action="pause"]')),true,'Restored Review focus evidence must not replace an unchanged Overview control');
  await page.locator('#apPage0 [data-ap-live-action="pause"]').focus();
  await page.clock.setFixedTime(new Date('2026-11-26T16:01:00+01:00'));
  await page.waitForFunction(()=>document.getElementById('apClock')?.textContent.includes('16:01'));
  await page.waitForFunction(old=>!old.isConnected,original);
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset.apLiveAction),'pause','A necessary clock redraw must preserve focus on the matching control');
  await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='tracking');
  assert.equal(await page.evaluate(()=>window.lifeosTodayAPlusAction('pause','active')),true);
  await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='dashboard');
  await page.waitForFunction(()=>document.querySelector('#apPage0 [data-ap-live-action="resume"]')?.getAttribute('aria-label')?.startsWith('Resume '));
  assert.equal(await original.evaluate(node=>node.isConnected),false,'A changed session must replace stale controls');
  assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions.find(x=>x.id==='active').status),'paused');
  assert.deepEqual(errors,[]);console.log('PASS: Today preserves unchanged controls and refreshes changed activity state');
 }finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
