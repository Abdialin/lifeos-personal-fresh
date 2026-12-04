'use strict';
// Offline synthetic fixtures only. A relationship is descriptive and must not
// change either activity's intervals, other records, or an unreviewed copy.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),u=new URL(req.url()),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
const fixed=new Date('2026-11-26T16:00:00+01:00'),at=value=>Date.parse('2026-11-26T'+value+':00+01:00');
const fixture={version:1,sessions:[
 {id:'parent',name:'Synthetic parent',status:'finished',startAt:at('12:00'),endAt:at('13:00'),segments:[{start:at('12:00'),end:at('13:00')}]},
 {id:'child',name:'Synthetic child',status:'finished',startAt:at('13:00'),endAt:at('14:00'),segments:[{start:at('13:00'),end:at('14:00')}]},
 {id:'running',name:'Synthetic running',status:'running',startAt:at('15:00'),endAt:null,segments:[{start:at('15:00'),end:null}]}
],events:[],schedule:[],todos:[{id:'keep',name:'Keep synthetic task',done:false}]};
(async()=>{const browser=await chromium.launch({headless:true});
 async function setup(theme='dark',size={width:393,height:780},workspace=fixture){
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>dialog.dismiss());await page.route('**/*',serve);await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
  await page.addInitScript(data=>{if(!localStorage.getItem('relationship-fixture')){localStorage.setItem('relationship-fixture','1');localStorage.setItem('lifeos-live-v1',JSON.stringify(data))}},workspace);
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&document.getElementById('lo14SettingsHub'));
  if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
  return {context,page,errors};
 }
 async function open(page){
  await page.locator('#lifeosNavigation [data-view="life"]').click();await page.locator('#mlv1-hub [data-ml-open="settings"]').click();
  await page.locator('#mlv1-settings [data-ml-settings-target="advanced"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');
  const panel=page.locator('#activityHierarchyPanel');assert(await panel.isVisible(),'Existing relationship editor should be accessible in advanced Settings');
  const toggle=panel.locator('.lo-advanced-toggle');if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
  assert(await page.locator('#hierarchyChild').isVisible());return panel;
 }
 const read=page=>page.evaluate(()=>window.lifeosReadOnlyWorkspace());
 try{
  for(const theme of ['dark','light'])for(const size of [{width:393,height:780},{width:320,height:480}]){
   const {context,page,errors}=await setup(theme,size);try{
    const before=await read(page),panel=await open(page);await page.locator('#hierarchyChild').selectOption('child');await page.locator('#hierarchyParent').selectOption('parent');
    await page.locator('#saveHierarchy').scrollIntoViewIfNeeded();const geometry=await page.locator('#saveHierarchy').evaluate(n=>{const r=n.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,nav:nav.top,hit:hit===n||n.contains(hit)}});
    assert(geometry.width>=44&&geometry.height>=44&&geometry.top>=0&&geometry.bottom<=geometry.nav+1&&geometry.hit,'Relationship save must be reachable '+JSON.stringify({theme,size,geometry}));
    await page.locator('#saveHierarchy').click();assert.match(await page.locator('#hierarchyStatus').innerText(),/saved/i);
    const linked=await read(page);assert.equal(linked.sessions.find(s=>s.id==='child').parentId,'parent');
    const {parentId,...unchangedChild}=linked.sessions.find(s=>s.id==='child');assert.deepEqual(unchangedChild,before.sessions.find(s=>s.id==='child'));
    assert.deepEqual(linked.sessions.filter(s=>s.id!=='child'),before.sessions.filter(s=>s.id!=='child'));assert.deepEqual(linked.todos,before.todos);assert.equal(linked.events.length,before.events.length+1);
    if(process.env.RELATIONSHIP_CAPTURE_DIR){fs.mkdirSync(process.env.RELATIONSHIP_CAPTURE_DIR,{recursive:true});await panel.scrollIntoViewIfNeeded();fs.writeFileSync(path.join(process.env.RELATIONSHIP_CAPTURE_DIR,theme+'-'+size.width+'.png'),await page.screenshot(),{flag:'wx'})}
    await page.locator('#hierarchyChild').selectOption('parent');await page.locator('#hierarchyParent').selectOption('child');const cycleBefore=await read(page);await page.locator('#saveHierarchy').click();
    assert.match(await page.locator('#hierarchyStatus').innerText(),/cycle|circular/i);assert.deepEqual(await read(page),cycleBefore,'A cycle must not alter records or audit events');
    await page.reload();await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&document.getElementById('lo14SettingsHub'));assert.equal((await read(page)).sessions.find(s=>s.id==='child').parentId,'parent');
    assert.equal(await page.evaluate(()=>document.body.dataset.lifeosView),'settings');assert(await page.locator('#activityHierarchyPanel').isVisible(),'The editor remains accessible on a direct Settings reload');
    await open(page);await page.locator('#hierarchyChild').selectOption('child');await page.locator('#hierarchyParent').selectOption('');await page.locator('#saveHierarchy').click();
    assert.equal((await read(page)).sessions.find(s=>s.id==='child').parentId,null,'Explicit removal clears only the relationship');assert.deepEqual(errors,[]);
    console.log('PASS: relationship save, cycle rejection, removal, reload and interval preservation ('+theme+', '+size.width+'x'+size.height+')');
   }finally{await context.close()}
  }
  {
   const {context,page,errors}=await setup();try{await open(page);await page.locator('#hierarchyChild').selectOption('child');await page.locator('#hierarchyParent').selectOption('parent');
    await page.evaluate(()=>{const d={id:'parent',fields:{notes:'Updated elsewhere'}};window.dispatchEvent(new CustomEvent('lifeos-v252-save-review',{detail:d}));if(!d.result?.ok)throw Error(d.result?.message)});
    const changed=await read(page);await page.locator('#saveHierarchy').click();assert.match(await page.locator('#hierarchyStatus').innerText(),/changed|review|refresh/i);assert.deepEqual(await read(page),changed,'A stale form must not change any activity or audit event');assert.deepEqual(errors,[]);
    console.log('PASS: stale relationship form fails closed');
   }finally{await context.close()}
  }
  {
   const damaged=structuredClone(fixture);damaged.sessions.push({...damaged.sessions.find(s=>s.id==='child'),name:'Duplicate synthetic child'});
   const {context,page,errors}=await setup('dark',{width:393,height:780},damaged);try{await open(page);const before=await read(page),raw=await page.evaluate(()=>localStorage.getItem('lifeos-live-v1'));assert.equal(JSON.parse(raw).sessions.filter(s=>s.id==='child').length,2,'The ambiguous original copy is preserved');assert.equal(await page.evaluate(()=>window.lifeosRecoveryBlocked),true,'Invalid duplicate records require recovery review');await page.locator('#saveHierarchy').click();assert.deepEqual(await read(page),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),raw,'A blocked duplicate fixture must not be overwritten');assert.deepEqual(errors,[]);console.log('PASS: duplicate saved identifiers remain blocked and preserved')}finally{await context.close()}
  }
  {
   const {context,page,errors}=await setup();try{await open(page);await page.locator('#hierarchyChild').selectOption('child');await page.locator('#hierarchyParent').selectOption('parent');const before=await read(page),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
    await page.evaluate(()=>{const original=crypto.randomUUID.bind(crypto);let calls=0;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>{calls++;if(calls===1)return 'child';if(calls===2){const before=JSON.stringify(window.lifeosReadOnlyWorkspace());document.getElementById('saveHierarchy').click();window.__relationshipCollision={same:before===JSON.stringify(window.lifeosReadOnlyWorkspace()),message:document.getElementById('hierarchyStatus').textContent}}return original()}});document.getElementById('pastName').value='Synthetic collision';document.getElementById('pastStart').value='2026-11-26T10:00';document.getElementById('pastEnd').value='2026-11-26T10:30';document.getElementById('pastForm').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));delete crypto.randomUUID});
    const result=await page.evaluate(()=>window.__relationshipCollision);assert(result?.same);assert.match(result.message,/changed|review|identifier|ambiguous/i);assert.deepEqual(await read(page),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);console.log('PASS: transient ID collision cannot change a relationship');
   }finally{await context.close()}
  }
  {
   const damaged=structuredClone(fixture);damaged.sessions.find(s=>s.id==='child').parentId='missing-parent';
   const {context,page,errors}=await setup('dark',{width:393,height:780},damaged);try{await open(page);await page.locator('#hierarchyChild').selectOption('child');await page.locator('#hierarchyParent').selectOption('parent');const before=await read(page);await page.locator('#saveHierarchy').click();assert.match(await page.locator('#hierarchyStatus').innerText(),/review|unavailable|ambiguous/i);assert.deepEqual(await read(page),before,'An unreadable existing relationship is never silently replaced');assert.deepEqual(errors,[]);console.log('PASS: missing existing parent is preserved for review')}finally{await context.close()}
  }
  {
   const {context,page,errors}=await setup();try{await open(page);await page.locator('#hierarchyChild').selectOption('child');await page.locator('#hierarchyParent').selectOption('parent');
    const changed=await page.evaluate(()=>{const value=JSON.parse(localStorage.getItem('lifeos-live-v1'));value.sessions.push({...value.sessions[0],id:'other-writer',name:'Other synthetic writer'});const raw=JSON.stringify(value);localStorage.setItem('lifeos-live-v1',raw);return raw});const checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
    await page.locator('#saveHierarchy').click();assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),changed);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.match(await page.locator('#hierarchyStatus').innerText(),/not saved|review|recovery/i);assert.deepEqual(errors,[]);console.log('PASS: changed browser mirror is not overwritten');
   }finally{await context.close()}
  }
  for(const uncertain of [false,true]){
   const {context,page,errors}=await setup();try{await open(page);await page.locator('#hierarchyChild').selectOption('child');await page.locator('#hierarchyParent').selectOption('parent');const before=await read(page);
    await page.evaluate(uncertain=>{window.__relationshipSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifeos-v4-stage21-atomic'){if(uncertain)window.__relationshipSetItem.call(this,key,value);throw Error('Synthetic storage failure')}return window.__relationshipSetItem.call(this,key,value)}},uncertain);
    try{await page.locator('#saveHierarchy').click();const status=await page.locator('#hierarchyStatus').innerText();if(uncertain){assert.equal(await page.evaluate(()=>window.lifeosTrackingCheckpointUnverified),true);assert.match(status,/could not be verified|paused/i)}else{assert.deepEqual(await read(page),before);assert.match(status,/not saved|retained/i)}}finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__relationshipSetItem;delete window.__relationshipSetItem})}
    assert.deepEqual(errors,[]);console.log('PASS: '+(uncertain?'uncertain':'rejected')+' checkpoint is handled safely');
   }finally{await context.close()}
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
