'use strict';
// Experimental format-3 checkpoints with isolated synthetic records; every request is intercepted.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com',key='lifeos-v4-stage21-atomic';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic recovery fixture'})};

(async()=>{
 const browser=await chromium.launch({headless:true}),errors=[];
 try{
  for(const mode of ['pause','resume','finish','track-finish','track-sheet-finish','start-plan','compact-finish','mismatch']){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage();
   try{
    page.on('pageerror',error=>errors.push(mode+': '+error.message));await page.route('**/*',serve);
    const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
    await page.addInitScript(kind=>{
     if(localStorage.getItem('tracking-uncertain-fixture'))return;
     const now=Date.now(),start=now-3600000,end=now-600000,paused=kind==='resume';
     const timer={id:'timer',name:'Synthetic timer',status:paused?'paused':'running',createdAt:start,startAt:start,endAt:null,segments:[{start,end:paused?end:null}],precision:'measured'};
     const other={id:'other',name:'Concurrent activity',status:'running',createdAt:now-1800000,startAt:now-1800000,endAt:null,segments:[{start:now-1800000,end:null}],precision:'measured'};
     const oldStart=now-7200000,oldEnd=now-5400000,history={id:'history',name:'Historical activity',status:'finished',createdAt:oldStart,startAt:oldStart,endAt:oldEnd,segments:[{start:oldStart,end:oldEnd}]};
     const plan={id:'plan',name:'Synthetic planned activity',status:'planned',sessionId:null,startAt:now+3600000,endAt:now+7200000};
     localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[timer,other,history],events:[{id:17,sessionId:'history',type:'LEGACY',time:oldStart}],schedule:[plan],todos:[]}));localStorage.setItem('tracking-uncertain-fixture','1');
    },mode);
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusAction&&window.LifeOSPersistenceValidatorV70?.same);
    {
     await page.evaluate(key=>{const workspace=JSON.parse(localStorage.getItem('lifeos-live-v1')),record=window.LifeOSCompactRecovery.pack(workspace,[],{revision:null,dirty:false}),compressed=window.LifeOSCompressedCheckpointV1.pack(record,window.pako);localStorage.setItem(key,JSON.stringify(compressed))},key);
     await page.reload();await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusAction&&window.LifeOSPersistenceValidatorV70?.same);
    }
    const workspace=()=>page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before=await workspace(),rawBefore=await page.evaluate(key=>localStorage.getItem(key),key);
    const action=['track-finish','track-sheet-finish','compact-finish','mismatch'].includes(mode)?'finish':mode;
    const attempt=()=>page.evaluate(action=>{const data=window.lifeosReadOnlyWorkspace(),plan=data.schedule.find(x=>x.id==='plan');return window.lifeosTodayAPlusAction(action,action==='start-plan'?'plan':'timer',action==='start-plan'?JSON.stringify(plan):undefined)},action);
    if(mode!=='mismatch'){
     await page.evaluate(key=>{const original=Storage.prototype.setItem;window.restoreTrackingTest=()=>Storage.prototype.setItem=original;Storage.prototype.setItem=function(k,v){if(k===key)throw Error('Synthetic prewrite rejection');return original.call(this,k,v)}},key);
     assert.equal(await attempt(),false);await page.evaluate(()=>window.restoreTrackingTest());assert.deepEqual(await workspace(),before,'A confirmed prewrite failure restores the original records');assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),rawBefore);assert.equal(await page.locator('#lifeosTrackingSaveWarning').count(),0);
    }
    if(mode==='track-finish'){
     await page.locator('#lifeosNavigation [data-view="tracking"]').click();const button=page.locator('#caLive [data-ca-act="finish"][data-ca-id="timer"]');await button.click();await page.waitForFunction(()=>document.querySelector('#caLive [data-ca-act="finish"][data-ca-id="timer"]')?.textContent.includes('Confirm'));assert.equal((await workspace()).sessions.find(x=>x.id==='timer').status,'running');
    }
    if(mode==='track-sheet-finish'){
     await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('#caLive [data-ca-sheet="activity"][data-ca-id="timer"]').click();const button=page.locator('#loCADialog [data-ca-act="finish"][data-ca-id="timer"]');await button.click();assert((await button.innerText()).includes('Confirm finish'));assert.equal((await workspace()).sessions.find(x=>x.id==='timer').status,'running');
    }
    if(mode==='finish'){
     await page.locator('#apPage0 [data-ap-live-action="finish"][data-ap-live-id="timer"]').click();await page.getByRole('dialog',{name:'Finish activity?'}).waitFor({state:'visible'});
    }
    await page.evaluate(({key,mismatch})=>{const original=Storage.prototype.setItem;window.restoreTrackingTest=()=>Storage.prototype.setItem=original;Storage.prototype.setItem=function(k,v){if(k!==key)return original.call(this,k,v);if(mismatch){const modified=window.LifeOSCompressedCheckpointV1.unpack(JSON.parse(v),window.pako);modified.workspace.sessions.find(x=>x.id==='timer').notes='Synthetic checkpoint mismatch';return original.call(this,k,JSON.stringify(window.LifeOSCompressedCheckpointV1.pack(modified,window.pako)))}const result=original.call(this,k,v);throw Error('Synthetic failure after checkpoint write')}},{key,mismatch:mode==='mismatch'});
    if(mode==='finish')await page.getByRole('dialog',{name:'Finish activity?'}).getByRole('button',{name:'Finish activity',exact:true}).click();
    else if(mode==='track-finish')await page.locator('#caLive [data-ca-act="finish"][data-ca-id="timer"]').click();
    else if(mode==='track-sheet-finish')await page.locator('#loCADialog [data-ca-act="finish"][data-ca-id="timer"]').click();
    else assert.equal(await attempt(),false);
    await page.evaluate(()=>window.restoreTrackingTest());
    const warning=page.locator('#lifeosTrackingSaveWarning');await warning.waitFor({state:'visible',timeout:5000});assert((await warning.innerText()).includes('Saving and sync are paused'));assert.equal((await page.evaluate(()=>window.lifeosCloudStatusV47())).blocked,true);
    if(mode==='finish')assert((await page.locator('#apPage0 .ap-v1-live-feedback').innerText()).includes('could not be verified'));
    if(mode==='track-finish'){const button=page.locator('#caLive [data-ca-act="finish"][data-ca-id="timer"]');assert(await button.isDisabled());assert((await button.innerText()).includes('needs review'))}
    if(mode==='track-sheet-finish'){const button=page.locator('#loCADialog [data-ca-act="finish"][data-ca-id="timer"]');assert(await button.isDisabled());assert((await button.innerText()).includes('needs review'))}
    const current=await workspace(),savedRaw=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),saved=await page.evaluate(key=>{const record=JSON.parse(localStorage.getItem(key));return record.format!==1?window.LifeOSCompactRecovery.unpack(record):record},key),candidate=saved.journal.at(-1)?.snapshot;assert(candidate,'The candidate remains in the pending recovery journal');
    assert.deepEqual(current.sessions.find(x=>x.id==='other'),before.sessions.find(x=>x.id==='other'),'Concurrent timer is unchanged');assert.deepEqual(current.sessions.find(x=>x.id==='history'),before.sessions.find(x=>x.id==='history'),'Historical activity is unchanged');assert.equal(current.events.find(x=>x.id===17).type,'LEGACY');
    if(mode!=='mismatch'){assert.deepEqual(current.sessions,saved.workspace.sessions);assert.deepEqual(current.schedule,saved.workspace.schedule);assert.deepEqual(current.events,saved.workspace.events)}
    if(action==='start-plan'){const plan=current.schedule.find(x=>x.id==='plan');assert.equal(plan.status,'started');assert.equal(current.sessions.filter(x=>x.id===plan.sessionId).length,1);assert.equal(candidate.schedule.find(x=>x.id==='plan').sessionId,plan.sessionId)}
    else{const timer=current.sessions.find(x=>x.id==='timer');assert.equal(timer.status,action==='pause'?'paused':action==='resume'?'running':'finished');assert.equal(candidate.sessions.find(x=>x.id==='timer').status,timer.status)}
    const unchanged=await page.evaluate(key=>localStorage.getItem(key),key);assert.equal(await page.evaluate(()=>window.lifeosTodayAPlusAction('pause','other')),false,'Further timer changes are blocked');assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),unchanged,'A retry cannot overwrite the uncertain checkpoint');
    if(mode==='pause'){
     for(const theme of ['dark','light']){
      if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
      for(const view of ['dashboard','tracking','schedule','goals','analytics','life']){
       await page.locator('#lifeosNavigation [data-view="'+view+'"]').click();await page.waitForFunction(value=>document.body.dataset.lifeosView===value,view);await warning.waitFor({state:'visible'});
       if(view==='dashboard'&&process.env.TRACKING_RECOVERY_CAPTURE){await page.setViewportSize({width:393,height:780});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.waitForFunction(()=>{const n=document.getElementById('lifeosNavigation')?.getBoundingClientRect(),v=window.visualViewport;return n&&Math.abs(n.bottom-((v?.offsetTop||0)+(v?.height||innerHeight)))<2});fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-tracking-recovery-'+theme+'.png'})}
       for(const size of [{width:320,height:600},{width:393,height:460}]){
        await page.setViewportSize(size);const button=warning.getByRole('button',{name:'Export recovery bundle'});await button.scrollIntoViewIfNeeded();const geometry=await button.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit)}});assert(geometry.width>=44&&geometry.height>=44&&geometry.top>=0&&geometry.bottom<=geometry.navTop+1&&geometry.hit,'Recovery export is reachable: '+JSON.stringify({theme,view,size,geometry}));
       }
      }
     }
     const [download]=await Promise.all([page.waitForEvent('download'),warning.getByRole('button',{name:'Export recovery bundle'}).click()]);const bundle=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(bundle.atomicCheckpointCompressedRaw,JSON.stringify(savedRaw),'The exact compressed checkpoint remains in the recovery file');const decoded=await page.evaluate(item=>window.LifeOSCompactRecovery.unpack(item),bundle.atomicCheckpoint);assert.deepEqual(decoded,saved,'The exported compact checkpoint contains all saved data and pending changes');assert.equal(decoded.workspace.sessions.find(x=>x.id==='timer').status,'paused');assert.equal(decoded.journal.at(-1).snapshot.sessions.find(x=>x.id==='timer').status,'paused');await page.waitForFunction(()=>document.querySelector('#lifeosTrackingSaveWarning [role="status"]')?.textContent.includes('not verified'));
    }
    await page.reload();await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);const recovered=await workspace();assert.deepEqual(recovered.sessions,saved.workspace.sessions);assert.deepEqual(recovered.schedule,saved.workspace.schedule);assert.deepEqual(recovered.events,saved.workspace.events);
   }catch(error){
    console.error('Synthetic tracking recovery scenario:',mode,JSON.stringify(await page.evaluate(key=>({cloud:window.lifeosCloudStatusV47?.(),status:document.getElementById('status')?.textContent,sync:document.getElementById('syncStatus')?.textContent,checkpointFormat:(()=>{try{return JSON.parse(localStorage.getItem(key))?.format}catch(_){return 'unreadable'}})()}),key)));
    throw error;
   }finally{await context.close()}
  }
  assert.deepEqual(errors,[]);console.log('PASS: experimental compressed uncertain timer and plan saves retain recovery checkpoints, pause retries, expose recovery and survive reload');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
