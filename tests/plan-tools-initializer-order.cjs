'use strict';
// Force the legacy Track initializer to run after Plan adopts its original
// calendar transfer and change-approval panels. No API requests are sent.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const index=fs.readFileSync(path.join(root,'index.html'),'utf8'),marker='<script id="lo-track-advanced-script-v285">';assert.equal(index.split(marker).length,2);
const deferred=index.replace(marker,'<script type="application/x-lifeos-deferred" id="lo-track-advanced-script-v285">');
const serve=(route,defer)=>{const req=route.request(),u=new URL(req.url()),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(u.origin!==origin||req.method()!=='GET')return route.fulfill({status:404,body:'offline fixture'});if(u.pathname==='/'||u.pathname==='/index.html')return route.fulfill({status:200,contentType:'text/html',body:defer?deferred:index});return file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const order of ['plan-first','track-first','direct-track-first'])for(const theme of ['dark','light'])for(const size of [{width:393,height:780},{width:320,height:480}]){
  if(order==='direct-track-first'&&(theme!=='dark'||size.width!==393))continue;
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{
   page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',route=>serve(route,order==='plan-first'));const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
   await page.addInitScript(()=>{if(localStorage.getItem('plan-tool-order-fixture'))return;const t=Date.parse('2026-11-26T15:00:00+01:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'running',name:'Synthetic timer',status:'running',startAt:t,endAt:null,segments:[{start:t,end:null}]}],events:[],schedule:[],todos:[{id:'keep',name:'Synthetic task',done:false}]}));localStorage.setItem('plan-tool-order-fixture','1')});
   await page.goto(origin+'/'+(order==='direct-track-first'?'#schedule':''),{waitUntil:'load'});await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&document.getElementById('v136LegacyDock')?.dataset.mounted);
   if(order==='direct-track-first'){assert.equal(await page.evaluate(()=>document.body.dataset.lifeosView),'schedule');for(const id of ['calendarHandoffPanel','calendarChangePanel'])assert(await page.evaluate(id=>{const n=document.getElementById(id);return n.dataset.lifeosArea==='schedule'&&!n.hidden&&n.getAttribute('aria-hidden')==='false'},id),'Direct Plan load must not retain hidden Track state: '+id)}
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
   await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');const menu=page.locator('.pov-settings');await menu.locator('summary').click();await menu.locator('[data-v136-tab="more"]').click();await page.locator('[data-v136-screen="more"] > details > summary').click();
   await page.locator('#lo12CalendarTools .lo12-tool-details > summary').click();
   const ids=['calendarHandoffPanel','calendarChangePanel'];for(const id of ids){const owned=await page.evaluate(id=>document.getElementById('v136Old-more')?.contains(document.getElementById(id)),id);assert(owned,id+' must initially belong to advanced Plan');if(!await page.locator('#'+id).isVisible())console.log('HIDDEN',id,JSON.stringify(await page.locator('#'+id).evaluate(n=>{const a=[];for(let p=n;p&&a.length<10;p=p.parentElement){const s=getComputedStyle(p);a.push({id:p.id,tag:p.tagName,hidden:p.hidden,open:p.open,cls:p.className,display:s.display,aria:p.getAttribute('aria-hidden')})}return a})));assert(await page.locator('#'+id).isVisible(),id+' should initially be visible');}
   await page.evaluate(defer=>{window.__originalPlanTools=['calendarHandoffPanel','calendarChangePanel'].map(id=>document.getElementById(id));if(defer)new Function(document.getElementById('lo-track-advanced-script-v285').textContent)()},order==='plan-first');
   for(const id of ids){assert(await page.evaluate(id=>document.getElementById('v136Old-more')?.contains(document.getElementById(id)),id),'Late Track initialization must not move '+id+' from Plan');assert(await page.locator('#'+id).isVisible(),id+' stays visible in advanced Plan');}
   assert(await page.evaluate(()=>['calendarHandoffPanel','calendarChangePanel'].every((id,i)=>document.getElementById(id)===window.__originalPlanTools[i])),'Original controls and listeners remain');
   for(const id of ids){const toggle=page.locator('#'+id+' .lo-advanced-toggle');if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();}
   assert(await page.evaluate(()=>typeof document.getElementById('calendarHandoffApply').onclick==='function'&&typeof document.getElementById('calendarAuditExport').onclick==='function'),'Original approval and audit handlers remain');
   let notice='';page.once('dialog',dialog=>{notice=dialog.message();dialog.accept().catch(e=>errors.push(e.message))});await page.locator('#calendarHandoffApply').click();assert.match(notice,/No valid transfer/i);
   await page.locator('#lifeosNavigation [data-view="dashboard"]').click();for(const id of ids)assert(!(await page.locator('#'+id).isVisible()),id+' is hidden outside Plan');
   await page.locator('#lifeosNavigation [data-view="schedule"]').click();for(const id of ids)assert(await page.evaluate(id=>{const n=document.getElementById(id);return n.dataset.lifeosArea==='schedule'&&!n.hidden&&n.getAttribute('aria-hidden')==='false'},id),id+' returns with Plan ownership');
   assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'Reparenting must not alter activities, plans or tasks');assert.deepEqual(errors,[]);console.log('PASS: '+order+' initializer preserves Plan tools ('+theme+', '+size.width+'x'+size.height+')');
  }finally{await context.close()}
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
