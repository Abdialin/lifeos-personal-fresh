'use strict';
// Disposable browser profiles and intercepted synthetic records only.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const key = 'lifeos-live-v1', atomic = 'lifeos-v4-stage21-atomic';
const serve = route => {
 const request=route.request(), url=new URL(request.url()), file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
 return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'isolated synthetic fixture'});
};
async function setup(browser, duplicate=false, queued=false, legacyCheckpoint=false, historical=false){
 const context=await browser.newContext({viewport:{width:393,height:780},timezoneId:'Europe/Stockholm',isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>dialog.dismiss());await page.route('**/*',serve);const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
 if(legacyCheckpoint==='compact')await page.addInitScript({content:fs.readFileSync(path.join(root,'personal_recovery_compact_v19.js'),'utf8')});
 await page.addInitScript(({duplicate,queued,legacyCheckpoint,historical})=>{if(localStorage.getItem('routine-checkpoint-fixture'))return;const t=value=>Date.parse('2026-11-26T'+value+':00+01:00'),rt=value=>Date.parse('2026-11-'+(historical?'25':'26')+'T'+value+':00+01:00'),a=t('08:00'),b=t('08:30'),session={id:'history',name:'Existing activity',status:'finished',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}]},routine={id:'routine',name:'Morning routine',status:'planned',sessionId:null,idealProposalId:'approved-routine',startAt:rt('07:00'),endAt:rt('07:30')},extra={id:'duplicate',name:'Existing plan',status:'planned',sessionId:null,startAt:t('10:00'),endAt:t('10:30')},workspace={version:1,sessions:[session],events:[],schedule:duplicate?[routine,extra,{...extra,name:'Another saved plan'}]:[routine],todos:[]},meta={revision:null,dirty:false};localStorage.setItem('lifeos-live-v1',JSON.stringify(workspace));if(queued){localStorage.setItem('lifeos-v4-stage11-outbox',JSON.stringify([{id:'synthetic-queued',createdAt:a,snapshot:workspace}]));localStorage.setItem('lifeos-v4-sync-meta',JSON.stringify({revision:0,dirty:true}))}if(legacyCheckpoint)localStorage.setItem('lifeos-v4-stage21-atomic',JSON.stringify(legacyCheckpoint==='compact'?window.LifeOSCompactRecovery.pack(workspace,[],meta):{format:1,workspace,journal:[],meta,committedAt:a}));localStorage.setItem('routine-checkpoint-fixture','1')},{duplicate,queued,legacyCheckpoint,historical});
 await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&window.LifeOSPersistenceValidatorV70);await page.locator('#apTab2').click();return {context,page,errors};
}
async function outcome(page){await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.find(p=>p.id==='routine')?.status==='completed'||!!document.querySelector('#apRoutineMessage')?.textContent.trim(),null,{timeout:8000})}
(async()=>{
 const browser=await chromium.launch({headless:true});try{
  for(const format of [true,'compact'])for(const historical of [false,true]){
   const {context,page,errors}=await setup(browser,false,false,format,historical);try{
    const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());if(historical)await page.locator('#apPage2 [data-ap-agenda-shift="-1"]').click();await page.locator('#apPage2 [data-ap-live-routine="routine"]').click();if(historical){const dialog=page.getByRole('dialog',{name:'Confirm past routine?'});await dialog.waitFor({state:'visible'});await dialog.getByRole('button',{name:'Confirm routine',exact:true}).click()}else await outcome(page);assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().schedule.find(p=>p.id==='routine').status),'completed','A valid older '+format+' checkpoint with missing empty optional modules remains usable');assert.deepEqual((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions,before.sessions);assert.equal(await page.locator('#lifeosRecoveryWarning').count(),0);await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().schedule.find(p=>p.id==='routine')?.status==='completed');assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  {
   const {context,page,errors}=await setup(browser);try{
    const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());await page.evaluate(key=>{window.__routineSafetySet=Storage.prototype.setItem;window.__routineSafetyValidator=window.LifeOSPersistenceValidatorV70;Storage.prototype.setItem=function(k,v){const result=window.__routineSafetySet.call(this,k,v);if(k===key)window.LifeOSPersistenceValidatorV70={...window.__routineSafetyValidator};return result}},atomic);
    try{await page.locator('#apPage2 [data-ap-live-routine="routine"]').click();await page.waitForFunction(()=>window.lifeosTrackingCheckpointUnverified===true)}finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__routineSafetySet;window.LifeOSPersistenceValidatorV70=window.__routineSafetyValidator;delete window.__routineSafetySet;delete window.__routineSafetyValidator})}
    const current=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.deepEqual(current.sessions,before.sessions);assert.equal(current.schedule.find(p=>p.id==='routine').planOutcomeAuditV1.filter(a=>a.action==='routine-confirm').length,1);assert((await page.locator('#lifeosTrackingSaveWarning').innerText()).includes('Saving and sync are paused'));assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  {
   const {context,page,errors}=await setup(browser);try{
    const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),checkpoint=await page.evaluate(key=>localStorage.getItem(key),atomic);await page.evaluate(()=>{window.__routineSafetyVerify=window.LifeOSPersistenceValidatorV70.verify;delete window.LifeOSPersistenceValidatorV70.verify});
    try{await page.locator('#apPage2 [data-ap-live-routine="routine"]').click();await outcome(page);assert((await page.locator('#apRoutineMessage').textContent()).includes('unavailable'))}finally{await page.evaluate(()=>{window.LifeOSPersistenceValidatorV70.verify=window.__routineSafetyVerify;delete window.__routineSafetyVerify})}
    assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);assert.equal(await page.evaluate(key=>localStorage.getItem(key),atomic),checkpoint);assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  for(const checkpointed of [false,true]){
   const {context,page,errors}=await setup(browser);try{
    if(checkpointed){await page.locator('#apPage2 [data-ap-live-routine="routine"]').click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.find(p=>p.id==='routine')?.status==='completed');await page.locator('#apPage2 [data-ap-live-routine="routine"]').click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.find(p=>p.id==='routine')?.status==='planned');assert(await page.evaluate(key=>!!localStorage.getItem(key),atomic))}
    const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
    const checkpointBefore=await page.evaluate(key=>localStorage.getItem(key),atomic);
    const peer=await context.newPage();await peer.route('**/*',serve);await peer.goto(origin+'/');await peer.waitForFunction(()=>document.body.classList.contains('lo-ca-ready'));
    const peerBytes=await peer.evaluate(key=>{const copy=JSON.parse(localStorage.getItem(key)),a=Date.parse('2026-11-26T10:00:00+01:00'),b=a+60000;copy.sessions.push({id:'peer-record',name:'Another tab activity',status:'finished',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}]});const raw=JSON.stringify(copy);localStorage.setItem(key,raw);return raw},key);
    await page.locator('#apPage2 [data-ap-live-routine="routine"]').click();await outcome(page);
    assert.equal(await peer.evaluate(key=>localStorage.getItem(key),key),peerBytes,'The other tab’s existing bytes must be retained');
    assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'A changed legacy copy must not be overwritten by a current-day routine action');assert((await page.locator('#apRoutineMessage').textContent()).includes('changed'));assert(await page.locator('#lifeosRecoveryWarning').isVisible(),'Detected divergence immediately pauses further saves');
    await page.evaluate(()=>{document.querySelector('#customName').value='Synthetic timer';document.querySelector('#startCustom').click()});assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'Starting a different activity cannot overwrite a detected mismatch');assert.equal(await peer.evaluate(key=>localStorage.getItem(key),key),peerBytes);assert.equal(await page.evaluate(key=>localStorage.getItem(key),atomic),checkpointBefore);
    const [beforeReloadDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#lifeosRecoveryWarning button').click()]),beforeReloadBundle=JSON.parse(fs.readFileSync(await beforeReloadDownload.path(),'utf8'));assert.equal(beforeReloadBundle.workspaceMirrorRaw,peerBytes);assert.deepEqual(beforeReloadBundle.workspace.sessions,before.sessions);assert(beforeReloadBundle.atomicCheckpointIssue);
    await page.reload();await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready'));
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),peerBytes,'Reload must retain the changed legacy copy');assert.equal(await page.evaluate(key=>localStorage.getItem(key),atomic),checkpointBefore,'Reload must retain the original checkpoint');
    if(checkpointed){
     const warning=page.locator('#lifeosRecoveryWarning');assert(await warning.isVisible(),'Divergent saved copies require explicit recovery review');assert((await warning.innerText()).includes('copies differ'));
     for(const theme of ['dark','light']){if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());const button=warning.getByRole('button',{name:'Export recovery bundle'});await button.scrollIntoViewIfNeeded();const geometry=await button.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,hit:hit===node||node.contains(hit)}});assert(geometry.width>=44&&geometry.height>=44&&geometry.hit,JSON.stringify({theme,geometry}));if(process.env.TODAY_ROUTINE_CHECKPOINT_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-routine-checkpoint-divergence-'+theme+'.png'})}}
     const [download]=await Promise.all([page.waitForEvent('download'),warning.getByRole('button',{name:'Export recovery bundle'}).click()]),bundle=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(bundle.workspaceMirrorRaw,peerBytes);assert(bundle.atomicCheckpointIssue);assert.equal(bundle.atomicCheckpoint.workspace.schedule.find(p=>p.id==='routine').status,'planned')
    }
    else{await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().sessions.some(s=>s.id==='peer-record'));assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().schedule.find(p=>p.id==='routine').status),'planned')}
    assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  {
   const {context,page,errors}=await setup(browser,false,true);let release;const paused=new Promise(resolve=>{release=resolve});let requests=0,uploads=0;try{
    await page.route('**/api/state',async route=>{if(route.request().method()==='GET'){requests++;if(requests>1)await paused;return route.fulfill({json:{revision:0,data:null}})}uploads++;return route.fulfill({json:{revision:1}})});
    const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),journal=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage11-outbox'));await page.evaluate(()=>{document.querySelector('#syncToken').value='synthetic-token';document.querySelector('#connectSync').click()});await page.waitForFunction(()=>window.lifeosCloudStatusV47?.().uploading===true,null,{timeout:15000});
    await page.locator('#apPage2 [data-ap-live-routine="routine"]').click();await outcome(page);assert((await page.locator('#apRoutineMessage').textContent()).includes('Synchronization is in progress'));assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);assert(!await page.evaluate(()=>window.lifeosCloudStatusV47().blocked));
    const peer=await context.newPage();await peer.route('**/*',serve);await peer.goto(origin+'/');await peer.waitForFunction(()=>document.body.classList.contains('lo-ca-ready'));const peerBytes=await peer.evaluate(key=>{const copy=JSON.parse(localStorage.getItem(key)),a=Date.parse('2026-11-26T10:00:00+01:00'),b=a+60000;copy.sessions.push({id:'peer-during-sync',name:'Concurrent tab activity',status:'finished',startAt:a,endAt:b,segments:[{start:a,end:b}]});const raw=JSON.stringify(copy);localStorage.setItem(key,raw);return raw},key);
    await page.locator('#apPage2 [data-ap-live-routine="routine"]').click();await page.waitForFunction(()=>window.lifeosCloudStatusV47?.().blocked===true);assert((await page.locator('#lifeosRecoveryWarning').innerText()).includes('upload already in progress may still finish'));assert.equal(await peer.evaluate(key=>localStorage.getItem(key),key),peerBytes);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage11-outbox')),journal);assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);
    release();await page.waitForFunction(()=>window.lifeosCloudStatusV47?.().uploading===false);assert.equal(uploads,0,'A stopped preflight must not send the queued workspace');assert.deepEqual(errors,[]);
   }finally{release();await context.close()}
  }
  {
   const {context,page,errors}=await setup(browser,true);try{
    const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
    await page.locator('#apPage2 [data-ap-live-routine="routine"]').click();await outcome(page);
    const after=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),checkpoint=JSON.parse(await page.evaluate(key=>localStorage.getItem(key),atomic)),mirror=JSON.parse(await page.evaluate(key=>localStorage.getItem(key),key));assert.equal(after.schedule.find(p=>p.id==='routine').status,'completed');assert.deepEqual(after.sessions,before.sessions);assert.deepEqual(after.schedule.filter(p=>p.id!=='routine'),before.schedule.filter(p=>p.id!=='routine'),'Unrelated duplicate identifiers and all their records stay unchanged');assert.deepEqual(checkpoint.workspace,mirror,'The full canonical workspace and its mirror must agree');for(const field of ['sessions','schedule','events','todos','goals','personalLogs'])assert.deepEqual(checkpoint.workspace[field]||[],after[field]||[],field+' agrees with the read-only workspace');assert((await page.locator('#apRoutineMessage').textContent()).includes('identifiers'));assert(!await page.evaluate(()=>window.lifeosTrackingCheckpointUnverified));
    await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().schedule.find(p=>p.id==='routine')?.status==='completed');assert.deepEqual((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).schedule.filter(p=>p.id!=='routine'),before.schedule.filter(p=>p.id!=='routine'));assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  {
   const {context,page,errors}=await setup(browser);try{
    const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());await page.evaluate(()=>{window.__routineSafetyVerify=window.LifeOSPersistenceValidatorV70.verify;window.LifeOSPersistenceValidatorV70.verify=()=>({ok:false,issues:['Synthetic read-back failure']})});
    try{await page.locator('#apPage2 [data-ap-live-routine="routine"]').click();await outcome(page);assert(await page.evaluate(()=>window.lifeosTrackingCheckpointUnverified===true),'An unverifiable checkpoint must pause further saves and sync')}finally{await page.evaluate(()=>{window.LifeOSPersistenceValidatorV70.verify=window.__routineSafetyVerify;delete window.__routineSafetyVerify})}
    const current=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.deepEqual(current.sessions,before.sessions);assert.equal(current.schedule.find(p=>p.id==='routine').planOutcomeAuditV1.filter(a=>a.action==='routine-confirm').length,1);assert((await page.locator('#lifeosTrackingSaveWarning').innerText()).includes('Saving and sync are paused'));assert(await page.locator('#apPage2 [data-ap-live-routine="routine"]').isDisabled());
    const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#lifeosTrackingSaveWarning').getByRole('button',{name:'Export recovery bundle'}).click()]),bundle=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.deepEqual(bundle.atomicCheckpoint.workspace.sessions,before.sessions);assert.equal(bundle.atomicCheckpoint.workspace.schedule.find(p=>p.id==='routine').planOutcomeAuditV1.filter(a=>a.action==='routine-confirm').length,1);
    await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().schedule.find(p=>p.id==='routine')?.status==='completed');const recovered=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.deepEqual(recovered.sessions,before.sessions);assert.equal(recovered.schedule.find(p=>p.id==='routine').planOutcomeAuditV1.filter(a=>a.action==='routine-confirm').length,1);assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: current-day routine preserves changed saved copies and pauses unverifiable saves');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
