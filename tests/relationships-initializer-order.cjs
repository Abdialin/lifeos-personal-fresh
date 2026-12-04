'use strict';
// Offline synthetic fixture. Force the legacy Track initializer to run after
// Settings has adopted the existing relationship editor.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const index=fs.readFileSync(path.join(root,'index.html'),'utf8'),marker='<script id="lo-track-advanced-script-v285">';
assert.equal(index.split(marker).length,2,'Expected exactly one legacy initializer');
const deferred=index.replace(marker,'<script type="application/x-lifeos-deferred" id="lo-track-advanced-script-v285">');
const fixed=new Date('2026-11-26T16:00:00+01:00'),at=x=>Date.parse('2026-11-26T'+x+':00+01:00');
const fixture={version:1,sessions:[
 {id:'parent',name:'Synthetic parent',status:'finished',startAt:at('12:00'),endAt:at('13:00'),segments:[{start:at('12:00'),end:at('13:00')}]},
 {id:'child',name:'Synthetic child',status:'finished',startAt:at('13:00'),endAt:at('14:00'),segments:[{start:at('13:00'),end:at('14:00')}]},
 {id:'running',name:'Synthetic running',status:'running',startAt:at('15:00'),endAt:null,segments:[{start:at('15:00'),end:null}]}
],events:[],schedule:[],todos:[{id:'keep',name:'Synthetic task',done:false}]};
const serve=route=>{const req=route.request(),u=new URL(req.url()),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
 if(u.origin!==origin||req.method()!=='GET')return route.fulfill({status:404,body:'offline fixture'});
 if(u.pathname==='/'||u.pathname==='/index.html')return route.fulfill({status:200,contentType:'text/html',body:deferred});
 return file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline fixture'});
};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light'])for(const size of [{width:393,height:780},{width:320,height:480}]){
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{
   page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
   await page.addInitScript(data=>{if(!localStorage.getItem('late-relationships-fixture')){localStorage.setItem('late-relationships-fixture','1');localStorage.setItem('lifeos-live-v1',JSON.stringify(data))}},fixture);
   await page.goto(origin+'/',{waitUntil:'load'});await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&document.getElementById('lo14SettingsHub'));
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
   await page.locator('#lifeosNavigation [data-view="life"]').click();await page.locator('#mlv1-hub [data-ml-open="settings"]').click();
   await page.locator('#mlv1-settings [data-ml-settings-target="advanced"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');
   const panel=page.locator('#activityHierarchyPanel');assert(await panel.isVisible(),'Settings initially exposes relationship editor');
   const settingsOwned=await page.evaluate(()=>['trackingRecoveryPanel','activityHierarchyPanel','calendarHandoffPanel','calendarChangePanel'].filter(id=>document.getElementById('lo14SettingsHub')?.contains(document.getElementById(id))));assert(settingsOwned.includes('activityHierarchyPanel'));
   await page.evaluate(()=>{window.__originalRelationshipPanel=document.getElementById('activityHierarchyPanel');new Function(document.getElementById('lo-track-advanced-script-v285').textContent)()});
   assert.equal(await panel.evaluate(el=>el.parentElement?.id),'lo14SettingsHub','Late Track initializer must not steal the Settings editor');
   assert(await panel.isVisible(),'Relationship editor remains visible after the delayed initializer');
   for(const id of settingsOwned)assert(await page.evaluate(id=>document.getElementById('lo14SettingsHub')?.contains(document.getElementById(id)),id),'A Settings-owned recovery or calendar panel must not be moved into Track: '+id);
   assert(await page.evaluate(()=>document.getElementById('activityHierarchyPanel')===window.__originalRelationshipPanel),'The original element and listeners remain intact');
   assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'Placement must not change records');
   const toggle=panel.locator('.lo-advanced-toggle');if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
   await page.locator('#hierarchyChild').selectOption('child');await page.locator('#hierarchyParent').selectOption('parent');await page.locator('#saveHierarchy').scrollIntoViewIfNeeded();await page.locator('#saveHierarchy').click();
   assert.match(await page.locator('#hierarchyStatus').innerText(),/saved/i);
   const after=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.equal(after.sessions.find(s=>s.id==='child').parentId,'parent');assert.deepEqual(after.sessions.find(s=>s.id==='running'),before.sessions.find(s=>s.id==='running'));assert.deepEqual(after.todos,before.todos);
   await page.reload({waitUntil:'load'});await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&document.getElementById('lo14SettingsHub'));
   assert.equal((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions.find(s=>s.id==='child').parentId,'parent','Relationship persists after reload');
   assert.deepEqual(errors,[]);console.log('PASS: delayed relationships initializer ('+theme+', '+size.width+'x'+size.height+')');
  }finally{await context.close()}
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
