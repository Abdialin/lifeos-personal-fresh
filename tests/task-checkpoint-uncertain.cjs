'use strict';
// A disposable synthetic workspace. Every network request is intercepted.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com',key='lifeos-v4-stage21-atomic';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};

(async()=>{
 const browser=await chromium.launch({headless:true}),errors=[];
 try{
  for(const mode of ['toggle','create','delete','legacy']){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage();
   try{
    page.on('pageerror',error=>errors.push(mode+': '+error.message));await page.route('**/*',serve);
    const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
    await page.addInitScript(()=>{if(localStorage.getItem('task-uncertain-fixture'))return;const start=Date.parse('2026-11-26T08:00:00+01:00'),end=start+3600000;localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'history',name:'Synthetic activity',status:'finished',createdAt:start,startAt:start,endAt:end,segments:[{start,end}]}],events:[{id:17,sessionId:'history',type:'LEGACY',time:start}],schedule:[],todos:[{id:'task',name:'Synthetic task',due:'2026-11-26',priority:'normal',done:false,createdAt:start}],idealRoutines:[]}));localStorage.setItem('task-uncertain-fixture','1')});
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosPlanTaskSave);
    const before=await page.evaluate(key=>({workspace:window.lifeosReadOnlyWorkspace(),raw:localStorage.getItem(key)}),key);
    if(mode==='toggle'){
     await page.evaluate(key=>{const original=Storage.prototype.setItem;window.restoreSyntheticStorage=()=>Storage.prototype.setItem=original;Storage.prototype.setItem=function(k,v){if(k===key)throw Error('Synthetic failure before write');return original.call(this,k,v)}},key);
     const result=await page.evaluate(()=>{const task=window.lifeosReadOnlyWorkspace().todos[0];return window.lifeosTaskToggle(task.id,JSON.stringify(task),true)});await page.evaluate(()=>window.restoreSyntheticStorage());
     assert.equal(result.ok,false);assert(result.message.includes('not saved'));assert.deepEqual(await page.evaluate(key=>({workspace:window.lifeosReadOnlyWorkspace(),raw:localStorage.getItem(key)}),key),before,'A known prewrite failure rolls back');assert.equal(await page.locator('#lifeosTaskSaveWarning').count(),0);
    }
    await page.evaluate(key=>{const original=Storage.prototype.setItem;window.restoreSyntheticStorage=()=>Storage.prototype.setItem=original;Storage.prototype.setItem=function(k,v){const result=original.call(this,k,v);if(k===key)throw Error('Synthetic failure after write');return result}},key);
    let result;
    if(mode==='toggle')result=await page.evaluate(()=>{const task=window.lifeosReadOnlyWorkspace().todos[0];return window.lifeosTaskToggle(task.id,JSON.stringify(task),true)});
    if(mode==='create')result=await page.evaluate(()=>window.lifeosPlanTaskSave({patch:{name:'Created once',timingType:'anytime',priority:'normal'}}));
    if(mode==='delete'){
     const pending=page.evaluate(()=>{const task=window.lifeosReadOnlyWorkspace().todos[0];return window.lifeosPlanTaskDelete(task.id,JSON.stringify(task))});
     await page.getByRole('dialog',{name:'Delete task?'}).getByRole('button',{name:'Delete task',exact:true}).click();result=await pending;
    }
    if(mode==='legacy')result=await page.evaluate(()=>{const original=window.alert,messages=[];window.alert=message=>messages.push(message);try{document.getElementById('todoName').value='Legacy created once';document.getElementById('todoForm').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));return {ok:false,committed:document.getElementById('todoSubmitButton').disabled,message:messages.join(' ')}}finally{window.alert=original}});
    await page.evaluate(()=>window.restoreSyntheticStorage());assert.equal(result.ok,false);assert.equal(result.committed,true,mode+' must stop blind retries after an uncertain write');assert(result.message.includes('could not be verified'));
    const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);assert.equal(saved.format,1);assert.equal(saved.workspace.events[0].id,17);assert.deepEqual(saved.workspace.sessions,before.workspace.sessions);assert(saved.journal.length>0,'Pending checkpoint includes the journal');
    const matches=workspace=>mode==='toggle'?workspace.todos.find(x=>x.id==='task')?.done===true:mode==='delete'?!workspace.todos.some(x=>x.id==='task'):workspace.todos.filter(x=>x.name===(mode==='create'?'Created once':'Legacy created once')).length===1;
    assert(matches(saved.workspace),mode+' written candidate is retained');assert(matches(saved.journal.at(-1).snapshot),'The candidate and pending journal are written together');
    const warning=page.locator('#lifeosTaskSaveWarning');await warning.waitFor({state:'visible'});assert((await warning.innerText()).includes('Saving and sync are paused'));
    const denied=await page.evaluate(()=>({task:window.lifeosPlanTaskSave({patch:{name:'Unsafe retry',timingType:'anytime',priority:'normal'}}),routine:window.lifeosCreateIdealRoutinePreference({name:'Unsafe routine',dayOfWeek:1,start:'10:00',durationMinutes:30})}));assert.equal(denied.task.ok,false);assert.equal(denied.routine.ok,false);assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),JSON.stringify(saved),'Paused writes cannot overwrite the uncertain checkpoint');
    if(mode==='toggle'){
     for(const theme of ['dark','light']){
      if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
      for(const view of ['dashboard','tracking','schedule','goals','analytics','life']){
       await page.locator('#lifeosNavigation [data-view="'+view+'"]').click();await page.waitForFunction(value=>document.body.dataset.lifeosView===value,view);await warning.waitFor({state:'visible'});
       for(const size of [{width:320,height:600},{width:393,height:460}]){
        await page.setViewportSize(size);const button=warning.getByRole('button',{name:'Export recovery bundle'});await button.scrollIntoViewIfNeeded();
        const g=await button.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit)}});assert(g.width>=44&&g.height>=44&&g.top>=0&&g.bottom<=g.navTop+1&&g.hit,'Recovery export remains reachable: '+JSON.stringify({theme,view,size,g}));
       }
      }
     }
     const [download]=await Promise.all([page.waitForEvent('download'),warning.getByRole('button',{name:'Export recovery bundle'}).click()]);const backup=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert(matches(backup.atomicCheckpoint.workspace));assert(matches(backup.atomicCheckpoint.journal.at(-1).snapshot));assert.equal(backup.atomicCheckpoint.workspace.events[0].id,17);await page.waitForFunction(()=>document.querySelector('#lifeosTaskSaveWarning [role="status"]')?.textContent.includes('not verified'));
    }
    await page.reload();await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);const recovered=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert(matches(recovered),mode+' candidate survives reload without duplication');assert.deepEqual(recovered.sessions,before.workspace.sessions);assert.deepEqual(recovered.events,before.workspace.events);
   }finally{await context.close()}
  }
  assert.deepEqual(errors,[]);console.log('PASS: task saves distinguish prewrite failures from uncertain writes, pause retries, retain recovery data and survive reload');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
