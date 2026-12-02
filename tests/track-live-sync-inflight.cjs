'use strict';
// A held fake upload and synthetic records only. Never contact a real account.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
(async()=>{
 const browser=await chromium.launch({headless:true}),errors=[];
 async function setup(){
  const now=Date.now(),session=(id,name,offset)=>({id,name,status:'running',createdAt:now-offset,startAt:now-offset,endAt:null,segments:[{start:now-offset,end:null}],notes:'',precision:'measured'});
  const fixture={version:1,sessions:[session('timer','Synthetic timer',3600000),session('parallel','Synthetic parallel',1800000)],events:[],schedule:[],todos:[{id:'task',name:'Synthetic task',due:'2026-11-26',priority:'normal',done:false}]};
  let remote={revision:1,data:structuredClone(fixture)},writes=0,release,signal;
  const held=new Promise(resolve=>{signal=resolve}),gate=new Promise(resolve=>{release=resolve});
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true}),page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>dialog.accept());
  await page.route('**/*',async route=>{const request=route.request(),url=new URL(request.url());
   if(url.origin===origin&&url.pathname==='/api/state'){
    if(request.method()==='GET')return route.fulfill({status:200,json:remote});
    if(request.method()==='PUT'){const payload=request.postDataJSON();writes++;if(writes===1){signal();await gate}if(payload.revision!==remote.revision)return route.fulfill({status:409,json:{error:'Synthetic revision conflict'}});remote={revision:remote.revision+1,data:payload.data};return route.fulfill({status:200,json:{revision:remote.revision}})}
   }
   const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'});
  });
  await page.addInitScript(workspace=>{if(localStorage.getItem('lifeos-v4-stage21-atomic')!==null)return;localStorage.setItem('lifeos-live-v1',JSON.stringify(workspace));localStorage.setItem('lifeos-v4-stage21-atomic',JSON.stringify({format:1,workspace,journal:[],meta:{revision:1,dirty:false},committedAt:Date.now()}));localStorage.setItem('lifeos-v4-sync-meta',JSON.stringify({revision:1,dirty:false}))},fixture);
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosCloudStatusV47);await page.evaluate(()=>{document.getElementById('syncToken').value='synthetic-token';document.getElementById('connectSync').click()});await page.waitForFunction(()=>document.getElementById('syncStatus')?.textContent.includes('server has saved data'));await page.evaluate(()=>document.getElementById('pullSync').click());await page.waitForFunction(()=>document.getElementById('syncStatus')?.textContent.includes('Loaded from server'));
  const toggle=await page.evaluate(()=>{const task=window.lifeosReadOnlyWorkspace().todos.find(x=>x.id==='task');return window.lifeosTaskToggle('task',JSON.stringify(task),true)});assert(toggle.ok);
  let timeout;try{await Promise.race([held,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Synthetic upload did not start')),15000)})])}finally{clearTimeout(timeout)}
  assert.equal((await page.evaluate(()=>window.lifeosCloudStatusV47())).uploading,true);
  return {context,page,release,remote:()=>remote,writes:()=>writes,fixture};
 }
 try{
  {
   const env=await setup(),{page,context}=env;try{
    assert.equal(await page.evaluate(()=>window.lifeosTodayAPlusAction('pause','timer')),true,'Pause remains available during upload');
    assert.equal(await page.evaluate(()=>window.lifeosTodayAPlusAction('resume','timer')),true,'Resume remains available during upload');
    await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('#caLive [data-ca-quick-start="Work"]').click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.some(s=>s.name==='Work'&&s.status==='running'));
    await page.locator('#caLive [data-ca-sheet="activity"][data-ca-id="timer"]').click();await page.locator('#loCADialog [data-ca-act="switch"]').click();await page.locator('#caSwitchName').fill('Synthetic switched');await page.locator('#caSwitchSubmit').click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.some(s=>s.name==='Synthetic switched'&&s.status==='running'));
    await page.locator('#caLive [data-ca-sheet="activity"][data-ca-id="parallel"]').click();await page.locator('#loCADialog [data-ca-act="edit"]').click();await page.locator('#editName').fill('Synthetic parallel edited');await page.locator('#saveEdit').click();await page.waitForFunction(()=>document.getElementById('editModal').hidden);
    assert.equal(await page.evaluate(()=>window.lifeosTodayAPlusAction('finish','parallel')),true,'Finish remains available during upload');
    const local=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),pending=await page.evaluate(()=>window.lifeosCloudStatusV47());assert(pending.queuedOperations>=6,'Each later activity change remains queued behind the held upload');assert.equal(env.remote().data.todos[0].done,false,'The held upload has not changed the server');
    env.release();await page.waitForFunction(()=>{const s=window.lifeosCloudStatusV47();return s.connected&&!s.uploading&&s.queuedOperations===0&&!s.dirty},null,{timeout:20000});
    const remote=env.remote().data;assert.equal(remote.todos[0].done,true);assert.equal(remote.sessions.length,4);assert.equal(remote.sessions.find(s=>s.id==='timer').status,'finished');assert.equal(remote.sessions.find(s=>s.id==='parallel').name,'Synthetic parallel edited');assert.equal(remote.sessions.find(s=>s.id==='parallel').status,'finished');assert(remote.sessions.some(s=>s.name==='Work'&&s.status==='running'));assert(remote.sessions.some(s=>s.name==='Synthetic switched'&&s.status==='running'));assert.deepEqual(remote.sessions,local.sessions);assert.deepEqual(remote.events,local.events);assert(env.writes()>=6);
   }finally{env.release();await context.close()}
  }
  {
   const env=await setup(),{page,context}=env;try{
    const newer=await page.evaluate(()=>{const value=JSON.parse(localStorage.getItem('lifeos-live-v1'));value.sessions.push({...value.sessions[0],id:'other-writer',name:'Newer synthetic copy'});const raw=JSON.stringify(value);localStorage.setItem('lifeos-live-v1',raw);return raw});
    const checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));assert.equal(await page.evaluate(()=>window.lifeosTodayAPlusAction('pause','timer')),false,'An in-flight upload cannot bypass changed-copy protection');assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),newer);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.equal(await page.evaluate(()=>window.lifeosRecoveryBlocked),true);
    env.release();await page.waitForFunction(()=>!window.lifeosCloudStatusV47().uploading,null,{timeout:15000});assert.equal(env.remote().data.sessions.find(s=>s.id==='timer').status,'running');assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),newer,'Recovery retains the other writer copy after an in-flight acknowledgement');
   }finally{env.release();await context.close()}
  }
  assert.deepEqual(errors,[]);console.log('PASS: in-flight uploads queue timer, start, switch, edit and finish changes; divergent saved copies remain protected');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
