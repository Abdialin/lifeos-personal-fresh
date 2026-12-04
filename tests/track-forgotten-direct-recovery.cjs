'use strict';
// Offline synthetic records only. No API requests or personal records.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com',atomic='lifeos-v4-stage21-atomic';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'isolated synthetic recovery fixture'})};
async function setup(browser,theme,size,variant='normal'){
 const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
 const fixed=new Date('2026-10-25T04:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
 await page.addInitScript(kind=>{
  if(localStorage.getItem('forgotten-direct-fixture'))return;
  const t=s=>Date.parse(s),start=t('2026-10-25T00:20:00.123+02:00'),pause=t('2026-10-25T00:50:00+02:00'),resume=t('2026-10-25T01:15:00+02:00'),other=t('2026-10-25T03:30:00+01:00');
  const timer={id:'forgotten',name:'Synthetic study',status:'running',startAt:start,createdAt:start,endAt:null,segments:[{start,end:pause},{start:resume,end:null}],precision:'measured'};
  if(kind==='malformed')timer.segments[0].end=resume+1;
  if(kind==='inconsistent-end')timer.endAt=pause;
  if(kind==='inconsistent-start')timer.startAt=start-60000;
  if(['legacy-event','malformed-recovery-event','future-recovery-event','ancient-recovery-event'].includes(kind)){timer.status='finished';timer.endAt=t('2026-10-25T02:30:00+01:00');timer.segments[1].end=timer.endAt}
  const concurrent={id:'other',name:'Concurrent activity',status:'running',startAt:other,createdAt:other,endAt:null,segments:[{start:other,end:null}],precision:'measured'};
  const sessions=kind==='duplicate'?[timer,{...timer},concurrent]:kind==='solo'?[timer]:[timer,concurrent];
  const events=[{id:'pause-demo',sessionId:'forgotten',type:'PAUSE',time:pause},{id:'resume-demo',sessionId:'forgotten',type:'RESUME',time:resume}];if(['legacy-event','malformed-recovery-event','future-recovery-event','ancient-recovery-event'].includes(kind))events.push({id:'old-recovery',sessionId:'forgotten',type:'RECOVER_FORGOTTEN_TIMER',at:Date.now(),detail:{chosenEndAt:kind==='legacy-event'?timer.endAt:kind==='future-recovery-event'?Date.now()+60000:kind==='ancient-recovery-event'?start-60000:'invalid'}});
  localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events,schedule:[],todos:[]}));localStorage.setItem('forgotten-direct-fixture','1');
 },variant);
 await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.LifeOSPersistenceValidatorV70?.same&&window.lifeosFinishTimerEarlier);
 if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
 return {context,page,errors};
}
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const theme of ['dark','light'])for(const size of [{width:393,height:780},{width:320,height:480}]){
   const {context,page,errors}=await setup(browser,theme,size);
   try{
    const workspace=()=>page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before=await workspace();
    await page.locator('#lifeosNavigation [data-view="tracking"]').click();
    await page.locator('#caLive [data-ca-sheet="activity"][data-ca-id="forgotten"]').click();
    await page.locator('#loCADialog [data-ca-recover-open]').click();
    const dialog=page.locator('#loCADialog'),input=dialog.locator('#caRecoveryEnd'),review=dialog.locator('[data-ca-recovery-review]'),confirm=dialog.locator('#caRecoveryConfirm');
    await input.fill('2026-10-25T02:30');assert(await dialog.locator('#caRecoveryEndOccurrenceWrap').isVisible());
    await review.click();assert((await dialog.locator('#caRecoveryStatus').innerText()).includes('occurs twice'));assert.deepEqual(await workspace(),before);
    await dialog.locator('#caRecoveryEndOccurrence').selectOption({index:1});await review.click();assert(await confirm.isVisible());assert.deepEqual(await workspace(),before,'Review is read-only');
    await dialog.locator('#caRecoveryEndOccurrence').selectOption({index:2});assert(await confirm.isHidden(),'Changing a reviewed selection requires a new review');
    await review.click();assert((await dialog.locator('#caRecoverySummary').innerText()).includes('UTC+01:00'));
    if(process.env.TIMER_RECOVERY_CAPTURE){fs.mkdirSync(process.env.TIMER_RECOVERY_CAPTURE,{recursive:true});await page.screenshot({path:path.join(process.env.TIMER_RECOVERY_CAPTURE,theme+'-'+size.width+'.png')})}
    await confirm.scrollIntoViewIfNeeded();const geometry=await confirm.evaluate(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,hit:hit===el||el.contains(hit)}});
    assert(geometry.width>=44&&geometry.height>=44&&geometry.top>=0&&geometry.bottom<=size.height+1&&geometry.hit,'Confirmation is reachable '+JSON.stringify({theme,size,geometry}));
    await page.evaluate(()=>{window.__recoveryNativeMessages=[];window.__recoveryTimerEvents=[];window.LifeOSNative={postMessage:value=>window.__recoveryNativeMessages.push(JSON.parse(value))};window.addEventListener('lifeos-track-action-committed',event=>window.__recoveryTimerEvents.push(event.detail));window.LifeOSAndroidBridgeV222.publish(true)});
    await confirm.click();assert((await dialog.locator('#caRecoveryStatus').innerText()).includes('Activity finished at the reviewed time'));
    await page.clock.runFor(250);const bridge=await page.evaluate(()=>({events:window.__recoveryTimerEvents,messages:window.__recoveryNativeMessages}));assert.deepEqual(bridge.events.at(-1),{id:'forgotten',action:'finish',status:'finished'});assert(bridge.messages.some(message=>message.kind==='timer-status'&&message.id==='other'&&message.status==='running'&&message.activeCount===1),'The bridge receives the remaining running timer after recovery');
    const after=await workspace(),row=after.sessions.find(s=>s.id==='forgotten');assert.equal(row.status,'finished');assert.equal(row.endAt,Date.parse('2026-10-25T02:30:00+01:00'));
    assert.deepEqual(row.segments[0],before.sessions[0].segments[0]);assert.equal(row.segments[1].start,before.sessions[0].segments[1].start);assert.equal(row.segments[1].end,row.endAt);
    assert.deepEqual(after.sessions.find(s=>s.id==='other'),before.sessions.find(s=>s.id==='other'));assert.deepEqual(after.events.slice(0,before.events.length),before.events);
    const audit=after.events.find(e=>e.type==='RECOVER_FORGOTTEN_TIMER');assert.deepEqual(audit.before.segments,before.sessions[0].segments);assert.equal(audit.chosenEndAt,row.endAt);
    if(theme==='dark'&&size.width===393){
     await dialog.locator('[data-ca-recovery-cancel]').click();await page.locator('#lifeosNavigation [data-view="dashboard"]').click();
     const snapshot=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot()),other=after.sessions.find(s=>s.id==='other'),expected=row.segments.reduce((n,s)=>n+s.end-s.start,0)+(Date.parse('2026-10-25T04:00:00+01:00')-other.segments[0].start);
     assert.equal(snapshot.metrics.total,expected,'Today uses the corrected raw durations');assert.equal(snapshot.metrics.unique,expected);assert.equal(snapshot.metrics.overlap,0);assert.equal(snapshot.metrics.unique+snapshot.metrics.unlogged,snapshot.metrics.elapsed);assert.equal(snapshot.metrics.elapsed+snapshot.metrics.remaining,snapshot.metrics.dayLength);
     await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('[data-ca-tab="history"]').click();await page.locator('button[data-ca-period="all"]').click();await page.locator('#caHistorySearch').fill('Synthetic study');await page.locator('#caHistory [data-ca-sheet="record"][data-ca-id="forgotten"]').first().waitFor({state:'attached'});
     assert.equal(await page.evaluate(()=>{const button=document.querySelector('#history [data-act="details"][data-id="forgotten"]');if(!button)return false;button.click();return true}),true);const legacyTimeline=await page.locator('#activityDetailsModal .lo207-event-history ol').innerText();const finishLabel=await page.evaluate(at=>new Date(at).toLocaleString()+' — Finished',row.endAt);assert(legacyTimeline.includes(finishLabel),'The retained activity timeline shows the reviewed finish');await page.locator('#loDetailSkip').click();
    }
    await page.reload();await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready'));assert.deepEqual((await workspace()).sessions,after.sessions);assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  for(const variant of ['cancel','stale-source']){
   const {context,page,errors}=await setup(browser,'dark',{width:393,height:780},variant);
   try{
    const workspace=()=>page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before=await workspace();
    await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('#caLive [data-ca-sheet="activity"][data-ca-id="forgotten"]').click();await page.locator('#loCADialog [data-ca-recover-open]').click();
    await page.locator('#caRecoveryEnd').fill('2026-10-25T03:00');await page.locator('[data-ca-recovery-review]').click();
    if(variant==='cancel'){await page.locator('[data-ca-recovery-cancel]').click();assert.deepEqual(await workspace(),before,'Cancel makes no write');assert(await page.locator('[data-ca-recover-open]').isVisible())}
    else{assert.equal(await page.evaluate(()=>window.lifeosTodayAPlusAction('pause','forgotten')),true);const paused=await workspace();await page.locator('#caRecoveryConfirm').click();assert((await page.locator('#caRecoveryStatus').innerText()).includes('activity changed'));assert.deepEqual(await workspace(),paused,'A changed timer cannot be finished by an old review')}
    assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  for(const variant of ['normal','malformed','duplicate','inconsistent-end','inconsistent-start','prewrite','postwrite','dispatch','first','second','stale-storage','solo','legacy-event','malformed-recovery-event','future-recovery-event','ancient-recovery-event']){
   const {context,page,errors}=await setup(browser,'dark',{width:393,height:780},variant);
   try{
    const workspace=()=>page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before=await workspace();
    const attempt=(value,choice,current=true)=>page.evaluate(({value,choice,current})=>{const row=window.lifeosReadOnlyWorkspace().sessions.find(s=>s.id==='forgotten');return window.lifeosFinishTimerEarlier('forgotten',JSON.stringify(row),value,choice,()=>current)},{value,choice,current});
    if(variant==='normal'){
     for(const [value,choice,current] of [['2026-03-29T02:30','',true],['2026-10-25T02:30','',true],['2026-10-25T02:30','123',true],['2026-10-25T01:00','',true],['2026-10-25T05:00','',true],['2026-10-25T03:00','',false]])assert.equal((await attempt(value,choice,current)).ok,false);
     assert.deepEqual(await workspace(),before,'Invalid and stale drafts change nothing');
    }else if(['malformed','duplicate','inconsistent-end','inconsistent-start'].includes(variant)){
     assert.equal((await attempt('2026-10-25T03:00','')).ok,false);assert.deepEqual(await workspace(),before);
    }else if(['legacy-event','malformed-recovery-event','future-recovery-event','ancient-recovery-event'].includes(variant)){
     assert.equal(await page.evaluate(()=>{const button=document.querySelector('#history [data-act="details"][data-id="forgotten"]');if(!button)return false;button.click();return true}),true);const timeline=await page.locator('#activityDetailsModal .lo207-event-history ol').innerText();const label=await page.evaluate(at=>new Date(at).toLocaleString()+' — Finished',before.sessions[0].endAt);assert.equal(timeline.includes(label),variant==='legacy-event','Only a valid stored recovery finish is presented');assert.deepEqual(await workspace(),before,'Viewing legacy recovery writes nothing');
    }else if(variant==='stale-storage'){
     const result=await page.evaluate(()=>{const row=window.lifeosReadOnlyWorkspace().sessions.find(s=>s.id==='forgotten');return window.lifeosFinishTimerEarlier('forgotten',JSON.stringify(row),'2026-10-25T03:00','',()=>{const copy=JSON.parse(localStorage.getItem('lifeos-live-v1'));copy.sessions.find(s=>s.id==='other').notes='External synthetic change';localStorage.setItem('lifeos-live-v1',JSON.stringify(copy));return true})});
     assert.equal(result.ok,false);assert.deepEqual(await workspace(),before);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos-live-v1')).sessions.find(s=>s.id==='other').notes),'External synthetic change','The changed saved copy is not overwritten');
    }else if(variant==='first'||variant==='second'){
     const choices=await page.evaluate(()=>window.lifeosActivityEditTimeChoices('2026-10-25T02:30'));const selected=choices[variant==='first'?0:1];assert.equal((await attempt('2026-10-25T02:30',String(selected.at))).ok,true);assert.equal((await workspace()).sessions.find(s=>s.id==='forgotten').endAt,selected.at);
    }else if(variant==='solo'){
     await page.evaluate(()=>{window.__recoveryNativeMessages=[];window.LifeOSNative={postMessage:value=>window.__recoveryNativeMessages.push(JSON.parse(value))};window.LifeOSAndroidBridgeV222.publish(true)});
     assert.equal((await attempt('2026-10-25T03:00','')).ok,true);await page.clock.runFor(250);const messages=await page.evaluate(()=>window.__recoveryNativeMessages);assert(messages.some(message=>message.kind==='timer-status'&&message.status==='stopped'),'The bridge is told when the last timer finishes');
    }else{
     if(variant==='prewrite'||variant==='postwrite')await page.evaluate(({atomic,post})=>{const original=Storage.prototype.setItem;window.restoreRecoveryTest=()=>Storage.prototype.setItem=original;Storage.prototype.setItem=function(k,v){if(k!==atomic)return original.call(this,k,v);if(post)original.call(this,k,v);throw Error('Synthetic checkpoint failure')}},{atomic,post:variant==='postwrite'});
     if(variant==='dispatch')await page.evaluate(()=>{window.__recoveryTimerEvents=[];window.addEventListener('lifeos-track-action-committed',event=>window.__recoveryTimerEvents.push(event.detail));const original=window.dispatchEvent;window.restoreRecoveryTest=()=>window.dispatchEvent=original;window.dispatchEvent=function(event){if(event.type==='lifeos-v77-tracking-changed')throw Error('Synthetic optional notification failure');return original.call(this,event)}});
     const result=await attempt('2026-10-25T03:00','');await page.evaluate(()=>window.restoreRecoveryTest());
     if(variant==='prewrite'){assert.equal(result.ok,false);assert.equal(!!result.uncertain,false);assert.deepEqual(await workspace(),before)}
     if(variant==='postwrite'){assert.equal(result.ok,false);assert.equal(result.uncertain,true);assert.equal(await page.evaluate(()=>window.lifeosTrackingCheckpointUnverified),true);assert(await page.locator('#lifeosTrackingSaveWarning').isVisible());const saved=await workspace();assert.deepEqual(saved.sessions.find(s=>s.id==='other'),before.sessions.find(s=>s.id==='other'));assert.equal((await attempt('2026-10-25T03:00','')).ok,false)}
     if(variant==='dispatch'){assert.equal(result.ok,true,'An optional notification error cannot misreport a confirmed save');assert.equal((await workspace()).sessions.find(s=>s.id==='forgotten').status,'finished');assert.equal((await page.evaluate(()=>window.__recoveryTimerEvents)).at(-1).action,'finish')}
    }
    assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: reviewed direct recovery preserves pause history, concurrent timers, audit, reload and checkpoint safety');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
