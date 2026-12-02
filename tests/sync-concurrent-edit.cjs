'use strict';
// A fake revisioned server and isolated browser storage; no network or real account.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';

(async () => {
  const timerStart=Date.now()-60000;
  const fixture = {version:1,sessions:[{id:'timer',name:'Synthetic timer',status:'running',createdAt:timerStart,startAt:timerStart,endAt:null,segments:[{start:timerStart,end:null}]}],events:[],schedule:[],todos:[
    {id:'first',name:'Synthetic first task',due:'2026-11-26',priority:'normal',done:false},
    {id:'second',name:'Synthetic second task',due:'2026-11-26',priority:'normal',done:false}
  ]};
  let remote = {revision:1,data:structuredClone(fixture)}, reads = 0, writes = 0, release, signal, held, gate, holdAt;
  const armHold = ordinal => { holdAt=ordinal;held=new Promise(resolve=>{signal=resolve});gate=new Promise(resolve=>{release=resolve}); };
  armHold(1);
  const browser = await chromium.launch({headless:true}), context = await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true});
  const page = await context.newPage(), errors=[];let conflictContext;
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept()); // Accept only the disposable fixture's reviewed pull.
  await page.route('**/*', async route => {
    const request=route.request(),url=new URL(request.url());
    if(url.origin===origin&&url.pathname==='/api/state'){
      if(request.method()==='GET'){reads++;return route.fulfill({status:200,json:remote})}
      if(request.method()==='PUT'){
        const payload=request.postDataJSON();writes++;
        if(writes===holdAt){signal();await gate}
        if(payload.revision!==remote.revision)return route.fulfill({status:409,json:{error:'Synthetic revision conflict'}});
        remote={revision:remote.revision+1,data:payload.data};return route.fulfill({status:200,json:{revision:remote.revision}});
      }
    }
    const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
    return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic concurrency fixture'});
  });
  await page.addInitScript(workspace=>{
    if(localStorage.getItem('lifeos-v4-stage21-atomic')!==null)return;
    localStorage.setItem('lifeos-live-v1',JSON.stringify(workspace));
    localStorage.setItem('lifeos-v4-stage21-atomic',JSON.stringify({format:1,workspace,journal:[],meta:{revision:1,dirty:false},committedAt:Date.now()}));
    localStorage.setItem('lifeos-v4-sync-meta',JSON.stringify({revision:1,dirty:false}));
  },fixture);
  try{
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosCloudStatusV47);
    await page.evaluate(()=>{document.getElementById('syncToken').value='synthetic-local-token';document.getElementById('connectSync').click()});
    await page.waitForFunction(()=>document.getElementById('syncStatus')?.textContent.includes('server has saved data'));
    await page.evaluate(()=>document.getElementById('pullSync').click());
    await page.waitForFunction(()=>document.getElementById('syncStatus')?.textContent.includes('Loaded from server'));
    const toggle=async (id,checked=true)=>page.evaluate(({id,checked})=>{const task=window.lifeosReadOnlyWorkspace().todos.find(item=>item.id===id);return window.lifeosTaskToggle(id,JSON.stringify(task),checked)},{id,checked});
    assert((await toggle('first')).ok,'The first explicit edit is saved locally');
    let timeout;try{await Promise.race([held,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Synthetic first upload did not start')),15000)})])}finally{clearTimeout(timeout)}
    assert.equal((await page.evaluate(()=>window.lifeosCloudStatusV47())).uploading,true);
    await page.evaluate(()=>{const original=window.setTimeout;window.setTimeout=function(callback,delay,...args){if(delay===150&&String(callback).includes('syncTimer=null;push()')){window.syntheticQueuedSyncCallback=callback;window.setTimeout=original}return original.call(this,callback,delay,...args)}});
    assert((await toggle('second')).ok,'A second edit is saved while the first upload is in flight');
    assert.equal(await page.evaluate(()=>typeof window.syntheticQueuedSyncCallback),'function','The later edit scheduled a sync callback');
    const pending=await page.evaluate(()=>window.lifeosCloudStatusV47());assert.equal(pending.queuedOperations,2,'Both edits remain durably queued');
    await page.waitForTimeout(350); // Let the second edit's normal sync timer fire while the first upload is still held.
    assert.equal((await page.evaluate(()=>window.lifeosCloudStatusV47())).queuedOperations,2,'The in-flight upload must not discard the later edit');
    assert.equal(remote.data.todos.find(task=>task.id==='first').done,false,'The held upload has not changed the fake server');
    release();
    await page.waitForFunction(()=>{const state=window.lifeosCloudStatusV47();return state.connected&&!state.uploading&&state.queuedOperations===0&&!state.dirty},null,{timeout:15000});
    assert.equal(writes,2,'Each saved snapshot is uploaded exactly once');assert.equal(remote.revision,3);
    assert(remote.data.todos.every(task=>task.done),'Both independent edits reach the server');
    const checkpoint=await page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')));assert(checkpoint.workspace.todos.every(task=>task.done),'The acknowledged checkpoint retains both task edits');

    // A sync timer scheduled by an edit can run after the active upload has
    // already drained its queue. A stale timer must be a harmless no-op.
    const readsBeforeStaleTimer=reads;await page.evaluate(()=>window.syntheticQueuedSyncCallback());await page.waitForTimeout(400);
    assert.equal((await page.evaluate(()=>window.lifeosCloudStatusV47())).connected,true,'An already-drained queue must not be reported as a conflict');
    assert.equal((await page.evaluate(()=>window.lifeosCloudStatusV47())).queuedOperations,0);
    assert.equal((await page.evaluate(()=>window.lifeosCloudStatusV47())).dirty,false,'An already-acknowledged workspace must not be marked dirty');
    assert.equal(reads,readsBeforeStaleTimer,'An empty queue does not need a server preflight');
    assert.equal(writes,2,'An empty queue must not create an upload');

    // A previous upload may still commit after a later local write becomes uncertain.
    // Keep its remote acknowledgement separate from the pending timer change.
    armHold(3);assert((await toggle('first',false)).ok);let secondTimeout;
    try{await Promise.race([held,new Promise((_,reject)=>{secondTimeout=setTimeout(()=>reject(Error('Second synthetic upload did not start')),15000)})])}finally{clearTimeout(secondTimeout)}
    const uncertain=await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){const result=original.call(this,k,v);if(k==='lifeos-v4-stage21-atomic')throw Error('Synthetic exception after checkpoint write');return result};try{return window.lifeosTodayAPlusAction('pause','timer')}finally{Storage.prototype.setItem=original}});
    assert.equal(uncertain,false);const warning=page.locator('#lifeosTrackingSaveWarning');await warning.waitFor({state:'visible'});assert((await warning.innerText()).includes('upload already in progress may still finish'));assert.equal((await page.evaluate(()=>window.lifeosCloudStatusV47())).blocked,true);
    const candidate=await page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')));assert.equal(candidate.workspace.sessions.find(x=>x.id==='timer').status,'paused');assert.equal(candidate.journal.at(-1).snapshot.sessions.find(x=>x.id==='timer').status,'paused');
    release();await page.waitForFunction(()=>!window.lifeosCloudStatusV47().uploading,null,{timeout:15000});assert.equal(writes,3,'No later snapshot is uploaded while recovery is blocked');assert.equal(remote.revision,4);assert.equal(remote.data.sessions.find(x=>x.id==='timer').status,'running','Only the previously in-flight snapshot reaches the fake server');
    const rawCopies=()=>page.evaluate(()=>Object.fromEntries(['lifeos-v4-stage21-atomic','lifeos-live-v1','lifeos-v4-stage11-outbox','lifeos-v4-sync-meta'].map(key=>[key,localStorage.getItem(key)])));
    const beforeReload=await rawCopies();
    await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().sessions.find(x=>x.id==='timer')?.status==='paused'&&window.lifeosRecoveryBlocked===true);
    assert.deepEqual(await rawCopies(),beforeReload,'Reload retains every divergent saved copy byte for byte');
    assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().todos.find(x=>x.id==='first').done),false);
    assert((await page.locator('#lifeosRecoveryWarning').innerText()).includes('saved device copies differ'));
    const recoveredCopies=await rawCopies(),canonical=JSON.parse(recoveredCopies['lifeos-v4-stage21-atomic']),mirror=JSON.parse(recoveredCopies['lifeos-live-v1']);
    assert.equal(canonical.workspace.sessions.find(x=>x.id==='timer').status,'paused');
    assert.equal(mirror.sessions.find(x=>x.id==='timer').status,'running','The older copy is retained rather than silently replaced');
    assert(canonical.journal.some(x=>x.snapshot.sessions.find(s=>s.id==='timer')?.status==='paused'),'The uncertain change remains in the recovery journal');
    await page.evaluate(()=>{document.getElementById('syncToken').value='synthetic-local-token';document.getElementById('connectSync').click()});
    await page.waitForFunction(()=>document.getElementById('syncStatus')?.textContent.includes('SYNC BLOCKED'));
    await page.waitForTimeout(400);
    assert.equal((await page.evaluate(()=>window.lifeosCloudStatusV47())).connected,false);
    assert.equal(writes,3,'Reconnection cannot upload an unreviewed divergent checkpoint');assert.equal(remote.revision,4);
    assert.equal(remote.data.sessions.find(x=>x.id==='timer').status,'running');
    assert.deepEqual(await rawCopies(),recoveredCopies,'Blocked reconnection preserves every saved copy');

    // Independently exercise a real remote-revision conflict in a fresh,
    // internally consistent synthetic workspace. The blocked recovery above
    // must not be bypassed just to reach this unrelated assertion.
    const conflictFixture=structuredClone(remote.data);let conflictRemote={revision:1,data:structuredClone(conflictFixture)},conflictWrites=0;
    conflictContext=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true});const conflictPage=await conflictContext.newPage();
    conflictPage.on('pageerror',error=>errors.push(error.message));conflictPage.on('dialog',dialog=>dialog.accept());
    await conflictPage.route('**/*',async route=>{const request=route.request(),url=new URL(request.url());
      if(url.origin===origin&&url.pathname==='/api/state'){
        if(request.method()==='GET')return route.fulfill({status:200,json:conflictRemote});
        if(request.method()==='PUT'){conflictWrites++;const payload=request.postDataJSON();if(payload.revision!==conflictRemote.revision)return route.fulfill({status:409,json:{error:'Synthetic revision conflict'}});conflictRemote={revision:conflictRemote.revision+1,data:payload.data};return route.fulfill({status:200,json:{revision:conflictRemote.revision}})}
      }
      const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic conflict fixture'});
    });
    await conflictPage.addInitScript(workspace=>{if(localStorage.getItem('lifeos-v4-stage21-atomic')!==null)return;localStorage.setItem('lifeos-live-v1',JSON.stringify(workspace));localStorage.setItem('lifeos-v4-stage21-atomic',JSON.stringify({format:1,workspace,journal:[],meta:{revision:1,dirty:false},committedAt:Date.now()}));localStorage.setItem('lifeos-v4-sync-meta',JSON.stringify({revision:1,dirty:false}))},conflictFixture);
    await conflictPage.goto(origin+'/');await conflictPage.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosCloudStatusV47);
    await conflictPage.evaluate(()=>{document.getElementById('syncToken').value='synthetic-local-token';document.getElementById('connectSync').click()});await conflictPage.waitForFunction(()=>document.getElementById('syncStatus')?.textContent.includes('server has saved data'));
    await conflictPage.evaluate(()=>document.getElementById('pullSync').click());await conflictPage.waitForFunction(()=>document.getElementById('syncStatus')?.textContent.includes('Loaded from server'));
    // A consistent offline edit is still uploaded once after a deliberate
    // reconnect, including across reload. This is distinct from the unsafe
    // divergent-copy reconnect refused above.
    await conflictPage.reload();await conflictPage.waitForFunction(()=>window.lifeosCloudStatusV47&&window.lifeosReadOnlyWorkspace);
    assert.equal((await conflictPage.evaluate(()=>window.lifeosCloudStatusV47())).connected,false);
    assert((await conflictPage.evaluate(()=>{const task=window.lifeosReadOnlyWorkspace().todos.find(item=>item.id==='first');return window.lifeosTaskToggle('first',JSON.stringify(task),true)})).ok);
    assert.equal((await conflictPage.evaluate(()=>window.lifeosCloudStatusV47())).queuedOperations,1);assert.equal(conflictWrites,0);
    await conflictPage.reload();await conflictPage.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().todos.find(x=>x.id==='first')?.done===true);
    assert.equal(await conflictPage.evaluate(()=>!!window.lifeosRecoveryBlocked),false,'A consistent queued edit does not require recovery');
    await conflictPage.evaluate(()=>{document.getElementById('syncToken').value='synthetic-local-token';document.getElementById('connectSync').click()});
    await conflictPage.waitForFunction(()=>{const state=window.lifeosCloudStatusV47();return state.connected&&!state.uploading&&state.queuedOperations===0&&!state.dirty},null,{timeout:15000});
    assert.equal(conflictWrites,1,'The consistent queued edit uploads exactly once');assert.equal(conflictRemote.revision,2);assert.equal(conflictRemote.data.todos.find(task=>task.id==='first').done,true);assert.equal(conflictRemote.data.sessions.find(x=>x.id==='timer').status,'running');
    conflictRemote={revision:conflictRemote.revision+1,data:structuredClone(conflictRemote.data)};conflictRemote.data.todos.find(task=>task.id==='second').name='Changed on another device';
    assert((await conflictPage.evaluate(()=>{const task=window.lifeosReadOnlyWorkspace().todos.find(item=>item.id==='first');return window.lifeosTaskToggle('first',JSON.stringify(task),false)})).ok);
    await conflictPage.waitForFunction(()=>document.getElementById('syncStatus')?.textContent.includes('SYNC CONFLICT'),null,{timeout:15000});
    const conflict=await conflictPage.evaluate(()=>({cloud:window.lifeosCloudStatusV47(),workspace:window.lifeosReadOnlyWorkspace(),checkpoint:JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'))}));
    assert.equal(conflict.cloud.connected,false);assert.equal(conflict.cloud.queuedOperations,1);assert.equal(conflictWrites,1,'A real revision conflict must not upload');assert.equal(conflictRemote.data.todos.find(task=>task.id==='second').name,'Changed on another device');assert.equal(conflictRemote.data.todos.find(task=>task.id==='first').done,true);assert.equal(conflict.workspace.todos.find(task=>task.id==='first').done,false);assert.equal(conflict.checkpoint.journal.length,1);
    await conflictPage.reload();await conflictPage.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().sessions.find(x=>x.id==='timer')?.status==='running');assert.equal(await conflictPage.evaluate(()=>window.lifeosReadOnlyWorkspace().todos.find(task=>task.id==='first').done),false,'The conflicting local edit survives reload');assert.deepEqual(errors,[]);
    console.log('PASS: concurrent uploads preserve later edits, block divergent recovery, reconnect a consistent queue and detect revision conflicts');
  }catch(error){
    console.error('Synthetic concurrency state:',JSON.stringify(await page.evaluate(()=>({cloud:window.lifeosCloudStatusV47?.(),status:document.getElementById('syncStatus')?.textContent}))));
    throw error;
  }finally{release();if(conflictContext)await conflictContext.close();await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
